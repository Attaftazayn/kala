import { Bell, CalendarDays, Check, ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { parseNaturalTask, todayISO } from '../../core/parser';
import { useKalaStore } from '../../core/store';

export function TasksView() {
  const tasks = useKalaStore((s) => s.tasks);
  const events = useKalaStore((s) => s.events);
  const addTask = useKalaStore((s) => s.addTask);
  const toggleTask = useKalaStore((s) => s.toggleTask);
  const deleteTask = useKalaStore((s) => s.deleteTask);

  const todayDateObj = new Date();
  const today = todayISO();

  const [input, setInput] = useState('');
  const [filter, setFilter] = useState<'all' | 'today' | 'done'>('all');
  const [viewYear, setViewYear] = useState(todayDateObj.getFullYear());
  const [viewMonth, setViewMonth] = useState(todayDateObj.getMonth());
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const parsedPreview = useMemo(() => (input.trim() ? parseNaturalTask(input) : null), [input]);
  const isCurrentMonth =
    viewYear === todayDateObj.getFullYear() && viewMonth === todayDateObj.getMonth();

  const shiftMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
    setSelectedDate(null);
  };

  const handleAdd = () => {
    if (!input.trim()) return;
    const parsed = parseNaturalTask(input);
    addTask(selectedDate ? { ...parsed, dueDate: selectedDate } : parsed);
    setInput('');
  };

  const visibleTasks = tasks.filter((t) => {
    if (selectedDate && t.dueDate !== selectedDate) return false;
    if (filter === 'done') return t.done;
    if (filter === 'today') return t.dueDate === today && !t.done;
    return true;
  });

  const cal = useMemo(() => {
    const d = new Date(viewYear, viewMonth, 1);
    const leading = (d.getDay() + 6) % 7; // Monday-first matching CompactCalendarPage
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<number | null> = Array(leading).fill(null);
    for (let i = 1; i <= daysInMonth; i++) cells.push(i);
    return {
      monthLabel: d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
      prefix: `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`,
      cells,
    };
  }, [viewYear, viewMonth]);

  const dotsByDate = useMemo(() => {
    const map = new Map<string, string[]>();
    const push = (iso: string, color: string) => {
      const arr = map.get(iso) ?? [];
      if (!arr.includes(color) && arr.length < 3) arr.push(color);
      map.set(iso, arr);
    };
    tasks.forEach((t) => {
      const color = t.done
        ? '#10b981'
        : t.priority === 'high'
          ? '#ef4444'
          : t.priority === 'medium'
            ? '#f59e0b'
            : '#3b82f6';
      push(t.dueDate, color);
    });
    events.forEach((e) => push(e.date, e.color || '#3b82f6'));
    return map;
  }, [tasks, events]);

  const prioColor = {
    high: '#ef4444',
    medium: '#f59e0b',
    low: '#3b82f6',
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-5 gap-4 h-[256px]">
      <div className="md:col-span-3 flex flex-col min-h-0">
        <div className="flex gap-1.5 mb-1.5">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
            placeholder={
              selectedDate
                ? `Add task for ${selectedDate}...`
                : 'e.g. "Send report tomorrow at 10:30 !high"'
            }
            className="flex-1 kala-well rounded-lg px-3 py-1.5 text-[12px] text-[#f4f0fa] placeholder:text-[#6d6382] outline-none"
          />
          <button
            onClick={handleAdd}
            className="kala-accent-pill px-3 rounded-lg flex items-center gap-1 font-mono-num text-[10px] uppercase shrink-0 cursor-pointer"
          >
            <Plus size={12} /> Add
          </button>
        </div>

        {parsedPreview && (
          <div className="font-mono-num text-[9.5px] text-[#9e94b4] mb-2 flex items-center gap-2 px-0.5 flex-wrap">
            <span>PARSE:</span>
            <span className="text-[#f4f0fa] truncate max-w-[160px]">"{parsedPreview.title}"</span>
            <span className="text-[#cbb2ff]">{selectedDate ?? parsedPreview.dueDate}</span>
            {parsedPreview.dueTime && <span className="text-[#cbb2ff]">{parsedPreview.dueTime}</span>}
            <span className="uppercase" style={{ color: prioColor[parsedPreview.priority] }}>
              {parsedPreview.priority}
            </span>
          </div>
        )}

        <div className="flex items-center gap-2 mb-2 border-b border-white/10 pb-1.5">
          {(['all', 'today', 'done'] as const).map((f) => (
            <button
              key={f}
              onClick={() => {
                setFilter(f);
                setSelectedDate(null);
              }}
              className={`font-mono-num text-[9.5px] uppercase tracking-wider cursor-pointer transition ${
                filter === f && !selectedDate
                  ? 'text-[#f4f0fa] underline decoration-[rgb(var(--accent-rgb))] underline-offset-4'
                  : 'text-[#9e94b4] hover:text-[#f4f0fa]'
              }`}
            >
              {f === 'all' ? `All (${tasks.length})` : f === 'today' ? 'Today' : 'Done'}
            </button>
          ))}
          {selectedDate && (
            <button
              onClick={() => setSelectedDate(null)}
              className="ml-auto font-mono-num text-[9.5px] px-2 py-0.5 rounded-full bg-white/10 text-[#f4f0fa] hover:bg-white/20 cursor-pointer"
            >
              {selectedDate} ×
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto kala-scroll divide-y divide-white/[0.07] pr-0.5">
          {visibleTasks.length === 0 ? (
            <div className="h-full flex items-center justify-center text-[11.5px] text-[#9e94b4]">
              No tasks match this filter.
            </div>
          ) : (
            visibleTasks.map((t) => (
              <div key={t.id} className="group flex items-center gap-2.5 py-2 hover:bg-white/[0.03] px-1 transition">
                <button
                  onClick={() => toggleTask(t.id)}
                  className={`w-4 h-4 rounded-[3px] border flex items-center justify-center shrink-0 cursor-pointer transition ${
                    t.done
                      ? 'bg-[#10b981] border-[#10b981] text-white'
                      : 'border-white/30 hover:border-white/70'
                  }`}
                >
                  {t.done && <Check size={10} strokeWidth={3} />}
                </button>
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ background: t.done ? '#10b981' : prioColor[t.priority] }}
                />
                <span className={`text-[12px] flex-1 truncate ${t.done ? 'line-through text-[#6d6382]' : 'text-[#f4f0fa]'}`}>
                  {t.title}
                </span>
                {t.reminder && <Bell size={10} className="text-[#f59e0b] shrink-0" />}
                <span className="font-mono-num text-[9.5px] text-[#9e94b4] shrink-0">
                  {t.dueDate === today ? (t.dueTime ?? 'TODAY') : t.dueDate.slice(5)}
                </span>
                <button
                  onClick={() => deleteTask(t.id)}
                  className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-[#ef4444]/20 text-[#9e94b4] hover:text-[#ef4444] cursor-pointer transition"
                >
                  <Trash2 size={11} />
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Interactive monthly calendar with prev/next month controls */}
      <div className="md:col-span-2 md:border-l border-white/10 md:pl-4 flex flex-col">
        <div className="flex items-center justify-between mb-2 gap-1">
          <div className="flex items-center gap-1 min-w-0">
            <button
              onClick={() => shiftMonth(-1)}
              className="w-6 h-6 rounded-md hover:bg-white/10 text-[#f4f0fa] flex items-center justify-center cursor-pointer transition shrink-0"
              title="Previous month"
              aria-label="Previous month"
            >
              <ChevronLeft size={14} />
            </button>
            <span className="text-[12px] font-semibold text-[#f4f0fa] capitalize flex items-center gap-1.5 truncate">
              <CalendarDays size={12} style={{ color: 'rgb(var(--accent-rgb))' }} /> {cal.monthLabel}
            </span>
            <button
              onClick={() => shiftMonth(1)}
              className="w-6 h-6 rounded-md hover:bg-white/10 text-[#f4f0fa] flex items-center justify-center cursor-pointer transition shrink-0"
              title="Next month"
              aria-label="Next month"
            >
              <ChevronRight size={14} />
            </button>
          </div>
          {!isCurrentMonth ? (
            <button
              onClick={() => {
                setViewYear(todayDateObj.getFullYear());
                setViewMonth(todayDateObj.getMonth());
                setSelectedDate(today);
              }}
              className="font-mono-num text-[8.5px] px-1.5 py-0.5 rounded bg-white/10 hover:bg-white/20 text-[#f4f0fa] cursor-pointer shrink-0"
            >
              Today
            </button>
          ) : (
            <span className="font-mono-num text-[9px] text-[#9e94b4] shrink-0">GCAL+ICS</span>
          )}
        </div>
        <div className="grid grid-cols-7 gap-0.5 text-center font-mono-num text-[9px] text-[#9e94b4] mb-1">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
            <div key={d}>{d}</div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-0.5 text-center flex-1">
          {cal.cells.map((day, idx) => {
            if (!day) return <div key={idx} />;
            const iso = `${cal.prefix}-${String(day).padStart(2, '0')}`;
            const isToday = iso === today;
            const isSelected = iso === selectedDate;
            const dots = dotsByDate.get(iso) ?? [];
            return (
              <button
                key={iso}
                onClick={() => setSelectedDate(isSelected ? null : iso)}
                className={`rounded-md flex flex-col items-center justify-center font-mono-num text-[10.5px] cursor-pointer transition ${
                  isToday
                    ? 'kala-accent-pill font-bold'
                    : isSelected
                      ? 'text-[#f4f0fa] font-bold ring-2 ring-[rgb(var(--accent-rgb))] bg-white/10'
                      : 'text-[#f4f0fa] hover:bg-white/[0.08]'
                }`}
              >
                <span>{day}</span>
                <span className="flex items-center justify-center gap-[2px] h-[4px] mt-0.5">
                  {dots.map((col, di) => (
                    <span
                      key={di}
                      className="w-[3.5px] h-[3.5px] rounded-full"
                      style={{ background: isToday ? 'var(--accent-on)' : col }}
                    />
                  ))}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
