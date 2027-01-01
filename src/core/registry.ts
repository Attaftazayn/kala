import type { AccentMode, ModuleId, NotchTheme, ThemeId, WidgetManifest } from './types';

export interface ThemePreset {
  id: ThemeId;
  label: string;
  mode: 'dark' | 'light';
  surface: string;
  surfaceElev: string;
  sidebar: string;
  glassTopRgb: string;
  glassBottomRgb: string;
  ink: string;
  inkMuted: string;
  inkDim: string;
  line: string;
  rim: string;
  cardTop: string;
  cardBottom: string;
}

/** Curated themes ordered smoothly from deepest dark to crisp light (no chaotic rainbow pickers). */
export const THEME_PRESETS: ThemePreset[] = [
  {
    id: 'obsidian',
    label: 'Obsidian',
    mode: 'dark',
    surface: '#1c1c1c',
    surfaceElev: '#252525',
    sidebar: '#161616',
    glassTopRgb: '42, 42, 42',
    glassBottomRgb: '28, 28, 28',
    ink: '#f5f5f7',
    inkMuted: '#a1a1aa',
    inkDim: '#71717a',
    line: 'rgba(255, 255, 255, 0.11)',
    rim: 'rgba(255, 255, 255, 0.16)',
    cardTop: '#282828',
    cardBottom: '#1c1c1c',
  },
  {
    id: 'midnight',
    label: 'Midnight',
    mode: 'dark',
    surface: '#121826',
    surfaceElev: '#1a2234',
    sidebar: '#0d121d',
    glassTopRgb: '28, 37, 56',
    glassBottomRgb: '18, 24, 38',
    ink: '#edf2fa',
    inkMuted: '#9aa8c0',
    inkDim: '#64748b',
    line: 'rgba(186, 208, 245, 0.12)',
    rim: 'rgba(186, 208, 245, 0.18)',
    cardTop: '#1d263a',
    cardBottom: '#121826',
  },
  {
    id: 'graphite',
    label: 'Graphite',
    mode: 'dark',
    surface: '#26282e',
    surfaceElev: '#31343d',
    sidebar: '#1e2025',
    glassTopRgb: '52, 55, 64',
    glassBottomRgb: '38, 40, 46',
    ink: '#f4f4f6',
    inkMuted: '#aeb2bd',
    inkDim: '#7a7f8c',
    line: 'rgba(255, 255, 255, 0.13)',
    rim: 'rgba(255, 255, 255, 0.2)',
    cardTop: '#333640',
    cardBottom: '#26282e',
  },
  {
    id: 'forest',
    label: 'Moss',
    mode: 'dark',
    surface: '#15201c',
    surfaceElev: '#1d2b26',
    sidebar: '#101815',
    glassTopRgb: '31, 46, 40',
    glassBottomRgb: '21, 32, 28',
    ink: '#ecf5f1',
    inkMuted: '#9ab3a8',
    inkDim: '#658074',
    line: 'rgba(176, 224, 204, 0.12)',
    rim: 'rgba(176, 224, 204, 0.18)',
    cardTop: '#21312b',
    cardBottom: '#15201c',
  },
  {
    id: 'plum',
    label: 'Velvet',
    mode: 'dark',
    surface: '#1f1b26',
    surfaceElev: '#2a2433',
    sidebar: '#17141d',
    glassTopRgb: '44, 38, 54',
    glassBottomRgb: '31, 27, 38',
    ink: '#f4f0f8',
    inkMuted: '#aea3bf',
    inkDim: '#766b88',
    line: 'rgba(220, 204, 245, 0.12)',
    rim: 'rgba(220, 204, 245, 0.18)',
    cardTop: '#2d2738',
    cardBottom: '#1f1b26',
  },
  {
    id: 'latte',
    label: 'Sand',
    mode: 'light',
    surface: '#f1ece4',
    surfaceElev: '#faf6f0',
    sidebar: '#e5ddd0',
    glassTopRgb: '250, 246, 240',
    glassBottomRgb: '236, 229, 218',
    ink: '#231f1a',
    inkMuted: '#5f564a',
    inkDim: '#847869',
    line: 'rgba(35, 31, 26, 0.12)',
    rim: 'rgba(35, 31, 26, 0.14)',
    cardTop: '#fdfbf7',
    cardBottom: '#eae3d8',
  },
  {
    id: 'pearl',
    label: 'Pearl',
    mode: 'light',
    surface: '#f4f4f7',
    surfaceElev: '#ffffff',
    sidebar: '#eaeaf0',
    glassTopRgb: '255, 255, 255',
    glassBottomRgb: '240, 240, 246',
    ink: '#141418',
    inkMuted: '#52525b',
    inkDim: '#71717a',
    line: 'rgba(0, 0, 0, 0.1)',
    rim: 'rgba(0, 0, 0, 0.12)',
    cardTop: '#ffffff',
    cardBottom: '#ececf1',
  },
  {
    id: 'sky',
    label: 'Frost',
    mode: 'light',
    surface: '#ecf1f7',
    surfaceElev: '#f8fafc',
    sidebar: '#dfe7f1',
    glassTopRgb: '248, 251, 255',
    glassBottomRgb: '229, 237, 247',
    ink: '#131b26',
    inkMuted: '#48586e',
    inkDim: '#6c7c92',
    line: 'rgba(19, 27, 38, 0.11)',
    rim: 'rgba(19, 27, 38, 0.13)',
    cardTop: '#fbfdff',
    cardBottom: '#e2eaf3',
  },
];

export function resolveThemePreset(
  themeId: ThemeId | undefined,
  notchTheme: NotchTheme,
  sysLight: boolean,
): ThemePreset {
  if (notchTheme === 'auto') {
    return THEME_PRESETS.find((t) => t.id === (sysLight ? 'pearl' : 'obsidian')) ?? THEME_PRESETS[0];
  }
  const found = THEME_PRESETS.find((t) => t.id === themeId);
  if (found) return found;
  return THEME_PRESETS.find((t) => t.id === (notchTheme === 'light' ? 'pearl' : 'obsidian')) ?? THEME_PRESETS[0];
}

export interface AccentPreset {
  id: Exclude<AccentMode, 'dynamic'>;
  label: string;
  hex: string;
  rgb: string;
  lightRgb: string; // darker AA-legible accent for Light notch surface
  onHex: string; // text color on top of solid accent pill (dark surface)
  lightOnHex: string; // text color on top of solid accent pill (light surface)
}

export const ACCENT_PRESETS: AccentPreset[] = [
  { id: 'blue', label: 'Blue', hex: '#3b82f6', rgb: '59, 130, 246', lightRgb: '29, 78, 216', onHex: '#ffffff', lightOnHex: '#ffffff' },
  { id: 'amber', label: 'Amber', hex: '#f59e0b', rgb: '245, 158, 11', lightRgb: '180, 83, 9', onHex: '#181100', lightOnHex: '#ffffff' },
  { id: 'red', label: 'Red', hex: '#ef4444', rgb: '239, 68, 68', lightRgb: '185, 28, 28', onHex: '#ffffff', lightOnHex: '#ffffff' },
  { id: 'emerald', label: 'Green', hex: '#10b981', rgb: '16, 185, 129', lightRgb: '4, 120, 87', onHex: '#04261c', lightOnHex: '#ffffff' },
  { id: 'lavender', label: 'Purple', hex: '#8b5cf6', rgb: '139, 92, 246', lightRgb: '109, 40, 217', onHex: '#ffffff', lightOnHex: '#ffffff' },
  { id: 'mono', label: 'Mono', hex: '#e4e4e7', rgb: '228, 228, 231', lightRgb: '24, 24, 27', onHex: '#121216', lightOnHex: '#fafafa' },
];

export function resolveAccentTokens(accentMode: AccentMode, dynamicRgb?: string) {
  if (accentMode === 'dynamic' && dynamicRgb) {
    return {
      rgb: dynamicRgb,
      lightRgb: dynamicRgb,
      onHex: '#121216',
      lightOnHex: '#ffffff',
    };
  }
  const found = ACCENT_PRESETS.find((p) => p.id === accentMode) ?? ACCENT_PRESETS[0];
  return {
    rgb: found.rgb,
    lightRgb: found.lightRgb,
    onHex: found.onHex,
    lightOnHex: found.lightOnHex,
  };
}

/**
 * Modular Widget Registry.
 * Every Kala feature declares its metadata here so future community/SDK widgets
 * can plug in without coupling to the shell.
 */
export const WIDGET_REGISTRY: WidgetManifest[] = [
  {
    id: 'today',
    label: 'Today Hub',
    shortLabel: 'Today',
    description: 'Upcoming events, recent notifications, and customizable summary cards.',
    category: 'core',
    defaultEnabled: true,
  },
  {
    id: 'media',
    label: 'Media & Lyrics',
    shortLabel: 'Media',
    description: 'SMTC playback control, synced LRCLIB lyrics, and floating lyrics.',
    category: 'media',
    defaultEnabled: true,
  },
  {
    id: 'ai',
    label: 'Ask Kala AI',
    shortLabel: 'AI',
    description: 'Multi-provider AI assistant with vision, calculator/FX, translate, and history.',
    shortcut: 'Ctrl+Alt+Space',
    category: 'core',
    defaultEnabled: true,
  },
  {
    id: 'widgets',
    label: 'Widgets',
    shortLabel: 'Widgets',
    description: 'Live compact widgets (prayer, water, focus, world clock, battery, moon, countdown, weather).',
    category: 'core',
    defaultEnabled: true,
  },
  {
    id: 'notes',
    label: 'Notch Notes',
    shortLabel: 'Notes',
    description: 'Unlimited Markdown notes, checklists, floating sticky notes, and AI actions.',
    shortcut: 'Ctrl+Alt+N',
    category: 'productivity',
    defaultEnabled: true,
  },
  {
    id: 'tasks',
    label: 'To-Do & Calendar',
    shortLabel: 'Tasks',
    description: 'Natural-language task input, monthly calendar, priorities, and reminders.',
    category: 'productivity',
    defaultEnabled: true,
  },
  {
    id: 'focus',
    label: 'Focus & Water',
    shortLabel: 'Focus',
    description: 'Custom Pomodoro timer, offline ambient sound mixer, and daily hydration goal.',
    category: 'productivity',
    defaultEnabled: true,
  },
  {
    id: 'shelf',
    label: 'File Shelf',
    shortLabel: 'Shelf',
    description: 'Temporary drag-and-drop shelf with auto-cleanup, ZIP bundling, and LAN QR share.',
    category: 'productivity',
    defaultEnabled: true,
  },
  {
    id: 'clipboard',
    label: 'Clipboard',
    shortLabel: 'Clip',
    description: 'Unlimited history with type filters, pins, and sensitive secret protection.',
    category: 'system',
    defaultEnabled: true,
  },
  {
    id: 'convert',
    label: 'File Converter',
    shortLabel: 'Convert',
    description: 'Offline drag-and-drop converter for PDF, images, Office, JSON/CSV/MD/YAML, and A/V (ffmpeg).',
    category: 'productivity',
    defaultEnabled: true,
  },
  {
    id: 'audio',
    label: 'Audio & System',
    shortLabel: 'System',
    description: 'Per-app volume mixer, output switcher, battery status, and system telemetry.',
    category: 'system',
    defaultEnabled: true,
  },
  {
    id: 'world',
    label: 'Weather & Prayer',
    shortLabel: 'World',
    description: 'Live Open-Meteo weather and offline astronomical prayer times.',
    category: 'core',
    defaultEnabled: true,
  },
];

export const DEFAULT_WIDGET_ORDER: ModuleId[] = WIDGET_REGISTRY.map((w) => w.id);

export const DEFAULT_TODAY_CARDS = ['weather', 'prayer', 'focus', 'system'] as const;

export function getManifest(id: ModuleId): WidgetManifest {
  return WIDGET_REGISTRY.find((w) => w.id === id) ?? WIDGET_REGISTRY[0];
}
