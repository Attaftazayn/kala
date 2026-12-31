import { AnimatePresence, motion } from 'framer-motion';
import { Copy, Crop, ImagePlus, Loader2, Pipette, QrCode, ScanText, Sparkles, X } from 'lucide-react';
import { useEffect, useRef, useState, type ClipboardEvent, type MouseEvent } from 'react';
import { isTauriRuntime, kalaBridge } from '../core/bridge';
import { compressImageToDataUrl } from '../core/services';
import { useKalaStore } from '../core/store';

interface Rect {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export function ScreenToolsModal() {
  const open = useKalaStore((s) => s.screenToolsOpen);
  const setOpen = useKalaStore((s) => s.setScreenToolsOpen);
  const ocrSnipRequested = useKalaStore((s) => s.ocrSnipRequested);
  const setOcrSnipRequested = useKalaStore((s) => s.setOcrSnipRequested);
  const ocrText = useKalaStore((s) => s.lastOcrText);
  const setOcrText = useKalaStore((s) => s.setLastOcrText);
  const addClip = useKalaStore((s) => s.addClip);
  const showHud = useKalaStore((s) => s.showHud);
  const openCommand = useKalaStore((s) => s.openCommand);

  const [tab, setTab] = useState<'color' | 'ocr' | 'qr'>('ocr');
  const [pickedHex, setPickedHex] = useState('#3B82F6');
  const [ocrBusy, setOcrBusy] = useState(false);
  const [ocrError, setOcrError] = useState<string | null>(null);
  const [snipping, setSnipping] = useState(false);
  const [dragRect, setDragRect] = useState<Rect | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open && ocrSnipRequested) {
      setOcrSnipRequested(false);
      setTab('ocr');
      setOcrError(null);
      setDragRect(null);
      setSnipping(true);
    }
  }, [open, ocrSnipRequested, setOcrSnipRequested]);

  useEffect(() => {
    if (!snipping) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSnipping(false);
        setDragRect(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [snipping]);

  const handleEyeDropper = async () => {
    const hex = await kalaBridge.pickScreenColor();
    if (hex) {
      setPickedHex(hex);
      addClip(hex, 'Color Picker');
      await kalaBridge.copyText(hex);
      showHud({ kind: 'info', label: `Color copied: ${hex}` });
    } else {
      showHud({
        kind: 'info',
        label: 'EyeDropper canceled or unsupported',
        sub: 'Available on Chromium/Edge & Tauri v2',
      });
    }
  };

  const hexToRgb = (hex: string) => {
    const h = hex.replace('#', '');
    if (h.length !== 6) return 'rgb(0, 0, 0)';
    return `rgb(${parseInt(h.slice(0, 2), 16)}, ${parseInt(h.slice(2, 4), 16)}, ${parseInt(h.slice(4, 6), 16)})`;
  };

  const applyOcrResult = async (text: string) => {
    const clean = text.trim();
    if (!clean) {
      setOcrError('No readable text detected in that area.');
      return;
    }
    setOcrText(clean);
    setOcrError(null);
    addClip(clean, 'Smart OCR');
    await kalaBridge.copyText(clean);
    showHud({ kind: 'info', label: 'Text extracted & copied' });
  };

  const runOcrFile = async (blob: Blob) => {
    setOcrBusy(true);
    setOcrError(null);
    try {
      const dataUrl = await compressImageToDataUrl(blob, 2200, 0.94);
      const text = await kalaBridge.ocrImageDataUrl(dataUrl);
      await applyOcrResult(text);
    } catch (err) {
      setOcrError(err instanceof Error ? err.message : String(err));
    } finally {
      setOcrBusy(false);
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLDivElement>) => {
    if (tab !== 'ocr') return;
    const item = Array.from(e.clipboardData.items).find((it) => it.type.startsWith('image/'));
    const file = item?.getAsFile();
    if (file) {
      e.preventDefault();
      void runOcrFile(file);
    }
  };

  const startSnip = () => {
    setOcrError(null);
    if (!isTauriRuntime()) {
      setOcrError('Screen capture OCR requires the Kala desktop app (Windows). Use Upload Image or Ctrl+V inside the desktop app.');
      return;
    }
    setDragRect(null);
    setSnipping(true);
  };

  const onSnipDown = (e: MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    setDragRect({ x1: e.clientX, y1: e.clientY, x2: e.clientX, y2: e.clientY });
  };

  const onSnipMove = (e: MouseEvent<HTMLDivElement>) => {
    if (!dragRect) return;
    setDragRect((prev) => (prev ? { ...prev, x2: e.clientX, y2: e.clientY } : null));
  };

  const onSnipUp = async () => {
    if (!dragRect) return;
    const left = Math.min(dragRect.x1, dragRect.x2);
    const top = Math.min(dragRect.y1, dragRect.y2);
    const width = Math.abs(dragRect.x2 - dragRect.x1);
    const height = Math.abs(dragRect.y2 - dragRect.y1);
    setSnipping(false);
    setDragRect(null);
    if (width < 10 || height < 10) return;

    // Wait 2 frames so the dim overlay disappears before BitBlt captures the screen behind it
    await new Promise((r) => setTimeout(r, 90));
    const dpr = window.devicePixelRatio || 1;
    const px = Math.round((window.screenX + left) * dpr);
    const py = Math.round((window.screenY + top) * dpr);
    const pw = Math.round(width * dpr);
    const ph = Math.round(height * dpr);

    setOcrBusy(true);
    setOcrError(null);
    try {
      const text = await kalaBridge.ocrScreenRegion(px, py, pw, ph);
      await applyOcrResult(text);
    } catch (err) {
      setOcrError(err instanceof Error ? err.message : String(err));
    } finally {
      setOcrBusy(false);
    }
  };

  const boxStyle = dragRect
    ? {
        left: Math.min(dragRect.x1, dragRect.x2),
        top: Math.min(dragRect.y1, dragRect.y2),
        width: Math.abs(dragRect.x2 - dragRect.x1),
        height: Math.abs(dragRect.y2 - dragRect.y1),
      }
    : null;

  return (
    <AnimatePresence>
      {open && snipping && (
        <div
          key="snip-overlay"
          onMouseDown={onSnipDown}
          onMouseMove={onSnipMove}
          onMouseUp={() => void onSnipUp()}
          className="fixed inset-0 z-[70] bg-black/25 cursor-crosshair select-none"
        >
          <div className="fixed top-4 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-full bg-[#1c1c1c]/92 border border-white/20 text-[12px] text-white shadow-xl pointer-events-none">
            Drag to select text area · Press Esc to cancel
          </div>
          {boxStyle && boxStyle.width > 2 && boxStyle.height > 2 && (
            <div
              className="fixed border-2 border-[rgb(var(--accent-rgb))] bg-[rgba(var(--accent-rgb),0.14)] pointer-events-none"
              style={boxStyle}
            />
          )}
        </div>
      )}

      {open && !snipping && (
        <motion.div
          key="tools-modal"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setOpen(false)}
          onPaste={handlePaste}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[480px] kala-chassis kala-notch-adaptive rounded-2xl p-4 space-y-3 border border-white/15"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
              <div className="flex items-center gap-3">
                {[
                  { id: 'ocr' as const, label: 'OCR', icon: ScanText },
                  { id: 'color' as const, label: 'Color', icon: Pipette },
                  { id: 'qr' as const, label: 'QR', icon: QrCode },
                ].map((t) => {
                  const Icon = t.icon;
                  return (
                    <button
                      key={t.id}
                      onClick={() => setTab(t.id)}
                      className={`font-mono-num text-[10px] uppercase flex items-center gap-1.5 cursor-pointer transition ${
                        tab === t.id
                          ? 'text-[#f4f0fa] underline decoration-[rgb(var(--accent-rgb))] underline-offset-[10px] decoration-2'
                          : 'text-[#9e94b4] hover:text-[#f4f0fa]'
                      }`}
                    >
                      <Icon size={12} /> {t.label}
                    </button>
                  );
                })}
              </div>
              <button onClick={() => setOpen(false)} className="p-1 rounded hover:bg-[#f4f0fa]/10 text-[#9e94b4] cursor-pointer">
                <X size={15} />
              </button>
            </div>

            {tab === 'color' && (
              <div className="space-y-3">
                <div className="kala-well rounded-xl p-3 flex items-center gap-3">
                  <div
                    className="w-16 h-16 rounded-lg border border-[#f4f0fa]/25 shrink-0"
                    style={{ background: pickedHex }}
                  />
                  <div className="flex-1 space-y-0.5">
                    <div className="font-mono-num text-[20px] font-semibold text-[#f4f0fa]">{pickedHex}</div>
                    <div className="font-mono-num text-[11px] text-[#9e94b4]">{hexToRgb(pickedHex)}</div>
                  </div>
                  <button
                    onClick={() => {
                      void kalaBridge.copyText(pickedHex);
                      showHud({ kind: 'info', label: `Copied: ${pickedHex}` });
                    }}
                    className="kala-btn p-2 rounded-lg cursor-pointer"
                  >
                    <Copy size={14} />
                  </button>
                </div>
                <button
                  onClick={() => void handleEyeDropper()}
                  className="w-full kala-accent-pill py-2.5 rounded-xl font-mono-num text-[11px] uppercase flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Pipette size={14} /> Pick Screen Color
                </button>
              </div>
            )}

            {tab === 'ocr' && (
              <div className="space-y-3">
                <div className="rounded-xl border border-dashed border-[#f4f0fa]/22 kala-well p-4 text-center space-y-2.5">
                  <ScanText size={24} className="mx-auto" style={{ color: 'rgb(var(--accent-rgb))' }} />
                  <p className="text-[12px] text-[#cfc4e3]">
                    Extract text offline from any screen area, screenshot, or image via{' '}
                    <code className="text-[#cbb2ff]">Windows.Media.Ocr</code>. Paste with{' '}
                    <kbd className="font-mono-num px-1 py-0.5 rounded bg-black/40 border border-white/15">Ctrl+V</kbd>.
                  </p>
                  <div className="flex items-center justify-center gap-2 flex-wrap pt-0.5">
                    <button
                      onClick={startSnip}
                      disabled={ocrBusy}
                      className="kala-accent-pill px-4 py-1.5 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      {ocrBusy ? <Loader2 size={13} className="animate-spin" /> : <Crop size={13} />}
                      Capture Screen Area
                    </button>
                    <button
                      onClick={() => fileRef.current?.click()}
                      disabled={ocrBusy}
                      className="kala-btn px-3.5 py-1.5 rounded-lg text-[11px] flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <ImagePlus size={13} /> Upload Image
                    </button>
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (f) void runOcrFile(f);
                      }}
                    />
                  </div>
                </div>

                {ocrError && (
                  <div className="text-[11px] rounded-lg px-3 py-2 bg-[#ef4444]/14 border border-[#ef4444]/35 text-[#fca5a5]">
                    {ocrError}
                  </div>
                )}

                {ocrText && (
                  <div className="space-y-2">
                    <textarea
                      value={ocrText}
                      onChange={(e) => setOcrText(e.target.value)}
                      rows={5}
                      className="w-full kala-well rounded-xl p-3 font-mono-num text-[11.5px] text-[#f4f0fa] outline-none resize-none kala-scroll"
                    />
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => {
                          setOpen(false);
                          openCommand(`Summarize or explain this text:\n\n${ocrText}`);
                        }}
                        className="kala-btn px-3 py-1 rounded-lg text-[11px] flex items-center gap-1 cursor-pointer"
                      >
                        <Sparkles size={12} /> Ask AI
                      </button>
                      <button
                        onClick={() => {
                          void kalaBridge.copyText(ocrText);
                          showHud({ kind: 'info', label: 'OCR text copied' });
                        }}
                        className="kala-accent-pill px-3 py-1 rounded-lg text-[11px] flex items-center gap-1 cursor-pointer"
                      >
                        <Copy size={12} /> Copy Text
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {tab === 'qr' && (
              <div className="rounded-xl border border-dashed border-[#f4f0fa]/22 kala-well p-5 text-center space-y-2">
                <QrCode size={28} className="mx-auto text-[#cbb2ff]" />
                <div className="text-[13px] font-semibold text-[#f4f0fa]">Screen QR & Barcode Scanner</div>
                <p className="text-[11px] text-[#9e94b4]">
                  Coming soon: local screen capture decoding to URL/text with zero uploads.
                </p>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
