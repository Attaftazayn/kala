import { ArrowRightLeft, ArrowUp, Calculator, CheckCircle2, Copy, History, ImagePlus, Languages, Loader2, Plus, Settings, Trash2, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ClipboardEvent, type DragEvent } from 'react';
import { kalaBridge } from '../../core/bridge';
import { evaluateSmartInput, parseNaturalTask } from '../../core/parser';
import { compressImageToDataUrl, runAICompletion } from '../../core/services';
import { useKalaStore } from '../../core/store';

type AITab = 'ask' | 'translate' | 'selected';
const LANGS = ['English', 'Indonesian', 'Japanese', 'Korean', 'Mandarin', 'Spanish', 'Arabic'];

export function AIView() {
  const settings = useKalaStore((s) => s.settings);
  const fxRates = useKalaStore((s) => s.fxRates);
  const aiMessages = useKalaStore((s) => s.aiMessages);
  const aiConversations = useKalaStore((s) => s.aiConversations);
  const activeAIConversationId = useKalaStore((s) => s.activeAIConversationId);
  const addAIMessage = useKalaStore((s) => s.addAIMessage);
  const startNewAIChat = useKalaStore((s) => s.startNewAIChat);
  const selectAIConversation = useKalaStore((s) => s.selectAIConversation);
  const deleteAIConversation = useKalaStore((s) => s.deleteAIConversation);
  const addTask = useKalaStore((s) => s.addTask);
  const setSettingsOpen = useKalaStore((s) => s.setSettingsOpen);
  const showHud = useKalaStore((s) => s.showHud);

  const [tab, setTab] = useState<AITab>('ask');
  const [prompt, setPrompt] = useState('');
  const [pendingImage, setPendingImage] = useState<string | null>(null);
  const [dragImg, setDragImg] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [reply, setReply] = useState<{ text: string; mode: 'live' | 'demo' } | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const chatScrollRef = useRef<HTMLDivElement>(null);

  const [trSource, setTrSource] = useState('');
  const [trTarget, setTrTarget] = useState(settings.translateTargetLang || 'English');
  const [trResult, setTrResult] = useState('');
  const [selectedSample, setSelectedSample] = useState(
    'Hi team, I wanted to confirm our meeting tomorrow at 10 AM to review Kala.',
  );

  const smartEval = useMemo(() => evaluateSmartInput(prompt, fxRates ?? undefined), [prompt, fxRates]);
  const hasKey = settings.ai.provider === 'ollama' || Boolean(settings.ai.apiKey.trim());

  useEffect(() => {
    const el = chatScrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [aiMessages.length, busy]);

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

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragImg(false);
    const f = Array.from(e.dataTransfer.files).find((file) => file.type.startsWith('image/'));
    if (f) void attachBlob(f);
  };

  const runPrompt = async (custom?: string) => {
    const attached = custom ? null : pendingImage;
    const raw = (custom ?? prompt).trim();
    if (!raw && !attached) return;
    const q = raw || 'Describe this image briefly.';

    if (tab === 'ask') {
      if (!custom) {
        setPrompt('');
        setPendingImage(null);
      }
      const history = aiMessages
        .filter((m) => !m.error && m.text !== '__NO_AI_KEY__')
        .slice(-10)
        .map((m) => ({ role: m.role, text: m.text }));
      addAIMessage({ role: 'user', text: q, ...(attached ? { imageUrl: attached } : {}) });
      setBusy(true);
      const res = await runAICompletion(settings.ai, q, { imageDataUrl: attached, history });
      setBusy(false);
      addAIMessage({
        role: 'assistant',
        text: res.text,
        error: res.error,
        model: res.resolvedModel,
      });
      return;
    }

    setBusy(true);
    const res = await runAICompletion(settings.ai, q);
    setBusy(false);
    setReply(res);
  };

  const runTranslate = async () => {
    if (!trSource.trim()) return;
    setBusy(true);
    const res = await runAICompletion(
      settings.ai,
      `Translate the following text naturally into ${trTarget}. Return only the translation:\n\n${trSource}`,
    );
    setBusy(false);
    setTrResult(res.text);
  };

  const renderReply = (text: string) => {
    if (text === '__NO_AI_KEY__') {
      return (
        <div className="flex items-center justify-between gap-3 py-2">
          <span className="text-[12.5px] text-[#cfc4e3]">AI not connected yet. Pick a provider or local Ollama.</span>
          <button
            onClick={() => setSettingsOpen(true, 'ai')}
            className="kala-accent-pill px-3.5 py-1.5 rounded-full text-[11.5px] flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <Settings size={12} /> Connect AI
          </button>
        </div>
      );
    }
    return (
      <div className="relative pr-8 text-[12.5px] leading-relaxed text-[#e6ddf5] whitespace-pre-wrap max-h-[148px] overflow-y-auto kala-scroll">
        {text}
        <button
          onClick={() => {
            void kalaBridge.copyText(text);
            showHud({ kind: 'info', label: 'Response copied' });
          }}
          className="absolute top-0 right-0 p-1.5 rounded-lg hover:bg-white/10 text-[#9e94b4] hover:text-white cursor-pointer"
          title="Copy response"
        >
          <Copy size={12} />
        </button>
      </div>
    );
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex gap-1 bg-white/[0.05] p-0.5 rounded-full">
          {([
            ['ask', 'Ask & Calc'],
            ['translate', 'Translate'],
            ['selected', 'Selected text'],
          ] as Array<[AITab, string]>).map(([id, label]) => (
            <button
              key={id}
              onClick={() => {
                setTab(id);
                setReply(null);
              }}
              className={`px-3 py-1 rounded-full text-[11.5px] font-medium cursor-pointer transition ${
                tab === id ? 'kala-accent-pill' : 'text-[#9e94b4] hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <button
          onClick={() => setSettingsOpen(true, 'ai')}
          className="px-2.5 py-1 rounded-full text-[11px] bg-white/[0.06] hover:bg-white/[0.12] text-[#d9cff0] flex items-center gap-1.5 cursor-pointer transition"
        >
          <span
            className="w-1.5 h-1.5 rounded-full"
            style={{ background: hasKey ? 'rgb(var(--accent-rgb))' : '#6d6382' }}
          />
          {hasKey ? settings.ai.provider : 'Connect AI'}
        </button>
      </div>

      {tab === 'ask' && (
        <div
          className={`space-y-2.5 rounded-2xl transition ${
            dragImg ? 'ring-1 ring-[rgb(var(--accent-rgb))] bg-[rgba(var(--accent-rgb),0.06)] p-1.5 -m-1.5' : ''
          }`}
          onDragOver={(e) => {
            if (Array.from(e.dataTransfer.types).includes('Files')) {
              e.preventDefault();
              setDragImg(true);
            }
          }}
          onDragLeave={() => setDragImg(false)}
          onDrop={handleDrop}
        >
          {/* Chat history toolbar */}
          <div className="flex items-center justify-between px-0.5">
            <span className="text-[11px] text-[#9e94b4]">
              {aiMessages.length > 0 ? `${aiMessages.length} messages · images supported (Ctrl+V / drop)` : 'Send text or paste/drop an image (Ctrl+V)'}
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowHistory((v) => !v)}
                className={`text-[10.5px] flex items-center gap-1 cursor-pointer px-2 py-0.5 rounded-full transition ${
                  showHistory
                    ? 'bg-[rgba(var(--accent-rgb),0.22)] text-[rgb(var(--accent-ink-rgb))]'
                    : 'text-[#9e94b4] hover:text-white hover:bg-white/[0.06]'
                }`}
              >
                <History size={11} /> History ({aiConversations.length})
              </button>
              <button
                onClick={() => {
                  startNewAIChat();
                  setShowHistory(false);
                }}
                className="text-[10.5px] text-[#9e94b4] hover:text-white flex items-center gap-1 cursor-pointer px-2 py-0.5 rounded-full hover:bg-white/[0.06]"
              >
                <Plus size={11} /> New
              </button>
            </div>
          </div>

          {showHistory && (
            <div className="rounded-xl bg-white/[0.04] border border-white/[0.08] p-2 space-y-1 max-h-[120px] overflow-y-auto kala-scroll">
              {aiConversations.length === 0 ? (
                <div className="text-[11px] text-[#7c7192] py-2 text-center">No chat history yet.</div>
              ) : (
                aiConversations.map((c) => {
                  const active = c.id === activeAIConversationId;
                  return (
                    <div
                      key={c.id}
                      onClick={() => {
                        selectAIConversation(c.id);
                        setShowHistory(false);
                      }}
                      className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg cursor-pointer transition ${
                        active ? 'bg-[rgba(var(--accent-rgb),0.2)] text-white' : 'hover:bg-white/[0.07] text-[#d9cff0]'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-[11.5px] font-medium truncate">{c.title}</div>
                        <div className="font-mono-num text-[9.5px] text-[#9e94b4]">
                          {c.messages.length} msgs · {new Date(c.updatedAt).toLocaleString('en-US', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteAIConversation(c.id);
                        }}
                        className="p-1 rounded hover:bg-white/10 text-[#9e94b4] hover:text-[#ef4444] shrink-0 cursor-pointer"
                        title="Delete chat"
                      >
                        <Trash2 size={11.5} />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          )}

          <div
            ref={chatScrollRef}
            className="space-y-2 max-h-[170px] overflow-y-auto kala-scroll pr-1 overscroll-contain"
          >
            {aiMessages.length === 0 ? (
              <div className="flex flex-wrap gap-1.5 py-1">
                {[
                  { label: '100 usd to idr', fn: () => setPrompt('100 usd to idr') },
                  { label: '(450000 * 1.11)=', fn: () => setPrompt('(450000 * 1.11)=') },
                  { label: 'Summarize', fn: () => void runPrompt('Briefly summarize the benefits of a lightweight desktop notch on Windows.') },
                  {
                    label: 'Add as task',
                    icon: CheckCircle2,
                    fn: () => {
                      const p = parseNaturalTask(prompt || 'Review progress tomorrow at 10am');
                      addTask(p);
                      showHud({ kind: 'info', label: `Task: ${p.title}` });
                    },
                  },
                ].map((c) => (
                  <button
                    key={c.label}
                    onClick={c.fn}
                    className="px-3 py-1.5 rounded-full text-[11.5px] bg-white/[0.05] hover:bg-white/[0.11] border border-white/[0.09] text-[#d9cff0] cursor-pointer transition"
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            ) : (
              aiMessages.map((m) =>
                m.role === 'user' ? (
                  <div key={m.id} className="flex justify-end">
                    <div className="max-w-[78%] rounded-2xl rounded-br-sm px-3.5 py-2 bg-[rgba(var(--accent-rgb),0.22)] border border-[rgba(var(--accent-rgb),0.34)] text-[12.5px] text-[#f6f3fc] space-y-1.5">
                      {m.imageUrl ? (
                        <img src={m.imageUrl} alt="Attachment" className="max-h-[110px] rounded-lg object-cover" />
                      ) : m.hasImage ? (
                        <div className="text-[10px] opacity-80">[Image attached]</div>
                      ) : null}
                      <div className="whitespace-pre-wrap break-words">{m.text}</div>
                    </div>
                  </div>
                ) : (
                  <div key={m.id} className="flex justify-start">
                    <div
                      className={`max-w-[88%] rounded-2xl rounded-bl-sm px-3.5 py-2 border ${
                        m.error
                          ? 'bg-[#ef4444]/14 border-[#ef4444]/35 text-[#fca5a5]'
                          : 'bg-white/[0.05] border-white/[0.08] text-[#e6ddf5]'
                      }`}
                    >
                      {renderReply(m.text)}
                      {m.model && (
                        <div className="font-mono-num text-[9.5px] text-[#9e94b4] mt-1">model: {m.model}</div>
                      )}
                    </div>
                  </div>
                ),
              )
            )}
            {busy && (
              <div className="flex justify-start">
                <div className="px-3 py-1.5 rounded-2xl bg-white/[0.05] text-[11.5px] text-[#9e94b4] flex items-center gap-1.5">
                  <Loader2 size={12} className="animate-spin" /> Thinking...
                </div>
              </div>
            )}
          </div>

          {smartEval && (
            <div className="rounded-2xl bg-[rgba(var(--accent-rgb),0.12)] border border-[rgba(var(--accent-rgb),0.3)] px-4 py-2.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-[rgba(var(--accent-rgb),0.2)] flex items-center justify-center shrink-0 text-[#f4f0fa]">
                  {smartEval.kind === 'currency' ? <ArrowRightLeft size={15} /> : <Calculator size={15} />}
                </div>
                <div className="min-w-0">
                  <div className="font-mono-num text-[20px] font-semibold text-[#f4f0fa] leading-tight truncate">
                    {smartEval.output}
                  </div>
                  <div className="text-[11px] text-[#cbb2ff] truncate">{smartEval.detail}</div>
                </div>
              </div>
              <button
                onClick={() => {
                  void kalaBridge.copyText(smartEval.output);
                  showHud({ kind: 'info', label: 'Result copied' });
                }}
                className="kala-btn px-3 py-1 rounded-full text-[11px] flex items-center gap-1 cursor-pointer shrink-0"
              >
                <Copy size={12} /> Copy
              </button>
            </div>
          )}

          {pendingImage && (
            <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-white/[0.06] border border-white/10 w-fit">
              <img src={pendingImage} alt="Preview" className="w-9 h-9 rounded-lg object-cover" />
              <span className="text-[11.5px] text-[#d9cff0]">Image ready to analyze</span>
              <button
                onClick={() => setPendingImage(null)}
                className="p-1 rounded-full hover:bg-white/15 text-[#9e94b4] hover:text-white cursor-pointer"
                title="Remove image"
              >
                <X size={12} />
              </button>
            </div>
          )}

          <div className="flex items-center gap-2 kala-well rounded-full px-3 py-1.5">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="w-7 h-7 rounded-full flex items-center justify-center text-[#9e94b4] hover:text-[#f4f0fa] hover:bg-white/10 shrink-0 cursor-pointer transition"
              title="Attach image (JPG/PNG/WebP)"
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
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onPaste={handlePaste}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !smartEval) void runPrompt();
              }}
              placeholder={pendingImage ? 'Ask anything about this image...' : 'Write a message, paste an image, "100 usd to idr"...'}
              className="flex-1 bg-transparent text-[13px] text-[#f4f0fa] placeholder:text-[#7c7192] outline-none"
            />
            <button
              onClick={() => void runPrompt()}
              disabled={busy || (!prompt.trim() && !pendingImage)}
              className="w-7 h-7 rounded-full kala-accent-pill flex items-center justify-center shrink-0 disabled:opacity-35 cursor-pointer"
            >
              {busy ? <Loader2 size={13} className="animate-spin" /> : <ArrowUp size={14} />}
            </button>
          </div>
        </div>
      )}

      {tab === 'translate' && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11.5px] text-[#9e94b4] flex items-center gap-1.5">
              <Languages size={13} /> Auto-detect to
            </span>
            <div className="flex items-center gap-2">
              <select
                value={trTarget}
                onChange={(e) => setTrTarget(e.target.value)}
                className="kala-well rounded-full px-3 py-1 text-[11.5px] text-[#f4f0fa] outline-none"
              >
                {LANGS.map((l) => (
                  <option key={l} value={l} className="bg-[#161024]">
                    {l}
                  </option>
                ))}
              </select>
              <button
                onClick={() => void runTranslate()}
                disabled={busy || !trSource.trim()}
                className="kala-accent-pill px-3.5 py-1 rounded-full text-[11.5px] disabled:opacity-40 cursor-pointer"
              >
                {busy ? 'Translating...' : 'Translate'}
              </button>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <textarea
              value={trSource}
              onChange={(e) => setTrSource(e.target.value)}
              rows={6}
              placeholder="Type or paste text..."
              className="kala-well rounded-2xl p-3 text-[12.5px] text-[#f4f0fa] placeholder:text-[#7c7192] outline-none resize-none kala-scroll"
            />
            <div className="kala-well rounded-2xl p-3 min-h-[144px]">
              {trResult ? renderReply(trResult) : <span className="text-[12px] text-[#7c7192]">Translation appears here.</span>}
            </div>
          </div>
        </div>
      )}

      {tab === 'selected' && (
        <div className="space-y-2.5">
          <div className="text-[11.5px] text-[#9e94b4]">
            Press <kbd className="font-mono-num px-1.5 py-0.5 rounded bg-white/10 text-[#f4f0fa]">Ctrl + Alt + S</kbd> to summarize, polish, reply, or translate selected text.
          </div>
          <textarea
            value={selectedSample}
            onChange={(e) => setSelectedSample(e.target.value)}
            rows={3}
            className="w-full kala-well rounded-2xl p-3 text-[12.5px] text-[#f4f0fa] outline-none resize-none"
          />
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'summarize', label: 'Summarize', fn: () => void runPrompt(`Summarize briefly:\n${selectedSample}`) },
              { id: 'fix', label: 'Fix grammar', fn: () => void runPrompt(`Fix spelling and grammar:\n${selectedSample}`) },
              { id: 'reply', label: 'Draft reply', fn: () => void runPrompt(`Draft a short, polite reply:\n${selectedSample}`) },
              { id: 'tr', label: `To ${trTarget}`, fn: () => void runPrompt(`Translate to ${trTarget}:\n${selectedSample}`) },
              {
                id: 'task',
                label: 'Add as task',
                fn: () => {
                  const p = parseNaturalTask(selectedSample);
                  addTask(p);
                  showHud({ kind: 'info', label: `Task: ${p.title}` });
                },
              },
            ].map((a) => (
              <button
                key={a.id}
                onClick={a.fn}
                className="kala-btn px-3 py-1.5 rounded-full text-[11.5px] cursor-pointer"
              >
                {a.label}
              </button>
            ))}
          </div>
          {reply && (
            <div className="rounded-2xl bg-white/[0.04] border border-white/[0.08] px-4 py-2.5">
              {renderReply(reply.text)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
