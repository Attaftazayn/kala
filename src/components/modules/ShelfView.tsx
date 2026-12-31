import { Archive, FileText, Image, Pin, QrCode, Trash2, UploadCloud, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { formatBytes } from '../../core/parser';
import { useKalaStore } from '../../core/store';
import type { ShelfItem } from '../../core/types';

export function ShelfView() {
  const shelf = useKalaStore((s) => s.shelf);
  const addShelfItems = useKalaStore((s) => s.addShelfItems);
  const togglePinShelf = useKalaStore((s) => s.togglePinShelf);
  const removeShelfItem = useKalaStore((s) => s.removeShelfItem);
  const clearUnpinnedShelf = useKalaStore((s) => s.clearUnpinnedShelf);
  const showHud = useKalaStore((s) => s.showHud);
  const autoCleanupDays = useKalaStore((s) => s.settings.shelfAutoCleanupDays);

  const [dragging, setDragging] = useState(false);
  const [qrItem, setQrItem] = useState<ShelfItem | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const ingestFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const added: ShelfItem[] = Array.from(files).map((f) => ({
      id: Math.random().toString(36).slice(2, 10),
      name: f.name,
      sizeBytes: f.size,
      mimeType: f.type || 'application/octet-stream',
      addedAt: Date.now(),
      pinned: false,
      previewUrl: f.type.startsWith('image/') ? URL.createObjectURL(f) : undefined,
      localPathHint: `Dropped/${f.name}`,
    }));
    addShelfItems(added);
    showHud({ kind: 'info', label: `${added.length} file(s) added to Shelf` });
  };

  return (
    <div className="space-y-3">
      {/* Recessed drop tray */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          ingestFiles(e.dataTransfer.files);
        }}
        onClick={() => fileRef.current?.click()}
        className={`rounded-xl border border-dashed px-4 py-3.5 flex items-center justify-between gap-3 cursor-pointer transition ${
          dragging
            ? 'border-[rgb(var(--accent-rgb))] bg-[rgba(var(--accent-rgb),0.12)]'
            : 'border-[#f4f0fa]/20 kala-well hover:border-[#f4f0fa]/40'
        }`}
      >
        <input ref={fileRef} type="file" multiple className="hidden" onChange={(e) => ingestFiles(e.target.files)} />
        <div className="flex items-center gap-3">
          <UploadCloud size={18} style={{ color: 'rgb(var(--accent-rgb))' }} className="shrink-0" />
          <div>
            <div className="text-[12.5px] font-medium text-[#f4f0fa]">
              Drag &amp; drop files into temporary tray
            </div>
            <div className="font-mono-num text-[9.5px] text-[#9e94b4]">
              AUTO-CLEAN {autoCleanupDays} DAYS · ZIP · LAN QR
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
          <button
            onClick={() =>
              showHud({
                kind: 'info',
                label: 'ZIP bundling ready in Tauri v2',
                sub: `${shelf.length} item(s) staged`,
              })
            }
            className="kala-btn px-2.5 py-1 rounded-md font-mono-num text-[9.5px] uppercase flex items-center gap-1 cursor-pointer"
          >
            <Archive size={11} /> ZIP
          </button>
          <button
            onClick={clearUnpinnedShelf}
            className="kala-btn px-2.5 py-1 rounded-md font-mono-num text-[9.5px] uppercase text-[#9e94b4] hover:text-[#f4f0fa] cursor-pointer"
          >
            Clear
          </button>
        </div>
      </div>

      {/* Ruled inventory list */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 divide-y divide-[#f4f0fa]/8 sm:divide-y-0 max-h-[156px] overflow-y-auto kala-scroll pr-0.5">
        {shelf.map((item) => (
          <div
            key={item.id}
            className="flex items-center gap-2.5 py-2 border-b border-[#f4f0fa]/10 group"
          >
            <div className="w-8 h-8 rounded-md bg-[#f4f0fa]/[0.06] border border-[#f4f0fa]/12 flex items-center justify-center overflow-hidden shrink-0">
              {item.previewUrl ? (
                <img src={item.previewUrl} alt={item.name} className="w-full h-full object-cover" />
              ) : item.mimeType.startsWith('image/') ? (
                <Image size={14} style={{ color: 'rgb(var(--accent-rgb))' }} />
              ) : (
                <FileText size={14} className="text-[#cfc4e3]" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-[12px] font-medium text-[#f4f0fa] truncate">{item.name}</div>
              <div className="font-mono-num text-[9.5px] text-[#9e94b4]">{formatBytes(item.sizeBytes)}</div>
            </div>
            <div className="flex items-center gap-0.5 shrink-0">
              <button
                onClick={() => setQrItem(item)}
                className="p-1.5 rounded hover:bg-[#f4f0fa]/10 text-[#9e94b4] hover:text-[#f4f0fa] cursor-pointer"
                title="Send to phone via LAN QR"
              >
                <QrCode size={13} />
              </button>
              <button
                onClick={() => togglePinShelf(item.id)}
                className="p-1.5 rounded hover:bg-[#f4f0fa]/10 cursor-pointer"
                style={{ color: item.pinned ? 'rgb(var(--accent-rgb))' : '#9e94b4' }}
                title="Pin item"
              >
                <Pin size={12} />
              </button>
              <button
                onClick={() => removeShelfItem(item.id)}
                className="p-1.5 rounded hover:bg-[#b388ff]/20 text-[#9e94b4] hover:text-[#f4f0fa] cursor-pointer"
                title="Delete"
              >
                <Trash2 size={12} />
              </button>
            </div>
          </div>
        ))}
      </div>

      {qrItem && (
        <div className="kala-well rounded-xl p-2.5 flex items-center gap-3 border-[rgba(var(--accent-rgb),0.4)]">
          <div className="w-12 h-12 rounded-md bg-[#f4f0fa] p-1.5 shrink-0 grid grid-cols-5 grid-rows-5 gap-0.5">
            {Array.from({ length: 25 }).map((_, i) => (
              <span
                key={i}
                className={
                  [0, 1, 2, 3, 4, 5, 9, 10, 12, 14, 15, 19, 20, 21, 22, 23, 24, 7, 17, 18].includes(i)
                    ? 'bg-[#141311]'
                    : 'bg-transparent'
                }
              />
            ))}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-[12px] font-medium text-[#f4f0fa] truncate">LAN Share: {qrItem.name}</div>
            <div className="font-mono-num text-[9.5px] text-[#9e94b4]">
              Local Wi-Fi HTTP share (desktop companion)
            </div>
          </div>
          <button onClick={() => setQrItem(null)} className="p-1 rounded hover:bg-[#f4f0fa]/10 text-[#9e94b4] cursor-pointer">
            <X size={14} />
          </button>
        </div>
      )}
    </div>
  );
}
