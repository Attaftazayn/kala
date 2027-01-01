<div align="center">

<img src="src-tauri/icons/128x128.png" width="84" alt="Kala Logo" />

# Kala

**An open-source living notch for Windows 10 & 11.**
Lightweight, local-first, customizable, and zero paywalls.

<p>
  <a href="https://github.com/Attaftazayn/kala/releases/tag/v0.2.18">
    <img src="https://img.shields.io/badge/Download-v0.2.18_Windows_x64-3b82f6?style=for-the-badge&logo=windows&logoColor=white" alt="Download Kala v0.2.18" />
  </a>
  <a href="LICENSE">
    <img src="https://img.shields.io/badge/License-MIT-10b981?style=for-the-badge" alt="MIT License" />
  </a>
  <img src="https://img.shields.io/badge/Tauri-v2-24C8DB?style=for-the-badge&logo=tauri&logoColor=white" alt="Tauri v2" />
  <img src="https://img.shields.io/badge/Rust-Win32%2FWinRT-000000?style=for-the-badge&logo=rust&logoColor=white" alt="Rust" />
  <img src="https://img.shields.io/badge/Installer-1.44_MB-8b5cf6?style=for-the-badge" alt="1.44 MB Installer" />
</p>

<br />

<img src="docs/assets/split-idle.png" width="295" alt="Kala Split Mode Idle Notch" />

<br />
<br />

<img src="docs/assets/compact-media-dark.png" width="680" alt="Kala Dark Mode Media Player with Synced Lyrics" />

</div>

---

## Previews

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/assets/compact-today-dark.png" alt="Compact Today Mini Hub" />
      <br /><sub><b>Compact Today Hub</b> — date, weather, next prayer, agenda &amp; inbox</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/assets/compact-ocr-dark.png" alt="Compact Offline Screen OCR" />
      <br /><sub><b>Compact Screen OCR</b> — offline region capture, upload &amp; Ctrl+V</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/assets/compact-calendar-dark.png" alt="Compact Color-Coded Monthly Calendar" />
      <br /><sub><b>Color-Coded Calendar</b> — monthly grid &amp; categorized agenda</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/assets/compact-widgets-dark.png" alt="Compact Side-by-Side Widgets" />
      <br /><sub><b>Compact Widgets</b> — side-by-side Water &amp; Weather</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/assets/full-tasks-dark.png" alt="Full Workbench Tasks & Calendar" />
      <br /><sub><b>Full Workbench</b> — natural-language Tasks &amp; interactive calendar</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/assets/full-ai-dark.png" alt="Full Workbench Ask Kala AI" />
      <br /><sub><b>Ask Kala AI</b> — multi-provider chat, vision, calculator &amp; translate</sub>
    </td>
  </tr>
</table>

<div align="center">
  <img src="docs/assets/settings-widgets-dark.png" width="620" alt="Kala Live Widget Picker Settings" />
  <br /><sub><b>Live Widget Picker</b> — Next Prayer, Water, Focus Today, World Clock, Battery, Moon, Countdown &amp; Weather</sub>
</div>

---

## Highlights

| Feature | What it does |
| --- | --- |
| **Living Notch Shell** | Dock at **Top, Left, Right, or Bottom** (with Windows 11 taskbar color matching). Choose **Classic** or **Floating**, **Arch** or **Split**, **8 curated themes** (Obsidian, Midnight, Graphite, Moss, Velvet, Sand, Pearl, Frost + **Auto OS**), frosted **Glass**, stable hover dimensions, and **Lock/Pin** mode. |
| **Media & Synced Lyrics** | Real Windows **SMTC** multi-session priority (dedicated music players like Spotify beat WhatsApp Web tabs/notifications; zero phantom auto-skips), live **album-cover 2-tone gradient extraction**, smooth **auto-panning marquee lyrics** with edge fade masks, synced **LRCLIB** lyrics, and standalone **Floating Lyrics**. |
| **Ask Kala AI (Multi-Provider + Vision)** | Multi-turn chat with **persistent history**, auto-clear input, and image analysis (upload, drag-and-drop, or **`Ctrl+V`**). Supports **Google Gemini** (`AIza` / `AQ.`), **OpenRouter** (free models & auto vision fallback), **NVIDIA NIM**, **Cloudflare Workers AI**, **Groq**, **OpenAI-compatible**, **Anthropic**, and local **Ollama**. API keys encrypted with Windows **DPAPI**. |
| **Offline Screen OCR** | Native **`Windows.Media.Ocr`** + Win32 region capture (**`Capture Screen Area`**), image upload, and `Ctrl+V` screenshot OCR — 100% offline, auto-copied to clipboard & history, with 1-click **`Ask AI`**. |
| **Smart File Converter** | **Global drag-and-drop** onto the notch from anywhere (even while music is playing!) with contextual target chips: **PDF** → `PNG`/`JPG`/`WebP`/`TXT`/`MD`/`HTML` (WinRT `Data.Pdf` + OCR), **Images** → `PNG`/`JPG`/`WebP`/`BMP`/`ICO`/`PDF`/`OCR`/`Base64` (multi-image → Merged PDF/ZIP), **Office** (`DOCX`/`PPTX`/`XLSX`), **Data/Text** (`JSON` ↔ `CSV`/`TSV`/`YAML`/`XML`/`MD`/`HTML`/`PDF`), and **Audio/Video** (`MP4`/`WebM`/`MKV`/`MOV`/`GIF`/`MP3`/`WAV`/`FLAC`/`M4A`/`OGG`/`OPUS`) via local `ffmpeg`. Saves straight to `Downloads\Kala Converted`. |
| **Compact `Today` & `Calendar`** | Minimalist **Today** mini hub (date, weather, next prayer countdown, upcoming event/tasks, inbox) plus a dedicated 1-month color-coded **Calendar** page. |
| **Live Mini Widgets** | Pick any 2 side-by-side widgets for the notch: **Next Prayer**, **Water**, **Focus Today**, **World Clock**, **Real Laptop Battery**, **Moon Phase**, **Countdown**, and **Weather**. |
| **Focus, Shelf & Clipboard** | Custom Pomodoro timer, offline Web Audio ambient mixer (rain, brown, white, drone), daily hydration tracker, drag-and-drop **File Shelf**, and unlimited **Clipboard History** with secret filtering. |
| **Ultra-Lightweight** | ~**1.44 MB** NSIS installer (`~4.08 MB` exe), tray-resident, dynamic `WS_EX_NOACTIVATE` focus handling, and click-through hitbox polling. |

---

## Install

1. Download **`Kala_0.2.18_x64-setup.exe`** from the [Releases page](https://github.com/Attaftazayn/kala/releases/tag/v0.2.18).
2. Run the installer on Windows 10 or Windows 11 (x64) — installs per-user with **no Administrator rights required**.
3. Kala auto-starts in your **system tray** on Windows sign-in (toggle anytime in **Settings → General** or right-click tray).

> **SHA-256 (`Kala_0.2.18_x64-setup.exe`):** `6BC322B93DB2F649749377C3162CF2B5AF783ECD3FC61DB197CB2B81DA976851`

---

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `Ctrl + Alt + Space` | Ask Kala AI / Smart Bar (calculator, live FX, units, translate) |
| `Ctrl + Alt + N` | Notch Notes |
| `Ctrl + Alt + T` | Screen Tools (Offline OCR / Color Picker / QR) |
| `Ctrl + Alt + M` | Media & Synced Lyrics |
| `Ctrl + Alt + S` | Selected Text Actions |
| `Esc` | Close modal / unlock & collapse notch |

---

## Build from Source

### Prerequisites
- **Node.js** 20+
- **Rust** (`rustup`) & **Visual Studio C++ Build Tools**

### Commands
```powershell
git clone https://github.com/Attaftazayn/kala.git
cd kala
npm install

# Browser preview
npm run dev

# Native Windows desktop dev window
npx tauri dev

# Production build + NSIS installer
npm run build
npx tauri build --bundles nsis
```

---

## Architecture

```text
kala/
├── src/
│   ├── core/          # Zustand store, SMTC sync, AI client + vision, OCR bridge, color extractor, parser
│   └── components/    # LivingNotch, SettingsDrawer, ScreenToolsModal, FloatingOverlays, compact/ & modules/
└── src-tauri/
    └── src/
        ├── lib.rs     # Tray icon, global hotkeys, hitbox poller, WS_EX_NOACTIVATE, multi-monitor docking
        ├── smtc.rs    # Windows GlobalSystemMediaTransportControls + timeline extrapolation
        ├── ocr.rs     # Offline Windows.Media.Ocr + Win32 BitBlt screen region capture
        ├── converter.rs # Native Windows.Data.Pdf renderer, PDF OCR, ffmpeg A/V runner & file export
        ├── http.rs    # Native CORS-free curl.exe -K - HTTP proxy
        ├── secrets.rs # Windows DPAPI encrypted API key storage
        └── system.rs  # Win32 battery status & taskbar color matching
```

---

## Roadmap
- Native **WASAPI** per-app volume mixer & `AddClipboardFormatListener`
- Native QR/barcode screen scanner
- ZIP archiving & local LAN QR share for File Shelf
- `.ics` / Google Calendar two-way sync
- SQLite + FTS5 local storage migration

---

## License

Released under the [MIT License](LICENSE).
