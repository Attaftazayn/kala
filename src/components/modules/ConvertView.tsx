import {
  ArrowRightLeft,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileText,
  FolderOpen,
  Loader2,
  Trash2,
  Upload,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import { isTauriRuntime, kalaBridge } from '../../core/bridge';
import {
  convertFiles,
  detectCategory,
  formatBytes,
  getExt,
  getTargetOptions,
  type ConvertInput,
  type ConvertResult,
} from '../../core/converter';
import { useKalaStore } from '../../core/store';

export function ConvertView() {
  const showHud = useKalaStore((s) => s.showHud);

  const [inputs, setInputs] = useState<ConvertInput[]>([]);
  const [dragging, setDragging] = useState(false);
  const [quality, setQuality] = useState(90);
  const [maxWidth, setMaxWidth] = useState(0);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState({ label: '', pct: 0 });
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<ConvertResult[]>([]);
  const [ffmpegPath, setFfmpegPath] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isTauriRuntime()) return;
    void kalaBridge.ffmpegStatus().then(setFfmpegPath);

    let unlisten: (() => void) | undefined;
    void import('@tauri-apps/api/webview')
      .then(({ getCurrentWebview }) =>
        getCurrentWebview().onDragDropEvent((ev) => {
          if (ev.payload.type === 'enter' || ev.payload.type === 'over') {
            setDragging(true);
          } else if (ev.payload.type === 'leave') {
            setDragging(false);
          } else if (ev.payload.type === 'drop') {
            setDragging(false);
            const paths = ev.payload.paths ?? [];
            if (paths.length === 0) return;
            // Attach real disk path for large audio/video files (HTML5 onDrop handles File bytes for docs/images!)
            const mediaExts = new Set(['mp3', 'wav', 'flac', 'ogg', 'm4a', 'aac', 'wma', 'opus', 'mp4', 'mkv', 'mov', 'avi', 'webm', 'flv', 'wmv']);
            const allMedia = paths.every((p) => mediaExts.has(getExt(p)));
            if (allMedia) {
              setError(null);
              setInputs(
                paths.map((p) => ({
                  name: p.split(/[/\\]/).pop() ?? p,
                  size: 0,
                  type: '',
                  path: p,
                })),
              );
            }
          }
        }),
      )
      .then((fn) => {
        unlisten = fn;
      })
      .catch(() => {});

    return () => {
      unlisten?.();
    };
  }, []);

  const targets = useMemo(() => getTargetOptions(inputs), [inputs]);
  const primaryCat = inputs.length === 1 ? detectCategory(inputs[0]) : inputs.length > 1 ? 'batch' : null;
  const showImageOpts =
    primaryCat === 'image' ||
    primaryCat === 'pdf' ||
    (primaryCat === 'batch' && inputs.every((f) => detectCategory(f) === 'image'));

  const acceptFiles = (list: FileList | File[]) => {
    const arr = Array.from(list);
    if (arr.length === 0) return;
    setError(null);
    setInputs(
      arr.map((f) => ({
        name: f.name,
        size: f.size,
        type: f.type,
        file: f,
      })),
    );
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files?.length) {
      acceptFiles(e.dataTransfer.files);
    }
  };

  const runConvert = async (targetId: string) => {
    setBusy(true);
    setError(null);
    setProgress({ label: 'Preparing…', pct: 5 });
    try {
      const res = await convertFiles(inputs, targetId, {
        quality: quality / 100,
        maxWidth,
        maxPdfPages: 20,
        onProgress: (label, pct) => setProgress({ label, pct }),
      });
      setHistory((prev) => [res, ...prev].slice(0, 8));
      showHud({ kind: 'info', label: `Converted → ${res.outputName}` });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
      setProgress({ label: '', pct: 0 });
    }
  };

  return (
    <div
      className="grid grid-cols-1 md:grid-cols-5 gap-4 h-[290px]"
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
    >
      {/* LEFT: Drop Zone & Selected File(s) */}
      <div className="md:col-span-2 flex flex-col gap-2.5 min-h-0">
        <input
          ref={fileRef}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files) acceptFiles(e.target.files);
            e.target.value = '';
          }}
        />

        <button
          onClick={() => fileRef.current?.click()}
          className={`flex-1 min-h-0 rounded-2xl border-2 border-dashed p-4 flex flex-col items-center justify-center text-center gap-2 cursor-pointer transition ${
            dragging
              ? 'border-[rgb(var(--accent-rgb))] bg-[rgba(var(--accent-rgb),0.12)]'
              : 'border-white/15 bg-white/[0.03] hover:bg-white/[0.05]'
          }`}
        >
          <div className="w-10 h-10 rounded-xl kala-well flex items-center justify-center">
            {inputs.length > 0 ? (
              <FileText size={19} style={{ color: 'rgb(var(--accent-rgb))' }} />
            ) : (
              <Upload size={19} className="text-[#9e94b4]" />
            )}
          </div>
          {inputs.length === 0 ? (
            <>
              <div className="text-[12.5px] font-semibold text-[#f4f0fa]">Drop files here</div>
              <div className="text-[10.5px] text-[#9e94b4] leading-snug">
                PDF, PNG/JPG/WebP/SVG, DOCX/PPTX/XLSX, JSON/CSV/YAML/MD/HTML/XML, MP4/MP3/WAV
              </div>
            </>
          ) : (
            <>
              <div className="text-[12px] font-semibold text-[#f4f0fa] max-w-full truncate px-2">
                {inputs.length === 1 ? inputs[0].name : `${inputs.length} files selected`}
              </div>
              <div className="font-mono-num text-[10px] text-[#9e94b4]">
                {(primaryCat ?? 'FILE').toUpperCase()}
                {inputs.reduce((a, b) => a + b.size, 0) > 0
                  ? ` · ${formatBytes(inputs.reduce((a, b) => a + b.size, 0))}`
                  : inputs[0].path
                    ? ' · Disk path ready'
                    : ''}
              </div>
              <span className="text-[10px] text-[#9e94b4] underline underline-offset-2">
                Click or drop to replace
              </span>
            </>
          )}
        </button>

        {showImageOpts && (
          <div className="rounded-xl kala-well px-3 py-2 flex items-center justify-between gap-3 text-[10.5px] shrink-0">
            <label className="flex items-center gap-2 flex-1 min-w-0">
              <span className="text-[#9e94b4] shrink-0">Q {quality}%</span>
              <input
                type="range"
                min={30}
                max={100}
                value={quality}
                onChange={(e) => setQuality(Number(e.target.value))}
                className="flex-1 kala-range"
              />
            </label>
            <select
              value={maxWidth}
              onChange={(e) => setMaxWidth(Number(e.target.value))}
              className="bg-white/10 rounded-md px-2 py-0.5 text-[10px] text-[#f4f0fa] outline-none shrink-0"
              title="Resize max width"
            >
              <option value={0} className="bg-[#1c1c1c]">Original</option>
              <option value={2560} className="bg-[#1c1c1c]">2560px</option>
              <option value={1920} className="bg-[#1c1c1c]">1920px</option>
              <option value={1280} className="bg-[#1c1c1c]">1280px</option>
              <option value={800} className="bg-[#1c1c1c]">800px</option>
            </select>
          </div>
        )}

        {/* Engine status */}
        <div className="flex items-center justify-between text-[9.5px] font-mono-num px-1 shrink-0">
          <span className="text-[#9e94b4]">
            {isTauriRuntime() ? 'PDF: WinRT Offline' : 'Docs & Images: Browser'}
          </span>
          {ffmpegPath ? (
            <span className="text-[#10b981]">ffmpeg ready</span>
          ) : (
            <button
              onClick={() => {
                void kalaBridge.copyText('winget install Gyan.FFmpeg');
                showHud({ kind: 'info', label: 'Copied winget ffmpeg command' });
              }}
              className="text-[#f59e0b] hover:underline flex items-center gap-1 cursor-pointer"
              title="Copy command to install ffmpeg for MP4/MP3/WAV conversion"
            >
              <Copy size={9} /> Install ffmpeg
            </button>
          )}
        </div>
      </div>

      {/* RIGHT: Contextual Targets & Conversion History */}
      <div className="md:col-span-3 md:border-l border-white/10 md:pl-4 flex flex-col gap-3 min-h-0">
        <div className="flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <ArrowRightLeft size={13} style={{ color: 'rgb(var(--accent-rgb))' }} />
            <span className="text-[12.5px] font-semibold text-[#f4f0fa]">
              {inputs.length > 0 ? 'Smart conversion options' : 'Supported formats'}
            </span>
          </div>
          {inputs.length > 0 && (
            <button
              onClick={() => {
                setInputs([]);
                setError(null);
              }}
              className="text-[10.5px] text-[#9e94b4] hover:text-[#f4f0fa] flex items-center gap-1 cursor-pointer"
            >
              <Trash2 size={11} /> Clear
            </button>
          )}
        </div>

        {/* Target buttons */}
        {inputs.length === 0 ? (
          <div className="grid grid-cols-2 gap-2 text-[10.5px]">
            {[
              ['PDF', 'PNG, JPG, WebP, TXT / MD / HTML (OCR)'],
              ['Images', 'PNG, JPG, WebP, BMP, ICO, PDF, OCR, Base64'],
              ['Office', 'DOCX / PPTX / XLSX → TXT, MD, HTML, CSV, JSON, PDF'],
              ['Data & Text', 'JSON ↔ CSV / TSV / YAML / XML / MD / HTML / PDF'],
              ['Audio / Video', 'MP4, WebM, MKV, MOV, GIF, MP3, WAV, FLAC, M4A (ffmpeg)'],
              ['Multi-file', 'Multiple images → Merged PDF or ZIP archive'],
            ].map(([title, desc]) => (
              <div key={title} className="rounded-xl kala-well p-2.5">
                <div className="font-semibold text-[#f4f0fa]">{title}</div>
                <div className="text-[#9e94b4] text-[10px] mt-0.5 leading-snug">{desc}</div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 overflow-y-auto kala-scroll pr-1 max-h-[156px]">
            {targets.map((t) => {
              const locked = Boolean(t.needsFfmpeg && isTauriRuntime() && !ffmpegPath);
              const tauriOnly = Boolean(t.needsTauri && !isTauriRuntime());
              return (
                <button
                  key={t.id}
                  onClick={() => void runConvert(t.id)}
                  disabled={busy || locked || tauriOnly}
                  className={`rounded-xl px-3 py-2 text-left border transition cursor-pointer ${
                    locked || tauriOnly || busy
                      ? 'opacity-40 border-white/10 bg-white/[0.02] cursor-not-allowed'
                      : 'bg-white/[0.05] border-white/12 hover:border-[rgb(var(--accent-rgb))] hover:bg-[rgba(var(--accent-rgb),0.14)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11.5px] font-semibold text-[#f4f0fa]">{t.label}</span>
                    <span className="font-mono-num text-[8.5px] text-[#9e94b4] uppercase">.{t.ext}</span>
                  </div>
                  <div className="text-[9.5px] text-[#9e94b4] mt-0.5 truncate">{t.desc}</div>
                </button>
              );
            })}
          </div>
        )}

        {/* Progress / error */}
        {busy && (
          <div className="rounded-xl kala-well px-3 py-2 flex items-center gap-2.5 shrink-0">
            <Loader2 size={14} className="animate-spin shrink-0" style={{ color: 'rgb(var(--accent-rgb))' }} />
            <div className="flex-1 min-w-0">
              <div className="text-[11px] text-[#f4f0fa] truncate">{progress.label || 'Converting…'}</div>
              <div className="h-1 rounded-full bg-white/10 mt-1 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all"
                  style={{ width: `${Math.max(10, progress.pct)}%`, background: 'rgb(var(--accent-rgb))' }}
                />
              </div>
            </div>
          </div>
        )}

        {error && (
          <div className="rounded-xl bg-[#ef4444]/14 border border-[#ef4444]/35 px-3 py-2 text-[10.5px] text-[#fca5a5] shrink-0 max-h-[60px] overflow-y-auto kala-scroll">
            {error}
          </div>
        )}

        {/* Recent outputs */}
        {history.length > 0 && (
          <div className="flex-1 min-h-0 flex flex-col gap-1 overflow-y-auto kala-scroll pr-1">
            <div className="font-mono-num text-[9px] uppercase tracking-wider text-[#9e94b4]">
              Recent conversions {isTauriRuntime() ? '· Downloads\\Kala Converted' : ''}
            </div>
            {history.map((item, i) => (
              <div
                key={`${item.outputName}-${i}`}
                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#10b981]/10 border border-[#10b981]/25 shrink-0"
              >
                <div className="min-w-0 flex items-center gap-2">
                  {item.previewUrl ? (
                    <img src={item.previewUrl} alt="" className="w-6 h-6 rounded object-cover shrink-0" />
                  ) : (
                    <CheckCircle2 size={14} className="text-[#10b981] shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium text-[#f4f0fa] truncate">{item.outputName}</div>
                    <div className="text-[9.5px] text-[#9e94b4] truncate">
                      {item.note || (item.sizeBytes > 0 ? formatBytes(item.sizeBytes) : 'Saved')}
                    </div>
                  </div>
                </div>
                {item.savedPath && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => void kalaBridge.openFile(item.savedPath!)}
                      className="kala-btn px-2 py-0.5 rounded text-[9.5px] flex items-center gap-1 cursor-pointer"
                      title="Open file"
                    >
                      <ExternalLink size={10} /> Open
                    </button>
                    <button
                      onClick={() => void kalaBridge.revealFile(item.savedPath!)}
                      className="kala-accent-pill px-2 py-0.5 rounded text-[9.5px] flex items-center gap-1 cursor-pointer"
                      title="Show in Explorer"
                    >
                      <FolderOpen size={10} /> Folder
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
