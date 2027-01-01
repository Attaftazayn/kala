import { AnimatePresence, motion } from 'framer-motion';
import { GripVertical, Pause, Play, PinOff, X } from 'lucide-react';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { isTauriRuntime, kalaBridge } from '../core/bridge';
import { resolveThemePreset } from '../core/registry';
import type { NoteItem } from '../core/types';
import { useKalaStore } from '../core/store';
import { MiniWave } from './compact/CompactPages';

/** Register a floating element's live bounding box with Rust cursor poller so it stays clickable & draggable */
function useExtraHitbox(id: string, active: boolean) {
  const ref = useRef<HTMLDivElement>(null);

  const reportNow = () => {
    if (!isTauriRuntime() || !active) return;
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    void kalaBridge.setExtraHitbox(id, r.left, r.top, r.width, r.height);
  };

  const lockForDrag = () => {
    if (!isTauriRuntime()) return;
    void kalaBridge.setIgnoreCursorEvents(false);
    reportNow();
  };

  const unlockAfterDrag = () => {
    if (!isTauriRuntime()) return;
    reportNow();
    const s = useKalaStore.getState();
    const modalOpen = s.settingsOpen || s.commandOpen || s.screenToolsOpen;
    void kalaBridge.setIgnoreCursorEvents(!modalOpen);
  };

  useEffect(() => {
    if (!isTauriRuntime()) return;
    if (!active) {
      void kalaBridge.clearExtraHitbox(id);
      return;
    }
    reportNow();
    const t1 = window.setTimeout(reportNow, 80);
    const t2 = window.setTimeout(reportNow, 260);
    const timer = window.setInterval(reportNow, 120);
    window.addEventListener('resize', reportNow);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearInterval(timer);
      window.removeEventListener('resize', reportNow);
      void kalaBridge.clearExtraHitbox(id);
    };
  }, [id, active]);

  return { ref, reportNow, lockForDrag, unlockAfterDrag };
}

function StickyNoteOverlay({
  note,
  idx,
  boundsRef,
  onUpdate,
  onUnpin,
}: {
  note: NoteItem;
  idx: number;
  boundsRef: RefObject<HTMLDivElement | null>;
  onUpdate: (patch: Partial<NoteItem>) => void;
  onUnpin: () => void;
}) {
  const { ref, reportNow, lockForDrag, unlockAfterDrag } = useExtraHitbox(`sticky-${note.id}`, true);
  return (
    <motion.div
      ref={ref}
      drag
      dragConstraints={boundsRef}
      dragMomentum={false}
      dragElastic={0}
      onDragStart={lockForDrag}
      onDrag={reportNow}
      onDragEnd={unlockAfterDrag}
      initial={{ opacity: 0, scale: 0.92 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      style={{ right: 28 + idx * 20, top: 180 + idx * 24 }}
      className="fixed z-40 rounded-2xl w-[236px] overflow-hidden shadow-2xl bg-[#efe9fa] text-[#1f1730] border border-[#2a1f40]/15 touch-none"
    >
      <div className="flex items-center gap-1.5 px-3 py-2 border-b border-[#2a1f40]/10 cursor-grab active:cursor-grabbing bg-[#e4daf5]/80">
        <GripVertical size={12} className="text-[#2a1f40]/45 shrink-0" />
        <input
          value={note.title}
          onChange={(e) => onUpdate({ title: e.target.value })}
          className="flex-1 bg-transparent text-[12px] font-semibold outline-none min-w-0"
        />
        <button onClick={onUnpin} className="p-1 rounded hover:bg-[#2a1f40]/10 cursor-pointer">
          <PinOff size={12} />
        </button>
      </div>
      <textarea
        value={note.content}
        onChange={(e) => onUpdate({ content: e.target.value })}
        rows={4}
        className="w-full bg-transparent px-3 py-2 text-[11.5px] leading-relaxed outline-none resize-none"
      />
    </motion.div>
  );
}

export function FloatingOverlays() {
  const floatingLyricsOpen = useKalaStore((s) => s.floatingLyricsOpen);
  const setFloatingLyricsOpen = useKalaStore((s) => s.setFloatingLyricsOpen);
  const tracks = useKalaStore((s) => s.tracks);
  const trackIndex = useKalaStore((s) => s.trackIndex);
  const trackPosition = useKalaStore((s) => s.trackPosition);
  const isPlaying = useKalaStore((s) => s.isPlaying);
  const togglePlay = useKalaStore((s) => s.togglePlay);

  const notes = useKalaStore((s) => s.notes);
  const updateNote = useKalaStore((s) => s.updateNote);
  const toggleStickyNote = useKalaStore((s) => s.toggleStickyNote);
  const notchTheme = useKalaStore((s) => s.settings.notchTheme);
  const themeId = useKalaStore((s) => s.settings.themeId);
  const sysLight = typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: light)').matches;
  const activeTheme = resolveThemePreset(themeId, notchTheme, sysLight);
  const isLight = activeTheme.mode === 'light';

  const lyricsHitbox = useExtraHitbox('floating-lyrics', floatingLyricsOpen);
  const boundsRef = useRef<HTMLDivElement>(null);
  const textViewportRef = useRef<HTMLDivElement>(null);
  const textInnerRef = useRef<HTMLSpanElement>(null);
  const [overflowPx, setOverflowPx] = useState(0);

  const track = tracks[trackIndex];
  const hasLyrics = track.lyrics.length > 0;
  const activeIdx = hasLyrics
    ? Math.max(
        0,
        track.lyrics.reduce((acc, l, idx) => (l.time <= trackPosition ? idx : acc), 0),
      )
    : 0;
  const activeLyric = hasLyrics ? track.lyrics[activeIdx] : { time: 0, text: 'Lyrics not available' };
  const nextLyricTime = (hasLyrics ? track.lyrics[activeIdx + 1]?.time : undefined) ?? activeLyric.time + 7;
  const lineProgress = hasLyrics
    ? Math.max(
        0,
        Math.min(1, (trackPosition - activeLyric.time) / Math.max(1, nextLyricTime - activeLyric.time)),
      )
    : 1;
  const words = activeLyric.text.split(' ');
  const stickyNotes = notes.filter((n) => n.pinnedSticky);

  useEffect(() => {
    const vp = textViewportRef.current;
    const inner = textInnerRef.current;
    if (!vp || !inner) {
      setOverflowPx(0);
      return;
    }
    setOverflowPx(Math.max(0, inner.scrollWidth - vp.clientWidth));
  }, [activeLyric.text, floatingLyricsOpen]);

  const panX = overflowPx > 0 ? -Math.round(overflowPx * Math.min(1, Math.max(0, (lineProgress - 0.12) / 0.78))) : 0;

  return (
    <>
      <div ref={boundsRef} className="fixed inset-2 pointer-events-none" aria-hidden="true" />
      <AnimatePresence>
        {floatingLyricsOpen && (
          <motion.div
            ref={lyricsHitbox.ref}
            drag
            dragConstraints={boundsRef}
            dragMomentum={false}
            dragElastic={0}
            onDragStart={lyricsHitbox.lockForDrag}
            onDrag={lyricsHitbox.reportNow}
            onDragEnd={lyricsHitbox.unlockAfterDrag}
            initial={{ opacity: 0, scale: 0.92, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92 }}
            style={{ left: 48, top: 140 }}
            className="fixed z-40 kala-notch-shell kala-notch-adaptive rounded-full px-3.5 py-2 flex items-center gap-2.5 min-w-[290px] max-w-[460px] cursor-grab active:cursor-grabbing select-none touch-none"
          >
            <GripVertical size={13} className="text-[#9e94b4] shrink-0 opacity-75" />
            <MiniWave playing={isPlaying} />
            <div ref={textViewportRef} className="flex-1 min-w-0 overflow-hidden whitespace-nowrap">
              <motion.p
                key={activeLyric.text}
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2 }}
                className="text-[12.5px] font-medium whitespace-nowrap"
              >
                <span
                  ref={textInnerRef}
                  className="inline-flex items-center gap-x-1 whitespace-nowrap transition-transform duration-500 ease-linear"
                  style={{ transform: `translateX(${panX}px)` }}
                >
                  {words.map((w, i) => {
                    const lit = i / Math.max(1, words.length) <= lineProgress + 0.08;
                    return (
                      <span
                        key={i}
                        className="transition-colors duration-300"
                        style={{
                          color: lit
                            ? isLight ? '#141418' : '#f6f3fc'
                            : isLight ? 'rgba(20, 20, 24, 0.34)' : 'rgba(255, 255, 255, 0.38)',
                        }}
                      >
                        {w}
                      </span>
                    );
                  })}
                </span>
              </motion.p>
            </div>
            <button
              onPointerDown={(e) => e.stopPropagation()}
              onClick={togglePlay}
              className="text-[#f4f0fa] hover:opacity-80 cursor-pointer shrink-0"
            >
              {isPlaying ? <Pause size={13} fill="currentColor" /> : <Play size={13} fill="currentColor" />}
            </button>
            <button
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => setFloatingLyricsOpen(false)}
              className="text-[#9e94b4] hover:text-white cursor-pointer shrink-0"
            >
              <X size={13} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {stickyNotes.map((note, idx) => (
          <StickyNoteOverlay
            key={note.id}
            note={note}
            idx={idx}
            boundsRef={boundsRef}
            onUpdate={(patch) => updateNote(note.id, patch)}
            onUnpin={() => toggleStickyNote(note.id)}
          />
        ))}
      </AnimatePresence>
    </>
  );
}
