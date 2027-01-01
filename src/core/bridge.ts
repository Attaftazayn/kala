/**
 * Kala Native Bridge Adapter.
 * In browser preview mode, functions safely degrade or use Web APIs.
 * Inside Tauri v2, every call routes to the Rust backend (`invoke(...)`)
 * for tray residency, hitbox click-through polling, focus toggling, DPAPI secrets,
 * multi-monitor placement, global hotkeys, and real Windows SMTC.
 */

import { invoke } from '@tauri-apps/api/core';

export interface SmtcNowPlaying {
  available: boolean;
  title: string;
  artist: string;
  album: string;
  isPlaying: boolean;
  positionSec: number;
  durationSec: number;
  coverDataUrl?: string | null;
}

export interface BatteryStatus {
  available: boolean;
  percent: number;
  charging: boolean;
  acConnected: boolean;
  batterySaver: boolean;
  timeRemainingSec?: number | null;
}

export interface NativeHttpResponse {
  status: number;
  body: string;
}

export interface KalaNativeBridge {
  readonly runtime: 'browser' | 'tauri';
  httpRequest(
    method: 'GET' | 'POST',
    url: string,
    headers: Record<string, string>,
    body?: string,
    timeoutSec?: number,
  ): Promise<NativeHttpResponse>;
  setIgnoreCursorEvents(ignore: boolean): Promise<void>;
  setNotchHitbox(x: number, y: number, w: number, h: number): Promise<void>;
  setExtraHitbox(id: string, x: number, y: number, w: number, h: number): Promise<void>;
  clearExtraHitbox(id: string): Promise<void>;
  setAllowFocus(allow: boolean): Promise<void>;
  setModalFullscreen(open: boolean, edge: 'top' | 'bottom' | 'left' | 'right', monitorName?: string): Promise<void>;
  setAlwaysOnTop(enabled: boolean): Promise<void>;
  setNotchPosition(position: 'top' | 'bottom' | 'left' | 'right', monitorName?: string): Promise<void>;
  listMonitors(): Promise<string[]>;
  getAutostartEnabled(): Promise<boolean>;
  setAutostart(enabled: boolean): Promise<boolean>;
  getSmtcNowPlaying(): Promise<SmtcNowPlaying | null>;
  controlSmtc(action: 'toggle' | 'next' | 'prev' | 'seek', seekSec?: number): Promise<boolean>;
  getBatteryStatus(): Promise<BatteryStatus | null>;
  getTaskbarColor(): Promise<string | null>;
  copyText(text: string): Promise<boolean>;
  pickScreenColor(): Promise<string | null>;
  ocrScreenRegion(x: number, y: number, w: number, h: number): Promise<string>;
  ocrImageDataUrl(dataUrl: string): Promise<string>;
  ffmpegStatus(): Promise<string | null>;
  convertMediaPath(inputPath: string, targetExt: string, outStem?: string): Promise<string>;
  convertMediaBase64(inputB64: string, srcExt: string, targetExt: string, stem: string): Promise<string>;
  readFileBase64(path: string): Promise<{ name: string; size: number; mime: string; base64: string }>;
  saveConvertedFile(filename: string, base64Data: string): Promise<string>;
  revealFile(path: string): Promise<void>;
  openFile(path: string): Promise<void>;
  pdfPageCount(pdfB64: string): Promise<number>;
  pdfRenderPagePngBase64(pdfB64: string, pageIndex: number, maxWidth: number): Promise<string>;
  pdfToOcrText(pdfB64: string, maxPages: number): Promise<string>;
  saveSecret(key: string, value: string): Promise<'dpapi' | 'local'>;
  loadSecret(key: string): Promise<string | null>;
  getSystemActionLabel(action: string): string;
}

export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export const kalaBridge: KalaNativeBridge = {
  get runtime() {
    return isTauriRuntime() ? 'tauri' : 'browser';
  },

  async httpRequest(method, url, headers, body, timeoutSec = 25): Promise<NativeHttpResponse> {
    if (isTauriRuntime()) {
      return await invoke<NativeHttpResponse>('http_request', {
        method,
        url,
        headers,
        body: body ?? null,
        timeoutSec,
      });
    }
    const res = await fetch(url, {
      method,
      headers,
      body,
      signal: AbortSignal.timeout(timeoutSec * 1000),
    });
    const text = await res.text();
    return { status: res.status, body: text };
  },

  async setIgnoreCursorEvents(ignore: boolean) {
    if (!isTauriRuntime()) return;
    try {
      await invoke('set_ignore_cursor_events', { ignore });
    } catch {
      // ignore if window is tearing down
    }
  },

  async setNotchHitbox(x: number, y: number, w: number, h: number) {
    if (!isTauriRuntime()) return;
    try {
      await invoke('set_notch_hitbox', { x, y, w, h });
    } catch {
      // ignore
    }
  },

  async setExtraHitbox(id: string, x: number, y: number, w: number, h: number) {
    if (!isTauriRuntime()) return;
    try {
      await invoke('set_extra_hitbox', { id, x, y, w, h });
    } catch {
      // ignore
    }
  },

  async clearExtraHitbox(id: string) {
    if (!isTauriRuntime()) return;
    try {
      await invoke('clear_extra_hitbox', { id });
    } catch {
      // ignore
    }
  },

  async setAllowFocus(allow: boolean) {
    if (!isTauriRuntime()) return;
    try {
      await invoke('set_allow_focus', { allow });
    } catch {
      // ignore
    }
  },

  async setModalFullscreen(open, edge, monitorName) {
    if (!isTauriRuntime()) return;
    try {
      await invoke('set_modal_fullscreen', { open, edge, monitorName: monitorName ?? null });
    } catch {
      // ignore
    }
  },

  async setAlwaysOnTop(enabled: boolean) {
    if (!isTauriRuntime()) return;
    try {
      await invoke('set_always_on_top', { enabled });
    } catch {
      // ignore
    }
  },

  async setNotchPosition(position, monitorName) {
    if (!isTauriRuntime()) return;
    try {
      await invoke('set_notch_position', { position, monitorName: monitorName ?? null });
    } catch {
      // ignore
    }
  },

  async listMonitors(): Promise<string[]> {
    if (!isTauriRuntime()) return [];
    try {
      return await invoke<string[]>('list_monitors');
    } catch {
      return [];
    }
  },

  async getAutostartEnabled(): Promise<boolean> {
    if (!isTauriRuntime()) return false;
    try {
      return await invoke<boolean>('get_autostart_enabled');
    } catch {
      return false;
    }
  },

  async setAutostart(enabled: boolean): Promise<boolean> {
    if (!isTauriRuntime()) return false;
    try {
      return await invoke<boolean>('toggle_autostart', { enabled });
    } catch {
      return false;
    }
  },

  async getSmtcNowPlaying(): Promise<SmtcNowPlaying | null> {
    if (!isTauriRuntime()) return null;
    try {
      return await invoke<SmtcNowPlaying>('smtc_get_now_playing');
    } catch {
      return null;
    }
  },

  async controlSmtc(action, seekSec): Promise<boolean> {
    if (!isTauriRuntime()) return false;
    try {
      return await invoke<boolean>('smtc_control', { action, seekSec: seekSec ?? null });
    } catch {
      return false;
    }
  },

  async getBatteryStatus(): Promise<BatteryStatus | null> {
    if (!isTauriRuntime()) return null;
    try {
      return await invoke<BatteryStatus>('get_battery_status');
    } catch {
      return null;
    }
  },

  async getTaskbarColor(): Promise<string | null> {
    if (!isTauriRuntime()) return null;
    try {
      return await invoke<string | null>('get_taskbar_color');
    } catch {
      return null;
    }
  },

  async copyText(text: string): Promise<boolean> {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return false;
    }
  },

  async pickScreenColor(): Promise<string | null> {
    const win = window as unknown as {
      EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> };
    };
    if (win.EyeDropper) {
      try {
        const result = await new win.EyeDropper().open();
        return result.sRGBHex.toUpperCase();
      } catch {
        return null;
      }
    }
    return null;
  },

  async ocrScreenRegion(x: number, y: number, w: number, h: number): Promise<string> {
    if (!isTauriRuntime()) {
      throw new Error('Screen OCR requires the Kala desktop app (Windows).');
    }
    return await invoke<string>('ocr_screen_region', { x, y, w, h });
  },

  async ocrImageDataUrl(dataUrl: string): Promise<string> {
    if (!isTauriRuntime()) {
      throw new Error('Offline Windows OCR requires the Kala desktop app.');
    }
    return await invoke<string>('ocr_image_base64', { dataUrl });
  },

  async ffmpegStatus(): Promise<string | null> {
    if (!isTauriRuntime()) return null;
    try {
      return await invoke<string | null>('ffmpeg_status');
    } catch {
      return null;
    }
  },

  async convertMediaPath(inputPath: string, targetExt: string, outStem?: string): Promise<string> {
    if (!isTauriRuntime()) throw new Error('ffmpeg requires the Kala desktop app.');
    return await invoke<string>('convert_media_path', { inputPath, targetExt, outStem: outStem ?? null });
  },

  async convertMediaBase64(inputB64: string, srcExt: string, targetExt: string, stem: string): Promise<string> {
    if (!isTauriRuntime()) throw new Error('ffmpeg requires the Kala desktop app.');
    return await invoke<string>('convert_media_base64', { inputB64, srcExt, targetExt, stem });
  },

  async readFileBase64(path: string): Promise<{ name: string; size: number; mime: string; base64: string }> {
    if (!isTauriRuntime()) throw new Error('Disk read requires the Kala desktop app.');
    return await invoke<{ name: string; size: number; mime: string; base64: string }>('read_file_base64', { path });
  },

  async saveConvertedFile(filename: string, base64Data: string): Promise<string> {
    if (!isTauriRuntime()) throw new Error('Disk save requires the Kala desktop app.');
    return await invoke<string>('save_converted_file', { filename, base64Data });
  },

  async revealFile(path: string): Promise<void> {
    if (!isTauriRuntime()) return;
    try {
      await invoke('reveal_file', { path });
    } catch {
      // ignore
    }
  },

  async openFile(path: string): Promise<void> {
    if (!isTauriRuntime()) return;
    try {
      await invoke('open_file', { path });
    } catch {
      // ignore
    }
  },

  async pdfPageCount(pdfB64: string): Promise<number> {
    if (!isTauriRuntime()) throw new Error('PDF rendering requires the Kala desktop app.');
    return await invoke<number>('pdf_page_count', { pdfB64 });
  },

  async pdfRenderPagePngBase64(pdfB64: string, pageIndex: number, maxWidth: number): Promise<string> {
    if (!isTauriRuntime()) throw new Error('PDF rendering requires the Kala desktop app.');
    return await invoke<string>('pdf_render_page_png_base64', { pdfB64, pageIndex, maxWidth });
  },

  async pdfToOcrText(pdfB64: string, maxPages: number): Promise<string> {
    if (!isTauriRuntime()) throw new Error('PDF OCR requires the Kala desktop app.');
    return await invoke<string>('pdf_to_ocr_text', { pdfB64, maxPages });
  },

  async saveSecret(key: string, value: string): Promise<'dpapi' | 'local'> {
    if (isTauriRuntime()) {
      try {
        await invoke('dpapi_save_secret', { key, value });
        return 'dpapi';
      } catch {
        return 'local';
      }
    }
    return 'local';
  },

  async loadSecret(key: string): Promise<string | null> {
    if (!isTauriRuntime()) return null;
    try {
      return await invoke<string | null>('dpapi_load_secret', { key });
    } catch {
      return null;
    }
  },

  getSystemActionLabel(action: string): string {
    return isTauriRuntime()
      ? `Running ${action} via Windows API`
      : `Browser preview: ${action}`;
  },
};
