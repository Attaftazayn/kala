import { kalaBridge } from './bridge';
import type { AIProviderConfig, CityPreset, LyricLine, WeatherData } from './types';

function mapWmoCode(code: number): { condition: string; skyCode: WeatherData['skyCode'] } {
  if (code === 0) return { condition: 'Clear', skyCode: 'clear' };
  if ([1, 2].includes(code)) return { condition: 'Partly Cloudy', skyCode: 'clear' };
  if (code === 3 || code === 45 || code === 48) return { condition: 'Cloudy', skyCode: 'cloudy' };
  if ([51, 53, 55, 61, 63, 65, 80, 81, 82].includes(code)) return { condition: 'Rain', skyCode: 'rain' };
  if ([95, 96, 99].includes(code)) return { condition: 'Thunderstorm', skyCode: 'storm' };
  return { condition: 'Cloudy', skyCode: 'cloudy' };
}

export async function fetchWeather(city: CityPreset): Promise<WeatherData> {
  try {
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lng}` +
      `&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,is_day`;
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) throw new Error('weather fetch failed');
    const data = (await res.json()) as {
      current: {
        temperature_2m: number;
        relative_humidity_2m: number;
        apparent_temperature: number;
        weather_code: number;
        wind_speed_10m: number;
        is_day: number;
      };
    };
    const mapped = mapWmoCode(data.current.weather_code);
    return {
      tempC: Math.round(data.current.temperature_2m),
      feelsLikeC: Math.round(data.current.apparent_temperature),
      humidity: Math.round(data.current.relative_humidity_2m),
      windKph: Math.round(data.current.wind_speed_10m),
      condition: mapped.condition,
      skyCode: data.current.is_day === 0 ? 'night' : mapped.skyCode,
      source: 'live',
      updatedAt: Date.now(),
    };
  } catch {
    return {
      tempC: city.country === 'GB' ? 14 : city.country === 'JP' ? 18 : 29,
      feelsLikeC: city.country === 'GB' ? 13 : city.country === 'JP' ? 17 : 32,
      humidity: city.country === 'ID' ? 76 : 58,
      windKph: 11,
      condition: 'Partly Cloudy',
      skyCode: 'clear',
      source: 'fallback',
      updatedAt: Date.now(),
    };
  }
}

export async function fetchExchangeRates(): Promise<Record<string, number> | null> {
  try {
    const res = await fetch('https://api.frankfurter.dev/v1/latest?base=USD&symbols=IDR,EUR,SGD,MYR,JPY,GBP,AUD', {
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { rates: Record<string, number> };
    return { USD: 1, ...data.rates };
  } catch {
    return null;
  }
}

export function parseLrc(lrc: string): LyricLine[] {
  const out: LyricLine[] = [];
  for (const line of lrc.split('\n')) {
    const m = line.match(/\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]\s*(.*)/);
    if (!m) continue;
    const min = Number(m[1]);
    const sec = Number(m[2]);
    const ms = m[3] ? Number(m[3].padEnd(3, '0')) : 0;
    const text = m[4].trim();
    if (text) out.push({ time: min * 60 + sec + ms / 1000, text });
  }
  return out.sort((a, b) => a.time - b.time);
}

export async function searchLrclib(artist: string, title: string): Promise<LyricLine[] | null> {
  try {
    const q = encodeURIComponent(`${artist} ${title}`);
    const res = await fetch(`https://lrclib.net/api/search?q=${q}`, {
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const items = (await res.json()) as Array<{ syncedLyrics?: string }>;
    const match = items.find((i) => i.syncedLyrics);
    if (!match?.syncedLyrics) return null;
    const parsed = parseLrc(match.syncedLyrics);
    return parsed.length > 0 ? parsed : null;
  } catch {
    return null;
  }
}

function cleanKey(raw: string): string {
  return raw.trim().replace(/^["']|["']$/g, '').replace(/\s+/g, '');
}

function parseApiError(status: number, body: string): string {
  const fallback = `HTTP ${status}`;
  if (!body) return fallback;
  try {
    const json = JSON.parse(body) as {
      error?: { message?: string } | string;
      errors?: Array<{ message?: string }>;
      message?: string;
      detail?: string;
    };
    const msg =
      typeof json.error === 'string'
        ? json.error
        : json.error?.message ||
          json.errors?.[0]?.message ||
          json.message ||
          json.detail ||
          body.slice(0, 180);
    return `HTTP ${status}: ${msg}`;
  } catch {
    return `HTTP ${status}: ${body.slice(0, 160)}`;
  }
}

function friendlyAiError(provider: string, rawMsg: string): string {
  const lower = rawMsg.toLowerCase();
  if (
    lower.includes('api key not valid') ||
    lower.includes('api_key_invalid') ||
    lower.includes('invalid x-api-key') ||
    lower.includes('incorrect api key') ||
    lower.includes('http 401')
  ) {
    return `Invalid ${provider} API key (${rawMsg}).`;
  }
  if (lower.includes('http 403') || lower.includes('permission')) {
    return `${provider} access denied (${rawMsg}).`;
  }
  if (lower.includes('http 404') || lower.includes('http 410') || lower.includes('not found') || lower.includes('end of life')) {
    return `${provider} endpoint/model unavailable (${rawMsg}). Click "Fetch models" to pick an active model.`;
  }
  if (lower.includes('http 429') || lower.includes('quota') || lower.includes('rate limit')) {
    return `${provider} quota or rate limit reached (${rawMsg}).`;
  }
  if (lower.includes('failed to fetch') || lower.includes('networkerror')) {
    if (provider === 'ollama') {
      return 'Cannot reach Ollama at localhost:11434. Make sure Ollama is running.';
    }
    return `Connection to ${provider} failed (${rawMsg}).`;
  }
  return `${provider} error: ${rawMsg}`;
}

export async function listGeminiModels(rawKey: string): Promise<string[]> {
  const apiKey = cleanKey(rawKey);
  if (!apiKey) return [];
  try {
    const res = await kalaBridge.httpRequest(
      'GET',
      'https://generativelanguage.googleapis.com/v1beta/models',
      { 'x-goog-api-key': apiKey },
      undefined,
      10,
    );
    if (res.status < 200 || res.status >= 300) return [];
    const data = JSON.parse(res.body) as {
      models?: Array<{ name?: string; supportedGenerationMethods?: string[] }>;
    };
    return (data.models ?? [])
      .filter((m) => m.supportedGenerationMethods?.includes('generateContent'))
      .map((m) => (m.name ?? '').replace(/^models\//, ''))
      .filter(Boolean);
  } catch {
    return [];
  }
}

export async function listProviderModels(
  provider: AIProviderConfig['provider'],
  rawKey: string,
  baseUrl?: string,
): Promise<string[]> {
  const apiKey = cleanKey(rawKey);
  try {
    if (provider === 'gemini') {
      return await listGeminiModels(apiKey);
    }
    if (provider === 'ollama') {
      const base = (baseUrl || 'http://localhost:11434').trim().replace(/\/$/, '');
      const res = await kalaBridge.httpRequest('GET', `${base}/api/tags`, {}, undefined, 8);
      if (res.status < 200 || res.status >= 300) return [];
      const data = JSON.parse(res.body) as { models?: Array<{ name?: string }> };
      return (data.models ?? []).map((m) => m.name ?? '').filter(Boolean);
    }
    if (provider === 'openrouter') {
      const headers: Record<string, string> = apiKey ? { Authorization: `Bearer ${apiKey}` } : {};
      const res = await kalaBridge.httpRequest('GET', 'https://openrouter.ai/api/v1/models', headers, undefined, 12);
      if (res.status < 200 || res.status >= 300) return [];
      const data = JSON.parse(res.body) as { data?: Array<{ id?: string }> };
      const ids = (data.data ?? []).map((m) => m.id ?? '').filter(Boolean);
      const free = ids.filter((id) => id.endsWith(':free'));
      const paid = ids.filter((id) => !id.endsWith(':free'));
      return [...free, ...paid].slice(0, 80);
    }
    if (provider === 'nvidia') {
      const headers: Record<string, string> = apiKey ? { Authorization: `Bearer ${apiKey}` } : {};
      const res = await kalaBridge.httpRequest('GET', 'https://integrate.api.nvidia.com/v1/models', headers, undefined, 12);
      if (res.status < 200 || res.status >= 300) return [];
      const data = JSON.parse(res.body) as { data?: Array<{ id?: string }> };
      return (data.data ?? [])
        .map((m) => m.id ?? '')
        .filter((id) => id && !id.includes('embed') && !id.includes('safety-guard'))
        .sort();
    }
    if (provider === 'groq') {
      if (!apiKey) return ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant'];
      const res = await kalaBridge.httpRequest(
        'GET',
        'https://api.groq.com/openai/v1/models',
        { Authorization: `Bearer ${apiKey}` },
        undefined,
        10,
      );
      if (res.status < 200 || res.status >= 300) return [];
      const data = JSON.parse(res.body) as { data?: Array<{ id?: string }> };
      return (data.data ?? []).map((m) => m.id ?? '').filter(Boolean).sort();
    }
    if (provider === 'openai') {
      if (!apiKey) return ['gpt-4o-mini', 'gpt-4o'];
      const base = (baseUrl || 'https://api.openai.com/v1').trim().replace(/\/$/, '');
      const res = await kalaBridge.httpRequest('GET', `${base}/models`, { Authorization: `Bearer ${apiKey}` }, undefined, 10);
      if (res.status < 200 || res.status >= 300) return [];
      const data = JSON.parse(res.body) as { data?: Array<{ id?: string }> };
      return (data.data ?? []).map((m) => m.id ?? '').filter(Boolean).sort().slice(0, 60);
    }
    if (provider === 'cloudflare') {
      const m = (baseUrl || '').match(/accounts\/([^/]+)\/ai/);
      const accountId = m?.[1];
      if (!apiKey || !accountId || accountId === 'ACCOUNT_ID') {
        return [
          '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
          '@cf/meta/llama-3.1-8b-instruct-fast',
          '@cf/google/gemma-3-12b-it',
        ];
      }
      const res = await kalaBridge.httpRequest(
        'GET',
        `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/models/search?task=Text%20Generation`,
        { Authorization: `Bearer ${apiKey}` },
        undefined,
        12,
      );
      if (res.status < 200 || res.status >= 300) return [];
      const data = JSON.parse(res.body) as { result?: Array<{ name?: string }> };
      return (data.result ?? []).map((x) => x.name ?? '').filter(Boolean).slice(0, 40);
    }
    return [];
  } catch {
    return [];
  }
}

function pickBestFlashModel(models: string[]): string | null {
  const flash = models.filter(
    (m) => m.includes('flash') && !m.includes('image') && !m.includes('tts') && !m.includes('audio'),
  );
  if (flash.length === 0) return models[0] ?? null;
  const sorted = [...flash].sort((a, b) => {
    const aScore = (a.includes('lite') ? -1 : 1) + (a.includes('preview') ? -0.5 : 0.5);
    const bScore = (b.includes('lite') ? -1 : 1) + (b.includes('preview') ? -0.5 : 0.5);
    if (bScore !== aScore) return bScore - aScore;
    return b.localeCompare(a);
  });
  return sorted[0];
}

export interface AICompletionOptions {
  imageDataUrl?: string | null;
  history?: Array<{ role: 'user' | 'assistant'; text: string }>;
}

/** Resize & compress pasted/uploaded images to <=1280px JPEG data URL for fast multimodal AI requests. */
export async function compressImageToDataUrl(file: Blob, maxEdge = 1280, quality = 0.82): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to read image'));
      el.src = objectUrl;
    });
    const ratio = Math.min(1, maxEdge / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const w = Math.max(1, Math.round((img.naturalWidth || 1) * ratio));
    const h = Math.max(1, Math.round((img.naturalHeight || 1) * ratio));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL('image/jpeg', quality);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function splitDataUrl(dataUrl: string): { mimeType: string; base64: string } | null {
  const m = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!m) return null;
  return { mimeType: m[1], base64: m[2] };
}

const OPENROUTER_VISION_FALLBACKS = [
  'nvidia/nemotron-3.5-super-vl:free',
  'google/gemma-4-26b-a4b-it:free',
];

export async function runAICompletion(
  config: AIProviderConfig,
  userPrompt: string,
  options?: AICompletionOptions,
): Promise<{ text: string; mode: 'live' | 'demo'; error?: boolean; resolvedModel?: string }> {
  const apiKey = cleanKey(config.apiKey || '');
  const modelInput = (config.model || '').trim();
  const needsKey = config.provider !== 'ollama';
  const imageDataUrl = options?.imageDataUrl || null;
  const imgParts = imageDataUrl ? splitDataUrl(imageDataUrl) : null;
  const history = (options?.history ?? []).filter((m) => m.text.trim()).slice(-10);

  if (needsKey && !apiKey) {
    return { mode: 'demo', text: '__NO_AI_KEY__' };
  }

  try {
    if (config.provider === 'gemini') {
      const requestedModel = modelInput || 'gemini-2.5-flash';
      const userParts: Array<Record<string, unknown>> = [{ text: userPrompt }];
      if (imgParts) {
        userParts.unshift({ inlineData: { mimeType: imgParts.mimeType, data: imgParts.base64 } });
      }
      const contents = [
        ...history.map((m) => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: m.text }],
        })),
        { role: 'user', parts: userParts },
      ];
      const payload: Record<string, unknown> = { contents };
      if (config.systemPrompt?.trim()) {
        payload.systemInstruction = { parts: [{ text: config.systemPrompt.trim() }] };
      }
      const bodyStr = JSON.stringify(payload);

      const callGemini = async (target: 'aistudio' | 'vertex', model: string) => {
        const endpoint =
          target === 'vertex'
            ? `https://aiplatform.googleapis.com/v1/publishers/google/models/${encodeURIComponent(model)}:generateContent`
            : `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
        const res = await kalaBridge.httpRequest(
          'POST',
          endpoint,
          { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
          bodyStr,
          25,
        );
        if (res.status < 200 || res.status >= 300) {
          return { ok: false as const, status: res.status, errText: parseApiError(res.status, res.body) };
        }
        const data = JSON.parse(res.body) as {
          candidates?: Array<{
            content?: { parts?: Array<{ text?: string }> };
            finishReason?: string;
          }>;
          promptFeedback?: { blockReason?: string };
        };
        const out = data.candidates?.[0]?.content?.parts
          ?.map((p) => p.text ?? '')
          .join('')
          .trim();
        if (!out) {
          const reason = data.promptFeedback?.blockReason || data.candidates?.[0]?.finishReason || 'Empty response';
          return { ok: false as const, status: 200, errText: `Gemini returned no text (${reason})` };
        }
        return { ok: true as const, text: out, model };
      };

      const order: Array<'aistudio' | 'vertex'> = ['aistudio', 'vertex'];
      let lastErr = '';
      for (const target of order) {
        const first = await callGemini(target, requestedModel);
        if (first.ok) {
          return { text: first.text, mode: 'live', resolvedModel: first.model };
        }
        lastErr = first.errText;
        if (first.status === 404 && target === 'aistudio') {
          const liveModels = await listGeminiModels(apiKey);
          const best = pickBestFlashModel(liveModels);
          if (best && best !== requestedModel) {
            const retry = await callGemini('aistudio', best);
            if (retry.ok) {
              return { text: retry.text, mode: 'live', resolvedModel: retry.model };
            }
            lastErr = retry.errText;
          }
        }
        if (first.status === 404 && target === 'vertex') {
          for (const alt of ['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.0-flash', 'gemini-3-flash-preview']) {
            if (alt === requestedModel) continue;
            const retry = await callGemini('vertex', alt);
            if (retry.ok) {
              return { text: retry.text, mode: 'live', resolvedModel: retry.model };
            }
            lastErr = retry.errText;
          }
        }
        // Only abort early on rate-limit; try Vertex too if AI Studio returns 401/403 (AQ. keys can be Vertex Express!)
        if (first.status === 429) {
          break;
        }
      }
      throw new Error(lastErr || 'HTTP 404: Gemini endpoint did not respond');
    }

    if (config.provider === 'ollama') {
      const base = (config.baseUrl || 'http://localhost:11434').trim().replace(/\/$/, '');
      const userMsg: Record<string, unknown> = { role: 'user', content: userPrompt };
      if (imgParts) userMsg.images = [imgParts.base64];
      const res = await kalaBridge.httpRequest(
        'POST',
        `${base}/api/chat`,
        { 'Content-Type': 'application/json' },
        JSON.stringify({
          model: modelInput || 'llama3.2',
          stream: false,
          messages: [
            { role: 'system', content: config.systemPrompt?.trim() || 'Reply concisely and clearly.' },
            ...history.map((m) => ({ role: m.role, content: m.text })),
            userMsg,
          ],
        }),
        40,
      );
      if (res.status < 200 || res.status >= 300) throw new Error(parseApiError(res.status, res.body));
      const data = JSON.parse(res.body) as { message?: { content?: string } };
      const out = (data.message?.content ?? '').trim();
      if (!out) throw new Error('Empty Ollama response');
      return { text: out, mode: 'live' };
    }

    if (config.provider === 'anthropic') {
      const base = (config.baseUrl || 'https://api.anthropic.com/v1').trim().replace(/\/$/, '');
      const userContent: Array<Record<string, unknown>> = imgParts
        ? [
            {
              type: 'image',
              source: { type: 'base64', media_type: imgParts.mimeType, data: imgParts.base64 },
            },
            { type: 'text', text: userPrompt },
          ]
        : [{ type: 'text', text: userPrompt }];
      const res = await kalaBridge.httpRequest(
        'POST',
        `${base}/messages`,
        {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true',
        },
        JSON.stringify({
          model: modelInput || 'claude-3-5-sonnet-latest',
          max_tokens: 768,
          system: config.systemPrompt?.trim() || 'Reply concisely and clearly.',
          messages: [
            ...history.map((m) => ({ role: m.role, content: m.text })),
            { role: 'user', content: userContent },
          ],
        }),
        30,
      );
      if (res.status < 200 || res.status >= 300) throw new Error(parseApiError(res.status, res.body));
      const data = JSON.parse(res.body) as { content?: Array<{ text?: string }> };
      const out = data.content?.map((c) => c.text ?? '').join('').trim();
      if (!out) throw new Error('Empty Anthropic response');
      return { text: out, mode: 'live' };
    }

    // OpenAI-compatible: OpenRouter, NVIDIA NIM, Cloudflare Workers AI, Groq, OpenAI, custom
    const defaultBase =
      config.provider === 'openrouter'
        ? 'https://openrouter.ai/api/v1'
        : config.provider === 'nvidia'
          ? 'https://integrate.api.nvidia.com/v1'
          : config.provider === 'cloudflare'
            ? 'https://api.cloudflare.com/client/v4/accounts/ACCOUNT_ID/ai/v1'
            : config.provider === 'groq'
              ? 'https://api.groq.com/openai/v1'
              : 'https://api.openai.com/v1';
    const base = (config.baseUrl || defaultBase).trim().replace(/\/$/, '');
    if (config.provider === 'cloudflare' && base.includes('ACCOUNT_ID')) {
      throw new Error('Enter your Cloudflare Account ID in Settings.');
    }
    const defaultModel =
      config.provider === 'openrouter'
        ? 'nvidia/nemotron-3.5-lightning:free'
        : config.provider === 'nvidia'
          ? 'nvidia/nemotron-3.5-lightning-30b-a3b'
          : config.provider === 'cloudflare'
            ? '@cf/meta/llama-3.3-70b-instruct-fp8-fast'
            : config.provider === 'groq'
              ? 'llama-3.3-70b-versatile'
              : 'gpt-4o-mini';

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    };
    if (config.provider === 'openrouter') {
      headers['HTTP-Referer'] = 'https://kala.local';
      headers['X-Title'] = 'Kala Living Notch';
    }

    const userContent = imageDataUrl
      ? [
          { type: 'text', text: userPrompt },
          { type: 'image_url', image_url: { url: imageDataUrl } },
        ]
      : userPrompt;

    const sendChat = async (targetModel: string) => {
      const res = await kalaBridge.httpRequest(
        'POST',
        `${base}/chat/completions`,
        headers,
        JSON.stringify({
          model: targetModel,
          messages: [
            { role: 'system', content: config.systemPrompt?.trim() || 'Reply concisely and clearly.' },
            ...history.map((m) => ({ role: m.role, content: m.text })),
            { role: 'user', content: userContent },
          ],
        }),
        35,
      );
      if (res.status < 200 || res.status >= 300) {
        return { ok: false as const, status: res.status, errText: parseApiError(res.status, res.body) };
      }
      const data = JSON.parse(res.body) as {
        choices?: Array<{ message?: { content?: string } }>;
        result?: { response?: string };
      };
      const out = (data.choices?.[0]?.message?.content ?? data.result?.response ?? '').trim();
      if (!out) return { ok: false as const, status: 200, errText: 'Empty endpoint response' };
      return { ok: true as const, text: out, model: targetModel };
    };

    const chosenModel = modelInput || defaultModel;
    const isOpenRouterTextOnly =
      config.provider === 'openrouter' && Boolean(imageDataUrl) && chosenModel === 'nvidia/nemotron-3.5-lightning:free';
    const candidates =
      config.provider === 'openrouter' && imageDataUrl
        ? isOpenRouterTextOnly
          ? OPENROUTER_VISION_FALLBACKS
          : [chosenModel, ...OPENROUTER_VISION_FALLBACKS.filter((m) => m !== chosenModel)]
        : [chosenModel];

    let lastErr = '';
    for (const candidate of candidates) {
      const attempt = await sendChat(candidate);
      if (attempt.ok) {
        return {
          text: attempt.text,
          mode: 'live',
          ...(candidate !== chosenModel ? { resolvedModel: candidate } : {}),
        };
      }
      lastErr = attempt.errText;
      // Only retry alternate vision models when OpenRouter says model doesn't support images or isn't found
      if (!(attempt.status === 400 || attempt.status === 404 || attempt.status === 422)) break;
    }
    throw new Error(lastErr || 'Endpoint request failed');
  } catch (err) {
    const raw = err instanceof Error ? err.message : String(err);
    return {
      mode: 'demo',
      error: true,
      text: friendlyAiError(config.provider, raw),
    };
  }
}
