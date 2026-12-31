import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRightLeft,
  Calculator,
  CheckCircle2,
  Clipboard,
  Copy,
  ImagePlus,
  Languages,
  Loader2,
  Lock,
  MicOff,
  ScanText,
  StickyNote,
  VolumeX,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ClipboardEvent } from 'react';
import { kalaBridge } from '../core/bridge';
import { evaluateSmartInput, parseNaturalTask } from '../core/parser';
import { compressImageToDataUrl, runAICompletion } from '../core/services';
import { useKalaStore } from '../core/store';
import { KalaMark } from './motion/KalaMotion';

type PaletteTab = 'smart' | 'translate' | 'selected';
const LANGS = ['English', 'Indonesian', 'Japanese', 'Korean', 'Mandarin', 'Spanish', 'Arabic'];

export function CommandPalette() {
  const open = useKalaStore((s) => s.commandOpen);
  const initialText = useKalaStore((s) => s.commandInitialText);
  const closeCommand = useKalaStore((s) => s.closeCommand);
  const settings = useKalaStore((s) => s.settings);
  const fxRates = useKalaStore((s) => s.fxRates);
  const notes = useKalaStore((s) => s.notes);
  const clipboard = useKalaStore((s) => s.clipboard);
  const addTask = useKalaStore((s) => s.addTask);
  const openModule = useKalaStore((s) => s.openModule);
  const setScreenToolsOpen = useKalaStore((s) => s.setScreenToolsOpen);
  const toggleMicMute = useKalaStore((s) => s.toggleMicMute);
  const setMasterVolume = useKalaStore((s) => s.setMasterVolume);
  const showHud = useKalaStore((s) => s.showHud);
  const setSettingsOpen = useKalaStore((s) => s.setSettingsOpen);

  const [tab, setTab] = useState<PaletteTab>('smart');
  const [query, setQuery] = useState('');
  const [pendingImage, setPendingImage] = useState<string | null>(null);
  const [lastPrompt, setLastPrompt] = useState('');
  const [aiReply, setAiReply] = useState<{ text: string; mode: 'live' | 'demo'; model?: string } | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const [trSource, setTrSource] = useState('');
  const [trTarget, setTrTarget] = useState(settings.translateTargetLang || 'English');
  const [trResult, setTrResult] = useState('');
  const [selectedSample, setSelectedSample] = useState(
    'Hi team, I wanted to confirm our meeting tomorrow at 10 AM to review the new Kala design.',
  );

  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      if (initialText === '__selected__') {
        setTab('selected');
        setQuery('');
      } else {
        setTab('smart');
        setQuery(initialText);
      }
      setAiReply(null);
      setPendingImage(null);
      setLastPrompt('');
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open, initialText]);

  const smartEval = useMemo(() => evaluateSmartInput(query, fxRates ?? undefined), [query, fxRates]);

  const matchedNotes = useMemo(
    () =>
      query.trim()
        ? notes.filter((n) => n.title.toLowerCase().includes(query.toLowerCase())).slice(0, 2)
        : notes.slice(0, 2),
    [query, notes],
  );
  const matchedClips = useMemo(
    () =>
      query.trim()
        ? clipboard.filter((c) => c.text.toLowerCase().includes(query.toLowerCase())).slice(0, 2)
        : [],
    [query, clipboard],
  );

  const attachBlob = async (blob: Blob) => {
    try {
      setPendingImage(await compressImageToDataUrl(blob));
    } catch {
      showHud({ kind: 'info', label: 'Failed to load image' });
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const imgItem = Array.from(e.clipboardData.items).find((it) => it.type.startsWith('image/'));
    if (imgItem) {
      const f = imgItem.getAsFile();
      if (f) {
        e.preventDefault();
        void attachBlob(f);
      }
    }
  };

  const handleAskAI = async (customPrompt?: string) => {
    const attached = customPrompt ? null : pendingImage;
    const raw = (customPrompt ?? query).trim();
    if (!raw && !attached) return;
    const prompt = raw || 'Describe this image briefly.';
    if (!customPrompt) {
      setQuery('');
      setPendingImage(null);
    }
    setLastPrompt(prompt);
    setAiBusy(true);
    const res = await runAICompletion(settings.ai, prompt, { imageDataUrl: attached });
    setAiBusy(false);
    setAiReply({ text: res.text, mode: res.mode, model: res.resolvedModel });
  };

  const handleTranslate = async () => {
    if (!trSource.trim()) return;
    setAiBusy(true);
    const res = await runAICompletion(
      settings.ai,
      `Translate the following text naturally into ${trTarget}. Return only the translation:\n\n${trSource}`,
    );
    setAiBusy(false);
    setTrResult(res.text);
  };

  const handleAddAsTask = () => {
    if (!query.trim()) return;
    const parsed = parseNaturalTask(query);
    addTask(parsed);
    showHud({ kind: 'info', label: `Task added: ${parsed.title}`, sub: `${parsed.dueDate}${parsed.dueTime ? ` · ${parsed.dueTime}` : ''}` });
    closeCommand();
  };

  const runSelectedAction = async (mode: 'summarize' | 'grammar' | 'reply' | 'translate' | 'task') => {
    if (!selectedSample.trim()) return;
    if (mode === 'task') {
      const parsed = parseNaturalTask(selectedSample);
      addTask(parsed);
      showHud({ kind: 'info', label: 'Converted text to task', sub: parsed.title });
      closeCommand();
      return;
    }
    const map = {
      summarize: `Summarize this text in 2 concise bullets:\n\n${selectedSample}`,
      grammar: `Fix spelling and grammar in this text:\n\n${selectedSample}`,
      reply: `Draft a short, polite reply to this message:\n\n${selectedSample}`,
      translate: `Translate this text into ${trTarget}:\n\n${selectedSample}`,
    };
    await handleAskAI(map[mode]);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-start justify-center pt-[14vh] px-4"
          onClick={closeCommand}
        >
          <motion.div
            initial={{ opacity: 0, y: -18, scale: 0.96, clipPath: 'inset(0 0 20% 0)' }}
            animate={{ opacity: 1, y: 0, scale: 1, clipPath: 'inset(0 0 0% 0)' }}
            exit={{ opacity: 0, y: -12, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 430, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[660px] kala-chassis kala-notch-adaptive rounded-2xl overflow-hidden border border-[#f4f0fa]/16"
          >
            {/* Tab strip */}
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-white/10 bg-black/15">
              <div className="flex items-center gap-3">
                {[
                  { id: 'smart' as const, label: 'Smart Bar' },
                  { id: 'translate' as const, label: 'Translate', icon: Languages },
                  { id: 'selected' as const, label: 'Selected Text' },
                ].map((t) => (
                  <button
                    key={t.id}
                    onClick={() => {
                      setTab(t.id);
                      setAiReply(null);
                    }}
                    className={`font-mono-num text-[10px] uppercase tracking-wider flex items-center gap-1.5 cursor-pointer transition ${
                      tab === t.id
                        ? 'text-[#f4f0fa] underline decoration-[rgb(var(--accent-rgb))] underline-offset-[10px] decoration-2'
                        : 'text-[#9e94b4] hover:text-[#f4f0fa]'
                    }`}
                  >
                    {t.id === 'smart' && <KalaMark size={13} />}
                    {t.label}
                  </button>
                ))}
              </div>
              <button onClick={closeCommand} className="p-1 rounded hover:bg-[#f4f0fa]/10 text-[#9e94b4] cursor-pointer">
                <X size={15} />
              </button>
            </div>

            {tab === 'smart' && (
              <div className="p-4 space-y-3">
                <div className="flex items-center gap-2 kala-well rounded-xl px-3 py-2">
                  <KalaMark size={17} className="shrink-0" />
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="p-1 rounded-lg text-[#9e94b4] hover:text-[#f4f0fa] hover:bg-white/10 shrink-0 cursor-pointer transition"
                    title="Attach image (or Ctrl+V)"
                  >
                    <ImagePlus size={15} />
                  </button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (f) void attachBlob(f);
                    }}
                  />
                  <input
                    ref={inputRef}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onPaste={handlePaste}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !smartEval) void handleAskAI();
                    }}
                    placeholder={pendingImage ? 'Ask about this image...' : 'Try "100 usd to idr", paste an image, or ask Kala...'}
                    className="flex-1 bg-transparent text-[13.5px] text-[#f4f0fa] placeholder:text-[#6d6382] outline-none"
                  />
                  <button
                    onClick={() => void handleAskAI()}
                    disabled={aiBusy || (!query.trim() && !pendingImage)}
                    className="kala-accent-pill px-3 py-1 rounded-lg font-mono-num text-[10px] uppercase flex items-center gap-1 shrink-0 disabled:opacity-40 cursor-pointer"
                  >
                    {aiBusy ? <Loader2 size={12} className="animate-spin" /> : 'Ask'}
                  </button>
                </div>

                {pendingImage && (
                  <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-white/[0.06] border border-white/10 w-fit">
                    <img src={pendingImage} alt="Preview" className="w-8 h-8 rounded-md object-cover" />
                    <span className="text-[11px] text-[#d9cff0]">Image ready to send</span>
                    <button
                      onClick={() => setPendingImage(null)}
                      className="p-0.5 rounded hover:bg-white/15 text-[#9e94b4] hover:text-white cursor-pointer"
                    >
                      <X size={12} />
                    </button>
                  </div>
                )}

                {smartEval && (
                  <div className="kala-well rounded-xl p-3.5 flex items-center justify-between gap-3 border-[rgba(var(--accent-rgb),0.45)]">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 text-[#140d21]"
                        style={{ background: 'rgb(var(--accent-rgb))' }}
                      >
                        {smartEval.kind === 'currency' ? <ArrowRightLeft size={16} /> : <Calculator size={16} />}
                      </div>
                      <div className="min-w-0">
                        <div className="font-mono-num text-[24px] font-semibold text-[#f4f0fa] leading-tight truncate">
                          {smartEval.output}
                        </div>
                        <div className="font-mono-num text-[10px] text-[#9e94b4] uppercase">{smartEval.detail}</div>
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        void kalaBridge.copyText(smartEval.output);
                        showHud({ kind: 'info', label: 'Result copied', sub: smartEval.output });
                      }}
                      className="kala-btn px-3 py-1.5 rounded-lg font-mono-num text-[10px] uppercase flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      <Copy size={12} /> Copy
                    </button>
                  </div>
                )}

                {aiReply && (
                  <div className="kala-well rounded-xl p-3.5 space-y-2">
                    {aiReply.text === '__NO_AI_KEY__' ? (
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-[12px] text-[#cfc4e3]">AI not connected yet. Pick a provider or local Ollama.</span>
                        <button
                          onClick={() => {
                            closeCommand();
                            setSettingsOpen(true, 'ai');
                          }}
                          className="kala-accent-pill px-3 py-1 rounded-full text-[11px] cursor-pointer shrink-0"
                        >
                          Connect AI
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center justify-between font-mono-num text-[9.5px] text-[#9e94b4] uppercase">
                          <span>Kala · {aiReply.model || settings.ai.provider}</span>
                          <button
                            onClick={() => {
                              void kalaBridge.copyText(aiReply.text);
                              showHud({ kind: 'info', label: 'Response copied' });
                            }}
                            className="hover:text-[#f4f0fa] flex items-center gap-1 cursor-pointer"
                          >
                            <Copy size={11} /> Copy
                          </button>
                        </div>
                        {lastPrompt && (
                          <div className="text-[11px] text-[#9e94b4] border-l-2 border-[rgb(var(--accent-rgb))] pl-2 truncate">
                            {lastPrompt}
                          </div>
                        )}
                        <div className="text-[12.5px] leading-relaxed text-[#e2d8f2] whitespace-pre-wrap max-h-[160px] overflow-y-auto kala-scroll">
                          {aiReply.text}
                        </div>
                      </>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {query.trim() && (
                    <button
                      onClick={handleAddAsTask}
                      className="kala-btn rounded-lg px-2.5 py-2 text-[11px] flex items-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 size={13} className="text-[#cbb2ff]" /> Add Task
                    </button>
                  )}
                  <button
                    onClick={() => {
                      closeCommand();
                      setScreenToolsOpen(true);
                    }}
                    className="kala-btn rounded-lg px-2.5 py-2 text-[11px] flex items-center gap-1.5 cursor-pointer"
                  >
                    <ScanText size={13} style={{ color: 'rgb(var(--accent-rgb))' }} /> OCR / Color
                  </button>
                  <button
                    onClick={() => {
                      toggleMicMute();
                      closeCommand();
                    }}
                    className="kala-btn rounded-lg px-2.5 py-2 text-[11px] flex items-center gap-1.5 cursor-pointer"
                  >
                    <MicOff size={13} className="text-[#cbb2ff]" /> Toggle Mic
                  </button>
                  <button
                    onClick={() => {
                      setMasterVolume(0);
                      closeCommand();
                    }}
                    className="kala-btn rounded-lg px-2.5 py-2 text-[11px] flex items-center gap-1.5 cursor-pointer"
                  >
                    <VolumeX size={13} className="text-[#cbb2ff]" /> Mute PC
                  </button>
                  <button
                    onClick={() => {
                      showHud({ kind: 'info', label: kalaBridge.getSystemActionLabel('Lock Screen') });
                      closeCommand();
                    }}
                    className="kala-btn rounded-lg px-2.5 py-2 text-[11px] flex items-center gap-1.5 cursor-pointer"
                  >
                    <Lock size={13} className="text-[#9e94b4]" /> Lock PC
                  </button>
                </div>

                {(matchedNotes.length > 0 || matchedClips.length > 0) && (
                  <div className="divide-y divide-[#f4f0fa]/8 pt-1 border-t border-[#f4f0fa]/10">
                    {matchedNotes.map((n) => (
                      <button
                        key={n.id}
                        onClick={() => {
                          openModule('notes');
                          closeCommand();
                        }}
                        className="w-full flex items-center gap-2.5 py-2 px-1 hover:bg-[#f4f0fa]/[0.05] text-left text-[12px] text-[#e2d8f2] cursor-pointer"
                      >
                        <StickyNote size={12} className="text-[#cbb2ff] shrink-0" />
                        <span className="truncate">{n.title}</span>
                        <span className="ml-auto font-mono-num text-[9px] text-[#9e94b4] uppercase">Note</span>
                      </button>
                    ))}
                    {matchedClips.map((c) => (
                      <button
                        key={c.id}
                        onClick={() => {
                          void kalaBridge.copyText(c.text);
                          showHud({ kind: 'info', label: 'Clipboard copied' });
                          closeCommand();
                        }}
                        className="w-full flex items-center gap-2.5 py-2 px-1 hover:bg-[#f4f0fa]/[0.05] text-left text-[12px] text-[#e2d8f2] cursor-pointer"
                      >
                        <Clipboard size={12} style={{ color: 'rgb(var(--accent-rgb))' }} className="shrink-0" />
                        <span className="truncate">{c.text}</span>
                        <span className="ml-auto font-mono-num text-[9px] text-[#9e94b4] uppercase">Clip</span>
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex items-center justify-between font-mono-num text-[9px] text-[#6d6382] uppercase">
                  <span>100 usd to idr · (450000*1.11)= · 28 c to f</span>
                  <span>{settings.ai.provider} · ESC</span>
                </div>
              </div>
            )}

            {tab === 'translate' && (
              <div className="p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-num text-[10px] text-[#9e94b4] uppercase">Auto-detect →</span>
                  <div className="flex items-center gap-2">
                    <select
                      value={trTarget}
                      onChange={(e) => setTrTarget(e.target.value)}
                      className="kala-well rounded-lg px-2.5 py-1 text-[11.5px] text-[#f4f0fa] outline-none"
                    >
                      {LANGS.map((l) => (
                        <option key={l} value={l} className="bg-[#161024]">
                          {l}
                        </option>
                      ))}
                    </select>
                    <button
                      onClick={() => void handleTranslate()}
                      disabled={aiBusy || !trSource.trim()}
                      className="kala-accent-pill px-3 py-1 rounded-lg font-mono-num text-[10px] uppercase flex items-center gap-1 cursor-pointer"
                    >
                      {aiBusy ? <Loader2 size={12} className="animate-spin" /> : 'Translate'}
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <textarea
                    value={trSource}
                    onChange={(e) => setTrSource(e.target.value)}
                    rows={5}
                    placeholder="Type or paste source text..."
                    className="kala-well rounded-xl p-3 text-[12.5px] text-[#f4f0fa] placeholder:text-[#6d6382] outline-none resize-none kala-scroll"
                  />
                  <div className="kala-well rounded-xl p-3 text-[12.5px] text-[#e2d8f2] whitespace-pre-wrap min-h-[118px] relative">
                    {trResult || <span className="text-[#6d6382]">Translation appears here...</span>}
                    {trResult && (
                      <button
                        onClick={() => {
                          void kalaBridge.copyText(trResult);
                          showHud({ kind: 'info', label: 'Translation copied' });
                        }}
                        className="absolute bottom-2 right-2 p-1.5 rounded-lg kala-btn cursor-pointer"
                      >
                        <Copy size={12} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {tab === 'selected' && (
              <div className="p-4 space-y-3">
                <div className="text-[11px] text-[#9e94b4]">
                  Shortcut <kbd className="font-mono-num px-1.5 py-0.5 rounded bg-black/40 border border-[#f4f0fa]/12 text-[#f4f0fa]">Ctrl+Alt+S</kbd> grabs highlighted text (paste or type below):
                </div>
                <textarea
                  value={selectedSample}
                  onChange={(e) => setSelectedSample(e.target.value)}
                  rows={3}
                  className="w-full kala-well rounded-xl p-3 text-[12.5px] text-[#f4f0fa] outline-none resize-none"
                />
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: 'summarize' as const, label: 'Summarize' },
                    { id: 'grammar' as const, label: 'Grammar' },
                    { id: 'reply' as const, label: 'Draft Reply' },
                    { id: 'translate' as const, label: `→ ${trTarget}` },
                    { id: 'task' as const, label: 'Add Task' },
                  ].map((a) => (
                    <button
                      key={a.id}
                      disabled={aiBusy}
                      onClick={() => void runSelectedAction(a.id)}
                      className="kala-btn px-3 py-1.5 rounded-lg font-mono-num text-[10px] uppercase cursor-pointer"
                    >
                      {a.label}
                    </button>
                  ))}
                </div>
                {aiReply && (
                  <div className="kala-well rounded-xl p-3 text-[12.5px] leading-relaxed text-[#e2d8f2] whitespace-pre-wrap">
                    {aiReply.text}
                  </div>
                )}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
