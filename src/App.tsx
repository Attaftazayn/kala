import { useEffect, useRef } from 'react';
import { listen } from '@tauri-apps/api/event';
import { CommandPalette } from './components/CommandPalette';
import { DesktopStage } from './components/DesktopStage';
import { FloatingOverlays } from './components/FloatingOverlays';
import { HudPill } from './components/HudPill';
import { LivingNotch } from './components/LivingNotch';
import { ScreenToolsModal } from './components/ScreenToolsModal';
import { SettingsDrawer } from './components/SettingsDrawer';
import { isTauriRuntime, kalaBridge } from './core/bridge';
import { extractAlbumPalette } from './core/color';
import { CITY_PRESETS } from './core/prayer';
import { resolveAccentTokens, resolveThemePreset } from './core/registry';
import { fetchExchangeRates, fetchWeather, searchLrclib } from './core/services';
import { useKalaStore } from './core/store';
import type { AIProviderId } from './core/types';

export default function App() {
  const settings = useKalaStore((s) => s.settings);
  const trackIndex = useKalaStore((s) => s.trackIndex);
  const tracks = useKalaStore((s) => s.tracks);
  const tickTrack = useKalaStore((s) => s.tickTrack);
  const tickFocus = useKalaStore((s) => s.tickFocus);
  const setWeather = useKalaStore((s) => s.setWeather);
  const setFxRates = useKalaStore((s) => s.setFxRates);
  const setBattery = useKalaStore((s) => s.setBattery);
  const setTaskbarColor = useKalaStore((s) => s.setTaskbarColor);
  const addClip = useKalaStore((s) => s.addClip);
  const syncSmtc = useKalaStore((s) => s.syncSmtc);
  const applyLiveLyrics = useKalaStore((s) => s.applyLiveLyrics);
  const applyTrackPalette = useKalaStore((s) => s.applyTrackPalette);
  const lookedUpLrcRef = useRef<Set<string>>(new Set());
  const extractedCoverRef = useRef<Set<string>>(new Set());
  const anyModalOpen = useKalaStore(
    (s) => s.settingsOpen || s.commandOpen || s.screenToolsOpen,
  );
  const floatingLyricsOpen = useKalaStore((s) => s.floatingLyricsOpen);
  const hasStickyNotes = useKalaStore((s) => s.notes.some((n) => n.pinnedSticky));
  const shouldExpandOverlay = anyModalOpen || floatingLyricsOpen || hasStickyNotes;

  // Transparent background + tray/hotkey listeners + DPAPI secret load + SMTC polling when running in Tauri v2
  useEffect(() => {
    // Only listen to native tray/hotkey events inside Tauri v2 runtime
    if (!isTauriRuntime()) return;
    document.documentElement.style.background = 'transparent';
    document.body.style.background = 'transparent';

    const keyProviders: AIProviderId[] = [
      'gemini',
      'openrouter',
      'nvidia',
      'cloudflare',
      'groq',
      'openai',
      'anthropic',
    ];
    void Promise.all([
      Promise.all(
        keyProviders.map(async (p) => [p, await kalaBridge.loadSecret(`ai_key_${p}`)] as const),
      ),
      kalaBridge.loadSecret('ai_api_key'),
    ]).then(([entries, legacyKey]) => {
      const loaded: Partial<Record<AIProviderId, string>> = {};
      for (const [p, v] of entries) {
        if (v) loaded[p] = v;
      }
      // Migrate legacy single key strictly by prefix so a Gemini key never leaks to other providers
      if (legacyKey) {
        let inferred: AIProviderId | null = null;
        if (legacyKey.startsWith('AIza') || legacyKey.startsWith('AQ.')) inferred = 'gemini';
        else if (legacyKey.startsWith('sk-or-')) inferred = 'openrouter';
        else if (legacyKey.startsWith('nvapi-')) inferred = 'nvidia';
        else if (legacyKey.startsWith('gsk_')) inferred = 'groq';
        else if (legacyKey.startsWith('sk-ant-')) inferred = 'anthropic';
        if (inferred && !loaded[inferred]) {
          loaded[inferred] = legacyKey;
          void kalaBridge.saveSecret(`ai_key_${inferred}`, legacyKey);
        }
      }
      if (Object.keys(loaded).length > 0) {
        useKalaStore.setState((s) => {
          const nextKeys = { ...(s.settings.aiKeys ?? {}), ...loaded };
          const curProvider = s.settings.ai.provider;
          const activeKey = s.settings.ai.apiKey || nextKeys[curProvider] || '';
          return {
            settings: {
              ...s.settings,
              aiKeys: nextKeys,
              ai: { ...s.settings.ai, apiKey: activeKey },
            },
          };
        });
      }
    });

    const unlistenTray = listen<string>('kala://tray', (ev) => {
      const s = useKalaStore.getState();
      if (ev.payload === 'settings') {
        s.setSettingsOpen(true);
      } else if (ev.payload === 'toggle-open') {
        s.setNotchExpandedFull(false);
        s.setNotchState(s.notchState === 'idle' ? 'expanded' : 'idle');
      }
    });

    const unlistenHotkey = listen<string>('kala://hotkey', (ev) => {
      const s = useKalaStore.getState();
      if (ev.payload === 'ai') {
        s.setActiveCompactPage('ai');
        s.setNotchExpandedFull(false);
        s.setNotchState('expanded');
      } else if (ev.payload === 'notes') {
        s.openModule('notes');
      } else if (ev.payload === 'tools') {
        s.setScreenToolsOpen(true);
      } else if (ev.payload === 'media') {
        s.setActiveCompactPage('media');
        s.setNotchExpandedFull(false);
        s.setNotchState('expanded');
      } else if (ev.payload === 'selected') {
        s.openCommand('__selected__');
      }
    });

    const smtcTimer = window.setInterval(() => {
      void kalaBridge.getSmtcNowPlaying().then((data) => {
        if (!data) return;
        syncSmtc(data);
        if (!data.available) return;
        const key = `smtc:${data.artist}:${data.title}`;
        if (data.coverDataUrl) {
          const coverSig = `${key}:${data.coverDataUrl.length}:${data.coverDataUrl.slice(-16)}`;
          if (!extractedCoverRef.current.has(coverSig)) {
            extractedCoverRef.current.add(coverSig);
            void extractAlbumPalette(key, data.coverDataUrl).then((palette) => {
              if (palette) applyTrackPalette(key, palette);
            });
          }
        }
        if (!lookedUpLrcRef.current.has(key) && data.title && data.artist) {
          lookedUpLrcRef.current.add(key);
          void searchLrclib(data.artist, data.title).then((lines) => {
            if (lines && lines.length > 0) applyLiveLyrics(key, lines);
          });
        }
      });
    }, 1500);

    return () => {
      window.clearInterval(smtcTimer);
      void unlistenTray.then((fn) => fn());
      void unlistenHotkey.then((fn) => fn());
    };
  }, [syncSmtc, applyLiveLyrics, applyTrackPalette]);

  // Expand overlay window to full monitor for centered modals AND unclipped floating overlays.
  // Empty transparent area remains 100% click-through via Rust cursor poller when no modal is open!
  useEffect(() => {
    if (!isTauriRuntime()) return;
    const rawDisplay = settings.selectedDisplay;
    const monitorHint = rawDisplay && !rawDisplay.includes('Primary') ? rawDisplay : undefined;
    void kalaBridge.setModalFullscreen(shouldExpandOverlay, settings.notchPosition, monitorHint);
    void kalaBridge.setIgnoreCursorEvents(!anyModalOpen);
    void kalaBridge.setAllowFocus(anyModalOpen);

    const onFocusIn = (e: FocusEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
        void kalaBridge.setAllowFocus(true);
      }
    };
    const onFocusOut = () => {
      window.setTimeout(() => {
        const tag = document.activeElement?.tagName;
        const needsFocus =
          anyModalOpen || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
        void kalaBridge.setAllowFocus(needsFocus);
      }, 40);
    };
    window.addEventListener('focusin', onFocusIn);
    window.addEventListener('focusout', onFocusOut);
    return () => {
      window.removeEventListener('focusin', onFocusIn);
      window.removeEventListener('focusout', onFocusOut);
    };
  }, [anyModalOpen, shouldExpandOverlay, settings.notchPosition, settings.selectedDisplay]);

  // Sync CSS design tokens for Curated Theme Palette (Dark -> Light / Auto), neutral Glass, and Accent
  useEffect(() => {
    const root = document.documentElement;
    const applyTheme = (sysLight: boolean) => {
      const preset = resolveThemePreset(settings.themeId, settings.notchTheme, sysLight);
      const isLight = preset.mode === 'light';
      root.setAttribute('data-notch-theme', isLight ? 'light' : 'dark');
      root.style.setProperty('--surface', preset.surface);
      root.style.setProperty('--surface-elev', preset.surfaceElev);
      root.style.setProperty('--sidebar-bg', preset.sidebar);
      root.style.setProperty('--glass-top-rgb', preset.glassTopRgb);
      root.style.setProperty('--glass-bottom-rgb', preset.glassBottomRgb);
      root.style.setProperty('--ink', preset.ink);
      root.style.setProperty('--ink-muted', preset.inkMuted);
      root.style.setProperty('--ink-dim', preset.inkDim);
      root.style.setProperty('--line', preset.line);
      root.style.setProperty('--notch-rim', preset.rim);
      root.style.setProperty('--card-top', preset.cardTop);
      root.style.setProperty('--card-bottom', preset.cardBottom);
      const tokens = resolveAccentTokens(settings.accentMode, tracks[trackIndex]?.accentRgb);
      const activeRgb = isLight && settings.accentMode === 'mono' ? tokens.lightRgb : tokens.rgb;
      root.style.setProperty('--accent-rgb', activeRgb);
      root.style.setProperty('--accent-ink-rgb', isLight ? tokens.lightRgb : tokens.rgb);
      root.style.setProperty('--accent-on', isLight ? tokens.lightOnHex : tokens.onHex);
    };

    root.style.setProperty('--glass-blur', `${settings.glassBlur}px`);
    root.style.setProperty('--glass-opacity', String(settings.glassOpacity));
    root.style.setProperty('--edge-opacity', String(settings.edgeOpacity));

    if (settings.notchTheme === 'auto') {
      const mq = window.matchMedia('(prefers-color-scheme: light)');
      applyTheme(mq.matches);
      const onChange = (e: MediaQueryListEvent) => applyTheme(e.matches);
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    }
    applyTheme(false);
  }, [
    settings.notchTheme,
    settings.themeId,
    settings.accentMode,
    settings.glassBlur,
    settings.glassOpacity,
    settings.edgeOpacity,
    trackIndex,
    tracks,
  ]);

  // Reposition Tauri overlay window when user switches notch edge or display (only while overlay isn't expanded full-monitor)
  useEffect(() => {
    if (!isTauriRuntime() || shouldExpandOverlay) return;
    const rawDisplay = settings.selectedDisplay;
    const monitorHint = rawDisplay && !rawDisplay.includes('Primary') ? rawDisplay : undefined;
    void kalaBridge.setNotchPosition(settings.notchPosition, monitorHint);
  }, [settings.notchPosition, settings.selectedDisplay, shouldExpandOverlay]);

  // Playback + Pomodoro 1s ticker
  useEffect(() => {
    const id = window.setInterval(() => {
      tickTrack();
      tickFocus();
    }, 1000);
    return () => window.clearInterval(id);
  }, [tickTrack, tickFocus]);

  // Live battery sync (Win32 GetSystemPowerStatus in Tauri, Web Battery API fallback in browser)
  useEffect(() => {
    if (isTauriRuntime()) {
      const pull = () => {
        void kalaBridge.getBatteryStatus().then((b) => {
          if (b) setBattery(b);
        });
      };
      pull();
      const id = window.setInterval(pull, 5000);
      return () => window.clearInterval(id);
    }
    const nav = navigator as Navigator & {
      getBattery?: () => Promise<{
        level: number;
        charging: boolean;
        dischargingTime: number;
        addEventListener: (t: string, cb: () => void) => void;
        removeEventListener: (t: string, cb: () => void) => void;
      }>;
    };
    if (!nav.getBattery) return;
    let cleanup: (() => void) | undefined;
    void nav.getBattery().then((bat) => {
      const sync = () => {
        setBattery({
          available: true,
          percent: Math.round(bat.level * 100),
          charging: bat.charging,
          acConnected: bat.charging,
          batterySaver: false,
          timeRemainingSec:
            Number.isFinite(bat.dischargingTime) && bat.dischargingTime > 0
              ? Math.round(bat.dischargingTime)
              : null,
        });
      };
      sync();
      bat.addEventListener('levelchange', sync);
      bat.addEventListener('chargingchange', sync);
      cleanup = () => {
        bat.removeEventListener('levelchange', sync);
        bat.removeEventListener('chargingchange', sync);
      };
    });
    return () => cleanup?.();
  }, [setBattery]);

  // Match Windows taskbar RGB dynamically whenever the notch docks at the bottom edge
  useEffect(() => {
    if (!isTauriRuntime()) return;
    if (settings.notchPosition !== 'bottom') {
      setTaskbarColor(null);
      return;
    }
    const pull = () => {
      void kalaBridge.getTaskbarColor().then((hex) => {
        if (hex) setTaskbarColor(hex);
      });
    };
    const t = window.setTimeout(pull, 200);
    const id = window.setInterval(pull, 3000);
    return () => {
      window.clearTimeout(t);
      window.clearInterval(id);
    };
  }, [settings.notchPosition, setTaskbarColor]);

  // Initial weather + live FX fetch (fails gracefully offline)
  useEffect(() => {
    const city = CITY_PRESETS.find((c) => c.id === settings.prayerCityId) ?? CITY_PRESETS[0];
    void fetchWeather(city).then(setWeather);
    void fetchExchangeRates().then(setFxRates);
  }, [settings.prayerCityId, setWeather, setFxRates]);

  // Capture copy events inside the app into unlimited clipboard history
  useEffect(() => {
    const onCopy = () => {
      const sel = window.getSelection()?.toString();
      if (sel) addClip(sel, 'Kala');
    };
    window.addEventListener('copy', onCopy);
    return () => window.removeEventListener('copy', onCopy);
  }, [addClip]);

  // Global keyboard shortcuts (mirror Tauri RegisterHotKey bindings)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const s = useKalaStore.getState();
      if (e.key === 'Escape') {
        if (s.commandOpen) s.closeCommand();
        else if (s.screenToolsOpen) s.setScreenToolsOpen(false);
        else if (s.settingsOpen) s.setSettingsOpen(false);
        else if (s.notchState !== 'idle') {
          s.setNotchPinned(false);
          s.setNotchExpandedFull(false);
          s.setNotchState('idle');
        }
        return;
      }
      if (e.ctrlKey && e.altKey) {
        const key = e.key.toLowerCase();
        if (e.code === 'Space') {
          e.preventDefault();
          s.openCommand();
        } else if (key === 'n') {
          e.preventDefault();
          s.openModule('notes');
        } else if (key === 't') {
          e.preventDefault();
          s.setScreenToolsOpen(true);
        } else if (key === 'm') {
          e.preventDefault();
          s.openModule('media');
        } else if (key === 's') {
          e.preventDefault();
          s.openCommand('__selected__');
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="relative w-screen h-screen overflow-hidden select-none">
      {!isTauriRuntime() && <DesktopStage />}
      <LivingNotch />
      <FloatingOverlays />
      <HudPill />
      <CommandPalette />
      <ScreenToolsModal />
      <SettingsDrawer />
    </div>
  );
}
