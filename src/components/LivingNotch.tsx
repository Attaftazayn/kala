import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRightLeft,
  Bot,
  CalendarCheck,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  ExternalLink,
  FolderArchive,
  Globe2,
  Home,
  Info,
  Keyboard,
  LayoutGrid,
  Lock,
  LockOpen,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Music2,
  Pause,
  Play,
  ScanText,
  Settings,
  SlidersHorizontal,
  StickyNote,
  Sun,
  Timer,
  Volume2,
  VolumeX,
  BatteryCharging,
  type LucideIcon,
} from 'lucide-react';
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { isTauriRuntime, kalaBridge } from '../core/bridge';
import { getManifest, resolveThemePreset } from '../core/registry';
import { useKalaStore } from '../core/store';
import type { ModuleId, NotchPosition } from '../core/types';
import {
  CompactAIPage,
  CompactFocusPage,
  CompactMediaPage,
  CompactShelfClipPage,
  CompactTasksNotesPage,
  CompactWorldSysPage,
  MiniWave,
} from './compact/CompactPages';
import { CompactCalendarPage } from './compact/CompactCalendarPage';
import { CompactConvertPage } from './compact/CompactConvertPage';
import { CompactOcrPage } from './compact/CompactOcrPage';
import { CompactTodayPage } from './compact/CompactTodayPage';
import { KalaMark } from './motion/KalaMotion';
import { MiniWidgetCard } from './widgets/MiniWidgets';

const AIView = lazy(() => import('./modules/AIView').then((m) => ({ default: m.AIView })));
const AudioHudView = lazy(() => import('./modules/AudioHudView').then((m) => ({ default: m.AudioHudView })));
const ClipboardView = lazy(() => import('./modules/ClipboardView').then((m) => ({ default: m.ClipboardView })));
const ConvertView = lazy(() => import('./modules/ConvertView').then((m) => ({ default: m.ConvertView })));
const FocusView = lazy(() => import('./modules/FocusView').then((m) => ({ default: m.FocusView })));
const MediaView = lazy(() => import('./modules/MediaView').then((m) => ({ default: m.MediaView })));
const NotesView = lazy(() => import('./modules/NotesView').then((m) => ({ default: m.NotesView })));
const ShelfView = lazy(() => import('./modules/ShelfView').then((m) => ({ default: m.ShelfView })));
const TasksView = lazy(() => import('./modules/TasksView').then((m) => ({ default: m.TasksView })));
const TodayView = lazy(() => import('./modules/TodayView').then((m) => ({ default: m.TodayView })));
const WidgetsView = lazy(() => import('./modules/WidgetsView').then((m) => ({ default: m.WidgetsView })));
const WorldView = lazy(() => import('./modules/WorldView').then((m) => ({ default: m.WorldView })));

const ALL_COMPACT_PAGES: Array<{
  id: string;
  label: string;
  icon: LucideIcon;
  fullModule: ModuleId;
  color: string;
}> = [
  { id: 'today', label: 'Today', icon: Home, fullModule: 'today', color: '#38bdf8' },
  { id: 'media', label: 'Media', icon: Music2, fullModule: 'media', color: '#f43f5e' },
  { id: 'ai', label: 'Ask AI', icon: Bot, fullModule: 'ai', color: '#3b82f6' },
  { id: 'ocr', label: 'OCR', icon: ScanText, fullModule: 'clipboard', color: '#10b981' },
  { id: 'convert', label: 'Convert', icon: ArrowRightLeft, fullModule: 'convert', color: '#06b6d4' },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays, fullModule: 'tasks', color: '#f59e0b' },
  { id: 'widgets', label: 'Widgets', icon: LayoutGrid, fullModule: 'widgets', color: '#22c55e' },
  { id: 'focus', label: 'Focus', icon: Timer, fullModule: 'focus', color: '#ef4444' },
  { id: 'tasks', label: 'Tasks', icon: CalendarCheck, fullModule: 'tasks', color: '#2563eb' },
  { id: 'shelf', label: 'Shelf', icon: FolderArchive, fullModule: 'shelf', color: '#eab308' },
  { id: 'world', label: 'World', icon: Globe2, fullModule: 'world', color: '#0ea5e9' },
];

const MODULE_ICONS: Record<ModuleId, ReactNode> = {
  today: <Home size={13} />,
  media: <Music2 size={13} />,
  ai: <Bot size={13} />,
  widgets: <LayoutGrid size={13} />,
  notes: <StickyNote size={13} />,
  tasks: <CalendarCheck size={13} />,
  focus: <Timer size={13} />,
  shelf: <FolderArchive size={13} />,
  clipboard: <ClipboardList size={13} />,
  convert: <ArrowRightLeft size={13} />,
  audio: <SlidersHorizontal size={13} />,
  world: <Globe2 size={13} />,
};

/** Auto-panning marquee lyric line with soft edge fade masks so long lyrics never truncate mid-word */
function MarqueeLyric({
  text,
  progress,
  className = '',
}: {
  text: string;
  progress: number;
  className?: string;
}) {
  const vpRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLSpanElement>(null);
  const [overflowPx, setOverflowPx] = useState(0);

  useEffect(() => {
    const measure = () => {
      if (!vpRef.current || !innerRef.current) {
        setOverflowPx(0);
        return;
      }
      setOverflowPx(Math.max(0, innerRef.current.scrollWidth - vpRef.current.clientWidth));
    };
    measure();
    const t = window.setTimeout(measure, 120);
    return () => window.clearTimeout(t);
  }, [text]);

  const panX =
    overflowPx > 0
      ? -Math.round(overflowPx * Math.min(1, Math.max(0, (progress - 0.12) / 0.72)))
      : 0;

  return (
    <div
      ref={vpRef}
      className={`overflow-hidden whitespace-nowrap ${className}`}
      style={
        overflowPx > 0
          ? {
              maskImage:
                'linear-gradient(to right, transparent 0%, black 10px, black calc(100% - 10px), transparent 100%)',
              WebkitMaskImage:
                'linear-gradient(to right, transparent 0%, black 10px, black calc(100% - 10px), transparent 100%)',
            }
          : undefined
      }
    >
      <span
        ref={innerRef}
        className="inline-block whitespace-nowrap transition-transform duration-500 ease-linear"
        style={{ transform: `translateX(${panX}px)` }}
      >
        {text}
      </span>
    </div>
  );
}

/** Seamless concave SVG ears sized inside the straight edge tangent (zero subpixel seam) */
function NotchEars({ pos, size, fill }: { pos: NotchPosition; size: number; fill: string }) {
  const hPath = 'M 0 0 L 100 0 L 100 100 A 100 100 0 0 0 0 0 Z';
  const vPath = 'M 0 0 L 0 100 L 100 100 A 100 100 0 0 1 0 0 Z';
  const svgProps = {
    width: size,
    height: size,
    viewBox: '0 0 100 100',
    className: 'pointer-events-none absolute block',
    'aria-hidden': true as const,
  };

  if (pos === 'top') {
    return (
      <>
        <svg {...svgProps} style={{ right: 'calc(100% - 1px)', top: 0 }}>
          <path d={hPath} fill={fill} />
        </svg>
        <svg {...svgProps} style={{ left: 'calc(100% - 1px)', top: 0, transform: 'scaleX(-1)' }}>
          <path d={hPath} fill={fill} />
        </svg>
      </>
    );
  }
  if (pos === 'bottom') {
    return (
      <>
        <svg {...svgProps} style={{ right: 'calc(100% - 1px)', bottom: 0, transform: 'scaleY(-1)' }}>
          <path d={hPath} fill={fill} />
        </svg>
        <svg {...svgProps} style={{ left: 'calc(100% - 1px)', bottom: 0, transform: 'scale(-1, -1)' }}>
          <path d={hPath} fill={fill} />
        </svg>
      </>
    );
  }
  if (pos === 'left') {
    return (
      <>
        <svg {...svgProps} style={{ left: 0, bottom: 'calc(100% - 1px)' }}>
          <path d={vPath} fill={fill} />
        </svg>
        <svg {...svgProps} style={{ left: 0, top: 'calc(100% - 1px)', transform: 'scaleY(-1)' }}>
          <path d={vPath} fill={fill} />
        </svg>
      </>
    );
  }
  return (
    <>
      <svg {...svgProps} style={{ right: 0, bottom: 'calc(100% - 1px)', transform: 'scaleX(-1)' }}>
        <path d={vPath} fill={fill} />
      </svg>
      <svg {...svgProps} style={{ right: 0, top: 'calc(100% - 1px)', transform: 'scale(-1, -1)' }}>
        <path d={vPath} fill={fill} />
      </svg>
    </>
  );
}

export function LivingNotch() {
  const notchState = useKalaStore((s) => s.notchState);
  const setNotchState = useKalaStore((s) => s.setNotchState);
  const notchExpandedFull = useKalaStore((s) => s.notchExpandedFull);
  const setNotchExpandedFull = useKalaStore((s) => s.setNotchExpandedFull);
  const notchPinned = useKalaStore((s) => s.notchPinned);
  const setNotchPinned = useKalaStore((s) => s.setNotchPinned);
  const activeCompactPage = useKalaStore((s) => s.activeCompactPage);
  const setActiveCompactPage = useKalaStore((s) => s.setActiveCompactPage);
  const activeModule = useKalaStore((s) => s.activeModule);
  const setActiveModule = useKalaStore((s) => s.setActiveModule);
  const settings = useKalaStore((s) => s.settings);
  const setSettingsOpen = useKalaStore((s) => s.setSettingsOpen);
  const setScreenToolsOpen = useKalaStore((s) => s.setScreenToolsOpen);

  const tracks = useKalaStore((s) => s.tracks);
  const trackIndex = useKalaStore((s) => s.trackIndex);
  const trackPosition = useKalaStore((s) => s.trackPosition);
  const isPlaying = useKalaStore((s) => s.isPlaying);
  const hasMediaSession = useKalaStore((s) => s.hasMediaSession);
  const weather = useKalaStore((s) => s.weather);
  const battery = useKalaStore((s) => s.battery);
  const taskbarColor = useKalaStore((s) => s.taskbarColor);
  const togglePlay = useKalaStore((s) => s.togglePlay);
  const focusRunning = useKalaStore((s) => s.focusRunning);
  const focusRemainingSec = useKalaStore((s) => s.focusRemainingSec);
  const focusMode = useKalaStore((s) => s.focusMode);
  const lyricsMode = useKalaStore((s) => s.lyricsMode);
  const aiMsgCount = useKalaStore((s) => s.aiMessages.length);
  const floatingLyricsOpen = useKalaStore((s) => s.floatingLyricsOpen);
  const setFloatingLyricsOpen = useKalaStore((s) => s.setFloatingLyricsOpen);
  const queueConvertPaths = useKalaStore((s) => s.queueConvertPaths);
  const queueConvertFiles = useKalaStore((s) => s.queueConvertFiles);
  const hudToast = useKalaStore((s) => s.hudToast);
  const showNotchHud = Boolean(hudToast) && notchState !== 'expanded';
  const hasMediaPaused = !isPlaying && hasMediaSession;
  const mediaActive = isPlaying && hasMediaSession;
  const focusLabel = `${String(Math.floor(focusRemainingSec / 60)).padStart(2, '0')}:${String(
    focusRemainingSec % 60,
  ).padStart(2, '0')}`;
  const idleRightLabel = weather
    ? `${weather.tempC}°`
    : new Date().toLocaleDateString('en-US', { day: 'numeric', month: 'short' });
  const hitboxRef = useRef<HTMLDivElement>(null);

  const [dir, setDir] = useState(1);
  const [aiBusy, setAiBusy] = useState(false);
  const [dotsHover, setDotsHover] = useState(false);
  const [isFileDragging, setIsFileDragging] = useState(false);
  const [vw, setVw] = useState(() => (typeof window !== 'undefined' ? window.innerWidth : 1280));
  const [sysLight, setSysLight] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: light)').matches : false,
  );
  const [clock, setClock] = useState(() =>
    new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false }).replace('.', ':'),
  );

  const hoverTimer = useRef<number | null>(null);
  const leaveTimer = useRef<number | null>(null);
  const pageSwitchGraceUntilRef = useRef(0);

  // Track viewport width numerically & OS color scheme for Auto light/dark notch
  useEffect(() => {
    const onResize = () => setVw(window.innerWidth);
    window.addEventListener('resize', onResize);
    const mq = window.matchMedia('(prefers-color-scheme: light)');
    const onMq = (e: MediaQueryListEvent) => setSysLight(e.matches);
    mq.addEventListener('change', onMq);
    return () => {
      window.removeEventListener('resize', onResize);
      mq.removeEventListener('change', onMq);
    };
  }, []);

  // Organic Dynamic Island spring physics (noticeable fluid settle, zero stiffness, GPU-light!)
  const isFast = settings.animSpeed === 'fast';
  const morphSpring = isFast
    ? { type: 'spring' as const, stiffness: 440, damping: 30, mass: 0.72 }
    : { type: 'spring' as const, stiffness: 250, damping: 22, mass: 0.85 };
  const slideSpring = isFast
    ? { type: 'spring' as const, stiffness: 480, damping: 34, mass: 0.68 }
    : { type: 'spring' as const, stiffness: 300, damping: 25, mass: 0.8 };

  useEffect(() => {
    const id = window.setInterval(() => {
      setClock(
        new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false }).replace('.', ':'),
      );
    }, 10000);
    return () => window.clearInterval(id);
  }, []);

  const pages = useMemo(
    () =>
      ALL_COMPACT_PAGES.filter((p) => {
        if (p.id === 'widgets' && !settings.showWidgetsPage) return false;
        return settings.enabledPages.length === 0 || settings.enabledPages.includes(p.id);
      }),
    [settings.showWidgetsPage, settings.enabledPages],
  );

  const pageIdx = Math.max(
    0,
    pages.findIndex((p) => p.id === activeCompactPage),
  );
  const currentPage = pages[pageIdx] ?? pages[0];

  const goTo = (nextIdx: number) => {
    if (pages.length === 0) return;
    const wrapped = (nextIdx + pages.length) % pages.length;
    pageSwitchGraceUntilRef.current = Date.now() + 1100;
    if (leaveTimer.current) {
      window.clearTimeout(leaveTimer.current);
      leaveTimer.current = null;
    }
    setDir(wrapped >= pageIdx ? 1 : -1);
    setActiveCompactPage(pages[wrapped].id);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (notchState !== 'expanded' || notchExpandedFull) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowRight') goTo(pageIdx + 1);
      if (e.key === 'ArrowLeft') goTo(pageIdx - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Global drag-and-drop listener: dragging a file onto the notch from Explorer works in ANY state (even while playing music!)
  useEffect(() => {
    const enterDrag = () => {
      setIsFileDragging(true);
      pageSwitchGraceUntilRef.current = Date.now() + 2500;
      if (leaveTimer.current) {
        window.clearTimeout(leaveTimer.current);
        leaveTimer.current = null;
      }
      setNotchExpandedFull(false);
      setNotchState('expanded');
    };

    let unlistenTauri: (() => void) | undefined;
    if (isTauriRuntime()) {
      void import('@tauri-apps/api/webview')
        .then(({ getCurrentWebview }) =>
          getCurrentWebview().onDragDropEvent((ev) => {
            if (ev.payload.type === 'enter' || ev.payload.type === 'over') {
              enterDrag();
            } else if (ev.payload.type === 'leave') {
              setIsFileDragging(false);
            } else if (ev.payload.type === 'drop') {
              setIsFileDragging(false);
              const paths = ev.payload.paths ?? [];
              if (paths.length > 0) {
                pageSwitchGraceUntilRef.current = Date.now() + 3000;
                queueConvertPaths(paths);
              }
            }
          }),
        )
        .then((fn) => {
          unlistenTauri = fn;
        })
        .catch(() => {});
    }

    let dragDepth = 0;
    const onWinEnter = (e: DragEvent) => {
      if (e.dataTransfer?.types?.includes('Files')) {
        dragDepth++;
        enterDrag();
      }
    };
    const onWinOver = (e: DragEvent) => {
      if (e.dataTransfer?.types?.includes('Files')) {
        e.preventDefault();
      }
    };
    const onWinLeave = (e: DragEvent) => {
      if (e.dataTransfer?.types?.includes('Files')) {
        dragDepth = Math.max(0, dragDepth - 1);
        if (dragDepth === 0) setIsFileDragging(false);
      }
    };
    const onWinDrop = (e: DragEvent) => {
      dragDepth = 0;
      setIsFileDragging(false);
      if (e.dataTransfer?.files?.length && !isTauriRuntime()) {
        e.preventDefault();
        pageSwitchGraceUntilRef.current = Date.now() + 3000;
        queueConvertFiles(Array.from(e.dataTransfer.files));
      }
    };
    window.addEventListener('dragenter', onWinEnter);
    window.addEventListener('dragover', onWinOver);
    window.addEventListener('dragleave', onWinLeave);
    window.addEventListener('drop', onWinDrop);
    return () => {
      unlistenTauri?.();
      window.removeEventListener('dragenter', onWinEnter);
      window.removeEventListener('dragover', onWinOver);
      window.removeEventListener('dragleave', onWinLeave);
      window.removeEventListener('drop', onWinDrop);
    };
  }, [queueConvertPaths, queueConvertFiles, setNotchExpandedFull, setNotchState]);

  // Also protect hover during lyrics-wide ↔ compact transitions
  useEffect(() => {
    pageSwitchGraceUntilRef.current = Date.now() + 1100;
  }, [currentPage?.id, lyricsMode]);

  useEffect(() => () => {
    if (hoverTimer.current) window.clearTimeout(hoverTimer.current);
    if (leaveTimer.current) window.clearTimeout(leaveTimer.current);
  }, []);

  // Report live hitbox bounds to Rust cursor poller (eliminates Windows click-through hover deadlock!)
  useEffect(() => {
    if (!isTauriRuntime()) return;
    const report = () => {
      const el = hitboxRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      void kalaBridge.setNotchHitbox(r.left, r.top, r.width, r.height);
    };
    const id = window.setTimeout(report, 60);
    const interval = window.setInterval(report, 240);
    window.addEventListener('resize', report);
    return () => {
      window.clearTimeout(id);
      window.clearInterval(interval);
      window.removeEventListener('resize', report);
    };
  });

  const handleMouseEnter = () => {
    if (settings.openTrigger !== 'hover') return;
    if (leaveTimer.current) window.clearTimeout(leaveTimer.current);
    if (notchState === 'idle') {
      hoverTimer.current = window.setTimeout(() => {
        setNotchExpandedFull(false);
        setNotchState('expanded');
      }, isFast ? 50 : 90);
    }
  };

  const handleMouseLeave = () => {
    if (settings.openTrigger !== 'hover' || notchExpandedFull || notchPinned) return;
    const focused = document.activeElement?.tagName;
    if (focused === 'INPUT' || focused === 'TEXTAREA' || focused === 'SELECT') return;
    if (hoverTimer.current) window.clearTimeout(hoverTimer.current);
    const inGrace = Date.now() < pageSwitchGraceUntilRef.current;
    const delayMs = inGrace ? 1150 : 520;
    leaveTimer.current = window.setTimeout(() => {
      setNotchState('idle');
    }, delayMs);
  };

  const track = tracks[trackIndex];
  const activeLyricIdx =
    track.lyrics.length > 0
      ? Math.max(
          0,
          track.lyrics.reduce((acc, l, idx) => (l.time <= trackPosition ? idx : acc), 0),
        )
      : 0;
  const activeLyricObj = track.lyrics.length > 0 ? track.lyrics[activeLyricIdx] : null;
  const activeLyricLine = activeLyricObj ? activeLyricObj.text : 'Lyrics not available';
  const nextLyricTime =
    (activeLyricObj ? track.lyrics[activeLyricIdx + 1]?.time : undefined) ??
    (activeLyricObj ? activeLyricObj.time + 7 : 7);
  const lyricLineProgress = activeLyricObj
    ? Math.max(0, Math.min(1, (trackPosition - activeLyricObj.time) / Math.max(1, nextLyricTime - activeLyricObj.time)))
    : 0;
  const showLyricsWide =
    notchState === 'expanded' && !notchExpandedFull && currentPage?.id === 'media' && lyricsMode;
  const showLyricsPill =
    notchState === 'idle' && lyricsMode && !showNotchHud;
  const batteryPct01 = battery.available ? Math.max(0.04, Math.min(1, battery.percent / 100)) : 1;
  const batteryRingColor = !battery.available
    ? '#10b981'
    : battery.charging
      ? '#10b981'
      : battery.percent <= 15
        ? '#ef4444'
        : battery.percent <= 30
          ? '#f59e0b'
          : '#10b981';
  const ringTooltip = focusRunning
    ? `Focus ${focusLabel} — click to open`
    : battery.available
      ? `Battery ${battery.percent}%${battery.charging ? ' (Charging)' : ''} — click to open`
      : 'AC Connected — click to open';
  // Ring always reflects real laptop battery (only switches to focus countdown while Pomodoro runs)
  const ringPct = focusRunning
    ? Math.max(
        0,
        Math.min(
          1,
          1 -
            focusRemainingSec /
              Math.max(1, (focusMode === 'focus' ? settings.pomodoroFocusMin : settings.pomodoroBreakMin) * 60),
        ),
      )
    : batteryPct01;
  const miniRingC = 2 * Math.PI * 5.5;

  const isSplit = settings.notchMode === 'split';
  const isGlass = settings.glassEnabled;
  const isFloating = settings.notchAttach === 'floating';
  const isAttached = !isFloating;
  const pos: NotchPosition = settings.notchPosition ?? 'top';
  const isSide = pos === 'left' || pos === 'right';
  const isSideIdle = isSide && notchState === 'idle' && !showNotchHud && !showLyricsPill;
  const activeTheme = resolveThemePreset(settings.themeId, settings.notchTheme, sysLight);
  const isLightNotch = activeTheme.mode === 'light';
  const isAIView =
    notchState === 'expanded' && !notchExpandedFull && currentPage?.id === 'ai';
  const [clockH, clockM] = clock.split(':');
  const hudAccentColor = !hudToast
    ? 'rgb(var(--accent-rgb))'
    : hudToast.kind === 'volume'
      ? '#3b82f6'
      : hudToast.kind === 'brightness' || hudToast.kind === 'caps'
        ? '#f59e0b'
        : hudToast.kind === 'mic'
          ? hudToast.label.includes('Muted') || hudToast.label.includes('Dibisukan')
            ? '#ef4444'
            : '#10b981'
          : hudToast.kind === 'battery'
            ? '#10b981'
            : 'rgb(var(--accent-rgb))';
  const idleRingColor = focusRunning
    ? focusMode === 'focus'
      ? '#3b82f6'
      : '#f59e0b'
    : batteryRingColor;

  // Stable compact dimensions keep the shell steady across page switches so hover never drops unexpectedly!
  const targetWidth = isSideIdle
    ? 34
    : Math.min(
        showNotchHud
          ? 276
          : showLyricsPill
            ? isSide
              ? 320
              : 436
            : notchState === 'idle'
              ? 152
              : notchState === 'compact'
                ? 308
                : notchExpandedFull
                  ? 960
                  : showLyricsWide
                    ? 668
                    : 540,
        Math.max(120, vw - 24),
      );
  const targetHeight = isSideIdle
    ? 148
    : showNotchHud
      ? 40
      : showLyricsPill
        ? 34
        : notchState === 'idle'
          ? 28
          : notchState === 'compact'
            ? 38
            : notchExpandedFull
              ? activeModule === 'today'
                ? 454
                : 368
              : isAIView && aiMsgCount > 0
                ? 268
                : 224;

  const isBottomAttached = pos === 'bottom' && isAttached && !isGlass;
  const bottomFallback = activeTheme.surface;
  const bottomSurfaceHex = isBottomAttached ? taskbarColor ?? bottomFallback : null;
  const bottomIsLight = (() => {
    if (!bottomSurfaceHex || bottomSurfaceHex.length !== 7) return isLightNotch;
    const r = parseInt(bottomSurfaceHex.slice(1, 3), 16);
    const g = parseInt(bottomSurfaceHex.slice(3, 5), 16);
    const b = parseInt(bottomSurfaceHex.slice(5, 7), 16);
    return (0.299 * r + 0.587 * g + 0.114 * b) > 155;
  })();
  const bottomAdaptiveClass = isBottomAttached
    ? bottomIsLight
      ? 'kala-notch-shell-bottom kala-notch-adaptive'
      : 'kala-notch-shell-bottom'
    : '';

  // Apply curated theme surface palette (or sample Windows taskbar dynamically when bottom-attached solid)
  const glassOpacity = Math.max(0.32, Math.min(0.88, (settings.glassTint / 100) * 0.68));
  const surfaceStyle = isGlass
    ? {
        backdropFilter: `blur(${settings.glassBlur}px) saturate(185%)`,
        WebkitBackdropFilter: `blur(${settings.glassBlur}px) saturate(185%)`,
        background: isLightNotch
          ? `linear-gradient(180deg, rgba(${activeTheme.glassTopRgb}, ${Math.min(0.92, glassOpacity + 0.16)}) 0%, rgba(${activeTheme.glassBottomRgb}, ${Math.min(0.94, glassOpacity + 0.18)}) 100%)`
          : `linear-gradient(180deg, rgba(${activeTheme.glassTopRgb}, ${glassOpacity}) 0%, rgba(${activeTheme.glassBottomRgb}, ${Math.min(0.92, glassOpacity + 0.12)}) 100%)`,
      }
    : { background: bottomSurfaceHex ?? activeTheme.surface };

  const earFill = bottomSurfaceHex ?? activeTheme.surface;
  const earSize = isSideIdle
    ? 12
    : notchState === 'idle'
      ? 12
      : notchState === 'compact'
        ? 16
        : 18;
  const capsuleClass = isGlass
    ? 'kala-notch-glass kala-notch-adaptive'
    : isBottomAttached
      ? bottomAdaptiveClass
      : isAttached
        ? 'kala-notch-shell-attached kala-notch-adaptive'
        : 'kala-notch-shell kala-notch-adaptive';

  // Edge-aware rounded corners (flat flush side when attached, full pill when floating!)
  const closedR = isSideIdle ? 17 : notchState === 'expanded' ? 28 : isFloating ? 18 : 16;
  const radii = isFloating
    ? {
        borderTopLeftRadius: closedR,
        borderTopRightRadius: closedR,
        borderBottomLeftRadius: closedR,
        borderBottomRightRadius: closedR,
      }
    : pos === 'top'
      ? {
          borderTopLeftRadius: 0,
          borderTopRightRadius: 0,
          borderBottomLeftRadius: notchState === 'expanded' ? 28 : 16,
          borderBottomRightRadius: notchState === 'expanded' ? 28 : 16,
        }
      : pos === 'bottom'
        ? {
            borderTopLeftRadius: notchState === 'expanded' ? 28 : 16,
            borderTopRightRadius: notchState === 'expanded' ? 28 : 16,
            borderBottomLeftRadius: 0,
            borderBottomRightRadius: 0,
          }
        : pos === 'left'
          ? {
              borderTopLeftRadius: 0,
              borderBottomLeftRadius: 0,
              borderTopRightRadius: isSideIdle ? 17 : notchState === 'expanded' ? 28 : 16,
              borderBottomRightRadius: isSideIdle ? 17 : notchState === 'expanded' ? 28 : 16,
            }
          : {
              borderTopRightRadius: 0,
              borderBottomRightRadius: 0,
              borderTopLeftRadius: isSideIdle ? 17 : notchState === 'expanded' ? 28 : 16,
              borderBottomLeftRadius: isSideIdle ? 17 : notchState === 'expanded' ? 28 : 16,
            };

  const originMap: Record<NotchPosition, string> = {
    top: 'top center',
    bottom: 'bottom center',
    left: 'left center',
    right: 'right center',
  };

  const wrapperPosClass =
    pos === 'top'
      ? `inset-x-0 flex justify-center ${isFloating ? 'top-3' : 'top-0'}`
      : pos === 'bottom'
        ? `inset-x-0 flex justify-center ${isFloating ? 'bottom-3' : 'bottom-0'}`
        : pos === 'left'
          ? `inset-y-0 flex items-center ${isFloating ? 'left-3' : 'left-0'}`
          : `inset-y-0 flex items-center ${isFloating ? 'right-3' : 'right-0'}`;

  const renderCompactPage = () => {
    switch (currentPage?.id) {
      case 'today':
        return <CompactTodayPage />;
      case 'media':
        return <CompactMediaPage clock={clock} />;
      case 'ai':
        return <CompactAIPage onThinkingChange={setAiBusy} />;
      case 'ocr':
        return <CompactOcrPage />;
      case 'convert':
        return <CompactConvertPage />;
      case 'calendar':
        return <CompactCalendarPage />;
      case 'widgets':
        return (
          <div className="grid grid-cols-2 gap-2.5 h-full py-1">
            <MiniWidgetCard id={settings.widgetLeft} />
            <MiniWidgetCard id={settings.widgetRight} />
          </div>
        );
      case 'focus':
        return <CompactFocusPage />;
      case 'tasks':
        return <CompactTasksNotesPage />;
      case 'shelf':
        return <CompactShelfClipPage />;
      case 'world':
        return <CompactWorldSysPage />;
      default:
        return <CompactMediaPage clock={clock} />;
    }
  };

  const renderFullModule = () => {
    switch (activeModule) {
      case 'today':
        return <TodayView />;
      case 'media':
        return <MediaView />;
      case 'ai':
        return <AIView />;
      case 'widgets':
        return <WidgetsView />;
      case 'notes':
        return <NotesView />;
      case 'tasks':
        return <TasksView />;
      case 'focus':
        return <FocusView />;
      case 'shelf':
        return <ShelfView />;
      case 'clipboard':
        return <ClipboardView />;
      case 'convert':
        return <ConvertView />;
      case 'audio':
        return <AudioHudView />;
      case 'world':
        return <WorldView />;
    }
  };

  // SPLIT mode when idle or compact (stays split even in Lyrics mode; horizontal on top/bottom, vertical rail on left/right!)
  if (isSplit && (notchState === 'idle' || notchState === 'compact') && !showNotchHud) {
    const splitCapsuleClass = isGlass
      ? 'kala-notch-glass kala-notch-adaptive'
      : 'kala-notch-shell kala-notch-adaptive';
    const splitPosClass =
      pos === 'top'
        ? 'inset-x-0 top-3 flex-row justify-center px-4'
        : pos === 'bottom'
          ? 'inset-x-0 bottom-3 flex-row justify-center px-4'
          : pos === 'left'
            ? 'inset-y-0 left-3 flex-col justify-center py-4'
            : 'inset-y-0 right-3 flex-col justify-center py-4';
    return (
      <div
        className={`fixed z-30 flex items-center justify-center pointer-events-none ${splitPosClass}`}
      >
        <div
          ref={hitboxRef}
          onMouseLeave={handleMouseLeave}
          className={`flex items-center gap-2 pointer-events-auto ${isSide ? 'flex-col' : 'flex-row'}`}
        >
        {mediaActive ? (
          <motion.button
            key="split-play"
            initial={{ opacity: 0, x: isSide ? 0 : 28, y: isSide ? 28 : 0, scale: 0.72 }}
            animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
            transition={morphSpring}
            onClick={togglePlay}
            style={surfaceStyle}
            className={`relative ${splitCapsuleClass} w-9 h-9 rounded-full flex items-center justify-center cursor-pointer`}
            title="Pause music"
          >
            <Pause size={12} fill="currentColor" />
          </motion.button>
        ) : hasMediaPaused ? (
          <motion.button
            key="split-paused"
            initial={{ opacity: 0, x: isSide ? 0 : 28, y: isSide ? 28 : 0, scale: 0.72 }}
            animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
            transition={morphSpring}
            onClick={togglePlay}
            style={surfaceStyle}
            className={`relative ${splitCapsuleClass} w-9 h-9 rounded-full flex items-center justify-center cursor-pointer`}
            title="Resume music"
          >
            <Play size={12} fill="currentColor" className="ml-0.5" />
          </motion.button>
        ) : focusRunning ? (
          <motion.button
            key="split-focus"
            initial={{ opacity: 0, x: isSide ? 0 : 28, y: isSide ? 28 : 0, scale: 0.72 }}
            animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
            transition={morphSpring}
            onClick={() => {
              setActiveCompactPage('focus');
              setNotchExpandedFull(false);
              setNotchState('expanded');
            }}
            style={surfaceStyle}
            className={`relative ${splitCapsuleClass} w-9 h-9 rounded-full flex items-center justify-center cursor-pointer`}
            title="Open Focus timer"
          >
            <Timer size={13} style={{ color: focusMode === 'focus' ? '#3b82f6' : '#f59e0b' }} />
          </motion.button>
        ) : (
          <motion.button
            key="split-cal"
            initial={{ opacity: 0, x: isSide ? 0 : 28, y: isSide ? 28 : 0, scale: 0.72 }}
            animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
            transition={morphSpring}
            onClick={() => {
              setActiveCompactPage('calendar');
              setNotchExpandedFull(false);
              setNotchState('expanded');
            }}
            style={surfaceStyle}
            className={`relative ${splitCapsuleClass} w-9 h-9 rounded-full flex items-center justify-center cursor-pointer`}
            title="No media — open Calendar"
          >
            <CalendarDays size={13} style={{ color: '#f59e0b' }} />
          </motion.button>
        )}

        <motion.button
          key={showLyricsPill && !isSide ? 'split-center-lyrics' : 'split-center'}
          initial={{ opacity: 0.6, scale: 0.84, y: isSide ? 0 : pos === 'bottom' ? 6 : -6 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={morphSpring}
          onMouseEnter={handleMouseEnter}
          onClick={() => {
            setNotchExpandedFull(false);
            setNotchState('expanded');
          }}
          style={surfaceStyle}
          className={`relative overflow-hidden ${splitCapsuleClass} ${
            isSide
              ? 'w-9 py-3 px-0 flex-col gap-2'
              : showLyricsPill
                ? 'h-9 px-2.5 flex-row gap-2 max-w-[420px]'
                : 'h-9 px-3.5 flex-row gap-2.5 max-w-[300px]'
          } rounded-full flex items-center cursor-pointer`}
        >
          {showLyricsPill && !isSide ? (
            <>
              <div
                className="pointer-events-none absolute inset-0 opacity-60"
                style={{
                  background: `radial-gradient(ellipse 80% 120% at 25% 115%, ${track.gradient[0]}aa 0%, transparent 65%), radial-gradient(ellipse 80% 120% at 75% 115%, ${track.gradient[1]}70 0%, transparent 68%)`,
                }}
              />
              <div
                data-keep-light
                className="relative z-10 w-5 h-5 rounded-md overflow-hidden shrink-0 border border-white/15 flex items-center justify-center"
                style={{ background: `linear-gradient(135deg, ${track.gradient[0]}, #1a122b)` }}
              >
                {track.coverUrl ? (
                  <img src={track.coverUrl} alt="" className="w-full h-full object-cover" />
                ) : (
                  <Music2 size={10} className="text-white/85" />
                )}
              </div>
              <MarqueeLyric
                text={activeLyricLine}
                progress={lyricLineProgress}
                className="relative z-10 text-[11.5px] font-medium text-[#f6f3fc] max-w-[310px]"
              />
              <span
                role="button"
                tabIndex={0}
                onClick={(e) => {
                  e.stopPropagation();
                  setFloatingLyricsOpen(!floatingLyricsOpen);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.stopPropagation();
                    setFloatingLyricsOpen(!floatingLyricsOpen);
                  }
                }}
                title={floatingLyricsOpen ? 'Close floating lyrics' : 'Pop out floating lyrics'}
                className={`relative z-10 w-5 h-5 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition ${
                  floatingLyricsOpen
                    ? 'kala-accent-pill'
                    : 'text-white/60 hover:text-white hover:bg-white/15'
                }`}
              >
                <ExternalLink size={10} />
              </span>
            </>
          ) : (
            <>
              <svg width="14" height="14" viewBox="0 0 15 15" className="-rotate-90 shrink-0">
                <circle
                  cx="7.5"
                  cy="7.5"
                  r="5.5"
                  fill="none"
                  stroke={isLightNotch ? 'rgba(0,0,0,0.14)' : 'rgba(255,255,255,0.18)'}
                  strokeWidth="2"
                />
                <circle
                  cx="7.5"
                  cy="7.5"
                  r="5.5"
                  fill="none"
                  stroke={idleRingColor}
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeDasharray={miniRingC}
                  strokeDashoffset={miniRingC * (1 - ringPct)}
                />
              </svg>
              {isSide ? (
                <span className="font-mono-num text-[9.5px] leading-[1.08] font-semibold text-[#f4f0fa] text-center">
                  <span className="block">{focusRunning && !mediaActive ? focusLabel.slice(0, 2) : clockH}</span>
                  <span className="block opacity-70">{focusRunning && !mediaActive ? focusLabel.slice(3, 5) : clockM}</span>
                </span>
              ) : (
                <span className="font-mono-num text-[11px] font-semibold text-[#f4f0fa]">
                  {focusRunning && !mediaActive ? focusLabel : clock}
                </span>
              )}
              {mediaActive ? (
                <MiniWave playing={true} vertical={isSide} />
              ) : hasMediaPaused ? (
                <MiniWave playing={false} vertical={isSide} />
              ) : !focusRunning ? (
                <span className="font-mono-num text-[9.5px] font-medium text-[#9e94b4]">{idleRightLabel}</span>
              ) : null}
            </>
          )}
        </motion.button>

        <motion.button
          key="split-ai"
          initial={{ opacity: 0, x: isSide ? 0 : -28, y: isSide ? -28 : 0, scale: 0.72 }}
          animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
          transition={morphSpring}
          onClick={() => {
            setActiveCompactPage('ai');
            setNotchExpandedFull(false);
            setNotchState('expanded');
          }}
          title="Ask Kala AI"
          style={surfaceStyle}
          className={`relative ${splitCapsuleClass} w-9 h-9 rounded-full flex items-center justify-center cursor-pointer`}
        >
          <KalaMark size={14} />
        </motion.button>
        </div>
      </div>
    );
  }

  return (
    <div className={`fixed z-30 pointer-events-none transition-[top,bottom,left,right] duration-300 ease-out ${wrapperPosClass}`}>
      <motion.div
        ref={hitboxRef}
        key={isSplit ? `split-${pos}` : `arch-${pos}`}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        initial={
          isSplit
            ? {
                width: isSide ? 36 : 148,
                height: isSide ? 132 : 36,
                opacity: 0.85,
                scale: 0.9,
                borderTopLeftRadius: 18,
                borderTopRightRadius: 18,
                borderBottomLeftRadius: 18,
                borderBottomRightRadius: 18,
              }
            : false
        }
        animate={{
          width: targetWidth,
          height: targetHeight,
          opacity: 1,
          scale: 1,
          ...radii,
        }}
        transition={morphSpring}
        style={{
          transformOrigin: originMap[pos],
          ...surfaceStyle,
        }}
        className={`group/notch pointer-events-auto relative will-change-[width,height,transform] ${capsuleClass} overflow-visible`}
      >
        {/* Seamless SVG concave corner ears matching straight edge tangent on all 4 edges */}
        {isAttached && !isGlass && <NotchEars pos={pos} size={earSize} fill={earFill} />}

        {/* Breathing iris aura while AI thinks */}
        <AnimatePresence>
          {aiBusy && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="pointer-events-none absolute top-0 inset-x-8 h-[2.5px] rounded-full kala-ai-aura z-20"
              style={{
                background: 'linear-gradient(90deg, transparent, rgb(var(--accent-rgb)), #eadbff, rgb(var(--accent-rgb)), transparent)',
              }}
            />
          )}
        </AnimatePresence>

        {/* Continuous overlapping crossfade (zero mode="wait" freeze!) */}
        <div className="absolute inset-0 overflow-hidden" style={{ borderRadius: 'inherit' }}>
          {/* Album-adaptive ambient glow matching actual cover artwork colors */}
          {(showLyricsWide || showLyricsPill) && (
            <div
              className="pointer-events-none absolute inset-x-0 bottom-0 h-5/6 opacity-65 transition-all duration-700"
              style={{
                background: `radial-gradient(ellipse 75% 100% at 22% 115%, ${track.gradient[0]}a8 0%, transparent 65%), radial-gradient(ellipse 75% 100% at 78% 115%, ${track.gradient[1]}78 0%, transparent 68%)`,
              }}
            />
          )}
          <AnimatePresence initial={false}>
            {/* INTEGRATED DYNAMIC ISLAND HUD MORPH (volume / mic / brightness / timer!) */}
            {showNotchHud && hudToast && (
              <motion.div
                key={`hud-${hudToast.at}`}
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.94 }}
                transition={{ duration: 0.16 }}
                className="absolute inset-0 px-3.5 flex items-center gap-2.5"
              >
                <span className="shrink-0" style={{ color: hudAccentColor }}>
                  {hudToast.kind === 'volume' ? (
                    hudToast.value === 0 ? <VolumeX size={14} /> : <Volume2 size={14} />
                  ) : hudToast.kind === 'brightness' ? (
                    <Sun size={14} />
                  ) : hudToast.kind === 'mic' ? (
                    hudToast.label.includes('Muted') || hudToast.label.includes('Dibisukan') ? <MicOff size={14} /> : <Mic size={14} />
                  ) : hudToast.kind === 'caps' ? (
                    <Keyboard size={14} />
                  ) : hudToast.kind === 'battery' ? (
                    <BatteryCharging size={14} />
                  ) : (
                    <Info size={14} />
                  )}
                </span>
                <span className="text-[11.5px] font-medium text-[#f4f0fa] truncate flex-1">{hudToast.label}</span>
                {typeof hudToast.value === 'number' && (
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="w-16 h-[5px] rounded-full bg-white/16 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-150"
                        style={{ width: `${hudToast.value}%`, background: hudAccentColor }}
                      />
                    </div>
                    <span
                      className="font-mono-num text-[10.5px] font-semibold w-7 text-right"
                      style={{ color: hudAccentColor }}
                    >
                      {hudToast.value}%
                    </span>
                  </div>
                )}
              </motion.div>
            )}

            {/* COLLAPSED LYRICS PILL — cover thumb left + centered live lyric line + 1-click Float toggle! */}
            {showLyricsPill && (
              <motion.div
                key="lyrics-pill"
                onClick={() => {
                  setNotchExpandedFull(false);
                  setNotchState('expanded');
                }}
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: isFast ? 0.12 : 0.18 }}
                className="absolute inset-0 px-3 flex items-center gap-2 cursor-pointer"
                title="Hover or click to open lyrics panel"
              >
                <div
                  data-keep-light
                  className="w-5 h-5 rounded-md overflow-hidden shrink-0 border border-white/15 flex items-center justify-center"
                  style={{ background: `linear-gradient(135deg, ${track.gradient[0]}, #1a122b)` }}
                >
                  {track.coverUrl ? (
                    <img src={track.coverUrl} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <Music2 size={10} className="text-white/85" />
                  )}
                </div>
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={activeLyricLine}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.2 }}
                    className={`flex-1 min-w-0 text-[12px] font-medium text-center ${
                      track.lyrics.length === 0 ? 'text-[#cfc4e3]/80' : 'text-[#f6f3fc]'
                    }`}
                  >
                    <MarqueeLyric text={activeLyricLine} progress={lyricLineProgress} />
                  </motion.div>
                </AnimatePresence>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setFloatingLyricsOpen(!floatingLyricsOpen);
                  }}
                  title={floatingLyricsOpen ? 'Close floating lyrics' : 'Pop out floating lyrics'}
                  className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition ${
                    floatingLyricsOpen
                      ? 'kala-accent-pill'
                      : 'text-white/55 hover:text-white hover:bg-white/15'
                  }`}
                >
                  <ExternalLink size={10} />
                </button>
              </motion.div>
            )}

            {/* IDLE MINI PILL — symmetrical ring ○ + clock + mini wave (rotates vertical on left/right!) */}
            {!showNotchHud && !showLyricsPill && notchState === 'idle' && (
              <motion.button
                key={isSide ? 'idle-side' : 'idle'}
                onClick={() => {
                  setNotchExpandedFull(false);
                  setNotchState('expanded');
                }}
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.92 }}
                transition={{ duration: isFast ? 0.1 : 0.15 }}
                className={`absolute inset-0 flex items-center justify-between cursor-pointer ${
                  isSide ? 'flex-col py-3.5 px-1 gap-2' : 'flex-row px-3 gap-2'
                }`}
                title={ringTooltip}
              >
                <svg width="15" height="15" viewBox="0 0 15 15" className="-rotate-90 shrink-0">
                  <circle
                    cx="7.5"
                    cy="7.5"
                    r="5.5"
                    fill="none"
                    stroke={isLightNotch ? 'rgba(0,0,0,0.14)' : 'rgba(255,255,255,0.16)'}
                    strokeWidth="2"
                  />
                  <circle
                    cx="7.5"
                    cy="7.5"
                    r="5.5"
                    fill="none"
                    stroke={idleRingColor}
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeDasharray={miniRingC}
                    strokeDashoffset={miniRingC * (1 - ringPct)}
                    className="transition-[stroke-dashoffset] duration-700"
                  />
                </svg>

                {isSide ? (
                  <span className="font-mono-num text-[10px] leading-[1.1] font-semibold text-[#f4f0fa] tracking-tight text-center">
                    <span className="block">{focusRunning && !mediaActive ? focusLabel.slice(0, 2) : clockH}</span>
                    <span className="block opacity-65">{focusRunning && !mediaActive ? focusLabel.slice(3, 5) : clockM}</span>
                  </span>
                ) : (
                  <span className="font-mono-num text-[11px] font-semibold text-[#f4f0fa] tracking-tight">
                    {focusRunning && !mediaActive ? focusLabel : clock}
                  </span>
                )}

                {mediaActive ? (
                  <MiniWave playing={true} vertical={isSide} />
                ) : !focusRunning ? (
                  <span className="font-mono-num text-[9.5px] font-medium text-[#9e94b4]">{idleRightLabel}</span>
                ) : null}
              </motion.button>
            )}

            {/* COMPACT ACTIVE PILL */}
            {!showNotchHud && notchState === 'compact' && (
              <motion.div
                key="compact"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: isFast ? 0.1 : 0.16 }}
                onClick={() => setNotchState('expanded')}
                className="absolute inset-0 px-3.5 flex items-center gap-2.5 cursor-pointer"
              >
                <span
                  className="w-5 h-5 rounded-md shrink-0"
                  style={{ background: `linear-gradient(135deg, ${track.gradient[0]}, ${track.gradient[1]})` }}
                />
                <span className="text-[12px] font-medium text-[#f4f0fa] truncate flex-1">{track.title}</span>
                <MiniWave playing={isPlaying} />
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveCompactPage('ai');
                    setNotchExpandedFull(false);
                    setNotchState('expanded');
                  }}
                  title="Ask Kala AI"
                  className="p-1 rounded-full hover:bg-white/10 text-[#cbb2ff] cursor-pointer"
                >
                  <KalaMark size={13} />
                </button>
              </motion.div>
            )}

            {/* EXPANDED — COMPACT CAROUSEL (fluid spring unveil!) */}
            {notchState === 'expanded' && !notchExpandedFull && (
              <motion.div
                key="compact-carousel"
                initial={{
                  opacity: 0,
                  y: -10,
                  scale: 0.96,
                  ...(settings.motionBlur ? { filter: 'blur(4px)' } : {}),
                }}
                animate={{
                  opacity: 1,
                  y: 0,
                  scale: 1,
                  ...(settings.motionBlur ? { filter: 'blur(0px)' } : {}),
                }}
                exit={{ opacity: 0, y: -8, scale: 0.96 }}
                transition={{ duration: isFast ? 0.14 : 0.24, ease: [0.22, 1, 0.36, 1] }}
                className="absolute inset-0 px-11 pt-3.5 pb-2 flex flex-col justify-between"
                onWheel={(e) => {
                  if (Math.abs(e.deltaX) > 24) goTo(pageIdx + (e.deltaX > 0 ? 1 : -1));
                }}
              >
                <button
                  onClick={() => {
                    setActiveModule(currentPage?.fullModule ?? 'today');
                    setNotchExpandedFull(true);
                  }}
                  title="Open full view (all features)"
                  className="absolute left-3 top-3 w-6 h-6 rounded-full flex items-center justify-center text-white/55 hover:text-[#f4f0fa] hover:bg-white/12 cursor-pointer transition z-20"
                >
                  <Maximize2 size={11} />
                </button>

                <button
                  onClick={() => {
                    setNotchPinned(false);
                    setNotchState('idle');
                  }}
                  title="Collapse to compact pill"
                  className="absolute right-3 top-3 w-6 h-6 rounded-full flex items-center justify-center text-white/55 hover:text-[#f4f0fa] hover:bg-white/12 cursor-pointer transition z-20"
                >
                  <Minimize2 size={11} />
                </button>

                <button
                  onClick={() => goTo(pageIdx - 1)}
                  aria-label="Previous page"
                  className="absolute left-1.5 top-[48%] -translate-y-1/2 w-6 h-10 flex items-center justify-center text-white/50 hover:text-white opacity-0 group-hover/notch:opacity-100 cursor-pointer transition"
                >
                  <ChevronLeft size={15} />
                </button>
                <button
                  onClick={() => goTo(pageIdx + 1)}
                  aria-label="Next page"
                  className="absolute right-1.5 top-[48%] -translate-y-1/2 w-6 h-10 flex items-center justify-center text-white/50 hover:text-white opacity-0 group-hover/notch:opacity-100 cursor-pointer transition"
                >
                  <ChevronRight size={15} />
                </button>

                <div className="flex-1 min-h-0 overflow-hidden relative">
                  <AnimatePresence mode="wait" initial={false} custom={dir}>
                    <motion.div
                      key={currentPage?.id ?? 'media'}
                      custom={dir}
                      initial={{
                        opacity: 0,
                        x: dir * 24,
                        ...(settings.motionBlur ? { filter: 'blur(3px)' } : {}),
                      }}
                      animate={{
                        opacity: 1,
                        x: 0,
                        ...(settings.motionBlur ? { filter: 'blur(0px)' } : {}),
                      }}
                      exit={{ opacity: 0, x: dir * -24 }}
                      transition={slideSpring}
                      className="h-full will-change-transform"
                    >
                      {renderCompactPage()}
                    </motion.div>
                  </AnimatePresence>
                </div>

                {/* Dedicated bottom navigation row + Lock/Pin toggle on right */}
                <div className="relative pt-1 border-t border-white/[0.06] flex items-center justify-center min-h-[22px]">
                  <div
                    className="flex items-center justify-center gap-2"
                    onMouseEnter={() => setDotsHover(true)}
                    onMouseLeave={() => setDotsHover(false)}
                  >
                    {pages.map((p, i) => {
                      const active = i === pageIdx;
                      const Icon = p.icon;
                      const showIcon = settings.showPageIcons && dotsHover;
                      return (
                        <button
                          key={p.id}
                          onClick={() => goTo(i)}
                          title={p.label}
                          aria-label={p.label}
                          className="flex flex-col items-center justify-center cursor-pointer px-0.5 py-0.5 h-[18px]"
                        >
                          {showIcon ? (
                            <motion.span
                              key="page-icon"
                              initial={{ opacity: 0, scale: 0.7 }}
                              animate={{ opacity: active ? 1 : 0.6, scale: active ? 1.08 : 0.95 }}
                              transition={{ duration: 0.14 }}
                              className="w-4 h-4 flex items-center justify-center shrink-0"
                              style={{ color: active ? p.color : isLightNotch ? '#52525b' : '#d4d4d8' }}
                            >
                              <Icon size={12} />
                            </motion.span>
                          ) : (
                            <motion.span
                              key="page-dot"
                              animate={{ width: active ? 20 : 5 }}
                              transition={slideSpring}
                              className="block h-[4.5px] rounded-full shrink-0"
                              style={{
                                background: active ? (isLightNotch ? '#18181b' : '#f5f5f7') : isLightNotch ? 'rgba(0,0,0,0.22)' : 'rgba(255, 255, 255, 0.3)',
                              }}
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Lock / Pin button: keep this exact view open without hovering */}
                  <button
                    onClick={() => setNotchPinned(!notchPinned)}
                    title={
                      notchPinned
                        ? 'View locked — click to unlock'
                        : 'Lock this view open without hovering'
                    }
                    aria-label={notchPinned ? 'Unlock view' : 'Lock view'}
                    className={`absolute right-0 top-1/2 -translate-y-1/2 mt-0.5 w-6 h-5 rounded-full flex items-center justify-center cursor-pointer transition ${
                      notchPinned
                        ? 'bg-[rgba(var(--accent-rgb),0.24)] text-[rgb(var(--accent-rgb))] border border-[rgba(var(--accent-rgb),0.5)]'
                        : 'text-white/45 hover:text-[#f4f0fa] hover:bg-white/10'
                    }`}
                  >
                    {notchPinned ? <Lock size={11} /> : <LockOpen size={11} />}
                  </button>
                </div>
              </motion.div>
            )}

            {/* EXPANDED — FULL WORKBENCH (100% Features!) */}
            {notchState === 'expanded' && notchExpandedFull && (
              <motion.div
                key="full-workbench"
                initial={{ opacity: 0, y: -8, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.98 }}
                transition={{ duration: isFast ? 0.14 : 0.24, ease: [0.22, 1, 0.36, 1] }}
                className="absolute inset-0 p-3.5 overflow-y-auto kala-scroll flex flex-col"
              >
                <div className="flex items-center gap-2 mb-3 pb-2 border-b border-white/10 shrink-0">
                  <button
                    onClick={() => setNotchExpandedFull(false)}
                    title="Back to compact view"
                    className="flex items-center gap-1.5 pr-2 border-r border-white/10 shrink-0 text-[#f4f0fa] hover:text-[#cbb2ff] cursor-pointer transition"
                  >
                    <KalaMark size={15} />
                    <span className="text-[12px] font-bold">Kala</span>
                  </button>

                  <div className="flex items-center gap-0.5 overflow-x-auto flex-1 min-w-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    {settings.widgetOrder.map((id) => {
                      const m = getManifest(id);
                      const isActive = activeModule === id;
                      return (
                        <button
                          key={id}
                          onClick={() => setActiveModule(id)}
                        className={`relative px-2 py-1 rounded-lg text-[11px] font-medium flex items-center gap-1 shrink-0 cursor-pointer transition ${
                          isActive ? 'text-[var(--accent-on)]' : 'text-[#9e94b4] hover:text-white hover:bg-white/[0.06]'
                        }`}
                        >
                          {isActive && (
                            <motion.span
                              layoutId="kala-full-tab"
                              transition={slideSpring}
                              className="absolute inset-0 rounded-lg kala-accent-pill"
                            />
                          )}
                          <span className="relative z-10">{MODULE_ICONS[id]}</span>
                          <span className="relative z-10">{m.shortLabel}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-1 pl-1.5 border-l border-white/10 shrink-0">
                    <button
                      onClick={() => setScreenToolsOpen(true)}
                      className="w-7 h-7 rounded-lg hover:bg-white/10 flex items-center justify-center text-[#9e94b4] hover:text-white cursor-pointer"
                      title="OCR / Color Picker (Ctrl+Alt+T)"
                    >
                      <ScanText size={13} />
                    </button>
                    <button
                      onClick={() => setSettingsOpen(true)}
                      className="w-7 h-7 rounded-lg hover:bg-white/10 flex items-center justify-center text-[#9e94b4] hover:text-white cursor-pointer"
                      title="Settings"
                    >
                      <Settings size={13} />
                    </button>
                    <button
                      onClick={() => setNotchExpandedFull(false)}
                      className="w-7 h-7 rounded-lg hover:bg-white/10 flex items-center justify-center text-[#9e94b4] hover:text-white cursor-pointer"
                      title="Collapse to compact view"
                    >
                      <Minimize2 size={12} />
                    </button>
                  </div>
                </div>

                <div className="flex-1 min-h-0">
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={activeModule}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: isFast ? 0.1 : 0.16, ease: [0.22, 1, 0.36, 1] }}
                      className="will-change-transform"
                    >
                      <Suspense
                        fallback={
                          <div className="h-[180px] flex items-center justify-center text-[11.5px] text-[#9e94b4]">
                            Loading module...
                          </div>
                        }
                      >
                        {renderFullModule()}
                      </Suspense>
                    </motion.div>
                  </AnimatePresence>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Instant global Drop-to-Convert overlay when dragging files from Explorer over the notch */}
          <AnimatePresence>
            {isFileDragging && (
              <motion.div
                key="global-drop-overlay"
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.14 }}
                className="pointer-events-none absolute inset-2 z-40 rounded-[20px] border-2 border-dashed flex items-center justify-center gap-2.5 backdrop-blur-md"
                style={{
                  borderColor: 'rgb(var(--accent-rgb))',
                  background: isLightNotch ? 'rgba(255,255,255,0.88)' : 'rgba(20,20,24,0.88)',
                }}
              >
                <ArrowRightLeft size={18} style={{ color: 'rgb(var(--accent-rgb))' }} />
                <div className="text-left">
                  <div className="text-[13px] font-semibold text-[#f4f0fa]">Drop to convert</div>
                  <div className="text-[10px] text-[#9e94b4]">
                    PDF · Images · Office · Data · Audio / Video
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </div>
  );
}
