import { ArrowUpRight, Bell, Calendar, Check, CloudSun, Cpu, MoonStar, Timer, Video } from 'lucide-react';
import { useMemo } from 'react';
import { todayISO } from '../../core/parser';
import { CITY_PRESETS, calculatePrayerTimes, getNextPrayer } from '../../core/prayer';
import { useKalaStore } from '../../core/store';

export function TodayView() {
  const events = useKalaStore((s) => s.events);
  const notifications = useKalaStore((s) => s.notifications);
  const markAllNotificationsRead = useKalaStore((s) => s.markAllNotificationsRead);
  const dismissNotification = useKalaStore((s) => s.dismissNotification);
  const tasks = useKalaStore((s) => s.tasks);
  const toggleTask = useKalaStore((s) => s.toggleTask);
  const openModule = useKalaStore((s) => s.openModule);
  const weather = useKalaStore((s) => s.weather);
  const settings = useKalaStore((s) => s.settings);
  const focusRemainingSec = useKalaStore((s) => s.focusRemainingSec);
  const focusRunning = useKalaStore((s) => s.focusRunning);
  const focusSessionsToday = useKalaStore((s) => s.focusSessionsToday);

  const now = new Date();
  const today = todayISO(now);
  const todayEvents = events.filter((e) => e.date >= today).slice(0, 3);
  const pendingTasks = tasks.filter((t) => !t.done).slice(0, 3);
  const unreadCount = notifications.filter((n) => n.unread).length;

  const city = useMemo(
    () => CITY_PRESETS.find((c) => c.id === settings.prayerCityId) ?? CITY_PRESETS[0],
    [settings.prayerCityId],
  );
  const nextPrayerInfo = useMemo(() => {
    const sched = calculatePrayerTimes(now, city);
    return getNextPrayer(sched, now);
  }, [city, now.getMinutes()]);

  const focusMin = String(Math.floor(focusRemainingSec / 60)).padStart(2, '0');
  const focusSec = String(focusRemainingSec % 60).padStart(2, '0');

  // Open hairline-ruled telemetry strip instead of 4 generic rounded SaaS cards
  const renderStat = (cardId: string, idx: number) => {
    const sep = idx > 0 ? 'sm:border-l border-[#f4f0fa]/10 sm:pl-3.5' : '';
    if (cardId === 'weather') {
      return (
        <button
          key="weather"
          onClick={() => openModule('world')}
          className={`text-left group cursor-pointer ${sep}`}
        >
          <div className="flex items-center justify-between text-[#9e94b4]">
            <span className="kala-rule-label">{city.name}</span>
            <CloudSun size={13} className="opacity-65 group-hover:opacity-100" />
          </div>
          <div className="text-[24px] font-bold tracking-tight text-[#f4f0fa] leading-tight mt-1">
            {weather ? `${weather.tempC}°` : '--°'}
          </div>
          <div className="font-mono-num text-[9.5px] text-[#9e94b4] truncate">
            {weather?.condition ?? 'LOADING...'}
          </div>
        </button>
      );
    }
    if (cardId === 'prayer') {
      return (
        <button
          key="prayer"
          onClick={() => openModule('world')}
          className={`text-left group cursor-pointer ${sep}`}
        >
          <div className="flex items-center justify-between text-[#9e94b4]">
            <span className="kala-rule-label">{nextPrayerInfo.next.name}</span>
            <MoonStar size={13} style={{ color: 'rgb(var(--accent-rgb))' }} />
          </div>
          <div className="text-[24px] font-bold tracking-tight text-[#f4f0fa] leading-tight mt-1 font-mono-num">
            {nextPrayerInfo.next.timeStr}
          </div>
          <div className="font-mono-num text-[9.5px]" style={{ color: 'rgb(var(--accent-rgb))' }}>
            -{nextPrayerInfo.countdown}
          </div>
        </button>
      );
    }
    if (cardId === 'focus') {
      return (
        <button
          key="focus"
          onClick={() => openModule('focus')}
          className={`text-left group cursor-pointer ${sep}`}
        >
          <div className="flex items-center justify-between text-[#9e94b4]">
            <span className="kala-rule-label">Focus</span>
            <Timer size={13} className={focusRunning ? 'animate-pulse text-[#cbb2ff]' : 'opacity-65'} />
          </div>
          <div className="text-[24px] font-bold tracking-tight text-[#f4f0fa] leading-tight mt-1 font-mono-num">
            {focusMin}:{focusSec}
          </div>
          <div className="font-mono-num text-[9.5px] text-[#9e94b4]">
            {focusSessionsToday} {focusSessionsToday === 1 ? 'SESSION' : 'SESSIONS'} TODAY
          </div>
        </button>
      );
    }
    return (
      <button
        key="system"
        onClick={() => openModule('audio')}
        className={`text-left group cursor-pointer ${sep}`}
      >
        <div className="flex items-center justify-between text-[#9e94b4]">
          <span className="kala-rule-label">PC Load</span>
          <Cpu size={13} className="opacity-65 group-hover:opacity-100" />
        </div>
        <div className="text-[24px] font-bold tracking-tight text-[#f4f0fa] leading-tight mt-1 font-mono-num">
          24%
        </div>
        <div className="font-mono-num text-[9.5px] text-[#9e94b4]">RAM 9.8 / 32 GB</div>
      </button>
    );
  };

  return (
    <div className="space-y-4">
      {/* Hairline-ruled telemetry strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pb-3.5 border-b border-[#f4f0fa]/10">
        {settings.todayCardOrder.map((id, i) => renderStat(id, i))}
      </div>

      {/* Open 2-column editorial split */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        <div className="md:col-span-3 space-y-3.5">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="kala-rule-label flex items-center gap-1.5">
                <Calendar size={11} /> Upcoming Events
              </span>
              <button
                onClick={() => openModule('tasks')}
                className="font-mono-num text-[9.5px] text-[#9e94b4] hover:text-[#f4f0fa] flex items-center gap-0.5 cursor-pointer"
              >
                ALL <ArrowUpRight size={11} />
              </button>
            </div>
            <div className="divide-y divide-[#f4f0fa]/10 border-t border-b border-[#f4f0fa]/10">
              {todayEvents.map((ev) => (
                <div key={ev.id} className="flex items-center gap-3 py-2">
                  <span className="font-mono-num text-[10.5px] text-[#9e94b4] w-11 shrink-0">
                    {ev.startTime}
                  </span>
                  <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: ev.color }} />
                  <div className="flex-1 min-w-0">
                    <div className="text-[12.5px] font-medium text-[#f4f0fa] truncate">{ev.title}</div>
                    <div className="font-mono-num text-[9px] text-[#9e94b4] uppercase">
                      {ev.date === today ? 'TODAY' : ev.date} · {ev.source}
                    </div>
                  </div>
                  {ev.meetingUrl && (
                    <a
                      href={ev.meetingUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="kala-accent-pill px-2.5 py-1 rounded-md font-mono-num text-[9.5px] uppercase flex items-center gap-1 shrink-0 hover:brightness-110 transition"
                    >
                      <Video size={10} /> Join
                    </a>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="kala-rule-label">Priority Tasks</span>
              <button
                onClick={() => openModule('tasks')}
                className="font-mono-num text-[9.5px] text-[#9e94b4] hover:text-[#f4f0fa] flex items-center gap-0.5 cursor-pointer"
              >
                MANAGE <ArrowUpRight size={11} />
              </button>
            </div>
            <div className="space-y-1">
              {pendingTasks.length === 0 ? (
                <p className="text-[12px] text-[#9e94b4] py-1.5">All caught up.</p>
              ) : (
                pendingTasks.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => toggleTask(t.id)}
                    className="w-full flex items-center gap-2.5 py-1 px-1 rounded-md hover:bg-[#f4f0fa]/[0.05] text-left cursor-pointer transition"
                  >
                    <span className="w-3.5 h-3.5 rounded-[3px] border border-[#f4f0fa]/30 flex items-center justify-center shrink-0">
                      {t.done && <Check size={9} />}
                    </span>
                    <span className="text-[12px] text-[#f4f0fa]/90 truncate flex-1">{t.title}</span>
                    {t.dueTime && (
                      <span className="font-mono-num text-[9.5px] text-[#9e94b4]">{t.dueTime}</span>
                    )}
                  </button>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Right: Notification log */}
        <div className="md:col-span-2 md:border-l border-[#f4f0fa]/10 md:pl-4 flex flex-col">
          <div className="flex items-center justify-between mb-2">
            <span className="kala-rule-label flex items-center gap-1.5">
              <Bell size={11} /> Activity Log
              {unreadCount > 0 && (
                <span
                  className="px-1.5 py-0.2 rounded-sm font-mono-num text-[9px] font-bold text-[#140d21]"
                  style={{ background: 'rgb(var(--accent-rgb))' }}
                >
                  {unreadCount}
                </span>
              )}
            </span>
            {unreadCount > 0 && (
              <button
                onClick={markAllNotificationsRead}
                className="font-mono-num text-[9px] uppercase text-[#9e94b4] hover:text-[#f4f0fa] cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
          <div className="divide-y divide-[#f4f0fa]/8 flex-1">
            {notifications.length === 0 ? (
              <p className="text-[12px] text-[#9e94b4] py-6 text-center">No notifications.</p>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  onClick={() => dismissNotification(n.id)}
                  title="Click to dismiss"
                  className={`py-2 cursor-pointer transition hover:opacity-100 ${n.unread ? 'opacity-100' : 'opacity-55'}`}
                >
                  <div className="flex items-center justify-between font-mono-num text-[9px] text-[#9e94b4] uppercase">
                    <span className="flex items-center gap-1.5">
                      {n.unread && (
                        <span className="w-1.5 h-1.5 rounded-full" style={{ background: 'rgb(var(--accent-rgb))' }} />
                      )}
                      {n.app}
                    </span>
                    <span>{n.time}</span>
                  </div>
                  <div className="text-[12px] font-medium text-[#f4f0fa] mt-0.5 leading-snug">{n.title}</div>
                  <div className="text-[10.5px] text-[#9e94b4] truncate">{n.body}</div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
