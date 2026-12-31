import type { AccentMode, ModuleId, WidgetManifest } from './types';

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
