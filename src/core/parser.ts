import type { ClipKind, TaskItem } from './types';

export function todayISO(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysISO(days: number, base = new Date()): string {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  return todayISO(d);
}

/**
 * Parses a natural-language Indonesian/English sentence into a structured TaskItem.
 * Example: "Kirim laporan proyek besok jam 10:30 !tinggi"
 */
export function parseNaturalTask(raw: string): Omit<TaskItem, 'id' | 'createdAt' | 'done'> {
  let text = raw.trim();
  let dueDate = todayISO();
  let dueTime: string | undefined;
  let priority: TaskItem['priority'] = 'medium';
  let reminder = false;

  if (/!(high|tinggi|urgent|penting)\b/i.test(text)) {
    priority = 'high';
    text = text.replace(/!(high|tinggi|urgent|penting)\b/gi, '');
  } else if (/!(low|rendah|santai)\b/i.test(text)) {
    priority = 'low';
    text = text.replace(/!(low|rendah|santai)\b/gi, '');
  } else if (/!(med|medium|sedang)\b/i.test(text)) {
    priority = 'medium';
    text = text.replace(/!(med|medium|sedang)\b/gi, '');
  }

  if (/\b(lusa|day after tomorrow)\b/i.test(text)) {
    dueDate = addDaysISO(2);
    text = text.replace(/\b(lusa|day after tomorrow)\b/gi, '');
    reminder = true;
  } else if (/\b(besok|tomorrow|bsk)\b/i.test(text)) {
    dueDate = addDaysISO(1);
    text = text.replace(/\b(besok|tomorrow|bsk)\b/gi, '');
    reminder = true;
  } else if (/\b(hari ini|today)\b/i.test(text)) {
    dueDate = todayISO();
    text = text.replace(/\b(hari ini|today)\b/gi, '');
  }

  const timeMatch = text.match(/\b(?:jam|pukul|at)?\s*(\d{1,2})[:.](\d{2})\s*(am|pm)?\b/i)
    || text.match(/\b(?:jam|pukul|at)\s*(\d{1,2})\s*(am|pm)?\b/i);

  if (timeMatch) {
    let hh = Number(timeMatch[1]);
    const mm = timeMatch[2] && !/am|pm/i.test(timeMatch[2]) ? Number(timeMatch[2]) : 0;
    const mer = (timeMatch[3] || (timeMatch[2] && /am|pm/i.test(timeMatch[2]) ? timeMatch[2] : '')).toLowerCase();
    if (mer === 'pm' && hh < 12) hh += 12;
    if (mer === 'am' && hh === 12) hh = 0;
    if (hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59) {
      dueTime = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
      reminder = true;
      text = text.replace(timeMatch[0], '');
    }
  }

  const cleaned = text.replace(/\s+/g, ' ').replace(/^[\s,-]+|[\s,-]+$/g, '').trim();
  return {
    title: cleaned || raw.trim(),
    dueDate,
    dueTime,
    priority,
    reminder,
  };
}

/**
 * Safe recursive-descent arithmetic evaluator (no eval / new Function).
 * Supports +, -, *, /, %, ^, parentheses, and decimals.
 */
export function evaluateMath(raw: string): number | null {
  const expr = raw.replace(/=\s*$/, '').replace(/,/g, '').replace(/×/g, '*').replace(/÷/g, '/').trim();
  if (!expr || !/^[\d\s+\-*/%^().]+$/.test(expr)) return null;
  if (!/\d/.test(expr) || !/[+\-*/%^]/.test(expr.slice(1))) return null;

  let pos = 0;
  const skipWs = () => {
    while (pos < expr.length && expr[pos] === ' ') pos++;
  };

  const parsePrimary = (): number => {
    skipWs();
    if (expr[pos] === '+') {
      pos++;
      return parsePrimary();
    }
    if (expr[pos] === '-') {
      pos++;
      return -parsePrimary();
    }
    if (expr[pos] === '(') {
      pos++;
      const v = parseAddSub();
      skipWs();
      if (expr[pos] === ')') pos++;
      return v;
    }
    const start = pos;
    while (pos < expr.length && /[\d.]/.test(expr[pos])) pos++;
    if (start === pos) return NaN;
    return Number(expr.slice(start, pos));
  };

  const parsePow = (): number => {
    let base = parsePrimary();
    skipWs();
    while (expr[pos] === '^') {
      pos++;
      base = Math.pow(base, parsePrimary());
      skipWs();
    }
    return base;
  };

  const parseMulDiv = (): number => {
    let left = parsePow();
    skipWs();
    while (pos < expr.length && (expr[pos] === '*' || expr[pos] === '/' || expr[pos] === '%')) {
      const op = expr[pos++];
      const right = parsePow();
      if (op === '*') left *= right;
      else if (op === '/') left = right === 0 ? NaN : left / right;
      else left = left % right;
      skipWs();
    }
    return left;
  };

  const parseAddSub = (): number => {
    let left = parseMulDiv();
    skipWs();
    while (pos < expr.length && (expr[pos] === '+' || expr[pos] === '-')) {
      const op = expr[pos++];
      const right = parseMulDiv();
      left = op === '+' ? left + right : left - right;
      skipWs();
    }
    return left;
  };

  const result = parseAddSub();
  skipWs();
  if (pos !== expr.length || !Number.isFinite(result)) return null;
  return result;
}

const FALLBACK_RATES_USD: Record<string, number> = {
  USD: 1,
  IDR: 16250,
  EUR: 0.92,
  SGD: 1.34,
  MYR: 4.45,
  JPY: 155,
  GBP: 0.79,
  AUD: 1.54,
};

export interface ConversionResult {
  kind: 'math' | 'currency' | 'unit';
  input: string;
  output: string;
  detail: string;
  fxPair?: { amount: number; from: string; to: string };
}

export function evaluateSmartInput(raw: string, liveRates?: Record<string, number>): ConversionResult | null {
  const clean = raw.replace(/=\s*$/, '').trim();
  if (!clean) return null;

  // Currency conversion e.g. "100 usd to idr" or "250000 idr ke usd"
  const fx = clean.match(/^([\d.,]+)\s*([a-zA-Z]{3})\s+(?:to|ke|in)\s+([a-zA-Z]{3})$/i);
  if (fx) {
    const amount = Number(fx[1].replace(/,/g, ''));
    const from = fx[2].toUpperCase();
    const to = fx[3].toUpperCase();
    const rates = { ...FALLBACK_RATES_USD, ...(liveRates ?? {}) };
    if (Number.isFinite(amount) && rates[from] && rates[to]) {
      const usd = amount / rates[from];
      const converted = usd * rates[to];
      return {
        kind: 'currency',
        input: clean,
        output: formatLocaleNumber(converted, to),
        detail: `${amount.toLocaleString('en-US')} ${from} → ${to}${liveRates ? ' (live rate)' : ' (local rate)'}`,
        fxPair: { amount, from, to },
      };
    }
  }

  // Unit conversions
  const unit = clean.match(/^(-?[\d.,]+)\s*(km|mi|cm|in|m|ft|kg|lb|c|f|gb|mb|tb)\s+(?:to|ke|in)\s+(km|mi|cm|in|m|ft|kg|lb|c|f|gb|mb|tb)$/i);
  if (unit) {
    const v = Number(unit[1].replace(/,/g, ''));
    const a = unit[2].toLowerCase();
    const b = unit[3].toLowerCase();
    let res: number | null = null;
    if (a === 'km' && b === 'mi') res = v * 0.621371;
    else if (a === 'mi' && b === 'km') res = v / 0.621371;
    else if (a === 'cm' && b === 'in') res = v / 2.54;
    else if (a === 'in' && b === 'cm') res = v * 2.54;
    else if (a === 'm' && b === 'ft') res = v * 3.28084;
    else if (a === 'ft' && b === 'm') res = v / 3.28084;
    else if (a === 'kg' && b === 'lb') res = v * 2.20462;
    else if (a === 'lb' && b === 'kg') res = v / 2.20462;
    else if (a === 'c' && b === 'f') res = (v * 9) / 5 + 32;
    else if (a === 'f' && b === 'c') res = ((v - 32) * 5) / 9;
    else if (a === 'gb' && b === 'mb') res = v * 1024;
    else if (a === 'mb' && b === 'gb') res = v / 1024;
    else if (a === 'tb' && b === 'gb') res = v * 1024;
    else if (a === 'gb' && b === 'tb') res = v / 1024;
    if (res !== null) {
      return {
        kind: 'unit',
        input: clean,
        output: `${Number(res.toFixed(4)).toLocaleString('en-US')} ${b.toUpperCase()}`,
        detail: `Unit conversion ${a.toUpperCase()} → ${b.toUpperCase()}`,
      };
    }
  }

  const mathVal = evaluateMath(clean);
  if (mathVal !== null) {
    return {
      kind: 'math',
      input: clean,
      output: Number(mathVal.toFixed(6)).toLocaleString('en-US'),
      detail: 'Inline calculator',
    };
  }

  return null;
}

function formatLocaleNumber(val: number, currency: string): string {
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: currency === 'IDR' || currency === 'JPY' ? 0 : 2,
    }).format(val);
  } catch {
    return `${val.toFixed(2)} ${currency}`;
  }
}

export function classifyClipboard(text: string): ClipKind {
  const t = text.trim();
  if (/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(t) || /^rgba?\(/i.test(t)) return 'color';
  if (/^https?:\/\/\S+$/i.test(t)) return 'url';
  if (/[{};]|=>|\bfunction\b|\bconst\b|\bimport\b|\bSELECT\b|\bdef\s+\w+/.test(t) && t.length > 10) return 'code';
  return 'text';
}

export function isLikelySensitive(text: string): boolean {
  const t = text.trim();
  if (/^(sk-[A-Za-z0-9_-]{16,}|AIza[0-9A-Za-z_-]{20,}|ghp_[A-Za-z0-9]{20,}|xox[baprs]-)/i.test(t)) {
    return true;
  }
  if (/-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(t)) return true;
  if (/password\s*[:=]/i.test(t) && t.length < 120) return true;
  return false;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
