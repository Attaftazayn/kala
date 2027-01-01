export type NotchMode = 'arch' | 'split';
export type NotchAttach = 'classic' | 'floating';
export type NotchTheme = 'dark' | 'light' | 'auto';
export type ThemeId =
  | 'obsidian'
  | 'midnight'
  | 'graphite'
  | 'forest'
  | 'plum'
  | 'latte'
  | 'pearl'
  | 'sky';
export type NotchPosition = 'top' | 'bottom' | 'left' | 'right';
export type NotchState = 'idle' | 'compact' | 'expanded';
export type AccentMode = 'blue' | 'amber' | 'red' | 'emerald' | 'lavender' | 'mono' | 'dynamic';
export type WallpaperPreset = 'dusk' | 'midnight' | 'mist' | 'paper' | 'ink';
export type WidgetSlotId =
  | 'week'
  | 'prayer'
  | 'water'
  | 'focus'
  | 'worldclock'
  | 'battery'
  | 'moon'
  | 'countdown'
  | 'weather';

export type ModuleId =
  | 'today'
  | 'media'
  | 'ai'
  | 'widgets'
  | 'notes'
  | 'tasks'
  | 'focus'
  | 'shelf'
  | 'clipboard'
  | 'convert'
  | 'audio'
  | 'world';

export type AIProviderId =
  | 'gemini'
  | 'openrouter'
  | 'nvidia'
  | 'cloudflare'
  | 'groq'
  | 'openai'
  | 'anthropic'
  | 'ollama';

export interface AIProviderConfig {
  provider: AIProviderId;
  apiKey: string;
  baseUrl: string;
  model: string;
  systemPrompt: string;
}

export interface AIChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  imageUrl?: string;
  hasImage?: boolean;
  error?: boolean;
  model?: string;
  at: number;
}

export interface AIConversation {
  id: string;
  title: string;
  updatedAt: number;
  messages: AIChatMessage[];
}

export interface LyricLine {
  time: number; // seconds
  text: string;
}

export interface MediaTrack {
  id: string;
  title: string;
  artist: string;
  album: string;
  duration: number;
  accentRgb: string;
  gradient: [string, string];
  coverUrl?: string; // populated by SMTC Thumbnail in Tauri v2
  lyrics: LyricLine[];
}

export interface NoteItem {
  id: string;
  title: string;
  content: string;
  tags: string[];
  updatedAt: number;
  pinnedSticky?: boolean;
  stickyPos?: { x: number; y: number };
}

export interface TaskItem {
  id: string;
  title: string;
  dueDate: string; // YYYY-MM-DD
  dueTime?: string; // HH:mm
  priority: 'low' | 'medium' | 'high';
  done: boolean;
  reminder: boolean;
  createdAt: number;
}

export interface CalendarEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  startTime: string;
  endTime: string;
  source: 'Google' | 'Outlook' | 'ICS';
  meetingUrl?: string;
  color: string;
}

export interface ShelfItem {
  id: string;
  name: string;
  sizeBytes: number;
  mimeType: string;
  addedAt: number;
  pinned: boolean;
  previewUrl?: string;
  localPathHint: string;
}

export type ClipKind = 'text' | 'code' | 'url' | 'color';

export interface ClipboardItem {
  id: string;
  text: string;
  kind: ClipKind;
  pinned: boolean;
  sourceApp: string;
  copiedAt: number;
}

export interface NotificationItem {
  id: string;
  app: string;
  title: string;
  body: string;
  time: string;
  unread: boolean;
}

export interface AppAudioChannel {
  id: string;
  name: string;
  volume: number; // 0..100
  muted: boolean;
  peak: number; // 0..1
}

export interface CityPreset {
  id: string;
  name: string;
  country: string;
  lat: number;
  lng: number;
  tzOffset: number; // hours
}

export interface WeatherData {
  tempC: number;
  feelsLikeC: number;
  humidity: number;
  windKph: number;
  condition: string;
  skyCode: 'clear' | 'cloudy' | 'rain' | 'storm' | 'night';
  source: 'live' | 'fallback';
  updatedAt: number;
}

export interface HudToast {
  kind: 'volume' | 'brightness' | 'mic' | 'caps' | 'battery' | 'info';
  label: string;
  value?: number; // 0..100
  sub?: string;
  at: number;
}

export interface WidgetManifest {
  id: ModuleId;
  label: string;
  shortLabel: string;
  description: string;
  shortcut?: string;
  category: 'core' | 'media' | 'productivity' | 'system';
  defaultEnabled: boolean;
}

export interface KalaSettings {
  notchMode: NotchMode;
  notchAttach: NotchAttach; // classic (menempel) vs floating (melayang)
  notchTheme: NotchTheme; // dark | light | auto (follow OS)
  themeId: ThemeId; // curated palette preset (dark -> light)
  notchPosition: NotchPosition; // top | bottom | left | right
  glassEnabled: boolean;
  glassTint: number; // 15..95
  glassBlur: number; // 12..42
  glassOpacity: number; // 0.45..0.98
  edgeOpacity: number; // 0.1..0.6
  openTrigger: 'hover' | 'click';
  showPageIcons: boolean;
  animSpeed: 'normal' | 'fast';
  motionBlur: boolean; // default false for silky lightweight perf
  showWidgetsPage: boolean;
  widgetLeft: WidgetSlotId;
  widgetRight: WidgetSlotId;
  worldClockCity1: string;
  worldClockCity2: string;
  countdownLabel: string;
  countdownDate: string; // YYYY-MM-DD
  enabledPages: string[];
  accentMode: AccentMode;
  wallpaper: WallpaperPreset;
  selectedDisplay: string;
  autoHideFullscreen: boolean;
  hoverExpand: boolean;
  hudEnabled: boolean;
  skipSensitiveClipboard: boolean;
  shelfAutoCleanupDays: number;
  prayerCityId: string;
  waterGoalGlasses: number;
  waterGoalMl: number;
  pomodoroFocusMin: number;
  pomodoroBreakMin: number;
  widgetOrder: ModuleId[];
  todayCardOrder: string[];
  ai: AIProviderConfig;
  aiKeys?: Partial<Record<AIProviderId, string>>;
  aiModels?: Partial<Record<AIProviderId, string>>;
  aiBaseUrls?: Partial<Record<AIProviderId, string>>;
  translateTargetLang: string;
}
