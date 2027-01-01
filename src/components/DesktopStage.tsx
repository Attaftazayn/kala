import { Eye, EyeOff, Maximize2, Moon, ScanText, Settings, Sun, Volume2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ACCENT_PRESETS } from '../core/registry';
import { useKalaStore } from '../core/store';
import type { NotchMode, NotchPosition, WallpaperPreset } from '../core/types';
import { KalaMark, MechanicalDigits } from './motion/KalaMotion';

const DESK_STYLES: Record<WallpaperPreset, { bg: string; isLight: boolean; label: string; dot: string }> = {
  dusk: {
    bg: 'radial-gradient(1000px 620px at 50% -10%, #2a2438 0%, #14141c 52%, #0c0c11 100%)',
    isLight: false,
    label: 'Dusk',
    dot: '#3a344d',
  },
  midnight: {
    bg: 'radial-gradient(900px 580px at 50% 0%, #1c2438 0%, #0e121c 60%, #080a0f 100%)',
    isLight: false,
    label: 'Midnight',
    dot: '#25314d',
  },
  mist: {
    bg: 'radial-gradient(950px 600px at 50% -10%, #3b3d48 0%, #22232a 58%, #15161b 100%)',
    isLight: false,
    label: 'Slate',
    dot: '#4f5261',
  },
  paper: {
    bg: 'radial-gradient(1000px 620px at 50% -10%, #f7f7fa 0%, #e9e9f0 56%, #dadae5 100%)',
    isLight: true,
    label: 'Paper',
    dot: '#e6e6ee',
  },
  ink: {
    bg: '#000000',
    isLight: false,
    label: 'OLED Black',
    dot: '#000000',
  },
};

const POSITIONS: Array<{ id: NotchPosition; label: string }> = [
  { id: 'top', label: 'Top' },
  { id: 'left', label: 'Left' },
  { id: 'right', label: 'Right' },
  { id: 'bottom', label: 'Bottom' },
];

const SHAPES: Array<{ id: NotchMode; label: string }> = [
  { id: 'arch', label: 'Arch' },
  { id: 'split', label: 'Split' },
];

export function DesktopStage() {
  const settings = useKalaStore((s) => s.settings);
  const updateSettings = useKalaStore((s) => s.updateSettings);
  const notchState = useKalaStore((s) => s.notchState);
  const setNotchState = useKalaStore((s) => s.setNotchState);
  const setActiveCompactPage = useKalaStore((s) => s.setActiveCompactPage);
  const notchExpandedFull = useKalaStore((s) => s.notchExpandedFull);
  const setNotchExpandedFull = useKalaStore((s) => s.setNotchExpandedFull);
  const setSettingsOpen = useKalaStore((s) => s.setSettingsOpen);
  const setScreenToolsOpen = useKalaStore((s) => s.setScreenToolsOpen);
  const cleanPreview = useKalaStore((s) => s.cleanPreview);
  const setCleanPreview = useKalaStore((s) => s.setCleanPreview);
  const masterVolume = useKalaStore((s) => s.masterVolume);
  const setMasterVolume = useKalaStore((s) => s.setMasterVolume);
  const weather = useKalaStore((s) => s.weather);

  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const desk = DESK_STYLES[settings.wallpaper] ?? DESK_STYLES.dusk;
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const dateLabel = now.toLocaleDateString('en-US', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  const fg = desk.isLight ? 'text-[#1c1628]' : 'text-[#f4f0fa]';
  const fgMuted = desk.isLight ? 'text-[#5b4d75]' : 'text-[#9e94b4]';
  const pillSurface = desk.isLight
    ? 'bg-[#2a1f40]/[0.07] border-[#2a1f40]/14 text-[#251b38]'
    : 'bg-white/[0.06] border-white/12 text-[#e6ddf5]';

  return (
    <div className="fixed inset-0 transition-all duration-700" style={{ background: desk.bg }}>
      {/* Soft subtle accent glow at top center (skip pure OLED black so contrast stays honest!) */}
      {!desk.isLight && settings.wallpaper !== 'ink' && (
        <div
          className="pointer-events-none fixed -top-28 left-1/2 -translate-x-1/2 w-[560px] h-[280px] rounded-full blur-[110px] opacity-18"
          style={{ background: 'rgb(var(--accent-rgb))' }}
        />
      )}

      {/* Calm minimal clock center-bottom (hidden in Clean Preview) */}
      {!cleanPreview && (
        <div className="pointer-events-none fixed inset-x-0 bottom-24 flex flex-col items-center justify-center select-none">
          <div className={`flex items-baseline gap-1.5 leading-none ${fg}`}>
            <MechanicalDigits
              text={hh}
              className={`text-[76px] sm:text-[98px] font-semibold tracking-[-0.04em] ${
                desk.isLight ? 'opacity-[0.18]' : 'opacity-[0.12]'
              }`}
            />
            <span
              className="text-[60px] sm:text-[76px] font-light opacity-40 -translate-y-1.5"
              style={{ color: 'rgb(var(--accent-rgb))' }}
            >
              :
            </span>
            <MechanicalDigits
              text={mm}
              className={`text-[76px] sm:text-[98px] font-semibold tracking-[-0.04em] ${
                desk.isLight ? 'opacity-[0.18]' : 'opacity-[0.12]'
              }`}
            />
          </div>
          <div className={`mt-2 text-[11px] uppercase tracking-[0.2em] opacity-55 ${fgMuted}`}>
            {dateLabel}
            {weather ? ` · ${weather.tempC}°C` : ''}
          </div>
        </div>
      )}

      {/* Clean Preview restore button (only visible when Clean Preview is active) */}
      {cleanPreview && (
        <button
          onClick={() => setCleanPreview(false)}
          className="fixed bottom-4 right-5 z-20 px-3 py-1.5 rounded-full kala-chassis kala-notch-adaptive text-[11px] text-[#d9cff0] flex items-center gap-1.5 opacity-35 hover:opacity-100 cursor-pointer transition"
          title="Show preview controls"
        >
          <Eye size={13} /> Show UI
        </button>
      )}

      {/* Tiny centered quick bar (moves to top when notch docks at bottom so never overlaps!) */}
      {!cleanPreview && (
        <div
          className={`fixed left-1/2 -translate-x-1/2 z-20 flex items-center gap-1 whitespace-nowrap kala-chassis kala-notch-adaptive rounded-full px-2 py-1.5 transition-[top,bottom] duration-300 ${
            settings.notchPosition === 'bottom' ? 'top-4' : 'bottom-4'
          }`}
        >
          <button
            onClick={() => {
              setActiveCompactPage('ai');
              setNotchExpandedFull(false);
              setNotchState('expanded');
            }}
            className="px-3 py-1 rounded-full hover:bg-white/10 flex items-center gap-1.5 text-[12px] font-medium text-[#f4f0fa] cursor-pointer transition"
            title="Open Ask Kala AI"
          >
            <KalaMark size={14} />
            <span>Ask AI</span>
          </button>

          <span className="w-px h-4 bg-white/12 mx-0.5" />

          <button
            onClick={() => {
              if (notchState === 'idle') {
                setNotchExpandedFull(false);
                setNotchState('expanded');
              } else if (!notchExpandedFull) {
                setNotchExpandedFull(true);
              } else {
                setNotchExpandedFull(false);
                setNotchState('idle');
              }
            }}
            className="px-2.5 py-1 rounded-full hover:bg-white/10 flex items-center gap-1.5 text-[12px] text-[#d9cff0] cursor-pointer transition"
            title="Cycle size: Idle → Compact → Full"
          >
            <Maximize2 size={12} />
            <span className="hidden sm:inline">
              {notchState === 'idle' ? 'Open' : notchExpandedFull ? 'Mini' : 'Full'}
            </span>
          </button>

          <button
            onClick={() => setMasterVolume(masterVolume >= 90 ? 25 : masterVolume + 15)}
            className="p-1.5 rounded-full hover:bg-white/10 text-[#d9cff0] cursor-pointer transition"
            title="Test volume HUD in notch"
          >
            <Volume2 size={13} />
          </button>

          <button
            onClick={() => setScreenToolsOpen(true)}
            className="p-1.5 rounded-full hover:bg-white/10 text-[#d9cff0] cursor-pointer transition"
            title="OCR & Color Picker (Ctrl+Alt+T)"
          >
            <ScanText size={13} />
          </button>

          <button
            onClick={() => setSettingsOpen(true)}
            className="p-1.5 rounded-full hover:bg-white/10 text-[#d9cff0] cursor-pointer transition"
            title="Kala Settings"
          >
            <Settings size={13} />
          </button>

          <button
            onClick={() => setCleanPreview(true)}
            className="p-1.5 rounded-full hover:bg-white/10 text-[#9e94b4] hover:text-white cursor-pointer transition"
            title="Clean preview (hide preview chrome)"
          >
            <EyeOff size={13} />
          </button>
        </div>
      )}

      {/* Subtle shape + Glass + Light/Dark + Position switcher bottom-left */}
      {!cleanPreview && (
        <div className="fixed bottom-5 left-6 z-20 hidden lg:flex items-center gap-1.5">
          <div
            className={`flex items-center gap-0.5 rounded-full p-0.5 border backdrop-blur-md ${pillSurface}`}
            style={{ borderColor: desk.isLight ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.14)' }}
          >
            {SHAPES.map((sh) => {
              const active = settings.notchMode === sh.id;
              return (
                <button
                  key={sh.id}
                  onClick={() => updateSettings({ notchMode: sh.id })}
                  className={`px-2.5 py-1 rounded-full font-mono-num text-[9.5px] uppercase cursor-pointer transition ${
                    active ? 'kala-accent-pill' : 'opacity-65 hover:opacity-100'
                  }`}
                >
                  {sh.label}
                </button>
              );
            })}
          </div>

          <button
            onClick={() => updateSettings({ glassEnabled: !settings.glassEnabled })}
            className={`px-2.5 py-1.5 rounded-full font-mono-num text-[9.5px] uppercase border backdrop-blur-md cursor-pointer transition ${
              settings.glassEnabled
                ? `kala-accent-ghost ${desk.isLight ? 'text-[#18181b]' : 'text-[#f5f5f7]'}`
                : `${pillSurface} opacity-70 hover:opacity-100`
            }`}
            title="Toggle glass effect on Arch and Split"
          >
            Glass {settings.glassEnabled ? 'On' : 'Off'}
          </button>

          <button
            onClick={() => {
              const next = settings.notchTheme === 'light' ? 'dark' : 'light';
              updateSettings({ notchTheme: next, themeId: next === 'light' ? 'pearl' : 'obsidian' });
            }}
            className={`px-2.5 py-1.5 rounded-full font-mono-num text-[9.5px] uppercase border backdrop-blur-md flex items-center gap-1 cursor-pointer transition ${pillSurface} opacity-80 hover:opacity-100`}
            title="Switch notch theme: Dark / Light"
          >
            {settings.notchTheme === 'light' ? <Sun size={10} /> : <Moon size={10} />}
            {settings.notchTheme === 'light' ? 'Light' : settings.notchTheme === 'auto' ? 'Auto' : 'Dark'}
          </button>

          <div
            className={`hidden xl:flex items-center gap-0.5 rounded-full p-0.5 border backdrop-blur-md ${pillSurface}`}
            style={{ borderColor: desk.isLight ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.14)' }}
          >
            {POSITIONS.map((p) => {
              const active = settings.notchPosition === p.id;
              return (
                <button
                  key={p.id}
                  onClick={() => updateSettings({ notchPosition: p.id })}
                  className={`px-2 py-1 rounded-full font-mono-num text-[9px] uppercase cursor-pointer transition ${
                    active ? 'kala-accent-pill' : 'opacity-60 hover:opacity-100'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Quick vibrant accents + desk swatches bottom-right */}
      {!cleanPreview && (
        <div className={`fixed bottom-5 right-6 z-20 hidden lg:flex items-center gap-1.5 rounded-full px-2.5 py-1.5 border ${pillSurface}`}>
          {ACCENT_PRESETS.slice(0, 5).map((preset) => {
            const active = settings.accentMode === preset.id;
            return (
              <button
                key={preset.id}
                onClick={() => updateSettings({ accentMode: preset.id })}
                title={`${preset.label} accent`}
                className={`w-3 h-3 rounded-full border transition cursor-pointer ${
                  active ? 'scale-125 border-white shadow-sm' : 'border-black/20 opacity-75 hover:opacity-100'
                }`}
                style={{ background: preset.hex }}
              />
            );
          })}
          <span className={`w-px h-3 mx-0.5 ${desk.isLight ? 'bg-black/15' : 'bg-white/20'}`} />
          {(Object.keys(DESK_STYLES) as WallpaperPreset[]).map((key) => {
            const active = settings.wallpaper === key;
            return (
              <button
                key={key}
                onClick={() => updateSettings({ wallpaper: key })}
                title={DESK_STYLES[key].label}
                className={`w-3.5 h-3.5 rounded-full border transition cursor-pointer ${
                  active
                    ? 'scale-125 border-[rgb(var(--accent-rgb))]'
                    : key === 'ink'
                      ? 'border-white/35 opacity-85 hover:opacity-100'
                      : 'border-black/25 opacity-70 hover:opacity-100'
                }`}
                style={{ background: DESK_STYLES[key].dot }}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
