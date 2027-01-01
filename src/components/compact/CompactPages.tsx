import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUp,
  Check,
  Copy,
  Droplets,
  ExternalLink,
  FileText,
  History,
  ImagePlus,
  Languages,
  Loader2,
  MessageSquareQuote,
  Mic,
  MicOff,
  Music2,
  Pause,
  Pin,
  Play,
  Plus,
  RotateCcw,
  ScanText,
  Settings,
  SkipBack,
  SkipForward,
  Trash2,
  UploadCloud,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ClipboardEvent, type DragEvent } from 'react';
import { ambientMixer, type AmbientChannelId } from '../../core/audio';
import { kalaBridge } from '../../core/bridge';
import { evaluateSmartInput, formatBytes, parseNaturalTask, todayISO } from '../../core/parser';
import { CITY_PRESETS, calculatePrayerTimes, getNextPrayer } from '../../core/prayer';
import { compressImageToDataUrl, runAICompletion, searchLrclib } from '../../core/services';
import { useKalaStore } from '../../core/store';
import type { ShelfItem } from '../../core/types';
import { KalaMark } from '../motion/KalaMotion';

function fmtTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/** Organic 6-bar waveform (horizontal for top/bottom, vertical for side rails) */
export function MiniWave({ playing, vertical = false }: { playing: boolean; vertical?: boolean }) {
  const heights = [0.45, 0.9, 0.65, 1, 0.55, 0.8];
  const delays = [0, 0.16, 0.34, 0.08, 0.28, 0.2];
  if (vertical) {
    return (
      <div className="flex flex-col items-center gap-[2px] w-3.5" aria-hidden="true">
        {heights.map((h, i) => (
          <span
            key={i}
            className={`h-[2px] rounded-full bg-[#f4f0fa] ${playing ? 'kala-wave-bar-h' : 'opacity-45'}`}
            style={{
              width: `${Math.round(h * 100)}%`,
              animationDelay: `${delays[i]}s`,
            }}
          />
        ))}
      </div>
    );
  }
  return (
    <div className="flex items-center gap-[2px] h-3.5" aria-hidden="true">
      {heights.map((h, i) => (
        <span
          key={i}
          className={`w-[2px] rounded-full bg-[#f4f0fa] ${playing ? 'kala-wave-bar' : 'opacity-45'}`}
          style={{
            height: `${Math.round(h * 100)}%`,
            animationDelay: `${delays[i]}s`,
          }}
        />
      ))}
    </div>
  );
}

/* ---------------- 1. MEDIA & LYRICS ---------------- */
export function CompactMediaPage({ clock }: { clock: string }) {
  const tracks = useKalaStore((s) => s.tracks);
  const trackIndex = useKalaStore((s) => s.trackIndex);
  const isPlaying = useKalaStore((s) => s.isPlaying);
  const trackPosition = useKalaStore((s) => s.trackPosition);
  const masterVolume = useKalaStore((s) => s.masterVolume);
  const floatingLyricsOpen = useKalaStore((s) => s.floatingLyricsOpen);
  const showLyrics = useKalaStore((s) => s.lyricsMode);
  const setShowLyrics = useKalaStore((s) => s.setLyricsMode);

  const togglePlay = useKalaStore((s) => s.togglePlay);
  const nextTrack = useKalaStore((s) => s.nextTrack);
  const prevTrack = useKalaStore((s) => s.prevTrack);
  const seekTrack = useKalaStore((s) => s.seekTrack);
  const setMasterVolume = useKalaStore((s) => s.setMasterVolume);
  const setFloatingLyricsOpen = useKalaStore((s) => s.setFloatingLyricsOpen);
  const applyLiveLyrics = useKalaStore((s) => s.applyLiveLyrics);
  const showHud = useKalaStore((s) => s.showHud);

  const [showVol, setShowVol] = useState(false);
  const [loadingLrc, setLoadingLrc] = useState(false);
  const [followTick, setFollowTick] = useState(0);
  const lrcRef = useRef<HTMLDivElement>(null);
  const userScrolledAtRef = useRef(0);
  const resumeTimerRef = useRef<number | null>(null);

  const track = tracks[trackIndex];
  const remaining = Math.max(0, track.duration - trackPosition);
  const pct = Math.min(100, (trackPosition / Math.max(1, track.duration)) * 100);
  const activeIdx = Math.max(
    0,
    track.lyrics.reduce((acc, l, idx) => (l.time <= trackPosition ? idx : acc), 0),
  );

  const markManualScroll = () => {
    userScrolledAtRef.current = Date.now();
    if (resumeTimerRef.current) window.clearTimeout(resumeTimerRef.current);
    // Automatically re-center onto the active lyric 3.5s after manual scrolling stops (even while paused!)
    resumeTimerRef.current = window.setTimeout(() => {
      setFollowTick((n) => n + 1);
    }, 3500);
  };

  useEffect(() => {
    return () => {
      if (resumeTimerRef.current) window.clearTimeout(resumeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!showLyrics || track.lyrics.length === 0) return;
    if (Date.now() - userScrolledAtRef.current < 3400) return;
    const centerActive = () => {
      const box = lrcRef.current;
      if (!box) return;
      const line = box.querySelector<HTMLElement>(`[data-lrc-i="${activeIdx}"]`);
      if (!line) return;
      // offsetTop inside relative container is immune to Framer Motion transform/scale animations!
      const target = Math.max(0, line.offsetTop - box.clientHeight / 2 + line.offsetHeight / 2);
      box.scrollTop = Math.round(target);
    };
    const raf = window.requestAnimationFrame(centerActive);
    const t1 = window.setTimeout(centerActive, 200);
    const t2 = window.setTimeout(centerActive, 420);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [activeIdx, showLyrics, track.id, track.lyrics.length, followTick]);

  const fetchLive = async () => {
    setLoadingLrc(true);
    const parsed = await searchLrclib(track.artist, track.title);
    setLoadingLrc(false);
    if (parsed) {
      applyLiveLyrics(track.id, parsed);
      showHud({ kind: 'info', label: `Lyrics loaded (${parsed.length} lines)` });
    } else {
      showHud({ kind: 'info', label: 'LRCLIB lyrics not found' });
    }
  };

  return (
    <div className="flex flex-col h-full min-h-0 justify-between">
      {showLyrics ? (
        /* Side-by-side Split Player | Lyrics matching user reference screenshot! */
        <div className="flex items-stretch gap-4 h-full min-h-0">
          {/* LEFT: Player deck */}
          <div className="w-[248px] shrink-0 flex flex-col justify-between py-0.5">
            <div className="flex items-center gap-3">
              <div
                data-keep-light
                className="w-[52px] h-[52px] rounded-xl shrink-0 shadow-md overflow-hidden border border-white/12 flex items-center justify-center"
                style={{ background: `linear-gradient(145deg, ${track.gradient[0]}cc, #1a122b)` }}
              >
                {track.coverUrl ? (
                  <img src={track.coverUrl} alt={track.title} className="w-full h-full object-cover" />
                ) : (
                  <Music2 size={21} className="text-white/85" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-[15px] font-bold tracking-tight text-[#f6f3fc] leading-tight truncate">
                  {track.title}
                </div>
                <div className="text-[11px] text-[#9e94b4] truncate mt-0.5">
                  {track.artist}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 mt-1">
              <span className="font-mono-num text-[10px] text-[#9e94b4] shrink-0">{fmtTime(trackPosition)}</span>
              <div
                className="relative flex-1 h-[5px] rounded-full bg-white/18 cursor-pointer"
                onClick={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  const ratio = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
                  seekTrack(ratio * track.duration);
                }}
              >
                <motion.div
                  className="h-full rounded-full"
                  style={{ background: 'rgb(var(--accent-rgb))' }}
                  animate={{ width: `${pct}%` }}
                  transition={{ duration: 0.25 }}
                />
              </div>
              <span className="font-mono-num text-[10px] text-[#9e94b4] shrink-0">-{fmtTime(remaining)}</span>
            </div>

            <div className="flex items-center gap-4 pt-0.5">
              <button
                onClick={() => setShowLyrics(false)}
                className="w-7 h-7 rounded-lg kala-accent-pill flex items-center justify-center cursor-pointer transition hover:scale-105"
                title="Close lyrics view"
              >
                <MessageSquareQuote size={15} strokeWidth={2.2} />
              </button>
              <button
                onClick={prevTrack}
                className="text-[#f4f0fa] hover:scale-110 active:scale-95 transition cursor-pointer"
                title="Previous"
              >
                <SkipBack size={18} fill="currentColor" />
              </button>
              <button
                onClick={togglePlay}
                className="text-[#f4f0fa] hover:scale-110 active:scale-95 transition cursor-pointer"
                title={isPlaying ? 'Pause' : 'Play'}
              >
                {isPlaying ? <Pause size={21} fill="currentColor" /> : <Play size={21} fill="currentColor" className="ml-0.5" />}
              </button>
              <button
                onClick={nextTrack}
                className="text-[#f4f0fa] hover:scale-110 active:scale-95 transition cursor-pointer"
                title="Next"
              >
                <SkipForward size={18} fill="currentColor" />
              </button>
            </div>
          </div>

          {/* Vertical hairline divider */}
          <div className="w-px bg-white/12 my-1 shrink-0" />

          {/* RIGHT: Live Synced Lyrics panel */}
          <div className="flex-1 min-w-0 min-h-0 flex flex-col gap-1 relative">
            <div className="flex items-center justify-end gap-1.5 shrink-0">
              <button
                onClick={() => void fetchLive()}
                disabled={loadingLrc}
                className="px-2 py-0.5 rounded-full text-[9px] font-mono-num bg-white/[0.07] hover:bg-white/[0.14] text-[#cfc4e3] cursor-pointer transition"
                title="Fetch lyrics from LRCLIB"
              >
                {loadingLrc ? <Loader2 size={10} className="animate-spin" /> : 'LRCLIB'}
              </button>
              <button
                onClick={() => setFloatingLyricsOpen(!floatingLyricsOpen)}
                className={`px-2 py-0.5 rounded-full text-[9.5px] font-medium flex items-center gap-1 cursor-pointer transition ${
                  floatingLyricsOpen
                    ? 'kala-accent-pill'
                    : 'bg-white/[0.08] hover:bg-white/[0.16] text-[#f4f0fa]'
                }`}
                title="Show / hide floating desktop lyrics"
              >
                <ExternalLink size={10} />
                <span>{floatingLyricsOpen ? 'Float ON' : 'Float'}</span>
              </button>
            </div>

            {track.lyrics.length === 0 ? (
              <div className="flex-1 flex items-center text-[12.5px] font-medium text-[#9e94b4]">
                Lyrics not available
              </div>
            ) : (
              <div
                ref={lrcRef}
                onWheel={(e) => {
                  e.stopPropagation();
                  markManualScroll();
                }}
                onTouchMove={markManualScroll}
                className="relative flex-1 min-h-0 overflow-y-auto kala-scroll space-y-1 pr-1 py-10 overscroll-contain"
              >
                {track.lyrics.map((l, i) => (
                  <button
                    key={i}
                    data-lrc-i={i}
                    onClick={() => {
                      userScrolledAtRef.current = 0;
                      seekTrack(l.time);
                      setFollowTick((n) => n + 1);
                    }}
                    className={`w-full text-left py-0.5 px-2 rounded-md border-l-2 transition-colors cursor-pointer ${
                      i === activeIdx
                        ? 'border-[rgb(var(--accent-rgb))] text-[#f6f3fc] font-semibold text-[13px] bg-white/[0.07]'
                        : 'border-transparent text-[11.5px] text-[#9e94b4]/55 hover:text-[#d9cff0]'
                    }`}
                  >
                    {l.text}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <>
          <motion.div
            key="deck"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16 }}
            className="flex flex-col gap-3"
          >
            {/* Top row: calm album art + crossfading title/artist + clock/wave */}
            <div className="flex items-center gap-3">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={track.id}
                  initial={{ opacity: 0, scale: 0.92 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.92 }}
                  transition={{ duration: 0.18 }}
                  data-keep-light
                  className="w-[52px] h-[52px] rounded-xl shrink-0 shadow-md relative overflow-hidden border border-white/12 flex items-center justify-center"
                  style={{
                    background: `linear-gradient(145deg, ${track.gradient[0]}cc, #1a122b)`,
                  }}
                >
                  {track.coverUrl ? (
                    <img
                      src={track.coverUrl}
                      alt={`${track.title} cover`}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Music2 size={21} className="text-white/85" />
                  )}
                </motion.div>
              </AnimatePresence>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={track.id}
                      initial={{ opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -5 }}
                      transition={{ duration: 0.18 }}
                      className="text-[15.5px] font-bold tracking-tight text-[#f6f3fc] leading-tight truncate"
                    >
                      {track.title}
                    </motion.div>
                  </AnimatePresence>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="font-mono-num text-[12px] font-semibold tracking-tight text-[#f4f0fa]">
                      {clock}
                    </span>
                    <MiniWave playing={isPlaying} />
                  </div>
                </div>
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={track.id}
                    initial={{ opacity: 0, y: 3 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -3 }}
                    transition={{ duration: 0.18 }}
                    className="text-[11.5px] text-[#9e94b4] truncate mt-1"
                  >
                    {track.artist} - {track.album}
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>

            {/* Clean rounded white/lavender progress bar */}
            <div className="flex items-center gap-2.5 mt-0.5">
              <span className="font-mono-num text-[10.5px] text-[#9e94b4] shrink-0">{fmtTime(trackPosition)}</span>
              <div
                className="relative flex-1 h-[6px] rounded-full bg-white/16 cursor-pointer group"
                onClick={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  const ratio = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
                  seekTrack(ratio * track.duration);
                }}
              >
                <motion.div
                  className="h-full rounded-full"
                  style={{ background: 'rgb(var(--accent-rgb))' }}
                  animate={{ width: `${pct}%` }}
                  transition={{ duration: 0.25 }}
                />
              </div>
              <span className="font-mono-num text-[10.5px] text-[#9e94b4] shrink-0">-{fmtTime(remaining)}</span>
            </div>
          </motion.div>

          {/* Bottom control row */}
          <div className="flex items-center justify-between pt-1.5 pb-1">
            <div className="flex items-center gap-1">
              <button
                onClick={() => setShowLyrics(true)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-[#d9cff0]/80 hover:text-white hover:bg-white/10 transition cursor-pointer"
                title="Open side-by-side lyrics view"
              >
                <MessageSquareQuote size={16} />
              </button>
              <button
                onClick={() => setFloatingLyricsOpen(!floatingLyricsOpen)}
                className={`w-8 h-8 rounded-full flex items-center justify-center transition cursor-pointer ${
                  floatingLyricsOpen
                    ? 'kala-accent-pill'
                    : 'text-[#d9cff0]/80 hover:text-white hover:bg-white/10'
                }`}
                title={floatingLyricsOpen ? 'Close floating lyrics' : 'Pop out floating desktop lyrics (independent of notch)'}
                aria-label="Toggle floating lyrics"
              >
                <ExternalLink size={14} />
              </button>
            </div>

            <div className="flex items-center gap-5">
              <button
                onClick={prevTrack}
                className="text-[#f4f0fa] hover:scale-110 active:scale-95 transition cursor-pointer"
                title="Previous"
              >
                <SkipBack size={20} fill="currentColor" />
              </button>
              <button
                onClick={togglePlay}
                className="text-[#f4f0fa] hover:scale-110 active:scale-95 transition cursor-pointer"
                title={isPlaying ? 'Pause' : 'Play'}
              >
                {isPlaying ? <Pause size={24} fill="currentColor" /> : <Play size={24} fill="currentColor" className="ml-0.5" />}
              </button>
              <button
                onClick={nextTrack}
                className="text-[#f4f0fa] hover:scale-110 active:scale-95 transition cursor-pointer"
                title="Next"
              >
                <SkipForward size={20} fill="currentColor" />
              </button>
            </div>

            <div className="relative">
              <button
                onClick={() => setShowVol(!showVol)}
                className={`w-8 h-8 rounded-full flex items-center justify-center transition cursor-pointer ${
                  showVol ? 'text-[rgb(var(--accent-rgb))] bg-[rgba(var(--accent-rgb),0.16)]' : 'text-[#d9cff0]/80 hover:text-white hover:bg-white/10'
                }`}
                title="Volume"
              >
                {masterVolume === 0 ? <VolumeX size={16} /> : <Volume2 size={16} />}
              </button>
              <AnimatePresence>
                {showVol && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.94 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.94 }}
                    className="absolute right-0 bottom-9 kala-chassis rounded-xl px-3 py-2 flex items-center gap-2 w-[150px] z-30"
                  >
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={masterVolume}
                      onChange={(e) => setMasterVolume(Number(e.target.value))}
                      className="flex-1 kala-range"
                    />
                    <span className="font-mono-num text-[10px] text-[#cbb2ff] w-7 text-right">{masterVolume}</span>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function fmtShortTime(ts: number): string {
  const diffMin = Math.floor((Date.now() - ts) / 60000);
  if (diffMin < 1) return 'just now';
  if (diffMin < 60) return `${diffMin}m`;
  const d = new Date(ts);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) {
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }
  return d.toLocaleDateString('en-US', { day: 'numeric', month: 'short' });
}

/* ---------------- 2. ASK KALA AI (MULTI-TURN CHAT + HISTORY + VISION!) ---------------- */
export function CompactAIPage({ onThinkingChange }: { onThinkingChange: (busy: boolean) => void }) {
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

  const [prompt, setPrompt] = useState('');
  const [pendingImage, setPendingImage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragImg, setDragImg] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const smartEval = useMemo(() => evaluateSmartInput(prompt, fxRates ?? undefined), [prompt, fxRates]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [aiMessages.length, busy]);

  const attachBlob = async (blob: Blob) => {
    try {
      const dataUrl = await compressImageToDataUrl(blob);
      setPendingImage(dataUrl);
    } catch {
      showHud({ kind: 'info', label: 'Failed to load image' });
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const items = Array.from(e.clipboardData.items);
    const imgItem = items.find((it) => it.type.startsWith('image/'));
    if (imgItem) {
      const file = imgItem.getAsFile();
      if (file) {
        e.preventDefault();
        void attachBlob(file);
      }
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragImg(false);
    const file = Array.from(e.dataTransfer.files).find((f) => f.type.startsWith('image/'));
    if (file) void attachBlob(file);
  };

  const ask = async (customText?: string) => {
    const attached = customText ? null : pendingImage;
    const raw = (customText ?? prompt).trim();
    if (!raw && !attached) return;
    const q = raw || 'Describe this image briefly.';

    // Clear input immediately so user can type the next message effortlessly!
    if (!customText) {
      setPrompt('');
      setPendingImage(null);
    }

    const history = aiMessages
      .filter((m) => !m.error && m.text !== '__NO_AI_KEY__')
      .slice(-10)
      .map((m) => ({ role: m.role, text: m.text }));

    addAIMessage({ role: 'user', text: q, ...(attached ? { imageUrl: attached } : {}) });
    setBusy(true);
    onThinkingChange(true);
    const res = await runAICompletion(settings.ai, q, { imageDataUrl: attached, history });
    setBusy(false);
    onThinkingChange(false);
    addAIMessage({
      role: 'assistant',
      text: res.text,
      error: res.error,
      model: res.resolvedModel,
    });
  };

  return (
    <div
      className={`flex flex-col h-full min-h-0 justify-between gap-1.5 rounded-xl transition ${
        dragImg ? 'ring-1 ring-[rgb(var(--accent-rgb))] bg-[rgba(var(--accent-rgb),0.06)]' : ''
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
      <div className="flex items-center justify-between shrink-0">
        <div className="flex items-center gap-1.5">
          <KalaMark size={14} />
          <span className="text-[12px] font-semibold text-[#f4f0fa]">
            {showHistory ? 'Chat History' : 'Ask Kala AI'}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setShowHistory((v) => !v)}
            className={`p-1 rounded-full cursor-pointer transition ${
              showHistory
                ? 'bg-[rgba(var(--accent-rgb),0.24)] text-[rgb(var(--accent-ink-rgb))]'
                : 'text-[#9e94b4] hover:text-white hover:bg-white/10'
            }`}
            title="Chat history"
          >
            <History size={11.5} />
          </button>
          <button
            onClick={() => {
              startNewAIChat();
              setShowHistory(false);
            }}
            className="p-1 rounded-full text-[#9e94b4] hover:text-white hover:bg-white/10 cursor-pointer transition"
            title="New chat"
          >
            <Plus size={12} />
          </button>
          <button
            onClick={() => setSettingsOpen(true, 'ai')}
            className="font-mono-num text-[9.5px] uppercase px-2 py-0.5 rounded-full bg-[rgba(var(--accent-rgb),0.14)] text-[#cbb2ff] hover:bg-[rgba(var(--accent-rgb),0.26)] cursor-pointer transition"
            title="Configure API key / Ollama"
          >
            {settings.ai.provider} · {settings.ai.apiKey || settings.ai.provider === 'ollama' ? 'ON' : 'KEY'}
          </button>
        </div>
      </div>

      {/* Chat thread / History list / Quick chips */}
      <div
        ref={scrollRef}
        onWheel={(e) => e.stopPropagation()}
        className="flex-1 min-h-0 overflow-y-auto kala-scroll space-y-1.5 pr-1 overscroll-contain"
      >
        {showHistory ? (
          aiConversations.length === 0 ? (
            <div className="text-[11px] text-[#7c7192] py-4 text-center">
              No saved chat history yet.
            </div>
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
                  className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border cursor-pointer transition ${
                    active
                      ? 'bg-[rgba(var(--accent-rgb),0.18)] border-[rgba(var(--accent-rgb),0.4)] text-[#f6f3fc]'
                      : 'bg-white/[0.04] border-white/[0.07] hover:bg-white/[0.09] text-[#d9cff0]'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-medium truncate">{c.title}</div>
                    <div className="font-mono-num text-[9px] text-[#9e94b4]">
                      {c.messages.length} msgs · {fmtShortTime(c.updatedAt)}
                    </div>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteAIConversation(c.id);
                    }}
                    className="p-1 rounded-md text-[#9e94b4] hover:text-[#ef4444] hover:bg-white/10 shrink-0 cursor-pointer"
                    title="Delete this chat"
                  >
                    <Trash2 size={10.5} />
                  </button>
                </div>
              );
            })
          )
        ) : aiMessages.length === 0 ? (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {[
              { label: '100 usd to idr', fn: () => setPrompt('100 usd to idr') },
              { label: 'Translate EN', icon: Languages, fn: () => void ask(`Translate to English: ${prompt || 'Good morning, the meeting starts at 10.'}`) },
              { label: 'Summarize', fn: () => void ask(`Briefly summarize: ${prompt || 'Kala is a lightweight Windows notch with local AI, media, and focus tools.'}`) },
              {
                label: 'Add Task',
                fn: () => {
                  const p = parseNaturalTask(prompt || 'Review ideas tomorrow at 10am');
                  addTask(p);
                  showHud({ kind: 'info', label: `Task: ${p.title}` });
                },
              },
            ].map((chip) => (
              <button
                key={chip.label}
                onClick={chip.fn}
                className="px-2.5 py-1 rounded-full text-[10.5px] bg-white/[0.06] hover:bg-[rgba(var(--accent-rgb),0.2)] border border-white/10 text-[#d9cff0] transition cursor-pointer"
              >
                {chip.label}
              </button>
            ))}
            <span className="w-full text-[10px] text-[#7c7192] pt-0.5">
              Images supported: click icon, drop file, or Ctrl+V.
            </span>
          </div>
        ) : (
          aiMessages.map((m) =>
            m.role === 'user' ? (
              <div key={m.id} className="flex justify-end">
                <div className="max-w-[85%] px-2.5 py-1.5 rounded-2xl rounded-br-sm bg-[rgba(var(--accent-rgb),0.22)] border border-[rgba(var(--accent-rgb),0.34)] text-[11px] text-[#f6f3fc] space-y-1">
                  {m.imageUrl ? (
                    <img src={m.imageUrl} alt="Attachment" className="max-h-[68px] rounded-lg object-cover" />
                  ) : m.hasImage ? (
                    <div className="text-[9.5px] opacity-80">[Image attached]</div>
                  ) : null}
                  <div className="whitespace-pre-wrap break-words leading-snug">{m.text}</div>
                </div>
              </div>
            ) : m.text === '__NO_AI_KEY__' ? (
              <div
                key={m.id}
                className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-white/[0.04] border border-white/[0.08]"
              >
                <span className="text-[11px] text-[#d9cff0]">AI not connected</span>
                <button
                  onClick={() => setSettingsOpen(true, 'ai')}
                  className="kala-accent-pill px-2.5 py-0.5 rounded-full text-[10px] cursor-pointer shrink-0"
                >
                  Connect AI
                </button>
              </div>
            ) : (
              <div key={m.id} className="flex justify-start">
                <div
                  className={`max-w-[92%] px-2.5 py-1.5 rounded-2xl rounded-bl-sm text-[11px] leading-relaxed whitespace-pre-wrap break-words relative pr-6 ${
                    m.error
                      ? 'bg-[#ef4444]/14 border border-[#ef4444]/35 text-[#fca5a5]'
                      : 'bg-white/[0.06] text-[#e6ddf5]'
                  }`}
                >
                  {m.text}
                  {m.model && (
                    <div className="font-mono-num text-[8.5px] text-[#9e94b4] mt-0.5">{m.model}</div>
                  )}
                  <button
                    onClick={() => {
                      void kalaBridge.copyText(m.text);
                      showHud({ kind: 'info', label: 'Response copied' });
                    }}
                    className="absolute top-1 right-1 p-0.5 rounded hover:bg-white/10 text-[#9e94b4] hover:text-white cursor-pointer"
                    title="Copy response"
                  >
                    <Copy size={10} />
                  </button>
                </div>
              </div>
            ),
          )
        )}
        {busy && (
          <div className="flex justify-start">
            <div className="px-2.5 py-1.5 rounded-2xl bg-white/[0.05] text-[10.5px] text-[#9e94b4] flex items-center gap-1.5">
              <Loader2 size={10} className="animate-spin" /> Thinking...
            </div>
          </div>
        )}
      </div>

      {/* Live smart math/FX result right above input */}
      {smartEval && (
        <div className="shrink-0 flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-[rgba(var(--accent-rgb),0.12)] border border-[rgba(var(--accent-rgb),0.3)]">
          <div className="min-w-0">
            <div className="font-mono-num text-[14px] font-semibold text-[#f6f3fc] leading-tight truncate">
              {smartEval.output}
            </div>
            <div className="text-[9.5px] text-[#cbb2ff] truncate">{smartEval.detail}</div>
          </div>
          <button
            onClick={() => {
              void kalaBridge.copyText(smartEval.output);
              showHud({ kind: 'info', label: 'Result copied' });
            }}
            className="p-1 rounded-lg hover:bg-white/10 text-[#f4f0fa] cursor-pointer"
          >
            <Copy size={12} />
          </button>
        </div>
      )}

      {/* Attached image preview chip */}
      {pendingImage && (
        <div className="shrink-0 flex items-center gap-2 px-2 py-1 rounded-xl bg-white/[0.06] border border-white/10 w-fit max-w-full">
          <img src={pendingImage} alt="Preview" className="w-7 h-7 rounded-md object-cover shrink-0" />
          <span className="text-[10px] text-[#d9cff0] truncate">Image ready</span>
          <button
            onClick={() => setPendingImage(null)}
            className="p-0.5 rounded-full hover:bg-white/15 text-[#9e94b4] hover:text-white cursor-pointer"
            title="Remove image"
          >
            <X size={11} />
          </button>
        </div>
      )}

      {/* Input composer pinned at bottom */}
      <div className="shrink-0 flex items-center gap-1.5 kala-well rounded-full px-2 py-1.5">
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="w-6 h-6 rounded-full flex items-center justify-center text-[#9e94b4] hover:text-[#f4f0fa] hover:bg-white/10 shrink-0 cursor-pointer transition"
          title="Attach image (or Ctrl+V)"
        >
          <ImagePlus size={13} />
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
            if (e.key === 'Enter' && !smartEval) void ask();
          }}
          placeholder={pendingImage ? 'Ask about this image...' : 'Message, paste image, or 100 usd to idr'}
          className="flex-1 bg-transparent text-[11.5px] text-[#f4f0fa] placeholder:text-[#7c7192] outline-none min-w-0"
        />
        <button
          onClick={() => void ask()}
          disabled={busy || (!prompt.trim() && !pendingImage)}
          className="w-6 h-6 rounded-full kala-accent-pill flex items-center justify-center shrink-0 disabled:opacity-35 cursor-pointer"
          title="Send to AI"
        >
          {busy ? <Loader2 size={12} className="animate-spin" /> : <ArrowUp size={13} />}
        </button>
      </div>
    </div>
  );
}

/* ---------------- 3. FOCUS & AMBIENT ---------------- */
export function CompactFocusPage() {
  const focusMode = useKalaStore((s) => s.focusMode);
  const focusRunning = useKalaStore((s) => s.focusRunning);
  const focusRemainingSec = useKalaStore((s) => s.focusRemainingSec);
  const waterGlasses = useKalaStore((s) => s.waterGlasses);
  const settings = useKalaStore((s) => s.settings);
  const toggleFocusRunning = useKalaStore((s) => s.toggleFocusRunning);
  const resetFocus = useKalaStore((s) => s.resetFocus);
  const addWater = useKalaStore((s) => s.addWater);

  const [onCh, setOnCh] = useState<Partial<Record<AmbientChannelId, boolean>>>({});

  const totalSec = (focusMode === 'focus' ? settings.pomodoroFocusMin : settings.pomodoroBreakMin) * 60;
  const pct = Math.max(0, Math.min(1, 1 - focusRemainingSec / Math.max(1, totalSec)));
  const r = 28;
  const c = 2 * Math.PI * r;

  const toggleSound = (id: AmbientChannelId) => {
    const next = !onCh[id];
    setOnCh((prev) => ({ ...prev, [id]: next }));
    ambientMixer.setLevel(id, next ? 0.6 : 0);
  };

  return (
    <div className="flex items-center gap-4 h-full">
      {/* Compact ring timer */}
      <div className="flex items-center gap-3 shrink-0">
        <div className="relative w-[74px] h-[74px] flex items-center justify-center">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 68 68">
            <circle cx="34" cy="34" r={r} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="4" />
            <circle
              cx="34"
              cy="34"
              r={r}
              fill="none"
              stroke="rgb(var(--accent-rgb))"
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray={c}
              strokeDashoffset={c * (1 - pct)}
              className="transition-[stroke-dashoffset] duration-700"
            />
          </svg>
          <span className="absolute font-mono-num text-[14px] font-semibold text-[#f4f0fa]">
            {fmtTime(focusRemainingSec)}
          </span>
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="text-[11px] font-medium text-[#cbb2ff]">
            {focusMode === 'focus' ? 'Focus' : 'Break'}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={toggleFocusRunning}
              className="w-8 h-8 rounded-full kala-accent-pill flex items-center justify-center cursor-pointer"
            >
              {focusRunning ? <Pause size={13} /> : <Play size={13} className="ml-0.5" />}
            </button>
            <button
              onClick={() => resetFocus()}
              className="w-7 h-7 rounded-full kala-btn flex items-center justify-center cursor-pointer"
            >
              <RotateCcw size={12} />
            </button>
          </div>
        </div>
      </div>

      {/* Right: Ambient + Water */}
      <div className="flex-1 min-w-0 space-y-2.5 border-l border-white/10 pl-3.5">
        <div className="grid grid-cols-2 gap-1.5">
          {([
            ['rain', 'Rain'],
            ['brown', 'Brown'],
            ['white', 'White'],
            ['drone', 'Drone'],
          ] as Array<[AmbientChannelId, string]>).map(([id, label]) => (
            <button
              key={id}
              onClick={() => toggleSound(id)}
              className={`py-1 rounded-lg text-[10.5px] font-medium cursor-pointer transition ${
                onCh[id] ? 'kala-accent-pill' : 'bg-white/[0.06] text-[#c7bddb] hover:bg-white/[0.12]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <button
          onClick={() => addWater(1)}
          className="w-full py-1.5 px-2.5 rounded-lg bg-white/[0.05] hover:bg-[rgba(var(--accent-rgb),0.16)] flex items-center justify-between text-[11px] cursor-pointer transition"
        >
          <span className="flex items-center gap-1.5 text-[#d9cff0]">
            <Droplets size={12} style={{ color: 'rgb(var(--accent-rgb))' }} /> Water
          </span>
          <span className="font-mono-num text-[#f4f0fa]">
            {waterGlasses}/{settings.waterGoalGlasses} +
          </span>
        </button>
      </div>
    </div>
  );
}

/* ---------------- 4. TASKS & NOTES ---------------- */
export function CompactTasksNotesPage() {
  const tasks = useKalaStore((s) => s.tasks);
  const notes = useKalaStore((s) => s.notes);
  const addTask = useKalaStore((s) => s.addTask);
  const toggleTask = useKalaStore((s) => s.toggleTask);
  const addNote = useKalaStore((s) => s.addNote);
  const toggleStickyNote = useKalaStore((s) => s.toggleStickyNote);
  const showHud = useKalaStore((s) => s.showHud);

  const [mode, setMode] = useState<'tasks' | 'notes'>('tasks');
  const [text, setText] = useState('');

  const handleSubmit = () => {
    if (!text.trim()) return;
    if (mode === 'tasks') {
      const p = parseNaturalTask(text);
      addTask(p);
      showHud({ kind: 'info', label: `Task: ${p.title}` });
    } else {
      addNote(text.trim(), '', ['quick']);
      showHud({ kind: 'info', label: 'Note saved' });
    }
    setText('');
  };

  return (
    <div className="flex flex-col h-full gap-2">
      <div className="flex items-center justify-between">
        <div className="flex gap-1 bg-white/[0.05] p-0.5 rounded-full">
          {(['tasks', 'notes'] as const).map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-medium cursor-pointer transition ${
                mode === m ? 'kala-accent-pill' : 'text-[#9e94b4] hover:text-white'
              }`}
            >
              {m === 'tasks' ? `Tasks (${tasks.filter((t) => !t.done).length})` : `Notes (${notes.length})`}
            </button>
          ))}
        </div>
        <span className="font-mono-num text-[9.5px] text-[#7c7192]">Ctrl+Alt+N</span>
      </div>

      <div className="flex items-center gap-1.5 kala-well rounded-full px-3 py-1">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
          placeholder={mode === 'tasks' ? 'Meeting tomorrow at 10am !high' : 'Write a quick note...'}
          className="flex-1 bg-transparent text-[11.5px] text-[#f4f0fa] placeholder:text-[#7c7192] outline-none"
        />
        <button onClick={handleSubmit} className="w-5 h-5 rounded-full kala-accent-pill flex items-center justify-center cursor-pointer">
          <Plus size={12} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto kala-scroll space-y-0.5 max-h-[76px] pr-0.5">
        {mode === 'tasks'
          ? tasks.slice(0, 3).map((t) => (
              <button
                key={t.id}
                onClick={() => toggleTask(t.id)}
                className="w-full flex items-center gap-2 px-1.5 py-1 rounded-lg hover:bg-white/[0.06] text-left cursor-pointer"
              >
                <span
                  className={`w-3.5 h-3.5 rounded flex items-center justify-center shrink-0 border ${
                    t.done ? 'bg-[rgb(var(--accent-rgb))] border-[rgb(var(--accent-rgb))] text-[#130d20]' : 'border-white/25'
                  }`}
                >
                  {t.done && <Check size={9} strokeWidth={3} />}
                </span>
                <span className={`text-[11.5px] flex-1 truncate ${t.done ? 'line-through text-[#685f7c]' : 'text-[#f4f0fa]'}`}>
                  {t.title}
                </span>
                <span className="font-mono-num text-[9.5px] text-[#9e94b4]">{t.dueTime ?? (t.dueDate === todayISO() ? 'today' : t.dueDate.slice(5))}</span>
              </button>
            ))
          : notes.slice(0, 3).map((n) => (
              <div key={n.id} className="flex items-center gap-2 px-1.5 py-1 rounded-lg hover:bg-white/[0.06]">
                <span className="text-[11.5px] text-[#f4f0fa] flex-1 truncate">{n.title}</span>
                <button
                  onClick={() => toggleStickyNote(n.id)}
                  className="p-1 rounded hover:bg-white/10 cursor-pointer"
                  style={{ color: n.pinnedSticky ? 'rgb(var(--accent-rgb))' : '#9e94b4' }}
                  title="Pin sticky"
                >
                  <Pin size={11} />
                </button>
              </div>
            ))}
      </div>
    </div>
  );
}

/* ---------------- 5. SHELF & CLIPBOARD ---------------- */
export function CompactShelfClipPage() {
  const shelf = useKalaStore((s) => s.shelf);
  const clipboard = useKalaStore((s) => s.clipboard);
  const addShelfItems = useKalaStore((s) => s.addShelfItems);
  const removeShelfItem = useKalaStore((s) => s.removeShelfItem);
  const showHud = useKalaStore((s) => s.showHud);

  const [mode, setMode] = useState<'shelf' | 'clip'>('shelf');
  const [drag, setDrag] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const ingest = (files: FileList | null) => {
    if (!files?.length) return;
    const items: ShelfItem[] = Array.from(files).map((f) => ({
      id: Math.random().toString(36).slice(2, 10),
      name: f.name,
      sizeBytes: f.size,
      mimeType: f.type || 'application/octet-stream',
      addedAt: Date.now(),
      pinned: false,
      localPathHint: f.name,
    }));
    addShelfItems(items);
    showHud({ kind: 'info', label: `${items.length} file(s) in Shelf` });
  };

  return (
    <div className="flex flex-col h-full gap-2">
      <div className="flex items-center justify-between">
        <div className="flex gap-1 bg-white/[0.05] p-0.5 rounded-full">
          {(['shelf', 'clip'] as const).map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-medium cursor-pointer transition ${
                mode === m ? 'kala-accent-pill' : 'text-[#9e94b4] hover:text-white'
              }`}
            >
              {m === 'shelf' ? `Shelf (${shelf.length})` : `Clip (${clipboard.length})`}
            </button>
          ))}
        </div>
        {mode === 'shelf' && (
          <button
            onClick={() => fileRef.current?.click()}
            className="text-[10px] text-[#cbb2ff] hover:underline flex items-center gap-1 cursor-pointer"
          >
            <UploadCloud size={11} /> Upload
          </button>
        )}
        <input ref={fileRef} type="file" multiple className="hidden" onChange={(e) => ingest(e.target.files)} />
      </div>

      {mode === 'shelf' ? (
        <div
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); ingest(e.dataTransfer.files); }}
          className={`flex-1 rounded-xl border border-dashed p-1.5 space-y-0.5 overflow-y-auto kala-scroll max-h-[98px] transition ${
            drag ? 'border-[rgb(var(--accent-rgb))] bg-[rgba(var(--accent-rgb),0.12)]' : 'border-white/15 bg-white/[0.03]'
          }`}
        >
          {shelf.length === 0 ? (
            <div className="h-full flex items-center justify-center text-[11px] text-[#7c7192]">
              Drag &amp; drop files here
            </div>
          ) : (
            shelf.slice(0, 3).map((i) => (
              <div key={i.id} className="flex items-center gap-2 px-1.5 py-1 rounded-lg hover:bg-white/[0.06]">
                <FileText size={12} className="text-[#cbb2ff] shrink-0" />
                <span className="text-[11.5px] text-[#f4f0fa] truncate flex-1">{i.name}</span>
                <span className="font-mono-num text-[9.5px] text-[#9e94b4]">{formatBytes(i.sizeBytes)}</span>
                <button onClick={() => removeShelfItem(i.id)} className="text-[#7c7192] hover:text-white cursor-pointer">
                  <Trash2 size={11} />
                </button>
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto kala-scroll space-y-1 max-h-[96px] pr-0.5">
          {clipboard.slice(0, 4).map((c) => (
            <button
              key={c.id}
              onClick={() => {
                void kalaBridge.copyText(c.text);
                showHud({ kind: 'info', label: 'Clipboard copied' });
              }}
              className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg bg-white/[0.04] hover:bg-[rgba(var(--accent-rgb),0.14)] text-left cursor-pointer transition"
            >
              <Copy size={11} className="text-[#cbb2ff] shrink-0" />
              <span className="text-[11px] text-[#f4f0fa] truncate flex-1">{c.text}</span>
              <span className="font-mono-num text-[9px] text-[#9e94b4] uppercase">{c.kind}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------------- 6. WORLD & QUICK SYSTEM ---------------- */
export function CompactWorldSysPage() {
  const weather = useKalaStore((s) => s.weather);
  const cityId = useKalaStore((s) => s.settings.prayerCityId);
  const micMuted = useKalaStore((s) => s.micMuted);
  const toggleMicMute = useKalaStore((s) => s.toggleMicMute);
  const masterVolume = useKalaStore((s) => s.masterVolume);
  const setMasterVolume = useKalaStore((s) => s.setMasterVolume);
  const setScreenToolsOpen = useKalaStore((s) => s.setScreenToolsOpen);
  const setSettingsOpen = useKalaStore((s) => s.setSettingsOpen);

  const now = new Date();
  const city = useMemo(() => CITY_PRESETS.find((c) => c.id === cityId) ?? CITY_PRESETS[0], [cityId]);
  const schedule = useMemo(() => calculatePrayerTimes(now, city), [city, now.toDateString()]);
  const next = useMemo(() => getNextPrayer(schedule, now), [schedule, now.getMinutes()]);

  return (
    <div className="flex flex-col h-full justify-between gap-2">
      {/* Weather + next prayer summary */}
      <div className="flex items-center justify-between">
        <div>
          <div className="text-[20px] font-bold text-[#f4f0fa] leading-none">
            {weather ? `${weather.tempC}°C` : '--°C'}
            <span className="text-[11.5px] font-normal text-[#9e94b4] ml-2">{city.name}</span>
          </div>
          <div className="text-[10.5px] text-[#cbb2ff] mt-0.5">{weather?.condition ?? 'Loading...'}</div>
        </div>
        <div className="text-right">
          <div className="font-mono-num text-[13px] font-semibold text-[#f4f0fa]">
            {next.next.name} {next.next.timeStr}
          </div>
          <div className="font-mono-num text-[10px]" style={{ color: 'rgb(var(--accent-rgb))' }}>
            -{next.countdown} left
          </div>
        </div>
      </div>

      {/* 5 daily prayers mini row */}
      <div className="grid grid-cols-5 gap-1">
        {schedule
          .filter((p) => p.name !== 'Syuruq')
          .map((p) => {
            const isNext = p.name === next.next.name;
            return (
              <div
                key={p.name}
                className={`rounded-lg py-1 text-center ${
                  isNext ? 'bg-[rgba(var(--accent-rgb),0.22)] border border-[rgba(var(--accent-rgb),0.45)]' : 'bg-white/[0.04]'
                }`}
              >
                <div className="text-[8.5px] text-[#9e94b4]">{p.name}</div>
                <div className="font-mono-num text-[10px] font-medium text-[#f4f0fa]">{p.timeStr}</div>
              </div>
            );
          })}
      </div>

      {/* Quick system controls */}
      <div className="flex items-center gap-2">
        <Volume2 size={13} className="text-[#9e94b4] shrink-0" />
        <input
          type="range"
          min={0}
          max={100}
          value={masterVolume}
          onChange={(e) => setMasterVolume(Number(e.target.value))}
          className="flex-1 kala-range"
        />
        <button
          onClick={toggleMicMute}
          className={`w-7 h-7 rounded-full flex items-center justify-center cursor-pointer ${
            micMuted ? 'kala-accent-pill' : 'bg-white/[0.08] text-[#d9cff0] hover:bg-white/[0.15]'
          }`}
          title="Mic Mute"
        >
          {micMuted ? <MicOff size={12} /> : <Mic size={12} />}
        </button>
        <button
          onClick={() => setScreenToolsOpen(true)}
          className="w-7 h-7 rounded-full bg-white/[0.08] hover:bg-white/[0.15] text-[#d9cff0] flex items-center justify-center cursor-pointer"
          title="OCR / Color Picker"
        >
          <ScanText size={12} />
        </button>
        <button
          onClick={() => setSettingsOpen(true)}
          className="w-7 h-7 rounded-full bg-white/[0.08] hover:bg-white/[0.15] text-[#d9cff0] flex items-center justify-center cursor-pointer"
          title="All Settings"
        >
          <Settings size={12} />
        </button>
      </div>
    </div>
  );
}
