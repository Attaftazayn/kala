import { ArrowUpRight, Bell, Check, CloudSun, MoonStar } from 'lucide-react';
import { useMemo } from 'react';
import { todayISO } from '../../core/parser';
import { CITY_PRESETS, calculatePrayerTimes, getNextPrayer } from '../../core/prayer';
import { useKalaStore } from '../../core/store';

export function CompactTodayPage() {
  const events = useKalaStore((s) => s.events);
  const tasks = useKalaStore((s) => s.tasks);
  const notifications = useKalaStore((s) => s.notifications);
  const weather = useKalaStore((s) => s.weather);
  const prayerCityId = useKalaStore((s) => s.settings.prayerCityId);
  const toggleTask = useKalaStore((s) => s.toggleTask);
  const dismissNotification = useKalaStore((s) => s.dismissNotification);
  const openModule = useKalaStore((s) => s.openModule);

  const now = new Date();
  const today = todayISO(now);
  const dateLabel = now.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  const city = useMemo(
    () => CITY_PRESETS.find((c) => c.id === prayerCityId) ?? CITY_PRESETS[0],
    [prayerCityId],
  );
  const nextPrayer = useMemo(() => {
    const sched = calculatePrayerTimes(now, city);
    return getNextPrayer(sched, now);
  }, [city, now.getMinutes()]);

  const nextEvent = events.find((e) => e.date >= today);
  const pendingTasks = tasks.filter((t) => !t.done).slice(0, nextEvent ? 2 : 3);
  const latestNotifs = notifications.slice(0, 2);

  return (
    <div className="flex flex-col h-full min-h-0 justify-between gap-2">
      {/* Minimalist header strip: date + weather + next prayer */}
      <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-white/[0.08] shrink-0">
        <span className="text-[12.5px] font-bold tracking-tight text-[#f4f0fa] truncate">
          {dateLabel}
        </span>
        <div className="flex items-center gap-2.5 font-mono-num text-[10px] shrink-0">
          <span className="flex items-center gap-1 text-[#d9cff0]">
            <CloudSun size={11} className="text-[#f59e0b]" />
            {weather ? `${weather.tempC}°` : '--°'}
          </span>
          <span className="flex items-center gap-1 text-[#9e94b4]">
            <MoonStar size={11} style={{ color: 'rgb(var(--accent-rgb))' }} />
            {nextPrayer.next.name} {nextPrayer.next.timeStr}
          </span>
        </div>
      </div>

      {/* Compact 2-column split: Agenda & Tasks | Inbox */}
      <div className="flex-1 min-h-0 grid grid-cols-2 gap-3">
        <div className="flex flex-col min-w-0 min-h-0 gap-1">
          <div className="font-mono-num text-[9px] uppercase tracking-wider text-[#9e94b4] shrink-0">
            Next up
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto kala-scroll space-y-1 pr-0.5">
            {nextEvent && (
              <div className="flex items-center gap-2 px-1.5 py-1 rounded-lg bg-white/[0.04]">
                <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: nextEvent.color || '#3b82f6' }} />
                <span className="text-[11px] font-medium text-[#f4f0fa] truncate flex-1">
                  {nextEvent.title}
                </span>
                <span className="font-mono-num text-[9px] text-[#9e94b4] shrink-0">
                  {nextEvent.startTime}
                </span>
              </div>
            )}
            {pendingTasks.length === 0 && !nextEvent ? (
              <div className="text-[11px] text-[#7c7192] py-2">All clear today.</div>
            ) : (
              pendingTasks.map((t) => (
                <button
                  key={t.id}
                  onClick={() => toggleTask(t.id)}
                  className="w-full flex items-center gap-2 px-1.5 py-1 rounded-lg hover:bg-white/[0.06] text-left cursor-pointer transition"
                >
                  <span className="w-3.5 h-3.5 rounded-[3px] border border-white/25 flex items-center justify-center shrink-0">
                    {t.done && <Check size={9} strokeWidth={3} />}
                  </span>
                  <span className="text-[11px] text-[#e6ddf5] truncate flex-1">{t.title}</span>
                  {t.dueTime && (
                    <span className="font-mono-num text-[9px] text-[#9e94b4] shrink-0">{t.dueTime}</span>
                  )}
                </button>
              ))
            )}
          </div>
        </div>

        <div className="flex flex-col min-w-0 min-h-0 gap-1 border-l border-white/[0.08] pl-3">
          <div className="flex items-center justify-between shrink-0">
            <span className="font-mono-num text-[9px] uppercase tracking-wider text-[#9e94b4] flex items-center gap-1">
              <Bell size={9.5} /> Inbox
            </span>
            <button
              onClick={() => openModule('today')}
              className="font-mono-num text-[9px] text-[#9e94b4] hover:text-[#f4f0fa] flex items-center gap-0.5 cursor-pointer"
              title="Open full Today Hub"
            >
              Hub <ArrowUpRight size={10} />
            </button>
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto kala-scroll space-y-1.5 pr-0.5">
            {latestNotifs.length === 0 ? (
              <div className="text-[11px] text-[#7c7192] py-2">No new alerts.</div>
            ) : (
              latestNotifs.map((n) => (
                <button
                  key={n.id}
                  onClick={() => dismissNotification(n.id)}
                  title="Click to dismiss"
                  className="w-full text-left px-1.5 py-1 rounded-lg hover:bg-white/[0.06] cursor-pointer transition"
                >
                  <div className="flex items-center justify-between gap-1 font-mono-num text-[8.5px] text-[#9e94b4] uppercase">
                    <span className="flex items-center gap-1 truncate">
                      {n.unread && (
                        <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: 'rgb(var(--accent-rgb))' }} />
                      )}
                      {n.app}
                    </span>
                    <span className="shrink-0">{n.time}</span>
                  </div>
                  <div className="text-[11px] font-medium text-[#f4f0fa] truncate mt-0.5">{n.title}</div>
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
