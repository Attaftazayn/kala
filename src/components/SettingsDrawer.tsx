import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowDown,
  ArrowUp,
  Bell,
  Bot,
  Check,
  CheckCircle2,
  Contrast,
  Download,
  Droplets,
  Eye,
  EyeOff,
  FolderArchive,
  Info,
  LayoutGrid,
  List,
  Loader2,
  Minus,
  Monitor,
  MoonStar,
  Music2,
  Plus,
  Settings,
  StickyNote,
  Timer,
  Upload,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { isTauriRuntime, kalaBridge } from '../core/bridge';
import { CITY_PRESETS } from '../core/prayer';
import { ACCENT_PRESETS, getManifest, THEME_PRESETS } from '../core/registry';
import { listProviderModels, runAICompletion } from '../core/services';
import { useKalaStore } from '../core/store';
import type { AccentMode, AIProviderId, NotchPosition, ThemeId, WallpaperPreset, WidgetSlotId } from '../core/types';
import { MiniWidgetCard, WIDGET_SLOTS } from './widgets/MiniWidgets';

type SettingsSection =
  | 'general'
  | 'display'
  | 'pages'
  | 'appearance'
  | 'music'
  | 'widgets'
  | 'ai'
  | 'todo'
  | 'notes'
  | 'pomodoro'
  | 'water'
  | 'prayer'
  | 'shelf'
  | 'hud'
  | 'about';

const NAV_ITEMS: Array<{ id: SettingsSection; label: string; icon: LucideIcon; badgeBg: string }> = [
  { id: 'general', label: 'General', icon: Settings, badgeBg: '#6b7280' },
  { id: 'display', label: 'Display', icon: Monitor, badgeBg: '#a78bfa' },
  { id: 'pages', label: 'Pages', icon: List, badgeBg: '#0ea5e9' },
  { id: 'appearance', label: 'Appearance', icon: Contrast, badgeBg: '#4b5563' },
  { id: 'music', label: 'Music and lyrics', icon: Music2, badgeBg: '#f43f5e' },
  { id: 'widgets', label: 'Widgets', icon: LayoutGrid, badgeBg: '#2563eb' },
  { id: 'ai', label: 'Ask Kala', icon: Bot, badgeBg: '#8b5cf6' },
  { id: 'todo', label: 'To-do', icon: CheckCircle2, badgeBg: '#16a34a' },
  { id: 'notes', label: 'Notes', icon: StickyNote, badgeBg: '#eab308' },
  { id: 'pomodoro', label: 'Pomodoro', icon: Timer, badgeBg: '#7c3aed' },
  { id: 'water', label: 'Water', icon: Droplets, badgeBg: '#0284c7' },
  { id: 'prayer', label: 'Prayer', icon: MoonStar, badgeBg: '#10b981' },
  { id: 'shelf', label: 'Shelf', icon: FolderArchive, badgeBg: '#f59e0b' },
  { id: 'hud', label: 'HUD & popups', icon: Bell, badgeBg: '#38bdf8' },
];

const PROVIDER_DEFAULTS: Record<AIProviderId, { label: string; model: string; baseUrl: string; hint?: string; suggestions?: string[] }> = {
  gemini: {
    label: 'Google Gemini',
    model: 'gemini-2.5-flash',
    baseUrl: '',
    hint: 'AI Studio (AIza... / AQ.) or Vertex Express',
    suggestions: ['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.0-flash'],
  },
  openrouter: {
    label: 'OpenRouter',
    model: 'nvidia/nemotron-3.5-lightning:free',
    baseUrl: 'https://openrouter.ai/api/v1',
    hint: 'Key sk-or-v1-... (free vision: super-vl / gemma-4)',
    suggestions: [
      'nvidia/nemotron-3.5-lightning:free',
      'google/gemma-4-26b-a4b-it:free',
      'google/gemma-4-31b-it:free',
      'z-ai/glm-5.3:free',
      'nvidia/nemotron-3.5-super-vl:free',
      'prime-intellect/intellect-4:free',
    ],
  },
  nvidia: {
    label: 'NVIDIA NIM',
    model: 'nvidia/nemotron-3.5-lightning-30b-a3b',
    baseUrl: 'https://integrate.api.nvidia.com/v1',
    hint: 'Key nvapi-... (llama-3.3 retired 2026-08-26)',
    suggestions: [
      'nvidia/nemotron-3.5-lightning-30b-a3b',
      'nvidia/nemotron-3.5-super-vl-120b-a12b',
      'google/gemma-3-12b-it',
      'qwen/qwen4-35b-a3b',
      'z-ai/glm-5.3-flash',
    ],
  },
  cloudflare: {
    label: 'Cloudflare Workers AI',
    model: '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
    baseUrl: 'https://api.cloudflare.com/client/v4/accounts/ACCOUNT_ID/ai/v1',
    hint: 'Cloudflare Account ID + Workers AI token',
    suggestions: [
      '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
      '@cf/meta/llama-3.1-8b-instruct-fast',
      '@cf/google/gemma-3-12b-it',
    ],
  },
  groq: {
    label: 'Groq',
    model: 'llama-3.3-70b-versatile',
    baseUrl: 'https://api.groq.com/openai/v1',
    hint: 'Key gsk_...',
    suggestions: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant'],
  },
  openai: {
    label: 'OpenAI / Compatible',
    model: 'gpt-4o-mini',
    baseUrl: 'https://api.openai.com/v1',
    hint: 'Key sk-... or any OpenAI-compatible endpoint',
    suggestions: ['gpt-4o-mini', 'gpt-4o'],
  },
  anthropic: {
    label: 'Anthropic Claude',
    model: 'claude-3-5-sonnet-latest',
    baseUrl: 'https://api.anthropic.com/v1',
    hint: 'Key sk-ant-...',
    suggestions: ['claude-3-5-sonnet-latest', 'claude-3-5-haiku-latest'],
  },
  ollama: {
    label: 'Ollama (Local Offline)',
    model: 'llama3.2',
    baseUrl: 'http://localhost:11434',
    hint: 'No API key required (runs locally)',
    suggestions: ['llama3.2', 'qwen2.5', 'gemma3'],
  },
};

const COMPACT_PAGE_LIST = [
  { id: 'today', label: 'Today (Mini Hub)' },
  { id: 'media', label: 'Media & Lyrics' },
  { id: 'ai', label: 'Ask Kala AI' },
  { id: 'ocr', label: 'Screen OCR' },
  { id: 'convert', label: 'File Converter' },
  { id: 'calendar', label: 'Calendar & Events' },
  { id: 'widgets', label: 'Widgets (L + R)' },
  { id: 'focus', label: 'Focus & Ambient' },
  { id: 'tasks', label: 'Tasks & Notes' },
  { id: 'shelf', label: 'Shelf & Clipboard' },
  { id: 'world', label: 'World & System' },
];

function Switch({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`w-10 h-[22px] rounded-full p-0.5 transition-colors cursor-pointer shrink-0 flex items-center ${
        checked ? 'bg-[rgb(var(--accent-rgb))]' : 'bg-white/20'
      }`}
    >
      <motion.span
        layout
        transition={{ type: 'spring', stiffness: 500, damping: 32 }}
        className={`w-[18px] h-[18px] rounded-full bg-white shadow ${checked ? 'ml-auto' : ''}`}
      />
    </button>
  );
}

function Stepper({
  value,
  onMinus,
  onPlus,
  display,
}: {
  value?: number | string;
  onMinus: () => void;
  onPlus: () => void;
  display?: string;
}) {
  return (
    <div className="flex items-center gap-2 shrink-0">
      <button onClick={onMinus} className="w-6 h-6 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer">
        <Minus size={12} />
      </button>
      <span className="font-mono-num text-[12px] min-w-[54px] text-center text-[#f4f0fa]">{display ?? value}</span>
      <button onClick={onPlus} className="w-6 h-6 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer">
        <Plus size={12} />
      </button>
    </div>
  );
}

function Keycap({ keys }: { keys: string[] }) {
  return (
    <div className="flex items-center gap-1 shrink-0">
      {keys.map((k) => (
        <kbd
          key={k}
          className="font-mono-num text-[10.5px] px-2 py-0.5 rounded-md bg-white/10 border border-white/12 text-[#e6ddf5]"
        >
          {k}
        </kbd>
      ))}
    </div>
  );
}

function Group({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      {title && <div className="text-[11px] font-medium text-[#9e94b4] px-1">{title}</div>}
      <div className="rounded-xl kala-settings-group divide-y divide-white/[0.06] overflow-hidden">
        {children}
      </div>
    </div>
  );
}

function Row({
  title,
  sub,
  right,
}: {
  title: string;
  sub?: string;
  right: React.ReactNode;
}) {
  return (
    <div className="px-3.5 py-2.5 flex items-center justify-between gap-4">
      <div className="min-w-0">
        <div className="text-[12.5px] font-medium text-[#f4f0fa]">{title}</div>
        {sub && <div className="text-[11px] text-[#9e94b4] mt-0.5 leading-snug">{sub}</div>}
      </div>
      <div className="shrink-0">{right}</div>
    </div>
  );
}

export function SettingsDrawer() {
  const open = useKalaStore((s) => s.settingsOpen);
  const setOpen = useKalaStore((s) => s.setSettingsOpen);
  const settings = useKalaStore((s) => s.settings);
  const updateSettings = useKalaStore((s) => s.updateSettings);
  const updateAISettings = useKalaStore((s) => s.updateAISettings);
  const floatingLyricsOpen = useKalaStore((s) => s.floatingLyricsOpen);
  const setFloatingLyricsOpen = useKalaStore((s) => s.setFloatingLyricsOpen);
  const exportBackupJson = useKalaStore((s) => s.exportBackupJson);
  const importBackupJson = useKalaStore((s) => s.importBackupJson);
  const showHud = useKalaStore((s) => s.showHud);

  const [widgetTarget, setWidgetTarget] = useState<'left' | 'right'>('left');
  const [showKey, setShowKey] = useState(false);
  const [testingAi, setTestingAi] = useState(false);
  const [loadingModels, setLoadingModels] = useState(false);
  const [liveModels, setLiveModels] = useState<string[]>([]);
  const [aiTestMsg, setAiTestMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [autostartOn, setAutostartOn] = useState(true);
  const [autostartBusy, setAutostartBusy] = useState(false);
  const importRef = useRef<HTMLInputElement>(null);
  const section = useKalaStore((s) => s.settingsSection) as SettingsSection;
  const setSection = useKalaStore((s) => s.setSettingsSection) as (s: SettingsSection) => void;

  useEffect(() => {
    if (!open || !isTauriRuntime()) return;
    void kalaBridge.getAutostartEnabled().then(setAutostartOn);
  }, [open]);

  const handleToggleAutostart = async (next: boolean) => {
    if (!isTauriRuntime()) {
      setAutostartOn(next);
      return;
    }
    setAutostartBusy(true);
    const actual = await kalaBridge.setAutostart(next);
    setAutostartBusy(false);
    setAutostartOn(actual);
    showHud({
      kind: 'info',
      label: actual ? 'Startup enabled' : 'Startup disabled',
      sub: 'No administrator rights needed',
    });
  };

  const activeTitle =
    section === 'about' ? 'About' : NAV_ITEMS.find((n) => n.id === section)?.label ?? 'Settings';

  const moveWidget = (index: number, dir: -1 | 1) => {
    const next = [...settings.widgetOrder];
    const target = index + dir;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    updateSettings({ widgetOrder: next });
  };

  const toggleCompactPage = (id: string) => {
    const has = settings.enabledPages.includes(id);
    if (has && settings.enabledPages.length <= 1) return;
    updateSettings({
      enabledPages: has
        ? settings.enabledPages.filter((p) => p !== id)
        : [...settings.enabledPages, id],
    });
  };

  const handlePasteKey = async () => {
    try {
      const txt = (await navigator.clipboard.readText()).trim().replace(/^["']|["']$/g, '').replace(/\s+/g, '');
      if (txt) {
        updateAISettings({ apiKey: txt });
        setAiTestMsg(null);
        showHud({ kind: 'info', label: 'API key pasted' });
      } else {
        showHud({ kind: 'info', label: 'Clipboard is empty' });
      }
    } catch {
      showHud({ kind: 'info', label: 'Clipboard access denied', sub: 'Paste manually with Ctrl+V' });
    }
  };

  const handleTestAi = async () => {
    setTestingAi(true);
    setAiTestMsg(null);
    const res = await runAICompletion(settings.ai, 'Reply with exactly 1 word: OK');
    setTestingAi(false);
    if (res.text === '__NO_AI_KEY__') {
      setAiTestMsg({ ok: false, text: 'API key is empty.' });
    } else if (res.error || res.mode === 'demo') {
      setAiTestMsg({ ok: false, text: res.text });
    } else {
      const usedModel = res.resolvedModel || settings.ai.model;
      if (res.resolvedModel && res.resolvedModel !== settings.ai.model) {
        updateAISettings({ model: res.resolvedModel });
      }
      setAiTestMsg({ ok: true, text: `Connected to ${settings.ai.provider} (${usedModel}) — reply: "${res.text.slice(0, 32)}"` });
    }
  };

  const handleLoadModels = async () => {
    setLoadingModels(true);
    const list = await listProviderModels(settings.ai.provider, settings.ai.apiKey, settings.ai.baseUrl);
    setLoadingModels(false);
    setLiveModels(list);
    if (list.length > 0) {
      setAiTestMsg({ ok: true, text: `Found ${list.length} active models — click the Model field to pick one.` });
    } else {
      setAiTestMsg({ ok: false, text: `Could not fetch models from ${settings.ai.provider}. Check your key or URL.` });
    }
  };

  const cfAccountMatch = (settings.ai.baseUrl || '').match(/accounts\/([^/]+)\/ai/);
  const cfAccountId = cfAccountMatch && cfAccountMatch[1] !== 'ACCOUNT_ID' ? cfAccountMatch[1] : '';
  const modelOptions = Array.from(
    new Set([...liveModels, ...(PROVIDER_DEFAULTS[settings.ai.provider]?.suggestions ?? [])]),
  );

  const handleExport = () => {
    const blob = new Blob([exportBackupJson()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kala-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showHud({ kind: 'info', label: 'Backup JSON exported' });
  };

  const handleImport = async (file: File | undefined) => {
    if (!file) return;
    const ok = importBackupJson(await file.text());
    showHud({ kind: 'info', label: ok ? 'Backup restored' : 'Invalid backup file' });
  };

  const assignWidgetSlot = (id: WidgetSlotId) => {
    if (widgetTarget === 'left') updateSettings({ widgetLeft: id });
    else updateSettings({ widgetRight: id });
  };

  const cityIdx = (id: string) => Math.max(0, CITY_PRESETS.findIndex((c) => c.id === id));
  const stepCity = (field: 'worldClockCity1' | 'worldClockCity2', delta: number) => {
    const i = (cityIdx(settings[field]) + delta + CITY_PRESETS.length) % CITY_PRESETS.length;
    updateSettings({ [field]: CITY_PRESETS[i].id });
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setOpen(false)}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[760px] h-[540px] max-h-[88vh] rounded-[20px] overflow-hidden shadow-2xl flex kala-settings-shell kala-notch-adaptive"
          >
            {/* LEFT MAC-STYLE SIDEBAR (modeled after user's 3 reference screenshots) */}
            <aside className="w-[205px] shrink-0 kala-settings-sidebar flex flex-col p-2.5">
              {/* Red close button */}
              <div className="flex items-center gap-2 px-1.5 pb-2.5">
                <button
                  onClick={() => setOpen(false)}
                  title="Close Settings"
                  className="w-3.5 h-3.5 rounded-full bg-[#ff5f57] hover:brightness-110 transition cursor-pointer"
                />
              </div>

              <div className="flex-1 overflow-y-auto kala-scroll space-y-0.5 pr-0.5">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = section === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => setSection(item.id)}
                      className={`w-full flex items-center gap-2.5 px-2 py-1.5 rounded-lg text-left text-[12.5px] font-medium cursor-pointer transition ${
                        active ? 'bg-white/[0.11] text-white' : 'text-[#c9c0dc] hover:bg-white/[0.05]'
                      }`}
                    >
                      <span
                        className="w-5 h-5 rounded-md flex items-center justify-center text-white shrink-0"
                        style={{ background: item.badgeBg }}
                      >
                        <Icon size={12} />
                      </span>
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>

              <button
                onClick={() => setSection('about')}
                className={`mt-1.5 flex items-center gap-2.5 px-2 py-1.5 rounded-lg text-[12.5px] font-medium cursor-pointer transition border-t border-white/[0.06] pt-2.5 ${
                  section === 'about' ? 'bg-white/[0.11] text-white' : 'text-[#c9c0dc] hover:bg-white/[0.05]'
                }`}
              >
                <span className="w-5 h-5 rounded-md bg-white/15 flex items-center justify-center shrink-0">
                  <Info size={12} />
                </span>
                <span>About</span>
                <span className="ml-auto w-2 h-2 rounded-full" style={{ background: 'rgb(var(--accent-rgb))' }} />
              </button>
            </aside>

            {/* RIGHT CONTENT PANE */}
            <main className="flex-1 min-w-0 flex flex-col">
              <header className="px-6 py-4 flex items-center justify-between shrink-0">
                <h2 className="text-[19px] font-bold tracking-tight text-white">{activeTitle}</h2>
                <span className="font-mono-num text-[10px] px-2.5 py-1 rounded-full bg-[rgba(var(--accent-rgb),0.14)] text-[rgb(var(--accent-ink-rgb))] border border-[rgba(var(--accent-rgb),0.3)]">
                  Open-Source · All Features Unlocked
                </span>
              </header>

              <div className="flex-1 overflow-y-auto kala-scroll px-6 pb-6 space-y-4">
                {/* APPEARANCE — Directly modeled after screenshot 3! */}
                {section === 'appearance' && (
                  <>
                    <div className="space-y-2">
                      <div className="text-[11px] font-medium text-[#9e94b4] px-1">Notch style (edge offset when Arch &amp; expanded)</div>
                      <div className="grid grid-cols-2 gap-2.5">
                        {/* Classic (menempel tepi layar) */}
                        <button
                          onClick={() => updateSettings({ notchAttach: 'classic' })}
                          className={`rounded-xl p-2.5 text-left border cursor-pointer transition ${
                            settings.notchAttach === 'classic'
                              ? 'border-[rgb(var(--accent-rgb))] bg-[#242030]'
                              : 'border-white/10 bg-[#24202e]/60 hover:border-white/20'
                          }`}
                        >
                          <div className="h-[58px] rounded-lg bg-[#2f3344] relative overflow-hidden mb-2 flex justify-center">
                            <div className="w-[96px] h-[22px] rounded-b-xl bg-[#1c1c1c] flex items-center justify-between px-2.5 text-[8px] text-white/80 font-mono-num">
                              <span className="w-2.5 h-2.5 rounded-full border-2 border-emerald-400" />
                              <span>10:08</span>
                            </div>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-[13px] font-semibold text-white">Classic</span>
                            {settings.notchAttach === 'classic' && (
                              <span className="w-4 h-4 rounded-full bg-[rgb(var(--accent-rgb))] flex items-center justify-center">
                                <Check size={10} className="text-[#140d21]" strokeWidth={3} />
                              </span>
                            )}
                          </div>
                          <div className="text-[10.5px] text-[#9e94b4]">Flush against the screen edge</div>
                        </button>

                        {/* Floating (melayang dari tepi layar) */}
                        <button
                          onClick={() => updateSettings({ notchAttach: 'floating' })}
                          className={`rounded-xl p-2.5 text-left border cursor-pointer transition ${
                            settings.notchAttach === 'floating'
                              ? 'border-[rgb(var(--accent-rgb))] bg-[#242030]'
                              : 'border-white/10 bg-[#24202e]/60 hover:border-white/20'
                          }`}
                        >
                          <div className="h-[58px] rounded-lg bg-[#2f3344] relative overflow-hidden mb-2 flex justify-center pt-2">
                            <div className="w-[92px] h-[20px] rounded-full bg-[#1c1c1c] flex items-center justify-between px-2.5 text-[8px] text-white/80 font-mono-num shadow">
                              <span className="w-2.5 h-2.5 rounded-full border-2 border-emerald-400" />
                              <span>10:08</span>
                            </div>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-[13px] font-semibold text-white">Floating</span>
                            {settings.notchAttach === 'floating' && (
                              <span className="w-4 h-4 rounded-full bg-[rgb(var(--accent-rgb))] flex items-center justify-center">
                                <Check size={10} className="text-[#140d21]" strokeWidth={3} />
                              </span>
                            )}
                          </div>
                          <div className="text-[10.5px] text-[#9e94b4]">Floats off the screen edge</div>
                        </button>
                      </div>

                      <Group>
                        <Row
                          title="Silhouette shape"
                          sub="Collapsed shape: Arch (single notch) or Split (3 floating capsules)"
                          right={
                            <div className="flex bg-white/[0.08] p-0.5 rounded-lg text-[11px]">
                              {(['arch', 'split'] as const).map((m) => (
                                <button
                                  key={m}
                                  onClick={() => updateSettings({ notchMode: m })}
                                  className={`px-3 py-0.5 rounded-md capitalize cursor-pointer ${
                                    settings.notchMode === m ? 'bg-white/20 text-white font-medium' : 'text-[#9e94b4]'
                                  }`}
                                >
                                  {m}
                                </button>
                              ))}
                            </div>
                          }
                        />
                        <Row
                          title="Glass"
                          sub="Frosted translucent glass — works for Arch and Split"
                          right={<Switch checked={settings.glassEnabled} onChange={(v) => updateSettings({ glassEnabled: v })} />}
                        />
                        <Row
                          title="Glass tint"
                          right={
                            <Stepper
                              display={`${settings.glassTint}%`}
                              onMinus={() => updateSettings({ glassTint: Math.max(40, settings.glassTint - 10) })}
                              onPlus={() => updateSettings({ glassTint: Math.min(98, settings.glassTint + 10) })}
                            />
                          }
                        />
                      </Group>
                    </div>

                    <Group title="Notch">
                      <Row
                        title="Open the notch"
                        right={
                          <div className="flex bg-white/[0.08] p-0.5 rounded-lg text-[11px]">
                            {(['hover', 'click'] as const).map((t) => (
                              <button
                                key={t}
                                onClick={() => updateSettings({ openTrigger: t })}
                                className={`px-3 py-0.5 rounded-md capitalize cursor-pointer ${
                                  settings.openTrigger === t ? 'bg-white/20 text-white font-medium' : 'text-[#9e94b4]'
                                }`}
                              >
                                {t}
                              </button>
                            ))}
                          </div>
                        }
                      />
                      <Row
                        title="Page icons"
                        sub="Show page icons when hovering the dot bar"
                        right={<Switch checked={settings.showPageIcons} onChange={(v) => updateSettings({ showPageIcons: v })} />}
                      />
                    </Group>

                    <Group title="Motion (lightweight & smooth)">
                      <Row
                        title="Animation speed"
                        right={
                          <div className="flex bg-white/[0.08] p-0.5 rounded-lg text-[11px]">
                            {(['normal', 'fast'] as const).map((sp) => (
                              <button
                                key={sp}
                                onClick={() => updateSettings({ animSpeed: sp })}
                                className={`px-3 py-0.5 rounded-md capitalize cursor-pointer ${
                                  settings.animSpeed === sp ? 'bg-white/20 text-white font-medium' : 'text-[#9e94b4]'
                                }`}
                              >
                                {sp}
                              </button>
                            ))}
                          </div>
                        }
                      />
                      <Row
                        title="Motion blur"
                        sub="Off by default for snappy performance on older PCs"
                        right={<Switch checked={settings.motionBlur} onChange={(v) => updateSettings({ motionBlur: v })} />}
                      />
                    </Group>

                    <Group title="Theme, Placement & Accent">
                      <div className="px-3.5 py-3 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <div className="text-[12.5px] font-medium text-[#f4f0fa]">Theme palette</div>
                            <div className="text-[11px] text-[#9e94b4] mt-0.5">
                              Curated presets from dark to light
                            </div>
                          </div>
                          <button
                            onClick={() => updateSettings({ notchTheme: settings.notchTheme === 'auto' ? 'dark' : 'auto' })}
                            className={`px-2.5 py-1 rounded-lg text-[10.5px] font-medium cursor-pointer border transition ${
                              settings.notchTheme === 'auto'
                                ? 'kala-accent-pill border-transparent'
                                : 'bg-white/[0.06] border-white/12 text-[#d9cff0] hover:bg-white/[0.12]'
                            }`}
                            title="Match Windows light/dark theme automatically"
                          >
                            Auto (OS)
                          </button>
                        </div>
                        <div className="grid grid-cols-4 gap-2">
                          {THEME_PRESETS.map((preset) => {
                            const active = settings.notchTheme !== 'auto' && settings.themeId === preset.id;
                            return (
                              <button
                                key={preset.id}
                                onClick={() =>
                                  updateSettings({
                                    themeId: preset.id as ThemeId,
                                    notchTheme: preset.mode,
                                  })
                                }
                                className={`rounded-xl p-1.5 text-left border cursor-pointer transition ${
                                  active
                                    ? 'border-[rgb(var(--accent-rgb))] ring-1 ring-[rgba(var(--accent-rgb),0.4)] bg-white/[0.08]'
                                    : 'border-white/12 hover:border-white/25 bg-white/[0.03]'
                                }`}
                                title={`${preset.label} (${preset.mode})`}
                              >
                                <div
                                  className="h-7 rounded-lg overflow-hidden flex border mb-1"
                                  style={{ background: preset.surface, borderColor: preset.line }}
                                >
                                  <div className="w-1/3 h-full" style={{ background: preset.sidebar }} />
                                  <div className="flex-1 flex items-center justify-center gap-1">
                                    <span
                                      className="w-2.5 h-2.5 rounded-full"
                                      style={{ background: preset.surfaceElev, border: `1px solid ${preset.line}` }}
                                    />
                                    <span
                                      className="w-2 h-2 rounded-full"
                                      style={{ background: preset.ink }}
                                    />
                                  </div>
                                </div>
                                <div className="flex items-center justify-between gap-1 px-0.5">
                                  <span className="text-[10.5px] font-medium text-[#f4f0fa] truncate">{preset.label}</span>
                                  {active && <Check size={10} style={{ color: 'rgb(var(--accent-ink-rgb))' }} strokeWidth={3} />}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      <Row
                        title="Notch position"
                        sub="Screen edge where Kala docks (Left/Right auto-rotate vertical)"
                        right={
                          <div className="flex bg-white/[0.08] p-0.5 rounded-lg text-[11px]">
                            {([
                              ['top', 'Top'],
                              ['left', 'Left'],
                              ['right', 'Right'],
                              ['bottom', 'Bottom'],
                            ] as Array<[NotchPosition, string]>).map(([id, label]) => (
                              <button
                                key={id}
                                onClick={() => updateSettings({ notchPosition: id })}
                                className={`px-2.5 py-0.5 rounded-md cursor-pointer ${
                                  settings.notchPosition === id ? 'bg-white/20 text-white font-medium' : 'text-[#9e94b4]'
                                }`}
                              >
                                {label}
                              </button>
                            ))}
                          </div>
                        }
                      />
                      <Row
                        title="Accent color"
                        sub="Neutral surface — accent highlights active controls"
                        right={
                          <div className="flex gap-1.5 items-center">
                            {ACCENT_PRESETS.map((preset) => (
                              <button
                                key={preset.id}
                                onClick={() => updateSettings({ accentMode: preset.id })}
                                title={preset.label}
                                className={`w-5 h-5 rounded-full border cursor-pointer transition ${
                                  settings.accentMode === preset.id ? 'scale-115 border-white' : 'border-white/25 opacity-75 hover:opacity-100'
                                }`}
                                style={{ background: preset.hex }}
                              />
                            ))}
                            <button
                              key="dynamic"
                              onClick={() => updateSettings({ accentMode: 'dynamic' as AccentMode })}
                              title="Dynamic (matches album cover)"
                              className={`w-5 h-5 rounded-full border cursor-pointer transition ${
                                settings.accentMode === 'dynamic' ? 'scale-115 border-white' : 'border-white/25 opacity-75 hover:opacity-100'
                              }`}
                              style={{ background: 'conic-gradient(#7dd3fc, #6ee7b7, #fbbf24, #fb7185, #b388ff, #7dd3fc)' }}
                            />
                          </div>
                        }
                      />
                      <Row
                        title="Preview wallpaper"
                        right={
                          <div className="flex gap-1">
                            {(['dusk', 'midnight', 'mist', 'paper', 'ink'] as WallpaperPreset[]).map((w) => (
                              <button
                                key={w}
                                onClick={() => updateSettings({ wallpaper: w })}
                                className={`px-2 py-0.5 rounded-md text-[10px] capitalize cursor-pointer ${
                                  settings.wallpaper === w ? 'bg-white/20 text-white' : 'text-[#9e94b4] hover:bg-white/10'
                                }`}
                              >
                                {w === 'ink' ? 'oled' : w}
                              </button>
                            ))}
                          </div>
                        }
                      />
                    </Group>
                  </>
                )}

                {/* WIDGETS — Directly modeled after screenshot 2! */}
                {section === 'widgets' && (
                  <>
                    <Group title="Widgets page">
                      <Row
                        title="Show Widgets page"
                        sub="Two live widgets side-by-side in the compact notch"
                        right={<Switch checked={settings.showWidgetsPage} onChange={(v) => updateSettings({ showWidgetsPage: v })} />}
                      />
                    </Group>

                    <div className="space-y-2">
                      <div className="text-[11px] font-medium text-[#9e94b4] px-1">Choose widgets</div>
                      <div className="rounded-xl kala-settings-group p-3 space-y-3">
                        <div className="flex gap-1.5">
                          {(['left', 'right'] as const).map((slot) => (
                            <button
                              key={slot}
                              onClick={() => setWidgetTarget(slot)}
                              className={`px-3.5 py-1 rounded-full text-[11.5px] font-medium capitalize cursor-pointer transition ${
                                widgetTarget === slot ? 'bg-[rgb(var(--accent-rgb))] text-[#140d21]' : 'bg-white/10 text-[#c9c0dc]'
                              }`}
                            >
                              {slot === 'left' ? 'Left' : 'Right'}
                            </button>
                          ))}
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                          {WIDGET_SLOTS.map((w) => {
                            const isL = settings.widgetLeft === w.id;
                            const isR = settings.widgetRight === w.id;
                            const active = (widgetTarget === 'left' && isL) || (widgetTarget === 'right' && isR);
                            return (
                              <button
                                key={w.id}
                                onClick={() => assignWidgetSlot(w.id)}
                                className={`relative text-left group cursor-pointer`}
                              >
                                <div
                                  className={`h-[76px] rounded-xl relative overflow-hidden border transition ${
                                    active
                                      ? 'border-[rgb(var(--accent-rgb))] ring-1 ring-[rgba(var(--accent-rgb),0.5)]'
                                      : 'border-white/10 group-hover:border-white/25'
                                  }`}
                                >
                                  <MiniWidgetCard id={w.id} compact />
                                </div>
                                {(isL || isR) && (
                                  <span className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-[rgb(var(--accent-rgb))] text-[#140d21] font-mono-num text-[9px] font-bold flex items-center justify-center ring-2 ring-[#24202e] z-10">
                                    {isL ? 'L' : 'R'}
                                  </span>
                                )}
                                <div className="text-[10.5px] text-[#c9c0dc] mt-1 px-0.5">{w.label}</div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    <Group title="Options">
                      <Row
                        title="World clock, first city"
                        right={
                          <Stepper
                            display={CITY_PRESETS[cityIdx(settings.worldClockCity1)]?.name}
                            onMinus={() => stepCity('worldClockCity1', -1)}
                            onPlus={() => stepCity('worldClockCity1', 1)}
                          />
                        }
                      />
                      <Row
                        title="World clock, second city"
                        right={
                          <Stepper
                            display={CITY_PRESETS[cityIdx(settings.worldClockCity2)]?.name}
                            onMinus={() => stepCity('worldClockCity2', -1)}
                            onPlus={() => stepCity('worldClockCity2', 1)}
                          />
                        }
                      />
                      <Row
                        title="Countdown target"
                        right={
                          <input
                            value={settings.countdownLabel}
                            onChange={(e) => updateSettings({ countdownLabel: e.target.value })}
                            className="bg-white/10 rounded-lg px-2.5 py-1 text-[11.5px] text-white text-right outline-none w-[120px]"
                          />
                        }
                      />
                    </Group>
                  </>
                )}

                {/* ASK KALA AI — Directly modeled after screenshot 1! */}
                {section === 'ai' && (
                  <>
                    <Group title="AI">
                      <Row
                        title="Provider"
                        right={
                          <select
                            value={settings.ai.provider}
                            onChange={(e) => {
                              const p = e.target.value as AIProviderId;
                              setAiTestMsg(null);
                              setLiveModels([]);
                              updateAISettings({
                                provider: p,
                                model: settings.aiModels?.[p] || PROVIDER_DEFAULTS[p].model,
                                baseUrl:
                                  p === 'gemini'
                                    ? ''
                                    : settings.aiBaseUrls?.[p] ?? PROVIDER_DEFAULTS[p].baseUrl,
                              });
                            }}
                            className="bg-white/10 rounded-lg px-2.5 py-1 text-[12px] text-white outline-none"
                          >
                            {(Object.keys(PROVIDER_DEFAULTS) as AIProviderId[]).map((id) => (
                              <option key={id} value={id} className="bg-[#181326]">
                                {PROVIDER_DEFAULTS[id].label}
                              </option>
                            ))}
                          </select>
                        }
                      />
                      {settings.ai.provider !== 'ollama' && (
                        <Row
                          title="API key"
                          sub={settings.ai.apiKey ? 'Stored locally (Windows DPAPI encrypted)' : 'Not set — BYOK free tier supported'}
                          right={
                            <div className="flex items-center gap-1.5">
                              <button
                                onClick={() => void handleTestAi()}
                                disabled={testingAi}
                                className="px-2.5 py-1.5 rounded-lg text-[11px] font-medium bg-white/10 hover:bg-white/20 text-[#f4f0fa] cursor-pointer transition flex items-center gap-1 disabled:opacity-50"
                              >
                                {testingAi ? <Loader2 size={11} className="animate-spin" /> : null}
                                Test
                              </button>
                              <button
                                onClick={() => void handlePasteKey()}
                                className="px-3 py-1.5 rounded-lg text-[11.5px] font-semibold kala-accent-pill cursor-pointer transition hover:brightness-110"
                              >
                                Paste key
                              </button>
                            </div>
                          }
                        />
                      )}
                      {settings.ai.provider !== 'ollama' && (
                        <div className="px-3.5 py-2.5 space-y-2">
                          <div className="relative flex items-center">
                            <input
                              type={showKey ? 'text' : 'password'}
                              value={settings.ai.apiKey}
                              onChange={(e) => {
                                setAiTestMsg(null);
                                updateAISettings({ apiKey: e.target.value });
                              }}
                              placeholder="Paste API key manually here..."
                              className="w-full bg-white/[0.06] border border-white/10 rounded-lg pl-3 pr-9 py-1.5 text-[11.5px] font-mono-num text-[#f4f0fa] outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => setShowKey(!showKey)}
                              className="absolute right-2 p-1 text-[#9e94b4] hover:text-[#f4f0fa] cursor-pointer"
                              title={showKey ? 'Hide key' : 'Show key'}
                            >
                              {showKey ? <EyeOff size={13} /> : <Eye size={13} />}
                            </button>
                          </div>
                          {aiTestMsg && (
                            <div
                              className="text-[11px] rounded-lg px-2.5 py-1.5 border"
                              style={
                                aiTestMsg.ok
                                  ? { background: 'rgba(16,185,129,0.14)', borderColor: 'rgba(16,185,129,0.35)', color: '#10b981' }
                                  : { background: 'rgba(239,68,68,0.14)', borderColor: 'rgba(239,68,68,0.35)', color: '#ef4444' }
                              }
                            >
                              {aiTestMsg.text}
                            </div>
                          )}
                        </div>
                      )}
                      {settings.ai.provider === 'ollama' && (
                        <div className="px-3.5 py-2.5 flex flex-col gap-2">
                          <button
                            onClick={() => void handleTestAi()}
                            disabled={testingAi}
                            className="self-start px-3 py-1 rounded-lg text-[11px] font-semibold kala-accent-pill cursor-pointer flex items-center gap-1.5"
                          >
                            {testingAi ? <Loader2 size={11} className="animate-spin" /> : null}
                            Test Ollama connection
                          </button>
                          {aiTestMsg && (
                            <div
                              className="text-[11px] rounded-lg px-2.5 py-1.5 border"
                              style={
                                aiTestMsg.ok
                                  ? { background: 'rgba(16,185,129,0.14)', borderColor: 'rgba(16,185,129,0.35)', color: '#10b981' }
                                  : { background: 'rgba(239,68,68,0.14)', borderColor: 'rgba(239,68,68,0.35)', color: '#ef4444' }
                              }
                            >
                              {aiTestMsg.text}
                            </div>
                          )}
                        </div>
                      )}
                      {settings.ai.provider === 'cloudflare' && (
                        <Row
                          title="Account ID"
                          sub="Copy from Cloudflare Dashboard → Workers & Pages → top right"
                          right={
                            <input
                              value={cfAccountId}
                              onChange={(e) => {
                                const id = e.target.value.trim();
                                setAiTestMsg(null);
                                updateAISettings({
                                  baseUrl: `https://api.cloudflare.com/client/v4/accounts/${id || 'ACCOUNT_ID'}/ai/v1`,
                                });
                              }}
                              placeholder="32-hex Account ID..."
                              className="bg-white/[0.08] rounded-lg px-2.5 py-1 text-[11px] font-mono-num text-white text-right outline-none w-[210px]"
                            />
                          }
                        />
                      )}
                      <Row
                        title="Model"
                        sub={PROVIDER_DEFAULTS[settings.ai.provider]?.hint}
                        right={
                          <div className="flex items-center gap-1.5">
                            <input
                              value={settings.ai.model}
                              onChange={(e) => {
                                setAiTestMsg(null);
                                updateAISettings({ model: e.target.value });
                              }}
                              list="kala-ai-models"
                              className="bg-white/[0.08] rounded-lg px-2.5 py-1 text-[11.5px] font-mono-num text-[#f4f0fa] text-right outline-none w-[195px]"
                            />
                            {settings.ai.provider !== 'anthropic' && (
                              <button
                                onClick={() => void handleLoadModels()}
                                disabled={loadingModels}
                                className="px-2 py-1 rounded-lg text-[10.5px] font-medium bg-white/10 hover:bg-white/20 text-[#f4f0fa] cursor-pointer transition flex items-center gap-1 shrink-0 disabled:opacity-50"
                                title="Fetch active model list from provider"
                              >
                                {loadingModels ? <Loader2 size={10} className="animate-spin" /> : null}
                                Fetch models
                              </button>
                            )}
                          </div>
                        }
                      />
                      <datalist id="kala-ai-models">
                        {modelOptions.map((m) => (
                          <option key={m} value={m} />
                        ))}
                      </datalist>
                      {settings.ai.provider !== 'gemini' && (
                        <Row
                          title="Base URL"
                          right={
                            <input
                              value={settings.ai.baseUrl}
                              onChange={(e) => updateAISettings({ baseUrl: e.target.value })}
                              className="bg-white/[0.08] rounded-lg px-2.5 py-1 text-[11px] font-mono-num text-white text-right outline-none w-[210px]"
                            />
                          }
                        />
                      )}
                    </Group>

                    <Group title="Ask">
                      <Row
                        title="Shortcut"
                        sub="Open Ask Kala anywhere"
                        right={<Keycap keys={['Ctrl', 'Alt', 'Space']} />}
                      />
                      <Row
                        title="Selected text"
                        sub="Highlight text to answer, polish, or translate"
                        right={<Keycap keys={['Ctrl', 'Alt', 'S']} />}
                      />
                      <Row
                        title="Privacy"
                        sub="Text is sent directly to your chosen provider (or 100% offline via Ollama)."
                        right={null}
                      />
                    </Group>
                  </>
                )}

                {section === 'general' && (
                  <>
                    <Group title="Startup">
                      <Row
                        title="Launch at Windows startup"
                        sub={
                          autostartBusy
                            ? 'Updating Windows startup entry…'
                            : 'Runs automatically in the system tray when you sign in (no Administrator required)'
                        }
                        right={
                          <Switch
                            checked={autostartOn}
                            onChange={(v) => void handleToggleAutostart(v)}
                          />
                        }
                      />
                    </Group>
                    <Group title="Data & Backup">
                      <Row
                        title="Export backup JSON"
                        sub="Save notes, tasks, clipboard, and settings (excluding API keys)"
                        right={
                          <button onClick={handleExport} className="kala-btn px-3 py-1 rounded-lg text-[11.5px] flex items-center gap-1.5 cursor-pointer">
                            <Download size={12} /> Export
                          </button>
                        }
                      />
                      <Row
                        title="Import backup JSON"
                        right={
                          <>
                            <button onClick={() => importRef.current?.click()} className="kala-btn px-3 py-1 rounded-lg text-[11.5px] flex items-center gap-1.5 cursor-pointer">
                              <Upload size={12} /> Import
                            </button>
                            <input ref={importRef} type="file" accept="application/json" className="hidden" onChange={(e) => void handleImport(e.target.files?.[0])} />
                          </>
                        }
                      />
                    </Group>
                  </>
                )}

                {section === 'display' && (
                  <Group title="Monitor">
                    <Row
                      title="Target display"
                      sub="Target monitor in Tauri v2 desktop mode"
                      right={
                        <select
                          value={settings.selectedDisplay}
                          onChange={(e) => updateSettings({ selectedDisplay: e.target.value })}
                          className="bg-white/10 rounded-lg px-2.5 py-1 text-[11.5px] text-white outline-none"
                        >
                          <option className="bg-[#181326]">Display 1 — 2560×1440 (Primary)</option>
                          <option className="bg-[#181326]">Display 2 — 1920×1080 (Secondary)</option>
                        </select>
                      }
                    />
                    <Row
                      title="Auto-hide on fullscreen"
                      sub="Hide notch during fullscreen games or videos"
                      right={<Switch checked={settings.autoHideFullscreen} onChange={(v) => updateSettings({ autoHideFullscreen: v })} />}
                    />
                  </Group>
                )}

                {section === 'pages' && (
                  <>
                    <Group title="Compact notch pages">
                      {COMPACT_PAGE_LIST.map((p) => (
                        <Row
                          key={p.id}
                          title={p.label}
                          right={
                            <Switch
                              checked={settings.enabledPages.includes(p.id)}
                              onChange={() => toggleCompactPage(p.id)}
                            />
                          }
                        />
                      ))}
                    </Group>
                    <Group title="Full view tab order">
                      {settings.widgetOrder.map((id, idx) => (
                        <Row
                          key={id}
                          title={getManifest(id).label}
                          right={
                            <div className="flex gap-1">
                              <button onClick={() => moveWidget(idx, -1)} disabled={idx === 0} className="p-1 rounded hover:bg-white/10 disabled:opacity-25 cursor-pointer">
                                <ArrowUp size={12} />
                              </button>
                              <button onClick={() => moveWidget(idx, 1)} disabled={idx === settings.widgetOrder.length - 1} className="p-1 rounded hover:bg-white/10 disabled:opacity-25 cursor-pointer">
                                <ArrowDown size={12} />
                              </button>
                            </div>
                          }
                        />
                      ))}
                    </Group>
                  </>
                )}

                {section === 'music' && (
                  <Group title="Music and lyrics">
                    <Row
                      title="Floating lyrics"
                      sub="Show draggable floating lyrics pill on your desktop"
                      right={<Switch checked={floatingLyricsOpen} onChange={setFloatingLyricsOpen} />}
                    />
                    <Row title="Lyrics source" sub="Auto-fetches synced lyrics from LRCLIB" right={<span className="text-[11.5px] text-[#9e94b4]">LRCLIB</span>} />
                  </Group>
                )}

                {section === 'todo' && (
                  <Group title="To-do">
                    <Row title="Natural language input" sub='Example: "Meeting tomorrow at 10am !high"' right={<span className="text-[11px] text-[#b388ff]">Active</span>} />
                    <Row title="Monthly calendar" sub="Available in Full view (⤢)" right={<span className="text-[11px] text-[#9e94b4]">GCal + ICS</span>} />
                  </Group>
                )}

                {section === 'notes' && (
                  <Group title="Notes">
                    <Row title="Shortcut Notes" right={<Keycap keys={['Ctrl', 'Alt', 'N']} />} />
                    <Row title="Storage limit" sub="Stored locally with no note limit" right={<span className="text-[11.5px] text-[#cbb2ff]">Unlimited</span>} />
                  </Group>
                )}

                {section === 'pomodoro' && (
                  <Group title="Pomodoro">
                    <Row
                      title="Focus duration"
                      right={
                        <Stepper
                          display={`${settings.pomodoroFocusMin}m`}
                          onMinus={() => updateSettings({ pomodoroFocusMin: Math.max(5, settings.pomodoroFocusMin - 5) })}
                          onPlus={() => updateSettings({ pomodoroFocusMin: Math.min(90, settings.pomodoroFocusMin + 5) })}
                        />
                      }
                    />
                    <Row
                      title="Break duration"
                      right={
                        <Stepper
                          display={`${settings.pomodoroBreakMin}m`}
                          onMinus={() => updateSettings({ pomodoroBreakMin: Math.max(1, settings.pomodoroBreakMin - 1) })}
                          onPlus={() => updateSettings({ pomodoroBreakMin: Math.min(30, settings.pomodoroBreakMin + 1) })}
                        />
                      }
                    />
                  </Group>
                )}

                {section === 'water' && (
                  <Group title="Water">
                    <Row
                      title="Daily goal"
                      right={
                        <Stepper
                          display={`${settings.waterGoalGlasses} glasses`}
                          onMinus={() => updateSettings({ waterGoalGlasses: Math.max(2, settings.waterGoalGlasses - 1), waterGoalMl: Math.max(2, settings.waterGoalGlasses - 1) * 250 })}
                          onPlus={() => updateSettings({ waterGoalGlasses: Math.min(20, settings.waterGoalGlasses + 1), waterGoalMl: Math.min(20, settings.waterGoalGlasses + 1) * 250 })}
                        />
                      }
                    />
                  </Group>
                )}

                {section === 'prayer' && (
                  <Group title="Prayer times">
                    <Row
                      title="City"
                      sub="Calculated offline astronomically (+2m safety margin)"
                      right={
                        <select
                          value={settings.prayerCityId}
                          onChange={(e) => updateSettings({ prayerCityId: e.target.value })}
                          className="bg-white/10 rounded-lg px-2.5 py-1 text-[12px] text-white outline-none"
                        >
                          {CITY_PRESETS.map((c) => (
                            <option key={c.id} value={c.id} className="bg-[#181326]">
                              {c.name}, {c.country}
                            </option>
                          ))}
                        </select>
                      }
                    />
                  </Group>
                )}

                {section === 'shelf' && (
                  <Group title="Shelf & Clipboard">
                    <Row
                      title="Auto-cleanup shelf"
                      sub="Clear unpinned items after set days"
                      right={
                        <Stepper
                          display={`${settings.shelfAutoCleanupDays} days`}
                          onMinus={() => updateSettings({ shelfAutoCleanupDays: Math.max(1, settings.shelfAutoCleanupDays - 1) })}
                          onPlus={() => updateSettings({ shelfAutoCleanupDays: Math.min(60, settings.shelfAutoCleanupDays + 1) })}
                        />
                      }
                    />
                    <Row
                      title="Skip sensitive clipboard"
                      sub="Automatically ignore passwords & API keys when copying"
                      right={<Switch checked={settings.skipSensitiveClipboard} onChange={(v) => updateSettings({ skipSensitiveClipboard: v })} />}
                    />
                  </Group>
                )}

                {section === 'hud' && (
                  <Group title="HUD & popups">
                    <Row
                      title="Show OSD popups"
                      sub="Show OSD pills for volume, brightness, mic, and alerts"
                      right={<Switch checked={settings.hudEnabled} onChange={(v) => updateSettings({ hudEnabled: v })} />}
                    />
                  </Group>
                )}

                {section === 'about' && (
                  <Group>
                    <Row title="Kala" sub="Open-source living notch for Windows 10/11 — local-first, no paywall." right={<span className="font-mono-num text-[11px] text-[#cbb2ff]">v0.2.18</span>} />
                    <Row title="Runtime" sub="Tauri v2 (Rust + Win32/WinRT)" right={<span className="text-[11px] text-[#9e94b4]">{isTauriRuntime() ? 'Tauri v2 Native' : 'Web Preview'}</span>} />
                  </Group>
                )}
              </div>
            </main>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
