# Kala

Open-source **living notch** desktop app for Windows 10/11 built with **Tauri v2**, **Rust**, **React 19**, **Vite 8**, **TypeScript**, **Tailwind CSS v4**, **Framer Motion**, and **Zustand**.

Local-first, lightweight, zero subscriptions or paywalls.

## Features
- **Living Notch Shell:** Classic (attached with seamless SVG concave ears) or Floating, Arch or Split (3 capsules, stays split in Lyrics mode), Dark (`#1C1C1C` Windows charcoal gray) / Light / Auto themes, frosted Glass option, 4-edge docking (`Top`, `Left`, `Right`, `Bottom` with Windows taskbar color matching), and Lock/Pin mode.
- **Compact Carousel (`Pages`):**
  - **Today (Mini Hub):** date, live weather, next prayer countdown, upcoming event/tasks, and inbox alerts.
  - **Media & Lyrics:** real Windows SMTC playback controls, album-cover dominant color gradient extraction, synced **LRCLIB** lyrics with deterministic scroll centering, and draggable **Floating Lyrics** across the full monitor.
  - **Ask Kala AI:** multi-turn chat with persistent history, auto-clear input, vision support (upload, drag-and-drop, or `Ctrl+V` paste images), inline math/FX/unit converter, translation, and selected-text actions. Supports **Google Gemini** (`AIza` / `AQ.`), **OpenRouter** (free models & auto vision fallback), **NVIDIA NIM**, **Cloudflare Workers AI**, **Groq**, **OpenAI-compatible**, **Anthropic**, and local **Ollama** — keys stored encrypted via Windows **DPAPI**.
  - **Screen OCR:** offline text extraction via **`Windows.Media.Ocr`** (`Capture Screen Area`, `Upload Image`, or `Ctrl+V`), auto-copy to clipboard & history, plus 1-click `Ask AI`.
  - **Calendar:** 1-month color-coded view with event legend and clickable date filter.
  - **Widgets:** customizable Left + Right live mini widgets (Prayer, Water, Focus, World Clock, Real Battery, Moon Phase, Countdown, Weather).
  - **Focus & Ambient:** Pomodoro timer, offline Web Audio ambient mixer (rain, brown, white, drone), and daily hydration tracker.
  - **File Shelf & Clipboard:** drag-and-drop temporary tray, unlimited clipboard history, and sensitive secret filtering.
- **Full Workbench (`⤢`):** expanded multi-tab workspace covering Today, Media, AI, Widgets, Notes, Tasks & Calendar, Focus, Shelf, Clipboard, Audio & System, and World (Open-Meteo + offline astronomical prayer times).
- **Tray-Resident & Global Shortcuts:**
  - `Ctrl + Alt + Space` — Ask Kala / Smart Bar
  - `Ctrl + Alt + N` — Notch Notes
  - `Ctrl + Alt + T` — Screen Tools (OCR / Color Picker / QR)
  - `Ctrl + Alt + M` — Media & Lyrics
  - `Ctrl + Alt + S` — Selected Text actions
  - `Esc` — Close modal / unlock & collapse notch

## Prerequisites
- **Node.js** 20+
- **Rust** (`rustup`) & **Visual Studio C++ Build Tools** (for Tauri v2 desktop builds)

## Development
```powershell
npm install
npm run dev          # browser preview
npx tauri dev        # native Windows desktop overlay
```

## Production Build
```powershell
npm run build
npx tauri build --bundles nsis
```

The NSIS installer outputs to `src-tauri/target/release/bundle/nsis/`.

## Roadmap
- Native WASAPI per-app volume mixer & `AddClipboardFormatListener`
- Native QR/barcode screen scanner
- ZIP archiving & local LAN QR share for File Shelf
- `.ics` / Google Calendar sync & SQLite + FTS5 storage migration

## License
MIT
