import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { todayISO } from '../../core/parser';
import { resolveThemePreset } from '../../core/registry';
import { useKalaStore } from '../../core/store';

interface MarkedEntry {
  id: string;
  date: string; // YYYY-MM-DD
  day: number;
  title: string;
  meta: string;
  color: string;
  category: 'agenda' | 'task' | 'urgent' | 'done';
}

const LEGEND: Array<{ key: MarkedEntry['category']; label: string; color: string }> = [
  { key: 'agenda', label: 'Event', color: '#3b82f6' },
  { key: 'task', label: 'Task', color: '#f59e0b' },
  { key: 'urgent', label: 'Urgent', color: '#ef4444' },
  { key: 'done', label: 'Done', color: '#10b981' },
];

export function CompactCalendarPage() {
  const tasks = useKalaStore((s) => s.tasks);
  const events = useKalaStore((s) => s.events);
  const settings = useKalaStore((s) => s.settings);
  const openModule = useKalaStore((s) => s.openModule);

  const sysLight = typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: light)').matches;
  const isLight = resolveThemePreset(settings.themeId, settings.notchTheme, sysLight).mode === 'light';

  const badgeInk = (hex: string) => {
    if (!isLight) return hex;
    if (hex === '#f59e0b' || hex === '#eab308') return '#92400e';
    if (hex === '#10b981') return '#047857';
    if (hex === '#ef4444') return '#b91c1c';
    return '#1d4ed8';
  };

  const today = new Date();
  const todayStr = todayISO();
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const prefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`;
  const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
  const isCurrentMonth = viewYear === today.getFullYear() && viewMonth === today.getMonth();

  const shiftMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
    setSelectedDate(null);
  };

  // Combine events + tasks into color-coded marked entries for this month
  const entries = useMemo<MarkedEntry[]>(() => {
    const list: MarkedEntry[] = [];
    for (const ev of events) {
      if (!ev.date.startsWith(prefix)) continue;
      const day = Number(ev.date.slice(8, 10));
      const c = ev.color || '#3b82f6';
      const category: MarkedEntry['category'] =
        c === '#ef4444' ? 'urgent' : c === '#f59e0b' ? 'task' : c === '#10b981' ? 'done' : 'agenda';
      list.push({
        id: `ev-${ev.id}`,
        date: ev.date,
        day,
        title: ev.title,
        meta: ev.startTime === '00:00' ? 'All day' : ev.startTime,
        color: c,
        category,
      });
    }
    for (const t of tasks) {
      if (!t.dueDate.startsWith(prefix)) continue;
      const day = Number(t.dueDate.slice(8, 10));
      const category: MarkedEntry['category'] = t.done
        ? 'done'
        : t.priority === 'high'
          ? 'urgent'
          : 'task';
      const color = t.done ? '#10b981' : t.priority === 'high' ? '#ef4444' : '#f59e0b';
      list.push({
        id: `tsk-${t.id}`,
        date: t.dueDate,
        day,
        title: t.title,
        meta: t.done ? 'DONE' : t.priority === 'high' ? 'URGENT' : t.dueTime ?? 'TASK',
        color,
        category,
      });
    }
    return list.sort((a, b) => a.date.localeCompare(b.date));
  }, [events, tasks, prefix]);

  const dotsByDate = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const entry of entries) {
      const arr = map.get(entry.date) ?? [];
      if (!arr.includes(entry.color) && arr.length < 3) {
        arr.push(entry.color);
      }
      map.set(entry.date, arr);
    }
    return map;
  }, [entries]);

  const visibleEntries = selectedDate
    ? entries.filter((e) => e.date === selectedDate)
    : entries;

  const leading = (new Date(viewYear, viewMonth, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const cells: Array<number | null> = [
    ...Array.from({ length: leading }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  const rowCount = Math.ceil(cells.length / 7);

  const selectedLabel = selectedDate
    ? new Date(`${selectedDate}T00:00:00`).toLocaleDateString('en-US', {
        day: 'numeric',
        month: 'short',
      })
    : monthLabel;

  return (
    <div className="flex items-stretch gap-3.5 h-full py-0.5">
      {/* LEFT: Multi-color explanation & legend for marked dates */}
      <div className="w-[46%] shrink-0 flex flex-col min-h-0">
        <div className="flex items-center justify-between gap-1.5 mb-1.5 shrink-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-[11.5px] font-bold text-[#f4f0fa] truncate capitalize">
              {selectedLabel}
            </span>
            <span className="font-mono-num text-[9.5px] text-[#9e94b4] shrink-0">
              {visibleEntries.length} {visibleEntries.length === 1 ? 'item' : 'items'}
            </span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {selectedDate && (
              <button
                onClick={() => setSelectedDate(null)}
                className="px-1.5 py-0.5 rounded-md text-[9px] font-medium bg-white/[0.08] hover:bg-white/[0.15] text-[#f4f0fa] cursor-pointer transition"
              >
                All
              </button>
            )}
            <button
              onClick={() => openModule('tasks')}
              title="Open & add events/tasks in Tasks"
              className="w-5 h-5 rounded-md bg-white/[0.08] hover:bg-white/[0.15] text-[#f4f0fa] flex items-center justify-center cursor-pointer transition"
            >
              <Plus size={11} />
            </button>
          </div>
        </div>

        {/* 4-color semantic legend */}
        <div className="flex items-center gap-2 mb-1.5 shrink-0 flex-wrap">
          {LEGEND.map((item) => (
            <span key={item.key} className="flex items-center gap-1 text-[8.5px] text-[#9e94b4] font-medium">
              <span className="w-2 h-2 rounded-full shrink-0" style={{ background: item.color }} />
              {item.label}
            </span>
          ))}
        </div>

        {/* Scrollable color-coded date notes */}
        <div className="flex-1 min-h-0 overflow-y-auto kala-scroll space-y-1 pr-1">
          {visibleEntries.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-2">
              <span className="text-[10.5px] text-[#9e94b4]">No items on this date</span>
              <button
                onClick={() => openModule('tasks')}
                className="mt-1.5 px-2.5 py-1 rounded-full text-[9.5px] font-medium kala-accent-pill cursor-pointer"
              >
                + Add event
              </button>
            </div>
          ) : (
            visibleEntries.map((item) => {
              const active = selectedDate === item.date;
              return (
                <button
                  key={item.id}
                  onClick={() => setSelectedDate(active ? null : item.date)}
                  className={`w-full text-left flex items-center gap-2 rounded-lg px-2 py-1 border cursor-pointer transition ${
                    active ? 'bg-white/12 border-white/20' : 'bg-white/[0.05] hover:bg-white/10 border-white/[0.07]'
                  }`}
                >
                  <span
                    className="w-[3.5px] self-stretch rounded-full shrink-0"
                    style={{ background: item.color }}
                  />
                  <span
                    className="font-mono-num text-[9px] font-bold px-1.5 py-0.5 rounded shrink-0"
                    style={{
                      background: isLight ? `${item.color}1e` : `${item.color}26`,
                      color: badgeInk(item.color),
                    }}
                  >
                    {String(item.day).padStart(2, '0')}
                  </span>
                  <span className="text-[10.5px] font-medium text-[#f4f0fa] truncate flex-1">
                    {item.title}
                  </span>
                  <span className="font-mono-num text-[8.5px] text-[#9e94b4] shrink-0">
                    {item.meta}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Vertical divider */}
      <div className="w-px bg-white/12 my-0.5 shrink-0" />

      {/* RIGHT: Interactive 1-month calendar with multi-colored date dots */}
      <div className="flex-1 min-w-0 flex flex-col min-h-0">
        <div className="flex items-center justify-between gap-1 mb-1 shrink-0">
          <div className="flex items-center gap-1">
            <button
              onClick={() => shiftMonth(-1)}
              className="w-5 h-5 rounded-md hover:bg-white/10 text-[#f4f0fa] flex items-center justify-center cursor-pointer transition"
              title="Previous month"
            >
              <ChevronLeft size={12} />
            </button>
            <span className="font-mono-num text-[10px] font-semibold uppercase tracking-wide text-[#f4f0fa]">
              {monthLabel}
            </span>
            <button
              onClick={() => shiftMonth(1)}
              className="w-5 h-5 rounded-md hover:bg-white/10 text-[#f4f0fa] flex items-center justify-center cursor-pointer transition"
              title="Next month"
            >
              <ChevronRight size={12} />
            </button>
          </div>
          {!isCurrentMonth && (
            <button
              onClick={() => {
                setViewYear(today.getFullYear());
                setViewMonth(today.getMonth());
                setSelectedDate(todayStr);
              }}
              className="text-[8.5px] font-medium px-1.5 py-0.5 rounded bg-white/[0.08] hover:bg-white/[0.15] text-[#f4f0fa] cursor-pointer"
            >
              Today
            </button>
          )}
        </div>

        <div className="grid grid-cols-7 text-center text-[8.5px] font-semibold text-[#9e94b4] mb-0.5 shrink-0">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
            <span key={d}>{d}</span>
          ))}
        </div>

        <div
          className="grid grid-cols-7 flex-1 min-h-0 text-center items-center"
          style={{ gridTemplateRows: `repeat(${rowCount}, minmax(0, 1fr))` }}
        >
          {cells.map((day, idx) => {
            if (!day) return <span key={idx} />;
            const iso = `${prefix}-${String(day).padStart(2, '0')}`;
            const isToday = iso === todayStr;
            const isSelected = iso === selectedDate;
            const dots = dotsByDate.get(iso) ?? [];
            return (
              <button
                key={iso}
                onClick={() => setSelectedDate(isSelected ? null : iso)}
                className="flex flex-col items-center justify-center leading-none h-full rounded-md hover:bg-white/[0.07] cursor-pointer transition"
              >
                <span
                  className={`w-[19px] h-[19px] rounded-full flex items-center justify-center font-mono-num text-[9.5px] ${
                    isToday
                      ? 'kala-accent-pill font-bold'
                      : isSelected
                        ? 'font-bold text-[#f4f0fa] ring-2 ring-[rgb(var(--accent-rgb))]'
                        : dots.length > 0
                          ? 'text-[#f4f0fa] font-semibold'
                          : 'text-[#f4f0fa]'
                  }`}
                >
                  {day}
                </span>
                <span className="flex items-center justify-center gap-[2px] h-[4px] mt-[1px]">
                  {dots.map((col, di) => (
                    <span
                      key={di}
                      className="w-[3.5px] h-[3.5px] rounded-full"
                      style={{ background: col }}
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
