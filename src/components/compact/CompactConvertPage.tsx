import { ArrowRightLeft, ArrowUpRight, CheckCircle2, FolderOpen, Loader2, Upload, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import { isTauriRuntime, kalaBridge } from '../../core/bridge';
import {
  convertFiles,
  detectCategory,
  formatBytes,
  getTargetOptions,
  pathsToConvertInputs,
  type ConvertInput,
  type ConvertResult,
} from '../../core/converter';
import { useKalaStore } from '../../core/store';

export function CompactConvertPage() {
  const openModule = useKalaStore((s) => s.openModule);
  const showHud = useKalaStore((s) => s.showHud);
  const pendingConvertPaths = useKalaStore((s) => s.pendingConvertPaths);
  const pendingConvertFiles = useKalaStore((s) => s.pendingConvertFiles);
  const clearPendingConvert = useKalaStore((s) => s.clearPendingConvert);

  const [inputs, setInputs] = useState<ConvertInput[]>([]);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ConvertResult | null>(null);
  const [ffmpegPath, setFfmpegPath] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isTauriRuntime()) {
      void kalaBridge.ffmpegStatus().then(setFfmpegPath);
    }
  }, []);

  // Auto-consume files dropped onto the notch from anywhere (even while music is playing!)
  useEffect(() => {
    if (pendingConvertPaths.length > 0) {
      const paths = [...pendingConvertPaths];
      clearPendingConvert();
      setError(null);
      setResult(null);
      setBusy(true);
      setProgress('Loading dropped file…');
      void pathsToConvertInputs(paths)
        .then((loaded) => setInputs(loaded))
        .catch((err) => setError(err instanceof Error ? err.message : String(err)))
        .finally(() => {
          setBusy(false);
          setProgress('');
        });
    } else if (pendingConvertFiles.length > 0) {
      const files = [...pendingConvertFiles];
      clearPendingConvert();
      acceptFiles(files);
    }
  }, [pendingConvertPaths, pendingConvertFiles, clearPendingConvert]);

  const targets = useMemo(() => getTargetOptions(inputs), [inputs]);
  const srcCategory = inputs.length === 1 ? detectCategory(inputs[0]).toUpperCase() : inputs.length > 1 ? `${inputs.length} FILES` : '';

  const acceptFiles = (list: FileList | File[]) => {
    const arr = Array.from(list);
    if (arr.length === 0) return;
    setError(null);
    setResult(null);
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
    e.stopPropagation();
    setDragging(false);
    if (e.dataTransfer.files?.length) {
      acceptFiles(e.dataTransfer.files);
    }
  };

  const runConvert = async (targetId: string) => {
    setBusy(true);
    setError(null);
    setResult(null);
    setProgress('Converting…');
    try {
      const res = await convertFiles(inputs, targetId, {
        quality: 0.9,
        maxWidth: 0,
        maxPdfPages: 12,
        onProgress: (label) => setProgress(label),
      });
      setResult(res);
      showHud({ kind: 'info', label: `Saved ${res.outputName}` });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
      setProgress('');
    }
  };

  return (
    <div
      className="flex flex-col h-full min-h-0 justify-between gap-2"
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5">
          <ArrowRightLeft size={13} style={{ color: 'rgb(var(--accent-rgb))' }} />
          <span className="text-[12px] font-semibold text-[#f4f0fa]">File Converter</span>
          <span className="font-mono-num text-[9px] text-[#9e94b4] px-1.5 py-0.5 rounded-full bg-white/[0.06]">
            Offline
          </span>
        </div>
        <div className="flex items-center gap-2">
          {inputs.length > 0 && (
            <button
              onClick={() => {
                setInputs([]);
                setResult(null);
                setError(null);
              }}
              className="text-[10px] text-[#9e94b4] hover:text-[#f4f0fa] flex items-center gap-0.5 cursor-pointer"
              title="Clear files"
            >
              <X size={11} /> Clear
            </button>
          )}
          <button
            onClick={() => openModule('convert')}
            className="font-mono-num text-[9.5px] text-[#9e94b4] hover:text-[#f4f0fa] flex items-center gap-0.5 cursor-pointer"
            title="Open full converter view"
          >
            Full <ArrowUpRight size={10} />
          </button>
        </div>
      </div>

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

      {inputs.length === 0 ? (
        <button
          onClick={() => fileRef.current?.click()}
          className={`flex-1 min-h-0 rounded-xl border border-dashed px-4 flex flex-col items-center justify-center gap-1.5 cursor-pointer transition ${
            dragging
              ? 'border-[rgb(var(--accent-rgb))] bg-[rgba(var(--accent-rgb),0.12)]'
              : 'border-white/16 bg-white/[0.03] hover:bg-white/[0.05]'
          }`}
        >
          <Upload size={18} className="text-[#9e94b4]" />
          <div className="text-[11.5px] font-medium text-[#f4f0fa]">
            Drop any file or click to browse
          </div>
          <div className="text-[9.5px] text-[#9e94b4]">
            PDF · Images · DOCX / PPTX / XLSX · JSON / CSV / MD · Audio / Video
          </div>
        </button>
      ) : (
        <div className="flex-1 min-h-0 flex flex-col gap-2">
          {/* File pill */}
          <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white/[0.05] border border-white/10 shrink-0">
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-[#f4f0fa] truncate">
                {inputs.length === 1 ? inputs[0].name : `${inputs[0].name} +${inputs.length - 1} more`}
              </div>
              <div className="font-mono-num text-[9px] text-[#9e94b4]">
                {srcCategory} · {formatBytes(inputs.reduce((a, b) => a + b.size, 0))}
              </div>
            </div>
            <button
              onClick={() => fileRef.current?.click()}
              className="kala-btn px-2 py-1 rounded-md text-[10px] shrink-0 cursor-pointer"
            >
              Replace
            </button>
          </div>

          {busy ? (
            <div className="flex-1 min-h-0 rounded-xl kala-well flex items-center justify-center gap-2 text-[11px] text-[#d9cff0]">
              <Loader2 size={14} className="animate-spin" style={{ color: 'rgb(var(--accent-rgb))' }} />
              {progress || 'Converting…'}
            </div>
          ) : result ? (
            <div className="flex-1 min-h-0 rounded-xl bg-[#10b981]/12 border border-[#10b981]/35 px-3 py-2 flex items-center justify-between gap-2">
              <div className="min-w-0 flex items-center gap-2">
                <CheckCircle2 size={15} className="text-[#10b981] shrink-0" />
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-[#f4f0fa] truncate">{result.outputName}</div>
                  <div className="text-[9.5px] text-[#9e94b4] truncate">
                    {result.savedPath ? 'Saved to Downloads\\Kala Converted' : `${formatBytes(result.sizeBytes)} downloaded`}
                  </div>
                </div>
              </div>
              {result.savedPath && (
                <button
                  onClick={() => void kalaBridge.revealFile(result.savedPath!)}
                  className="kala-accent-pill px-2.5 py-1 rounded-lg text-[10px] flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <FolderOpen size={11} /> Show
                </button>
              )}
            </div>
          ) : error ? (
            <div className="flex-1 min-h-0 rounded-xl bg-[#ef4444]/14 border border-[#ef4444]/35 px-3 py-2 text-[10px] text-[#fca5a5] overflow-y-auto kala-scroll">
              {error}
            </div>
          ) : (
            <div className="flex-1 min-h-0 overflow-y-auto kala-scroll">
              <div className="text-[9.5px] font-mono-num uppercase tracking-wider text-[#9e94b4] mb-1">
                Convert to
              </div>
              <div className="flex flex-wrap gap-1.5">
                {targets.map((t) => {
                  const locked = Boolean(t.needsFfmpeg && isTauriRuntime() && !ffmpegPath);
                  return (
                    <button
                      key={t.id}
                      onClick={() => void runConvert(t.id)}
                      disabled={locked}
                      title={locked ? 'Requires ffmpeg (winget install Gyan.FFmpeg)' : t.desc}
                      className={`px-2.5 py-1 rounded-lg text-[10.5px] font-semibold cursor-pointer transition border ${
                        locked
                          ? 'opacity-40 border-white/10 bg-white/[0.03] text-[#9e94b4] cursor-not-allowed'
                          : 'bg-white/[0.07] hover:bg-[rgb(var(--accent-rgb))] hover:text-white border-white/12 text-[#f4f0fa]'
                      }`}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
