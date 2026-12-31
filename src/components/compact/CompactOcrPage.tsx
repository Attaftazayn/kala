import { Copy, Crop, ImagePlus, Loader2, Pipette, ScanText, Sparkles } from 'lucide-react';
import { useRef, useState, type ClipboardEvent } from 'react';
import { isTauriRuntime, kalaBridge } from '../../core/bridge';
import { compressImageToDataUrl } from '../../core/services';
import { useKalaStore } from '../../core/store';

export function CompactOcrPage() {
  const lastOcrText = useKalaStore((s) => s.lastOcrText);
  const setLastOcrText = useKalaStore((s) => s.setLastOcrText);
  const requestOcrSnip = useKalaStore((s) => s.requestOcrSnip);
  const setScreenToolsOpen = useKalaStore((s) => s.setScreenToolsOpen);
  const addClip = useKalaStore((s) => s.addClip);
  const showHud = useKalaStore((s) => s.showHud);
  const openCommand = useKalaStore((s) => s.openCommand);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const runImage = async (blob: Blob) => {
    setBusy(true);
    setError(null);
    try {
      const dataUrl = await compressImageToDataUrl(blob, 2200, 0.94);
      const text = (await kalaBridge.ocrImageDataUrl(dataUrl)).trim();
      if (!text) {
        setError('No readable text detected.');
      } else {
        setLastOcrText(text);
        addClip(text, 'Smart OCR');
        await kalaBridge.copyText(text);
        showHud({ kind: 'info', label: 'Text extracted & copied' });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLDivElement>) => {
    const imgItem = Array.from(e.clipboardData.items).find((it) => it.type.startsWith('image/'));
    const file = imgItem?.getAsFile();
    if (file) {
      e.preventDefault();
      void runImage(file);
    }
  };

  const handleCapture = () => {
    setError(null);
    if (!isTauriRuntime()) {
      setError('Screen capture requires the Kala desktop app.');
      return;
    }
    requestOcrSnip();
  };

  return (
    <div
      className="flex flex-col h-full min-h-0 justify-between gap-2 outline-none"
      tabIndex={0}
      onPaste={handlePaste}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5">
          <ScanText size={13} style={{ color: 'rgb(var(--accent-rgb))' }} />
          <span className="text-[12px] font-semibold text-[#f4f0fa]">Screen OCR</span>
          <span className="font-mono-num text-[9px] text-[#9e94b4] px-1.5 py-0.5 rounded-full bg-white/[0.06]">
            Offline
          </span>
        </div>
        <button
          onClick={() => setScreenToolsOpen(true)}
          className="text-[10px] text-[#9e94b4] hover:text-[#f4f0fa] flex items-center gap-1 cursor-pointer transition"
          title="Open OCR / Color / QR tools (Ctrl+Alt+T)"
        >
          <Pipette size={11} /> Tools
        </button>
      </div>

      {/* Primary actions */}
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          onClick={handleCapture}
          disabled={busy}
          className="flex-1 kala-accent-pill py-1.5 px-3 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          {busy ? <Loader2 size={12} className="animate-spin" /> : <Crop size={12} />}
          Capture Area
        </button>
        <button
          onClick={() => fileRef.current?.click()}
          disabled={busy}
          className="kala-btn py-1.5 px-3 rounded-lg text-[11px] flex items-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-50"
          title="Extract text from image file"
        >
          <ImagePlus size={12} /> Upload
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) void runImage(f);
          }}
        />
      </div>

      {/* Extracted text area or clean hint */}
      {error ? (
        <div className="flex-1 min-h-0 flex items-center px-2.5 rounded-xl bg-[#ef4444]/14 border border-[#ef4444]/35 text-[10.5px] text-[#fca5a5]">
          {error}
        </div>
      ) : lastOcrText ? (
        <div className="flex-1 min-h-0 flex flex-col gap-1">
          <div className="flex-1 min-h-0 overflow-y-auto kala-scroll rounded-xl kala-well px-2.5 py-1.5 font-mono-num text-[10.5px] text-[#f4f0fa] whitespace-pre-wrap break-words leading-snug">
            {lastOcrText}
          </div>
          <div className="flex items-center justify-end gap-1.5 shrink-0">
            <button
              onClick={() => openCommand(`Summarize or explain this text:\n\n${lastOcrText}`)}
              className="px-2 py-0.5 rounded-md kala-btn text-[10px] flex items-center gap-1 cursor-pointer"
            >
              <Sparkles size={10} /> Ask AI
            </button>
            <button
              onClick={() => {
                void kalaBridge.copyText(lastOcrText);
                showHud({ kind: 'info', label: 'OCR text copied' });
              }}
              className="px-2 py-0.5 rounded-md kala-accent-pill text-[10px] flex items-center gap-1 cursor-pointer"
            >
              <Copy size={10} /> Copy
            </button>
          </div>
        </div>
      ) : (
        <div className="flex-1 min-h-0 rounded-xl border border-dashed border-white/15 bg-white/[0.03] px-3 flex items-center justify-center text-center text-[10.5px] text-[#9e94b4]">
          Drag a screen region, upload an image, or press Ctrl+V to extract text offline.
        </div>
      )}
    </div>
  );
}
