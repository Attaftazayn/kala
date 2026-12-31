import { motion } from 'framer-motion';
import {
  ExternalLink,
  Loader2,
  Music2,
  Pause,
  Play,
  Repeat,
  Search,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { searchLrclib } from '../../core/services';
import { useKalaStore } from '../../core/store';
import { MiniWave } from '../compact/CompactPages';

function fmtTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function MediaView() {
  const tracks = useKalaStore((s) => s.tracks);
  const trackIndex = useKalaStore((s) => s.trackIndex);
  const isPlaying = useKalaStore((s) => s.isPlaying);
  const trackPosition = useKalaStore((s) => s.trackPosition);
  const shuffle = useKalaStore((s) => s.shuffle);
  const repeat = useKalaStore((s) => s.repeat);
  const masterVolume = useKalaStore((s) => s.masterVolume);
  const floatingLyricsOpen = useKalaStore((s) => s.floatingLyricsOpen);
  const liveLyricsLoadedFor = useKalaStore((s) => s.liveLyricsLoadedFor);

  const togglePlay = useKalaStore((s) => s.togglePlay);
  const nextTrack = useKalaStore((s) => s.nextTrack);
  const prevTrack = useKalaStore((s) => s.prevTrack);
  const seekTrack = useKalaStore((s) => s.seekTrack);
  const toggleShuffle = useKalaStore((s) => s.toggleShuffle);
  const toggleRepeat = useKalaStore((s) => s.toggleRepeat);
  const setMasterVolume = useKalaStore((s) => s.setMasterVolume);
  const setFloatingLyricsOpen = useKalaStore((s) => s.setFloatingLyricsOpen);
  const applyLiveLyrics = useKalaStore((s) => s.applyLiveLyrics);
  const showHud = useKalaStore((s) => s.showHud);

  const [fetchingLrc, setFetchingLrc] = useState(false);
  const [lrcQuery, setLrcQuery] = useState('');
  const [followTick, setFollowTick] = useState(0);
  const lyricsBoxRef = useRef<HTMLDivElement>(null);
  const userScrolledAtRef = useRef(0);
  const resumeTimerRef = useRef<number | null>(null);

  const track = tracks[trackIndex];
  const activeIdx = Math.max(
    0,
    track.lyrics.reduce((acc, l, idx) => (l.time <= trackPosition ? idx : acc), 0),
  );

  const markManualScroll = () => {
    userScrolledAtRef.current = Date.now();
    if (resumeTimerRef.current) window.clearTimeout(resumeTimerRef.current);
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
    if (track.lyrics.length === 0) return;
    if (Date.now() - userScrolledAtRef.current < 3400) return;
    const centerActive = () => {
      const box = lyricsBoxRef.current;
      if (!box) return;
      const line = box.querySelector<HTMLElement>(`[data-lyric-idx="${activeIdx}"]`);
      if (!line) return;
      const target = Math.max(0, line.offsetTop - box.clientHeight / 2 + line.offsetHeight / 2);
      box.scrollTop = Math.round(target);
    };
    const raf = window.requestAnimationFrame(centerActive);
    const t1 = window.setTimeout(centerActive, 200);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(t1);
    };
  }, [activeIdx, track.id, track.lyrics.length, followTick]);

  const handleFetchLrclib = async () => {
    const q = lrcQuery.trim() || `${track.artist} ${track.title}`;
    setFetchingLrc(true);
    const parsed = await searchLrclib('', q);
    setFetchingLrc(false);
    if (parsed) {
      applyLiveLyrics(track.id, parsed);
      showHud({ kind: 'info', label: `Lyrics loaded (${parsed.length} lines)`, sub: 'LRCLIB' });
    } else {
      showHud({ kind: 'info', label: 'Lyrics not found', sub: 'Keeping local lyrics' });
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
      {/* Left: Unified modern album card */}
      <div className="md:col-span-2 flex flex-col justify-between">
        <div className="flex items-center gap-3.5">
          <div
            className="w-[70px] h-[70px] rounded-2xl shrink-0 relative overflow-hidden border border-white/12 flex items-center justify-center shadow-lg"
            style={{ background: `linear-gradient(145deg, ${track.gradient[0]}cc, #181128)` }}
          >
            {track.coverUrl ? (
              <img src={track.coverUrl} alt={track.title} className="w-full h-full object-cover" />
            ) : (
              <Music2 size={28} className="text-white/85" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[16px] font-bold tracking-tight text-[#f4f0fa] truncate">{track.title}</div>
            <div className="text-[12px] text-[#9e94b4] truncate mt-0.5">{track.artist}</div>
            <div className="mt-2 flex items-center gap-2">
              <MiniWave playing={isPlaying} />
              <span className="text-[10.5px] text-[#7c7192] truncate">{track.album}</span>
            </div>
          </div>
        </div>

        {/* Scrubber */}
        <div className="mt-5">
          <input
            type="range"
            min={0}
            max={track.duration}
            value={trackPosition}
            onChange={(e) => seekTrack(Number(e.target.value))}
            className="w-full kala-range"
          />
          <div className="flex justify-between font-mono-num text-[10px] text-[#9e94b4] mt-1.5">
            <span>{fmtTime(trackPosition)}</span>
            <span>{fmtTime(track.duration)}</span>
          </div>
        </div>

        {/* Transport buttons */}
        <div className="flex items-center justify-center gap-2 mt-2.5">
          <button
            onClick={toggleShuffle}
            className={`p-2 rounded-lg cursor-pointer transition ${
              shuffle ? 'text-[#f4f0fa] bg-[#f4f0fa]/14' : 'text-[#9e94b4] hover:text-[#f4f0fa]'
            }`}
            title="Shuffle"
          >
            <Shuffle size={14} />
          </button>
          <button
            onClick={prevTrack}
            className="p-2 rounded-lg text-[#f4f0fa]/80 hover:bg-[#f4f0fa]/10 cursor-pointer transition"
          >
            <SkipBack size={16} />
          </button>
          <button
            onClick={togglePlay}
            className="w-11 h-11 rounded-full kala-accent-pill flex items-center justify-center cursor-pointer hover:scale-105 active:scale-95 transition"
          >
            {isPlaying ? <Pause size={18} /> : <Play size={18} className="ml-0.5" />}
          </button>
          <button
            onClick={nextTrack}
            className="p-2 rounded-lg text-[#f4f0fa]/80 hover:bg-[#f4f0fa]/10 cursor-pointer transition"
          >
            <SkipForward size={16} />
          </button>
          <button
            onClick={toggleRepeat}
            className={`p-2 rounded-lg cursor-pointer transition ${
              repeat ? 'text-[#f4f0fa] bg-[#f4f0fa]/14' : 'text-[#9e94b4] hover:text-[#f4f0fa]'
            }`}
            title="Repeat"
          >
            <Repeat size={14} />
          </button>
        </div>

        {/* Volume + Float pill */}
        <div className="flex items-center gap-2.5 mt-4 pt-3 border-t border-[#f4f0fa]/10">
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
            onClick={() => setFloatingLyricsOpen(!floatingLyricsOpen)}
            className={`px-2.5 py-1 rounded-md font-mono-num text-[9.5px] uppercase flex items-center gap-1 shrink-0 cursor-pointer transition ${
              floatingLyricsOpen ? 'kala-accent-pill' : 'kala-btn text-[#f4f0fa]'
            }`}
            title="Pop out floating lyrics"
          >
            <ExternalLink size={10} /> Float
          </button>
        </div>
      </div>

      {/* Right: Synced Lyrics Sheet */}
      <div className="md:col-span-3 md:border-l border-[#f4f0fa]/10 md:pl-4 flex flex-col">
        <div className="flex items-center gap-2 mb-3">
          <div className="relative flex-1">
            <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#9e94b4]" />
            <input
              value={lrcQuery}
              onChange={(e) => setLrcQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && void handleFetchLrclib()}
              placeholder={`Search LRCLIB lyrics (${track.title})...`}
              className="w-full kala-well rounded-lg pl-7 pr-2.5 py-1.5 text-[11.5px] text-[#f4f0fa] placeholder:text-[#6d6382] outline-none focus:border-[#f4f0fa]/30"
            />
          </div>
          <button
            onClick={() => void handleFetchLrclib()}
            disabled={fetchingLrc}
            className="kala-btn px-3 py-1.5 rounded-lg font-mono-num text-[10px] uppercase flex items-center gap-1 shrink-0 cursor-pointer"
          >
            {fetchingLrc ? <Loader2 size={12} className="animate-spin" /> : 'LRCLIB'}
          </button>
        </div>

        <div
          ref={lyricsBoxRef}
          onWheel={(e) => {
            e.stopPropagation();
            markManualScroll();
          }}
          className="relative h-[188px] overflow-y-auto kala-scroll space-y-1 pr-1 py-12 overscroll-contain"
        >
          {track.lyrics.map((line, i) => {
            const active = i === activeIdx;
            return (
              <motion.button
                key={`${track.id}-${i}`}
                data-lyric-idx={i}
                onClick={() => {
                  userScrolledAtRef.current = 0;
                  seekTrack(line.time);
                  setFollowTick((n) => n + 1);
                }}
                animate={{
                  opacity: active ? 1 : Math.abs(i - activeIdx) === 1 ? 0.56 : 0.25,
                  x: active ? 4 : 0,
                }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className={`w-full text-left px-2.5 py-1.5 rounded-lg flex items-baseline gap-3 cursor-pointer border-l-2 ${
                  active
                    ? 'bg-[#f4f0fa]/[0.07] border-[rgb(var(--accent-rgb))] font-semibold text-[#f4f0fa] text-[13.5px]'
                    : 'border-transparent text-[12px] text-[#cfc4e3] hover:bg-[#f4f0fa]/[0.04]'
                }`}
              >
                <span className="font-mono-num text-[9.5px] text-[#9e94b4] shrink-0">{fmtTime(line.time)}</span>
                <span>{line.text}</span>
              </motion.button>
            );
          })}
        </div>

        <div className="mt-2.5 pt-2 border-t border-[#f4f0fa]/10 flex items-center justify-between font-mono-num text-[9.5px] text-[#9e94b4] uppercase">
          <span>{liveLyricsLoadedFor === track.id ? 'LIVE · LRCLIB' : 'LOCAL · CLICK ANY LINE TO SEEK'}</span>
          <span>CTRL+ALT+M</span>
        </div>
      </div>
    </div>
  );
}
