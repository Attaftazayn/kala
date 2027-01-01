import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { DEFAULT_TODAY_CARDS, DEFAULT_WIDGET_ORDER } from './registry';
import { isTauriRuntime, kalaBridge, type BatteryStatus, type SmtcNowPlaying } from './bridge';
import { addDaysISO, classifyClipboard, isLikelySensitive, todayISO } from './parser';
import type {
  AIChatMessage,
  AIConversation,
  AppAudioChannel,
  CalendarEvent,
  ClipboardItem,
  HudToast,
  KalaSettings,
  LyricLine,
  MediaTrack,
  ModuleId,
  NoteItem,
  NotchState,
  NotificationItem,
  ShelfItem,
  TaskItem,
  WeatherData,
} from './types';

export const DEMO_TRACKS: MediaTrack[] = [
  {
    id: 't1',
    title: 'Senja di Ujung Kota',
    artist: 'Langit Utara',
    album: 'Layar Kaca Vol. 2',
    duration: 214,
    accentRgb: '179, 136, 255',
    gradient: ['#6d28d9', '#a78bfa'],
    lyrics: [
      { time: 0, text: 'Lampu kota mulai menyala di balik kaca' },
      { time: 7, text: 'Angin sore membawa pulang langkah yang lelah' },
      { time: 14, text: 'Satu cangkir hangat di samping meja kerja' },
      { time: 21, text: 'Semua riuh perlahan turun menjadi nada' },
      { time: 28, text: 'Biar malam berjalan pelan tanpa tergesa' },
      { time: 35, text: 'Di antara detik jam, kita temukan jeda' },
      { time: 43, text: 'Kala sunyi berbicara lebih jujur dari kata' },
      { time: 51, text: 'Simpan hari ini, besok fajar kan menyapa' },
    ],
  },
  {
    id: 't2',
    title: 'Midnight Compiler',
    artist: 'Lo-Fi Nusantara',
    album: 'Zero Warnings',
    duration: 186,
    accentRgb: '196, 148, 255',
    gradient: ['#7e22ce', '#c084fc'],
    lyrics: [
      { time: 0, text: 'Rain taps softly on the aluminum frame' },
      { time: 8, text: 'Green status lights glow steady in the dark' },
      { time: 16, text: 'Every small commit leaves a quiet spark' },
      { time: 24, text: 'No noise, no rush, just rhythm in the terminal' },
      { time: 32, text: 'Shipping clean ideas before the sunrise arrives' },
      { time: 40, text: 'Hold the flow a little longer tonight' },
    ],
  },
  {
    id: 't3',
    title: 'Amber Horizon',
    artist: 'Rimba Synth',
    album: 'Coastal Frequencies',
    duration: 238,
    accentRgb: '165, 180, 252',
    gradient: ['#4338ca', '#818cf8'],
    lyrics: [
      { time: 0, text: 'Golden dust drifts across the open ridge' },
      { time: 9, text: 'Static clears away beneath the open sky' },
      { time: 18, text: 'Keep the tempo warm as hours glide by' },
      { time: 27, text: 'Horizon bends where amber meets the tide' },
      { time: 36, text: 'Breathe in slow, let the static fade out' },
    ],
  },
];

const DEFAULT_SETTINGS: KalaSettings = {
  notchMode: 'arch',
  notchAttach: 'classic',
  notchTheme: 'dark',
  themeId: 'obsidian',
  notchPosition: 'top',
  glassEnabled: true,
  glassTint: 88,
  glassBlur: 20,
  glassOpacity: 0.92,
  edgeOpacity: 0.2,
  openTrigger: 'hover',
  showPageIcons: true,
  animSpeed: 'normal',
  motionBlur: false,
  showWidgetsPage: true,
  widgetLeft: 'water',
  widgetRight: 'weather',
  worldClockCity1: 'tokyo',
  worldClockCity2: 'london',
  countdownLabel: 'Ramadan',
  countdownDate: '2027-02-08',
  enabledPages: ['today', 'media', 'ai', 'ocr', 'convert', 'calendar', 'widgets', 'focus', 'shelf'],
  accentMode: 'blue',
  wallpaper: 'dusk',
  selectedDisplay: 'Display 1 — 2560×1440 (Primary)',
  autoHideFullscreen: true,
  hoverExpand: true,
  hudEnabled: true,
  skipSensitiveClipboard: true,
  shelfAutoCleanupDays: 7,
  prayerCityId: 'jakarta',
  waterGoalGlasses: 8,
  waterGoalMl: 2000,
  pomodoroFocusMin: 25,
  pomodoroBreakMin: 5,
  widgetOrder: [...DEFAULT_WIDGET_ORDER],
  todayCardOrder: [...DEFAULT_TODAY_CARDS],
  translateTargetLang: 'English',
  ai: {
    provider: 'gemini',
    apiKey: '',
    baseUrl: '',
    model: 'gemini-2.5-flash',
    systemPrompt: 'You are Kala, a Windows desktop productivity assistant. Reply concisely, clearly, and practically in the user’s language.',
  },
  aiKeys: {},
  aiModels: {},
  aiBaseUrls: {},
};

const now = Date.now();

const SEED_NOTES: NoteItem[] = [
  {
    id: 'n1',
    title: 'Kala v0.2 Blueprint',
    content:
      '- [x] Notch shell (Classic / Floating / Glass / Split)\n- [x] Media control & synced lyrics\n- [x] Native Rust backend (Tauri v2)\n- [x] Real Windows SMTC & offline OCR',
    tags: ['dev', 'roadmap'],
    updatedAt: now - 1000 * 60 * 18,
  },
  {
    id: 'n2',
    title: 'Roadmap Ideas',
    content:
      'Support local Ollama for 100% offline chat, per-app volume mixer right from the notch, and LAN QR file share to phone.',
    tags: ['ideas', 'product'],
    updatedAt: now - 1000 * 60 * 95,
  },
];

const SEED_TASKS: TaskItem[] = [
  {
    id: 'tsk1',
    title: 'Review modular Widget SDK draft',
    dueDate: todayISO(),
    dueTime: '14:00',
    priority: 'high',
    done: false,
    reminder: true,
    createdAt: now - 1000 * 60 * 60,
  },
  {
    id: 'tsk2',
    title: 'Test synced LRCLIB lyrics & local cache',
    dueDate: todayISO(),
    dueTime: '16:30',
    priority: 'medium',
    done: false,
    reminder: true,
    createdAt: now - 1000 * 60 * 40,
  },
  {
    id: 'tsk3',
    title: 'Polish Glass theme & icon set',
    dueDate: addDaysISO(1),
    dueTime: '09:00',
    priority: 'low',
    done: true,
    reminder: false,
    createdAt: now - 1000 * 60 * 120,
  },
];

const SEED_EVENTS: CalendarEvent[] = [
  {
    id: 'ev1',
    title: 'Design Sync — Living Notch',
    date: todayISO(),
    startTime: '10:30',
    endTime: '11:15',
    source: 'Google',
    meetingUrl: 'https://meet.google.com',
    color: '#3b82f6',
  },
  {
    id: 'ev2',
    title: 'Deep Work: Rust Audio Bridge',
    date: todayISO(),
    startTime: '13:30',
    endTime: '15:30',
    source: 'ICS',
    color: '#10b981',
  },
  {
    id: 'ev3',
    title: 'Weekly Product Check-in',
    date: addDaysISO(1),
    startTime: '09:30',
    endTime: '10:00',
    source: 'Outlook',
    meetingUrl: 'https://teams.microsoft.com',
    color: '#f59e0b',
  },
  {
    id: 'ev4',
    title: 'Desktop Release Milestone',
    date: addDaysISO(-4),
    startTime: '17:00',
    endTime: '18:00',
    source: 'Google',
    color: '#ef4444',
  },
  {
    id: 'ev5',
    title: 'Open-Source Community Demo',
    date: addDaysISO(-9),
    startTime: '19:30',
    endTime: '20:30',
    source: 'ICS',
    color: '#3b82f6',
  },
  {
    id: 'ev6',
    title: 'Month-End Review & Break',
    date: addDaysISO(-14),
    startTime: '00:00',
    endTime: '23:59',
    source: 'ICS',
    color: '#10b981',
  },
];

const SEED_SHELF: ShelfItem[] = [
  {
    id: 'sh1',
    name: 'kala-wireframe-v2.fig',
    sizeBytes: 2_480_120,
    mimeType: 'application/octet-stream',
    addedAt: now - 1000 * 60 * 45,
    pinned: true,
    localPathHint: 'C:\\Users\\user\\Documents\\kala-wireframe-v2.fig',
  },
  {
    id: 'sh2',
    name: 'release-notes.md',
    sizeBytes: 14_320,
    mimeType: 'text/markdown',
    addedAt: now - 1000 * 60 * 190,
    pinned: false,
    localPathHint: 'C:\\Users\\user\\Desktop\\release-notes.md',
  },
];

const SEED_CLIPBOARD: ClipboardItem[] = [
  {
    id: 'cb1',
    text: 'https://lrclib.net/api/search?q=senja',
    kind: 'url',
    pinned: true,
    sourceApp: 'Chrome',
    copiedAt: now - 1000 * 60 * 8,
  },
  {
    id: 'cb2',
    text: 'const glassBlur = Math.max(12, Math.min(42, value));',
    kind: 'code',
    pinned: false,
    sourceApp: 'VS Code',
    copiedAt: now - 1000 * 60 * 24,
  },
  {
    id: 'cb3',
    text: '#E85D2A',
    kind: 'color',
    pinned: false,
    sourceApp: 'Color Picker',
    copiedAt: now - 1000 * 60 * 41,
  },
  {
    id: 'cb4',
    text: 'Kala combines media controls, synced lyrics, AI chat, and productivity tools inside one lightweight notch.',
    kind: 'text',
    pinned: false,
    sourceApp: 'Notepad',
    copiedAt: now - 1000 * 60 * 75,
  },
];

const SEED_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'nf1',
    app: 'Calendar',
    title: 'Design Sync starts in 15 minutes',
    body: 'Google Meet • Product Room',
    time: '10:15',
    unread: true,
  },
  {
    id: 'nf2',
    app: 'GitHub',
    title: 'PR #14: Add floating lyrics drag snap',
    body: '3 checks passed • ready to review',
    time: '09:42',
    unread: true,
  },
  {
    id: 'nf3',
    app: 'System',
    title: 'WH-1000XM5 connected',
    body: 'Battery 84% • Switched audio output to Bluetooth',
    time: '08:55',
    unread: false,
  },
];

const SEED_AUDIO_CHANNELS: AppAudioChannel[] = [
  { id: 'ch1', name: 'Spotify', volume: 78, muted: false, peak: 0.72 },
  { id: 'ch2', name: 'Chrome', volume: 55, muted: false, peak: 0.34 },
  { id: 'ch3', name: 'Discord', volume: 90, muted: false, peak: 0.18 },
  { id: 'ch4', name: 'VS Code', volume: 30, muted: true, peak: 0 },
];

interface KalaStore {
  // Ephemeral UI shell state
  notchState: NotchState;
  notchExpandedFull: boolean; // false = compact 432px carousel, true = full 880px workbench
  notchPinned: boolean; // true = keep current compact view open without hovering
  cleanPreview: boolean; // hide desktop preview chrome (clock, dock, switchers)
  activeModule: ModuleId;
  activeCompactPage: string;
  commandOpen: boolean;
  commandInitialText: string;
  settingsOpen: boolean;
  settingsSection: string;
  screenToolsOpen: boolean;
  ocrSnipRequested: boolean;
  lastOcrText: string;
  floatingLyricsOpen: boolean;
  floatingLyricsPos: { x: number; y: number };
  lyricsMode: boolean; // widens Media notch side-by-side & switches idle pill to live lyric strip
  hudToast: HudToast | null;
  aiMessages: AIChatMessage[];
  aiConversations: AIConversation[];
  activeAIConversationId: string | null;

  // Media state
  tracks: MediaTrack[];
  trackIndex: number;
  isPlaying: boolean;
  hasMediaSession: boolean; // false when no active Windows SMTC media session is running
  trackPosition: number;
  shuffle: boolean;
  repeat: boolean;
  liveLyricsLoadedFor: string | null;

  // System state
  masterVolume: number;
  brightness: number;
  micMuted: boolean;
  capsLock: boolean;
  audioOutput: string;
  audioChannels: AppAudioChannel[];
  btBattery: number;
  battery: BatteryStatus;
  taskbarColor: string | null;
  fxRates: Record<string, number> | null;
  weather: WeatherData | null;

  // Focus & Water
  focusMode: 'focus' | 'break';
  focusRunning: boolean;
  focusRemainingSec: number;
  focusSessionsToday: number;
  waterGlasses: number;
  waterDate: string;

  // Persisted user data
  settings: KalaSettings;
  notes: NoteItem[];
  tasks: TaskItem[];
  events: CalendarEvent[];
  shelf: ShelfItem[];
  clipboard: ClipboardItem[];
  notifications: NotificationItem[];

  // Actions
  setNotchState: (s: NotchState) => void;
  setNotchExpandedFull: (full: boolean) => void;
  setNotchPinned: (pinned: boolean) => void;
  setCleanPreview: (clean: boolean) => void;
  setActiveCompactPage: (pageId: string) => void;
  setActiveModule: (m: ModuleId) => void;
  openModule: (m: ModuleId) => void;
  openCommand: (initialText?: string) => void;
  closeCommand: () => void;
  setSettingsOpen: (open: boolean, section?: string) => void;
  setSettingsSection: (section: string) => void;
  setScreenToolsOpen: (open: boolean) => void;
  setOcrSnipRequested: (v: boolean) => void;
  setLastOcrText: (text: string) => void;
  requestOcrSnip: () => void;
  pendingConvertPaths: string[];
  pendingConvertFiles: File[];
  queueConvertPaths: (paths: string[]) => void;
  queueConvertFiles: (files: File[]) => void;
  clearPendingConvert: () => void;
  setFloatingLyricsOpen: (open: boolean) => void;
  setFloatingLyricsPos: (pos: { x: number; y: number }) => void;
  setLyricsMode: (on: boolean) => void;
  showHud: (toast: Omit<HudToast, 'at'>) => void;
  clearHud: () => void;
  addAIMessage: (msg: Omit<AIChatMessage, 'id' | 'at'>) => void;
  clearAIMessages: () => void;
  startNewAIChat: () => void;
  selectAIConversation: (id: string) => void;
  deleteAIConversation: (id: string) => void;
  clearAllAIConversations: () => void;

  // Media actions
  togglePlay: () => void;
  nextTrack: () => void;
  prevTrack: () => void;
  seekTrack: (sec: number) => void;
  tickTrack: () => void;
  toggleShuffle: () => void;
  toggleRepeat: () => void;
  applyLiveLyrics: (trackId: string, lyrics: LyricLine[]) => void;
  applyTrackPalette: (trackId: string, palette: { accentRgb: string; gradient: [string, string] }) => void;
  syncSmtc: (data: SmtcNowPlaying) => void;

  // System actions
  setMasterVolume: (v: number) => void;
  setBrightness: (v: number) => void;
  toggleMicMute: () => void;
  toggleCapsLock: () => void;
  setAudioOutput: (out: string) => void;
  setChannelVolume: (id: string, volume: number) => void;
  toggleChannelMute: (id: string) => void;
  setFxRates: (rates: Record<string, number> | null) => void;
  setWeather: (w: WeatherData) => void;
  setBattery: (b: BatteryStatus) => void;
  setTaskbarColor: (hex: string | null) => void;

  // Focus & Water actions
  toggleFocusRunning: () => void;
  resetFocus: (mode?: 'focus' | 'break') => void;
  tickFocus: () => void;
  addWater: (delta?: number) => void;

  // Notes actions
  addNote: (title: string, content: string, tags?: string[]) => string;
  updateNote: (id: string, patch: Partial<NoteItem>) => void;
  deleteNote: (id: string) => void;
  toggleStickyNote: (id: string) => void;

  // Tasks actions
  addTask: (task: Omit<TaskItem, 'id' | 'createdAt' | 'done'>) => void;
  toggleTask: (id: string) => void;
  deleteTask: (id: string) => void;

  // Shelf actions
  addShelfItems: (items: ShelfItem[]) => void;
  togglePinShelf: (id: string) => void;
  removeShelfItem: (id: string) => void;
  clearUnpinnedShelf: () => void;

  // Clipboard actions
  addClip: (text: string, sourceApp?: string) => { added: boolean; skippedSensitive?: boolean };
  togglePinClip: (id: string) => void;
  removeClip: (id: string) => void;
  clearUnpinnedClips: () => void;

  // Notifications
  markAllNotificationsRead: () => void;
  dismissNotification: (id: string) => void;

  // Settings
  updateSettings: (patch: Partial<KalaSettings>) => void;
  updateAISettings: (patch: Partial<KalaSettings['ai']>) => void;
  exportBackupJson: () => string;
  importBackupJson: (json: string) => boolean;
}

const uid = () => Math.random().toString(36).slice(2, 10);

export const useKalaStore = create<KalaStore>()(
  persist(
    (set, get) => ({
      notchState: 'idle',
      notchExpandedFull: false,
      notchPinned: false,
      cleanPreview: false,
      activeModule: 'media',
      activeCompactPage: 'media',
      commandOpen: false,
      commandInitialText: '',
      settingsOpen: false,
      settingsSection: 'appearance',
      screenToolsOpen: false,
      ocrSnipRequested: false,
      lastOcrText: '',
      pendingConvertPaths: [],
      pendingConvertFiles: [],
      floatingLyricsOpen: false,
      floatingLyricsPos: { x: 40, y: 120 },
      lyricsMode: false,
      hudToast: null,
      aiMessages: [],
      aiConversations: [],
      activeAIConversationId: null,

      tracks: DEMO_TRACKS,
      trackIndex: 0,
      isPlaying: true,
      hasMediaSession: !isTauriRuntime(),
      trackPosition: 14,
      shuffle: false,
      repeat: false,
      liveLyricsLoadedFor: null,

      masterVolume: 64,
      brightness: 82,
      micMuted: false,
      capsLock: false,
      audioOutput: 'WH-1000XM5 (Bluetooth)',
      audioChannels: SEED_AUDIO_CHANNELS,
      btBattery: 84,
      battery: {
        available: false,
        percent: 100,
        charging: false,
        acConnected: true,
        batterySaver: false,
        timeRemainingSec: null,
      },
      taskbarColor: null,
      fxRates: null,
      weather: null,

      focusMode: 'focus',
      focusRunning: false,
      focusRemainingSec: DEFAULT_SETTINGS.pomodoroFocusMin * 60,
      focusSessionsToday: 2,
      waterGlasses: 4,
      waterDate: todayISO(),

      settings: DEFAULT_SETTINGS,
      notes: SEED_NOTES,
      tasks: SEED_TASKS,
      events: SEED_EVENTS,
      shelf: SEED_SHELF,
      clipboard: SEED_CLIPBOARD,
      notifications: SEED_NOTIFICATIONS,

      setNotchState: (notchState) => set({ notchState }),
      setNotchExpandedFull: (notchExpandedFull) => set({ notchExpandedFull, ...(notchExpandedFull ? { notchState: 'expanded' } : {}) }),
      setNotchPinned: (notchPinned) =>
        set(() => ({
          notchPinned,
          ...(notchPinned ? { notchState: 'expanded', notchExpandedFull: false } : {}),
        })),
      setCleanPreview: (cleanPreview) => set({ cleanPreview }),
      setActiveCompactPage: (activeCompactPage) => set({ activeCompactPage }),
      setActiveModule: (activeModule) => set({ activeModule }),
      openModule: (activeModule) => set({ activeModule, notchState: 'expanded', notchExpandedFull: true, settingsOpen: false }),
      openCommand: (initialText = '') => set({ commandOpen: true, commandInitialText: initialText }),
      closeCommand: () => set({ commandOpen: false, commandInitialText: '' }),
      setSettingsOpen: (settingsOpen, section) =>
        set(() => ({
          settingsOpen,
          ...(section ? { settingsSection: section } : {}),
          ...(settingsOpen ? { notchState: 'expanded' } : {}),
        })),
      setSettingsSection: (settingsSection) => set({ settingsSection }),
      setScreenToolsOpen: (screenToolsOpen) => set({ screenToolsOpen }),
      setOcrSnipRequested: (ocrSnipRequested) => set({ ocrSnipRequested }),
      setLastOcrText: (lastOcrText) => set({ lastOcrText }),
      requestOcrSnip: () => set({ screenToolsOpen: true, ocrSnipRequested: true }),
      queueConvertPaths: (paths) =>
        set({
          pendingConvertPaths: paths,
          pendingConvertFiles: [],
          activeCompactPage: 'convert',
          notchExpandedFull: false,
          notchState: 'expanded',
        }),
      queueConvertFiles: (files) =>
        set({
          pendingConvertFiles: files,
          pendingConvertPaths: [],
          activeCompactPage: 'convert',
          notchExpandedFull: false,
          notchState: 'expanded',
        }),
      clearPendingConvert: () => set({ pendingConvertPaths: [], pendingConvertFiles: [] }),
      setFloatingLyricsOpen: (floatingLyricsOpen) => set({ floatingLyricsOpen }),
      setFloatingLyricsPos: (floatingLyricsPos) => set({ floatingLyricsPos }),
      setLyricsMode: (lyricsMode) => set({ lyricsMode }),
      showHud: (toast) => {
        if (!get().settings.hudEnabled) return;
        set({ hudToast: { ...toast, at: Date.now() } });
      },
      clearHud: () => set({ hudToast: null }),
      addAIMessage: (msg) =>
        set((s) => {
          const entry: AIChatMessage = {
            ...msg,
            ...(msg.imageUrl ? { hasImage: true } : {}),
            id: uid(),
            at: Date.now(),
          };
          const nextMsgs = [...s.aiMessages.slice(-39), entry];
          let convId = s.activeAIConversationId;
          let nextConvs = [...s.aiConversations];
          const existingIdx = convId ? nextConvs.findIndex((c) => c.id === convId) : -1;
          if (existingIdx >= 0) {
            const updated: AIConversation = {
              ...nextConvs[existingIdx],
              updatedAt: entry.at,
              messages: nextMsgs,
            };
            nextConvs.splice(existingIdx, 1);
            nextConvs = [updated, ...nextConvs];
          } else {
            convId = uid();
            const rawTitle = msg.text.replace(/\s+/g, ' ').trim();
            const title = rawTitle.length > 38 ? `${rawTitle.slice(0, 38)}…` : rawTitle || 'New chat';
            nextConvs = [{ id: convId, title, updatedAt: entry.at, messages: nextMsgs }, ...nextConvs].slice(0, 30);
          }
          return {
            aiMessages: nextMsgs,
            aiConversations: nextConvs,
            activeAIConversationId: convId,
          };
        }),
      clearAIMessages: () => set({ aiMessages: [], activeAIConversationId: null }),
      startNewAIChat: () => set({ aiMessages: [], activeAIConversationId: null }),
      selectAIConversation: (id) =>
        set((s) => {
          const found = s.aiConversations.find((c) => c.id === id);
          if (!found) return s;
          return { activeAIConversationId: found.id, aiMessages: found.messages };
        }),
      deleteAIConversation: (id) =>
        set((s) => {
          const nextConvs = s.aiConversations.filter((c) => c.id !== id);
          const isCurrent = s.activeAIConversationId === id;
          return {
            aiConversations: nextConvs,
            ...(isCurrent ? { activeAIConversationId: null, aiMessages: [] } : {}),
          };
        }),
      clearAllAIConversations: () =>
        set({ aiConversations: [], activeAIConversationId: null, aiMessages: [] }),

      togglePlay: () => {
        if (isTauriRuntime()) void kalaBridge.controlSmtc('toggle');
        set((s) => ({ isPlaying: !s.isPlaying }));
      },
      nextTrack: () => {
        if (isTauriRuntime()) {
          void kalaBridge.controlSmtc('next');
          return;
        }
        set((s) => {
          const next = s.shuffle
            ? (s.trackIndex + 1 + Math.floor(Math.random() * (s.tracks.length - 1))) % s.tracks.length
            : (s.trackIndex + 1) % s.tracks.length;
          return { trackIndex: next, trackPosition: 0, isPlaying: true, liveLyricsLoadedFor: null };
        });
      },
      prevTrack: () => {
        if (isTauriRuntime()) {
          void kalaBridge.controlSmtc('prev');
          return;
        }
        set((s) => ({
          trackIndex: s.trackPosition > 4 ? s.trackIndex : (s.trackIndex - 1 + s.tracks.length) % s.tracks.length,
          trackPosition: 0,
          isPlaying: true,
      hasMediaSession: !isTauriRuntime(),
        }));
      },
      seekTrack: (sec) => {
        if (isTauriRuntime()) void kalaBridge.controlSmtc('seek', sec);
        set((s) => {
          const dur = s.tracks[s.trackIndex].duration;
          return { trackPosition: Math.max(0, Math.min(dur, sec)) };
        });
      },
      syncSmtc: (data) => {
        if (!data.available) {
          set((s) => (s.hasMediaSession || s.isPlaying ? { hasMediaSession: false, isPlaying: false } : s));
          return;
        }
        set((s) => {
          const liveId = `smtc:${data.artist}:${data.title}`;
          const existing = s.tracks[0];
          const sameTrack = existing?.id === liveId;
          const maxLyric =
            sameTrack && existing.lyrics.length > 0
              ? Math.ceil(existing.lyrics[existing.lyrics.length - 1].time + 10)
              : 200;
          const liveTrack: MediaTrack = {
            id: liveId,
            title: data.title,
            artist: data.artist || 'Unknown artist',
            album: data.album || '',
            duration: data.durationSec > 0 ? Math.round(data.durationSec) : Math.max(200, maxLyric),
            accentRgb: sameTrack ? existing.accentRgb : '82, 82, 91',
            gradient: sameTrack ? existing.gradient : ['#27272a', '#52525b'],
            coverUrl: data.coverDataUrl ?? (sameTrack ? existing.coverUrl : undefined),
            lyrics: sameTrack ? existing.lyrics : [],
          };
          const rest = s.tracks.filter((t) => !t.id.startsWith('smtc:'));
          const incomingPos = Math.round(data.positionSec);
          const smoothPos =
            sameTrack && data.isPlaying && Math.abs(incomingPos - s.trackPosition) < 2.5
              ? s.trackPosition
              : incomingPos;
          return {
            tracks: [liveTrack, ...rest],
            trackIndex: 0,
            hasMediaSession: true,
            isPlaying: data.isPlaying,
            trackPosition: Math.min(liveTrack.duration, Math.max(0, smoothPos)),
          };
        });
      },
      tickTrack: () => {
        const s = get();
        if (!s.isPlaying) return;
        const track = s.tracks[s.trackIndex];
        if (!track || track.duration <= 0) return;
        // Never fire SMTC "next" automatically when real Windows media plays — let the player advance itself!
        if (isTauriRuntime() || track.id.startsWith('smtc:')) {
          set({ trackPosition: Math.min(track.duration, s.trackPosition + 1) });
          return;
        }
        const dur = track.duration;
        if (s.trackPosition + 1 >= dur) {
          if (s.repeat) set({ trackPosition: 0 });
          else get().nextTrack();
        } else {
          set({ trackPosition: s.trackPosition + 1 });
        }
      },
      toggleShuffle: () => set((s) => ({ shuffle: !s.shuffle })),
      toggleRepeat: () => set((s) => ({ repeat: !s.repeat })),
      applyLiveLyrics: (trackId, lyrics) =>
        set((s) => ({
          liveLyricsLoadedFor: trackId,
          tracks: s.tracks.map((t) => (t.id === trackId ? { ...t, lyrics } : t)),
        })),
      applyTrackPalette: (trackId, palette) =>
        set((s) => ({
          tracks: s.tracks.map((t) =>
            t.id === trackId
              ? { ...t, accentRgb: palette.accentRgb, gradient: palette.gradient }
              : t,
          ),
        })),

      setMasterVolume: (masterVolume) => {
        const clamped = Math.max(0, Math.min(100, Math.round(masterVolume)));
        set({ masterVolume: clamped });
        get().showHud({ kind: 'volume', label: 'Volume', value: clamped, sub: get().audioOutput });
      },
      setBrightness: (brightness) => {
        const clamped = Math.max(10, Math.min(100, Math.round(brightness)));
        set({ brightness: clamped });
        get().showHud({ kind: 'brightness', label: 'Brightness', value: clamped });
      },
      toggleMicMute: () => {
        const next = !get().micMuted;
        set({ micMuted: next });
        get().showHud({ kind: 'mic', label: next ? 'Microphone Muted' : 'Microphone Active', sub: 'Global shortcut' });
      },
      toggleCapsLock: () => {
        const next = !get().capsLock;
        set({ capsLock: next });
        get().showHud({ kind: 'caps', label: next ? 'Caps Lock ON' : 'Caps Lock OFF' });
      },
      setAudioOutput: (audioOutput) => {
        set({ audioOutput });
        get().showHud({ kind: 'battery', label: audioOutput, value: audioOutput.includes('Bluetooth') ? get().btBattery : undefined, sub: 'Active audio output' });
      },
      setChannelVolume: (id, volume) =>
        set((s) => ({
          audioChannels: s.audioChannels.map((c) => (c.id === id ? { ...c, volume, muted: volume === 0 } : c)),
        })),
      toggleChannelMute: (id) =>
        set((s) => ({
          audioChannels: s.audioChannels.map((c) => (c.id === id ? { ...c, muted: !c.muted } : c)),
        })),
      setFxRates: (fxRates) => set({ fxRates }),
      setWeather: (weather) => set({ weather }),
      setBattery: (battery) =>
        set({
          battery,
          ...(battery.available ? { btBattery: battery.percent } : {}),
        }),
      setTaskbarColor: (taskbarColor) => set({ taskbarColor }),

      toggleFocusRunning: () => set((s) => ({ focusRunning: !s.focusRunning })),
      resetFocus: (mode) => {
        const target = mode ?? get().focusMode;
        const mins = target === 'focus' ? get().settings.pomodoroFocusMin : get().settings.pomodoroBreakMin;
        set({ focusMode: target, focusRunning: false, focusRemainingSec: mins * 60 });
      },
      tickFocus: () => {
        const s = get();
        if (!s.focusRunning) return;
        if (s.focusRemainingSec <= 1) {
          const nextMode = s.focusMode === 'focus' ? 'break' : 'focus';
          const nextSec =
            (nextMode === 'focus' ? s.settings.pomodoroFocusMin : s.settings.pomodoroBreakMin) * 60;
          set({
            focusRunning: false,
            focusMode: nextMode,
            focusRemainingSec: nextSec,
            focusSessionsToday: s.focusMode === 'focus' ? s.focusSessionsToday + 1 : s.focusSessionsToday,
          });
          get().showHud({
            kind: 'info',
            label: s.focusMode === 'focus' ? 'Focus session complete!' : 'Break finished!',
            sub: nextMode === 'break' ? 'Time for a short break' : 'Ready for the next session',
          });
        } else {
          set({ focusRemainingSec: s.focusRemainingSec - 1 });
        }
      },
      addWater: (delta = 1) =>
        set((s) => {
          const sameDay = s.waterDate === todayISO();
          const current = sameDay ? s.waterGlasses : 0;
          return { waterDate: todayISO(), waterGlasses: Math.max(0, current + delta) };
        }),

      addNote: (title, content, tags = []) => {
        const id = uid();
        set((s) => ({
          notes: [{ id, title: title || 'Untitled note', content, tags, updatedAt: Date.now() }, ...s.notes],
        }));
        return id;
      },
      updateNote: (id, patch) =>
        set((s) => ({
          notes: s.notes.map((n) => (n.id === id ? { ...n, ...patch, updatedAt: Date.now() } : n)),
        })),
      deleteNote: (id) => set((s) => ({ notes: s.notes.filter((n) => n.id !== id) })),
      toggleStickyNote: (id) =>
        set((s) => ({
          notes: s.notes.map((n, i) =>
            n.id === id
              ? {
                  ...n,
                  pinnedSticky: !n.pinnedSticky,
                  stickyPos: n.stickyPos ?? { x: 40 + (i % 3) * 28, y: 240 + (i % 3) * 24 },
                }
              : n,
          ),
        })),

      addTask: (task) =>
        set((s) => ({
          tasks: [{ ...task, id: uid(), done: false, createdAt: Date.now() }, ...s.tasks],
        })),
      toggleTask: (id) =>
        set((s) => ({
          tasks: s.tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)),
        })),
      deleteTask: (id) => set((s) => ({ tasks: s.tasks.filter((t) => t.id !== id) })),

      addShelfItems: (items) => set((s) => ({ shelf: [...items, ...s.shelf] })),
      togglePinShelf: (id) =>
        set((s) => ({ shelf: s.shelf.map((i) => (i.id === id ? { ...i, pinned: !i.pinned } : i)) })),
      removeShelfItem: (id) => set((s) => ({ shelf: s.shelf.filter((i) => i.id !== id) })),
      clearUnpinnedShelf: () => set((s) => ({ shelf: s.shelf.filter((i) => i.pinned) })),

      addClip: (rawText, sourceApp = 'Manual') => {
        const text = rawText.trim();
        if (!text) return { added: false };
        if (get().settings.skipSensitiveClipboard && isLikelySensitive(text)) {
          get().showHud({ kind: 'info', label: 'Sensitive clipboard skipped', sub: 'Privacy filter active' });
          return { added: false, skippedSensitive: true };
        }
        set((s) => {
          const deduped = s.clipboard.filter((c) => c.text !== text);
          const item: ClipboardItem = {
            id: uid(),
            text,
            kind: classifyClipboard(text),
            pinned: false,
            sourceApp,
            copiedAt: Date.now(),
          };
          return { clipboard: [item, ...deduped] };
        });
        return { added: true };
      },
      togglePinClip: (id) =>
        set((s) => ({ clipboard: s.clipboard.map((c) => (c.id === id ? { ...c, pinned: !c.pinned } : c)) })),
      removeClip: (id) => set((s) => ({ clipboard: s.clipboard.filter((c) => c.id !== id) })),
      clearUnpinnedClips: () => set((s) => ({ clipboard: s.clipboard.filter((c) => c.pinned) })),

      markAllNotificationsRead: () =>
        set((s) => ({ notifications: s.notifications.map((n) => ({ ...n, unread: false })) })),
      dismissNotification: (id) =>
        set((s) => ({ notifications: s.notifications.filter((n) => n.id !== id) })),

      updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
      updateAISettings: (patch) => {
        set((s) => {
          const prevProvider = s.settings.ai.provider;
          const nextProvider = patch.provider ?? prevProvider;
          const switched = nextProvider !== prevProvider;
          const nextAi = { ...s.settings.ai, ...patch };
          const nextKeys = { ...(s.settings.aiKeys ?? {}) };
          const nextModels = { ...(s.settings.aiModels ?? {}) };
          const nextBaseUrls = { ...(s.settings.aiBaseUrls ?? {}) };

          if (typeof patch.apiKey === 'string') {
            nextKeys[nextProvider] = patch.apiKey;
            if (isTauriRuntime()) {
              void kalaBridge.saveSecret(`ai_key_${nextProvider}`, patch.apiKey);
            }
          } else if (switched) {
            // Never leak previous provider's API key into the newly selected provider!
            nextAi.apiKey = nextKeys[nextProvider] ?? '';
          }

          if (typeof patch.model === 'string') {
            nextModels[nextProvider] = patch.model;
          }
          if (typeof patch.baseUrl === 'string') {
            nextBaseUrls[nextProvider] = patch.baseUrl;
          }

          return {
            settings: {
              ...s.settings,
              ai: nextAi,
              aiKeys: nextKeys,
              aiModels: nextModels,
              aiBaseUrls: nextBaseUrls,
            },
          };
        });
      },

      exportBackupJson: () => {
        const s = get();
        return JSON.stringify(
          {
            app: 'kala',
            version: '0.2.15',
            exportedAt: new Date().toISOString(),
            settings: { ...s.settings, ai: { ...s.settings.ai, apiKey: '' }, aiKeys: {} },
            notes: s.notes,
            tasks: s.tasks,
            clipboard: s.clipboard,
            waterGlasses: s.waterGlasses,
          },
          null,
          2,
        );
      },
      importBackupJson: (json) => {
        try {
          const data = JSON.parse(json) as Partial<{
            settings: Partial<KalaSettings>;
            notes: NoteItem[];
            tasks: TaskItem[];
            clipboard: ClipboardItem[];
            waterGlasses: number;
          }>;
          set((s) => ({
            settings: data.settings ? { ...s.settings, ...data.settings } : s.settings,
            notes: Array.isArray(data.notes) ? data.notes : s.notes,
            tasks: Array.isArray(data.tasks) ? data.tasks : s.tasks,
            clipboard: Array.isArray(data.clipboard) ? data.clipboard : s.clipboard,
            waterGlasses: typeof data.waterGlasses === 'number' ? data.waterGlasses : s.waterGlasses,
          }));
          return true;
        } catch {
          return false;
        }
      },
    }),
    {
      name: 'kala-local-store-v9',
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<KalaStore>;
        const validAccents = new Set(['blue', 'amber', 'red', 'emerald', 'lavender', 'mono', 'dynamic']);
        const oldPages = p.settings?.enabledPages;
        let enabledPages =
          Array.isArray(oldPages) && oldPages.length > 0
            ? oldPages.includes('calendar')
              ? [...oldPages]
              : ['media', 'ai', 'calendar', ...oldPages.filter((id) => id !== 'media' && id !== 'ai')]
            : [...current.settings.enabledPages];
        if (!enabledPages.includes('today')) enabledPages = ['today', ...enabledPages];
        if (!enabledPages.includes('ocr')) {
          const aiIdx = enabledPages.indexOf('ai');
          if (aiIdx >= 0) enabledPages.splice(aiIdx + 1, 0, 'ocr');
          else enabledPages.push('ocr');
        }
        if (!enabledPages.includes('convert')) {
          const ocrIdx = enabledPages.indexOf('ocr');
          if (ocrIdx >= 0) enabledPages.splice(ocrIdx + 1, 0, 'convert');
          else enabledPages.push('convert');
        }
        const widgetLeft =
          p.settings?.widgetLeft && p.settings.widgetLeft !== 'week'
            ? p.settings.widgetLeft
            : 'water';
        const widgetRight =
          p.settings?.widgetRight && p.settings.widgetRight !== 'week'
            ? p.settings.widgetRight
            : 'weather';
        const mappedAccent =
          p.settings?.accentMode === ('sky' as string)
            ? 'blue'
            : p.settings?.accentMode === ('sage' as string)
              ? 'emerald'
              : p.settings?.accentMode === ('coral' as string)
                ? 'red'
                : p.settings?.accentMode && validAccents.has(p.settings.accentMode)
                  ? p.settings.accentMode
                  : 'blue';
        const mergedSettings: KalaSettings = {
          ...current.settings,
          ...(p.settings ?? {}),
          ai: {
            ...current.settings.ai,
            ...(p.settings?.ai ?? {}),
            model:
              p.settings?.ai?.provider === 'nvidia' && p.settings.ai.model === 'meta/llama-3.3-70b-instruct'
                ? 'nvidia/nemotron-3.5-lightning-30b-a3b'
                : p.settings?.ai?.provider === 'openrouter' && p.settings.ai.model === 'openrouter/auto'
                  ? 'nvidia/nemotron-3.5-lightning:free'
                  : (p.settings?.ai?.model ?? current.settings.ai.model),
          },
          aiKeys: p.settings?.aiKeys ?? {},
          aiModels: p.settings?.aiModels ?? {},
          aiBaseUrls: p.settings?.aiBaseUrls ?? {},
          enabledPages,
          widgetOrder: Array.isArray(p.settings?.widgetOrder)
            ? p.settings.widgetOrder.includes('convert')
              ? p.settings.widgetOrder
              : [...p.settings.widgetOrder, 'convert']
            : [...current.settings.widgetOrder],
          widgetLeft,
          widgetRight,
          notchTheme:
            p.settings?.notchTheme === 'light' || p.settings?.notchTheme === 'auto' || p.settings?.notchTheme === 'dark'
              ? p.settings.notchTheme
              : 'dark',
          themeId:
            p.settings?.themeId &&
            ['obsidian', 'midnight', 'graphite', 'forest', 'plum', 'latte', 'pearl', 'sky'].includes(p.settings.themeId)
              ? p.settings.themeId
              : p.settings?.notchTheme === 'light'
                ? 'pearl'
                : 'obsidian',
          notchPosition:
            p.settings?.notchPosition === 'bottom' ||
            p.settings?.notchPosition === 'left' ||
            p.settings?.notchPosition === 'right' ||
            p.settings?.notchPosition === 'top'
              ? p.settings.notchPosition
              : 'top',
          accentMode: mappedAccent,
        };
        const activeConv =
          p.activeAIConversationId && Array.isArray(p.aiConversations)
            ? p.aiConversations.find((c) => c.id === p.activeAIConversationId)
            : undefined;
        return {
          ...current,
          ...p,
          aiMessages: activeConv ? activeConv.messages : [],
          settings: mergedSettings,
        };
      },
      onRehydrateStorage: () => (state) => {
        if (state?.notchPinned) {
          state.setNotchPinned(true);
        }
      },
      partialize: (s) => ({
        settings: isTauriRuntime()
          ? { ...s.settings, ai: { ...s.settings.ai, apiKey: '' }, aiKeys: {} }
          : s.settings,
        notchPinned: s.notchPinned,
        activeCompactPage: s.activeCompactPage,
        notes: s.notes,
        tasks: s.tasks,
        events: s.events,
        shelf: s.shelf.map(({ previewUrl: _, ...rest }) => rest),
        clipboard: s.clipboard,
        notifications: s.notifications,
        focusSessionsToday: s.focusSessionsToday,
        waterGlasses: s.waterGlasses,
        waterDate: s.waterDate,
        floatingLyricsPos: s.floatingLyricsPos,
        activeAIConversationId: s.activeAIConversationId,
        aiConversations: s.aiConversations.slice(0, 30).map((c) => ({
          ...c,
          messages: c.messages.slice(-40).map(({ imageUrl, ...rest }) => ({
            ...rest,
            ...(imageUrl ? { hasImage: true } : {}),
          })),
        })),
      }),
    },
  ),
);
