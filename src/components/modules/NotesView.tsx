import { CheckSquare, Loader2, Pin, Plus, Search, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { runAICompletion } from '../../core/services';
import { useKalaStore } from '../../core/store';
import { KalaMark } from '../motion/KalaMotion';

export function NotesView() {
  const notes = useKalaStore((s) => s.notes);
  const addNote = useKalaStore((s) => s.addNote);
  const updateNote = useKalaStore((s) => s.updateNote);
  const deleteNote = useKalaStore((s) => s.deleteNote);
  const toggleStickyNote = useKalaStore((s) => s.toggleStickyNote);
  const aiConfig = useKalaStore((s) => s.settings.ai);
  const showHud = useKalaStore((s) => s.showHud);

  const [selectedId, setSelectedId] = useState<string>(notes[0]?.id ?? '');
  const [query, setQuery] = useState('');
  const [aiBusy, setAiBusy] = useState(false);

  const filtered = notes.filter(
    (n) =>
      n.title.toLowerCase().includes(query.toLowerCase()) ||
      n.content.toLowerCase().includes(query.toLowerCase()),
  );
  const active = notes.find((n) => n.id === selectedId) ?? filtered[0] ?? null;

  const handleCreate = () => {
    const id = addNote('New note', '', ['quick']);
    setSelectedId(id);
  };

  const handleAIAction = async (kind: 'summarize' | 'checklist' | 'polish') => {
    if (!active || !active.content.trim()) return;
    setAiBusy(true);
    const instruction =
      kind === 'summarize'
        ? `Summarize the following note in 3 concise bullets:\n\n${active.content}`
        : kind === 'checklist'
          ? `Convert the following note into a Markdown checklist:\n\n${active.content}`
          : `Polish the grammar and clarity of the following note without changing its meaning:\n\n${active.content}`;
    const res = await runAICompletion(aiConfig, instruction);
    setAiBusy(false);
    if (res.text === '__NO_AI_KEY__') {
      showHud({ kind: 'info', label: 'AI not connected', sub: 'Open Settings → Ask Kala' });
      return;
    }
    updateNote(active.id, { content: `${active.content}\n\n---\n${res.text}` });
    showHud({
      kind: 'info',
      label: res.mode === 'live' ? 'AI action applied' : 'Preview result added',
      sub: res.mode === 'live' ? `Provider: ${aiConfig.provider}` : 'Configure AI in Settings',
    });
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-5 gap-3.5 h-[256px]">
      {/* Index column */}
      <div className="md:col-span-2 flex flex-col min-h-0">
        <div className="flex items-center gap-1.5 mb-2.5">
          <div className="relative flex-1">
            <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#9e94b4]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${notes.length} notes...`}
              className="w-full kala-well rounded-lg pl-7 pr-2 py-1.5 text-[11.5px] text-[#f4f0fa] placeholder:text-[#6d6382] outline-none"
            />
          </div>
          <button
            onClick={handleCreate}
            className="kala-accent-pill p-1.5 rounded-lg shrink-0 cursor-pointer"
            title="New note"
          >
            <Plus size={14} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto kala-scroll divide-y divide-[#f4f0fa]/8 pr-0.5">
          {filtered.map((n) => (
            <button
              key={n.id}
              onClick={() => setSelectedId(n.id)}
              className={`w-full text-left px-2 py-2 cursor-pointer transition border-l-2 ${
                active?.id === n.id
                  ? 'bg-[#f4f0fa]/[0.06] border-[rgb(var(--accent-rgb))]'
                  : 'border-transparent hover:bg-[#f4f0fa]/[0.03]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-semibold text-[#f4f0fa] truncate">{n.title}</span>
                {n.pinnedSticky && <Pin size={11} style={{ color: 'rgb(var(--accent-rgb))' }} className="shrink-0" />}
              </div>
              <p className="text-[10.5px] text-[#9e94b4] truncate mt-0.5">{n.content || 'Empty'}</p>
            </button>
          ))}
        </div>

        <div className="pt-2 mt-1 border-t border-[#f4f0fa]/10 font-mono-num text-[9px] text-[#9e94b4] uppercase flex justify-between">
          <span>Unlimited local</span>
          <span>Ctrl+Alt+N</span>
        </div>
      </div>

      {/* Sheet editor */}
      <div className="md:col-span-3 md:border-l border-[#f4f0fa]/10 md:pl-4 flex flex-col min-h-0">
        {active ? (
          <>
            <div className="flex items-center gap-2 pb-2 border-b border-[#f4f0fa]/10">
              <input
                value={active.title}
                onChange={(e) => updateNote(active.id, { title: e.target.value })}
                className="flex-1 bg-transparent text-[15px] font-bold tracking-tight text-[#f4f0fa] outline-none min-w-0"
              />
              <button
                onClick={() => toggleStickyNote(active.id)}
                className={`p-1.5 rounded-lg cursor-pointer transition ${
                  active.pinnedSticky ? 'kala-accent-pill' : 'hover:bg-[#f4f0fa]/10 text-[#9e94b4] hover:text-[#f4f0fa]'
                }`}
                title="Pin as floating sticky note on desktop"
              >
                <Pin size={13} />
              </button>
              <button
                onClick={() => deleteNote(active.id)}
                className="p-1.5 rounded-lg hover:bg-[#b388ff]/20 text-[#9e94b4] hover:text-[#f4f0fa] cursor-pointer transition"
                title="Delete note"
              >
                <Trash2 size={13} />
              </button>
            </div>

            <textarea
              value={active.content}
              onChange={(e) => updateNote(active.id, { content: e.target.value })}
              placeholder="Write Markdown notes or checklists..."
              className="flex-1 bg-transparent pt-2.5 text-[12.5px] leading-relaxed text-[#e2d8f2] placeholder:text-[#6d6382] outline-none resize-none kala-scroll"
            />

            <div className="flex items-center gap-1.5 pt-2 border-t border-[#f4f0fa]/10 flex-wrap">
              <button
                disabled={aiBusy}
                onClick={() => void handleAIAction('summarize')}
                className="kala-btn px-2.5 py-1 rounded-md font-mono-num text-[9.5px] uppercase flex items-center gap-1.5 cursor-pointer"
              >
                {aiBusy ? <Loader2 size={10} className="animate-spin" /> : <KalaMark size={11} />} Summarize
              </button>
              <button
                disabled={aiBusy}
                onClick={() => void handleAIAction('checklist')}
                className="kala-btn px-2.5 py-1 rounded-md font-mono-num text-[9.5px] uppercase flex items-center gap-1 cursor-pointer"
              >
                <CheckSquare size={11} /> Checklist
              </button>
              <button
                disabled={aiBusy}
                onClick={() => void handleAIAction('polish')}
                className="kala-btn px-2.5 py-1 rounded-md font-mono-num text-[9.5px] uppercase cursor-pointer"
              >
                Polish
              </button>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-[12px] text-[#9e94b4]">
            Select or create a new note.
          </div>
        )}
      </div>
    </div>
  );
}
