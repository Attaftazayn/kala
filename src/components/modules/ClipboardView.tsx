import { Code2, Copy, Link2, Palette, Pin, Plus, Search, ShieldCheck, Trash2, Type } from 'lucide-react';
import { useState } from 'react';
import { kalaBridge } from '../../core/bridge';
import { useKalaStore } from '../../core/store';
import type { ClipKind } from '../../core/types';

const FILTERS: Array<{ id: 'all' | ClipKind; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'text', label: 'Text' },
  { id: 'code', label: 'Code' },
  { id: 'url', label: 'URL' },
  { id: 'color', label: 'Color' },
];

export function ClipboardView() {
  const clipboard = useKalaStore((s) => s.clipboard);
  const addClip = useKalaStore((s) => s.addClip);
  const togglePinClip = useKalaStore((s) => s.togglePinClip);
  const removeClip = useKalaStore((s) => s.removeClip);
  const clearUnpinnedClips = useKalaStore((s) => s.clearUnpinnedClips);
  const skipSensitive = useKalaStore((s) => s.settings.skipSensitiveClipboard);
  const showHud = useKalaStore((s) => s.showHud);

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | ClipKind>('all');
  const [draft, setDraft] = useState('');

  const filtered = [...clipboard]
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.copiedAt - a.copiedAt)
    .filter((c) => (filter === 'all' ? true : c.kind === filter))
    .filter((c) => c.text.toLowerCase().includes(query.toLowerCase()));

  const kindIcon = (k: ClipKind) => {
    if (k === 'code') return <Code2 size={12} className="text-[#cbb2ff]" />;
    if (k === 'url') return <Link2 size={12} style={{ color: 'rgb(var(--accent-rgb))' }} />;
    if (k === 'color') return <Palette size={12} className="text-[#cbb2ff]" />;
    return <Type size={12} className="text-[#9e94b4]" />;
  };

  const handleCopy = async (text: string) => {
    await kalaBridge.copyText(text);
    showHud({ kind: 'info', label: 'Copied to clipboard' });
  };

  const handleAdd = () => {
    if (!draft.trim()) return;
    const res = addClip(draft, 'Input');
    if (res.added) setDraft('');
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center gap-2 flex-wrap">
        <div className="relative flex-1 min-w-[150px]">
          <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#9e94b4]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search ${clipboard.length} items...`}
            className="w-full kala-well rounded-lg pl-7 pr-2.5 py-1.5 text-[11.5px] text-[#f4f0fa] placeholder:text-[#6d6382] outline-none"
          />
        </div>
        <div className="flex items-center gap-2 border-b border-[#f4f0fa]/10 pb-0.5">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              onClick={() => setFilter(f.id)}
              className={`font-mono-num text-[9.5px] uppercase cursor-pointer transition ${
                filter === f.id
                  ? 'text-[#f4f0fa] underline decoration-[rgb(var(--accent-rgb))] underline-offset-4'
                  : 'text-[#9e94b4] hover:text-[#f4f0fa]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <button
          onClick={clearUnpinnedClips}
          className="kala-btn px-2 py-1 rounded-md font-mono-num text-[9.5px] uppercase text-[#9e94b4] hover:text-[#f4f0fa] cursor-pointer"
        >
          Clear
        </button>
      </div>

      <div className="flex gap-1.5">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
          placeholder="Add manually or press Ctrl+C (try sk-secret... to test filter)"
          className="flex-1 kala-well rounded-lg px-2.5 py-1 text-[11px] text-[#e2d8f2] placeholder:text-[#6d6382] outline-none"
        />
        <button onClick={handleAdd} className="kala-btn px-2.5 py-1 rounded-lg font-mono-num text-[10px] uppercase flex items-center gap-1 cursor-pointer">
          <Plus size={11} /> Save
        </button>
      </div>

      <div className="divide-y divide-[#f4f0fa]/8 max-h-[146px] overflow-y-auto kala-scroll pr-0.5 border-t border-[#f4f0fa]/10">
        {filtered.map((item) => (
          <div key={item.id} className="group py-2 px-1 flex items-center gap-2.5 hover:bg-[#f4f0fa]/[0.03] transition">
            <div className="shrink-0">
              {item.kind === 'color' ? (
                <span className="block w-4 h-4 rounded-sm border border-[#f4f0fa]/35" style={{ background: item.text }} />
              ) : (
                kindIcon(item.kind)
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div
                className={`text-[12px] text-[#f4f0fa] truncate ${
                  item.kind === 'code' || item.kind === 'color' ? 'font-mono-num' : ''
                }`}
              >
                {item.text}
              </div>
              <div className="font-mono-num text-[9px] text-[#9e94b4] uppercase">{item.sourceApp}</div>
            </div>
            <div className="flex items-center gap-0.5 shrink-0">
              <button
                onClick={() => void handleCopy(item.text)}
                className="p-1.5 rounded hover:bg-[#f4f0fa]/10 text-[#9e94b4] hover:text-[#f4f0fa] cursor-pointer"
                title="Copy"
              >
                <Copy size={12} />
              </button>
              <button
                onClick={() => togglePinClip(item.id)}
                className="p-1.5 rounded hover:bg-[#f4f0fa]/10 cursor-pointer"
                style={{ color: item.pinned ? 'rgb(var(--accent-rgb))' : '#9e94b4' }}
                title="Pin"
              >
                <Pin size={12} />
              </button>
              <button
                onClick={() => removeClip(item.id)}
                className="p-1.5 rounded hover:bg-[#b388ff]/20 text-[#9e94b4] hover:text-[#f4f0fa] cursor-pointer"
                title="Delete"
              >
                <Trash2 size={12} />
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between font-mono-num text-[9px] text-[#9e94b4] uppercase pt-1 border-t border-[#f4f0fa]/10">
        <span className="flex items-center gap-1">
          <ShieldCheck size={11} className={skipSensitive ? 'text-[#cbb2ff]' : 'text-[#6d6382]'} />
          Sensitive filter: {skipSensitive ? 'ON' : 'OFF'}
        </span>
        <span>UNLIMITED · LOCAL HISTORY</span>
      </div>
    </div>
  );
}
