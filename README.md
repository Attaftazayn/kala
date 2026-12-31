<div align="center">

<img src="src-tauri/icons/128x128.png" width="84" alt="Kala Logo" />

# Kala

**An open-source living notch for Windows 10 & 11.**
Lightweight, local-first, customizable, and zero paywalls.

<p>
  <a href="https://github.com/Attaftazayn/kala/releases/tag/v0.2.15">
    <img src="https://img.shields.io/badge/Download-v0.2.15_Windows_x64-3b82f6?style=for-the-badge&logo=windows&logoColor=white" alt="Download Kala v0.2.15" />
  </a>
  <a href="LICENSE">
    <img src="https://img.shields.io/badge/License-MIT-10b981?style=for-the-badge" alt="MIT License" />
  </a>
  <img src="https://img.shields.io/badge/Tauri-v2-24C8DB?style=for-the-badge&logo=tauri&logoColor=white" alt="Tauri v2" />
  <img src="https://img.shields.io/badge/Rust-Win32%2FWinRT-000000?style=for-the-badge&logo=rust&logoColor=white" alt="Rust" />
  <img src="https://img.shields.io/badge/Installer-1.40_MB-8b5cf6?style=for-the-badge" alt="1.40 MB Installer" />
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
| **Living Notch Shell** | Dock at **Top, Left, Right, or Bottom** (with Windows 11 taskbar color matching). Choose **Classic** (attached concave SVG ears) or **Floating**, **Arch** or **Split** (3 capsules, stays split in Lyrics mode), **Dark (`#1C1C1C`) / Light / Auto**, frosted **Glass**, and **Lock/Pin** mode. |
| **Media & Synced Lyrics** | Real Windows **SMTC** playback control, live **album-cover 2-tone gradient extraction**, synced **LRCLIB** lyrics with transform-safe auto-scroll centering, and draggable **Floating Lyrics** across the full monitor without clipping. |
| **Ask Kala AI (Multi-Provider + Vision)** | Multi-turn chat with **persistent history**, auto-clear input, and image analysis (upload, drag-and-drop, or **`Ctrl+V`**). Supports **Google Gemini** (`AIza` / `AQ.`), **OpenRouter** (free models & auto vision fallback), **NVIDIA NIM**, **Cloudflare Workers AI**, **Groq**, **OpenAI-compatible**, **Anthropic**, and local **Ollama**. API keys encrypted with Windows **DPAPI**. |
| **Offline Screen OCR** | Native **`Windows.Media.Ocr`** + Win32 region capture (**`Capture Screen Area`**), image upload, and `Ctrl+V` screenshot OCR — 100% offline, auto-copied to clipboard & history, with 1-click **`Ask AI`**. |
| **Compact `Today` & `Calendar`** | Minimalist **Today** mini hub (date, weather, next prayer countdown, upcoming event/tasks, inbox) plus a dedicated 1-month color-coded **Calendar** page. |
| **Live Mini Widgets** | Pick any 2 side-by-side widgets for the notch: **Next Prayer**, **Water**, **Focus Today**, **World Clock**, **Real Laptop Battery**, **Moon Phase**, **Countdown**, and **Weather**. |
| **Focus, Shelf & Clipboard** | Custom Pomodoro timer, offline Web Audio ambient mixer (rain, brown, white, drone), daily hydration tracker, drag-and-drop **File Shelf**, and unlimited **Clipboard History** with secret filtering. |
| **Ultra-Lightweight** | ~**1.40 MB** NSIS installer (`~3.96 MB` exe), tray-resident, dynamic `WS_EX_NOACTIVATE` focus handling, and click-through hitbox polling. |

---

## Install

1. Download **`Kala_0.2.15_x64-setup.exe`** from the [Releases page](https://github.com/Attaftazayn/kala/releases/tag/v0.2.15).
2. Run the installer on Windows 10 or Windows 11 (x64).
3. Kala lives quietly in your **system tray** — right-click the tray icon for quick actions, Settings, or Quit.

> **SHA-256 (`Kala_0.2.15_x64-setup.exe`):** `F35441DB46B1F17CBD62FCE222EE2982006DFF64517E1E3141C46726F97DF7BF`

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
