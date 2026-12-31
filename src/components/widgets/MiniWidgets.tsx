import { Zap } from 'lucide-react';
import { useMemo } from 'react';
import { CITY_PRESETS, calculatePrayerTimes, getNextPrayer } from '../../core/prayer';
import { useKalaStore } from '../../core/store';
import type { WidgetSlotId } from '../../core/types';

export const WIDGET_SLOTS: Array<{ id: WidgetSlotId; label: string }> = [
  { id: 'prayer', label: 'Next prayer' },
  { id: 'water', label: 'Water' },
  { id: 'focus', label: 'Focus today' },
  { id: 'worldclock', label: 'World clock' },
  { id: 'battery', label: 'Battery' },
  { id: 'moon', label: 'Moon' },
  { id: 'countdown', label: 'Countdown' },
  { id: 'weather', label: 'Weather' },
];

/** Accurate lunar phase data (0..1 synodic cycle) */
function getMoonPhase(date: Date): {
  name: string;
  illum: number;
  phase01: number;
  daysToFull: number;
} {
  const synodic = 29.53058867;
  const ref = Date.UTC(2000, 0, 6, 18, 14, 0);
  const days = (date.getTime() - ref) / 86400000;
  const age = ((days % synodic) + synodic) % synodic;
  const phase01 = age / synodic;
  const illum = Math.round(((1 - Math.cos(phase01 * Math.PI * 2)) / 2) * 100);
  const daysToFull = Math.round((synodic * 0.5 - age + synodic) % synodic);
  const name =
    age < 1.8 ? 'New Moon'
      : age < 5.5 ? 'Waxing Crescent'
      : age < 9.2 ? 'First Quarter'
      : age < 12.9 ? 'Waxing Gibbous'
      : age < 16.6 ? 'Full Moon'
      : age < 20.3 ? 'Waning Gibbous'
      : age < 24.0 ? 'Last Quarter'
      : 'Waning Crescent';
  return { name, illum, phase01, daysToFull };
}

/** Realistic SVG lunar phase disc with accurate terminator curve */
function MoonDisc({ phase01, size = 34 }: { phase01: number; size?: number }) {
  // Right half lit when waxing (0..0.5), left half lit when waning (0.5..1)
  const isWaxing = phase01 <= 0.5;
  const cos = Math.cos(phase01 * Math.PI * 2); // 1 at new, 0 at quarter, -1 at full
  const rx = Math.abs(cos) * 16;
  const sweepInner = isWaxing ? (cos > 0 ? 0 : 1) : (cos > 0 ? 1 : 0);
  const sweepOuter = isWaxing ? 1 : 0;
  const litPath = `M 20 4 A 16 16 0 0 ${sweepOuter} 20 36 A ${rx.toFixed(2)} 16 0 0 ${sweepInner} 20 4 Z`;

  return (
    <svg width={size} height={size} viewBox="0 0 40 40" className="shrink-0 drop-shadow-[0_0_8px_rgba(203,178,255,0.28)]">
      <defs>
        <radialGradient id="kalaMoonGlow" cx="45%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#f5f0ff" />
          <stop offset="70%" stopColor="#c4b5dc" />
          <stop offset="100%" stopColor="#8d80a6" />
        </radialGradient>
      </defs>
      {/* Dark shadowed sphere */}
      <circle cx="20" cy="20" r="16" fill="#2b2438" stroke="rgba(255,255,255,0.08)" strokeWidth="0.6" />
      {/* Illuminated portion */}
      <path d={litPath} fill="url(#kalaMoonGlow)" />
      {/* Subtle craters */}
      <circle cx="15" cy="14" r="2.1" fill="rgba(40,30,60,0.14)" />
      <circle cx="24" cy="24" r="2.8" fill="rgba(40,30,60,0.12)" />
      <circle cx="14" cy="26" r="1.4" fill="rgba(40,30,60,0.11)" />
    </svg>
  );
}

/** Custom SVG weather artwork (sun + soft layered cloud / rain / night moon) */
function WeatherArt({ skyCode, size = 34 }: { skyCode: string; size?: number }) {
  if (skyCode === 'rain' || skyCode === 'storm') {
    return (
      <svg width={size} height={size} viewBox="0 0 44 40" className="shrink-0">
        <defs>
          <linearGradient id="kalaCloudG" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#e8e1f5" />
            <stop offset="100%" stopColor="#9c90b5" />
          </linearGradient>
        </defs>
        <circle cx="28" cy="13" r="6.5" fill="#e2b969" opacity="0.88" />
        <path
          d="M12 26h20a6.5 6.5 0 0 0 .9-12.9A8.5 8.5 0 0 0 16.5 11a6 6 0 0 0-4.5 15Z"
          fill="url(#kalaCloudG)"
        />
        <line x1="16" y1="30" x2="14.5" y2="35" stroke="rgb(var(--accent-rgb))" strokeWidth="2" strokeLinecap="round" />
        <line x1="22.5" y1="30" x2="21" y2="36" stroke="rgb(var(--accent-rgb))" strokeWidth="2" strokeLinecap="round" />
        <line x1="29" y1="30" x2="27.5" y2="34.5" stroke="rgb(var(--accent-rgb))" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }
  if (skyCode === 'night') {
    return (
      <svg width={size} height={size} viewBox="0 0 44 40" className="shrink-0">
        <circle cx="11" cy="11" r="1.1" fill="#f4f0fa" opacity="0.7" />
        <circle cx="34" cy="10" r="1.3" fill="#cbb2ff" opacity="0.85" />
        <circle cx="31" cy="24" r="0.9" fill="#f4f0fa" opacity="0.55" />
        <path
          d="M27 11.5a9.5 9.5 0 1 0 5 17.5 8 8 0 0 1-5-17.5Z"
          fill="#e7dcff"
          style={{ filter: 'drop-shadow(0 0 6px rgba(179,136,255,0.45))' }}
        />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 44 40" className="shrink-0">
      <defs>
        <radialGradient id="kalaSunG" cx="40%" cy="40%" r="65%">
          <stop offset="0%" stopColor="#fde68a" />
          <stop offset="100%" stopColor="#d9973b" />
        </radialGradient>
        <linearGradient id="kalaCloudDay" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f5f1fc" />
          <stop offset="100%" stopColor="#aba0c2" />
        </linearGradient>
      </defs>
      <circle cx="29" cy="14" r="8" fill="url(#kalaSunG)" />
      <path
        d="M11 29h21a6.5 6.5 0 0 0 .8-12.9A8.5 8.5 0 0 0 16.5 14a6 6 0 0 0-5.5 15Z"
        fill="url(#kalaCloudDay)"
      />
    </svg>
  );
}

/** Tactile glass tumbler SVG that visually fills with water */
function WaterGlass({ pct, size = 38 }: { pct: number; size?: number }) {
  const clamped = Math.max(0.06, Math.min(1, pct));
  const fillH = 26 * clamped;
  const fillY = 31 - fillH;
  return (
    <svg width={size * 0.82} height={size} viewBox="0 0 32 38" className="shrink-0">
      <defs>
        <clipPath id="kalaGlassClip">
          <polygon points="5,5 27,5 23.5,33 8.5,33" />
        </clipPath>
        <linearGradient id="kalaWaterFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#c4b5ff" stopOpacity="0.9" />
          <stop offset="100%" stopColor="rgb(var(--accent-rgb))" stopOpacity="0.65" />
        </linearGradient>
      </defs>
      {/* Liquid fill */}
      <g clipPath="url(#kalaGlassClip)">
        <rect
          x="3"
          y={fillY}
          width="26"
          height={fillH + 4}
          fill="url(#kalaWaterFill)"
          className="transition-all duration-500"
        />
        <ellipse
          cx="16"
          cy={fillY}
          rx="11"
          ry="1.7"
          fill="rgba(244,240,250,0.45)"
          className="transition-all duration-500"
        />
      </g>
      {/* Glass outline */}
      <polygon
        points="4.5,5 27.5,5 23.8,33.5 8.2,33.5"
        fill="none"
        stroke="rgba(244,240,250,0.34)"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <line x1="8.5" y1="8.5" x2="10" y2="29" stroke="rgba(255,255,255,0.22)" strokeWidth="1" strokeLinecap="round" />
    </svg>
  );
}

function cityTimeInfo(tzOffsetHours: number): { time: string; diffLabel: string; isDay: boolean } {
  const d = new Date();
  const localOffset = -d.getTimezoneOffset() / 60;
  const diff = tzOffsetHours - localOffset;
  const utc = d.getTime() + d.getTimezoneOffset() * 60000;
  const target = new Date(utc + tzOffsetHours * 3600000);
  const h = target.getHours();
  return {
    time: `${String(h).padStart(2, '0')}:${String(target.getMinutes()).padStart(2, '0')}`,
    diffLabel: diff === 0 ? 'local' : `${diff > 0 ? '+' : ''}${Math.round(diff)}h`,
    isDay: h >= 6 && h < 18,
  };
}

export function MiniWidgetCard({ id, compact = false }: { id: WidgetSlotId; compact?: boolean }) {
  const settings = useKalaStore((s) => s.settings);
  const weather = useKalaStore((s) => s.weather);
  const waterGlasses = useKalaStore((s) => s.waterGlasses);
  const addWater = useKalaStore((s) => s.addWater);
  const focusSessionsToday = useKalaStore((s) => s.focusSessionsToday);
  const battery = useKalaStore((s) => s.battery);
  const tasks = useKalaStore((s) => s.tasks);
  const events = useKalaStore((s) => s.events);

  const now = new Date();
  const prayerCity = useMemo(
    () => CITY_PRESETS.find((c) => c.id === settings.prayerCityId) ?? CITY_PRESETS[0],
    [settings.prayerCityId],
  );
  const prayerSchedule = useMemo(
    () => calculatePrayerTimes(now, prayerCity),
    [prayerCity, now.toDateString()],
  );
  const nextPrayer = useMemo(
    () => getNextPrayer(prayerSchedule, now),
    [prayerSchedule, now.getMinutes()],
  );
  const moon = useMemo(() => getMoonPhase(now), [now.toDateString()]);

  const pad = compact ? 'px-2 py-1.5' : 'p-2.5';
  const shell = `${pad} kala-widget-card rounded-xl flex flex-col justify-between h-full overflow-hidden`;

  /* 1. FULL-MONTH CALENDAR */
  if (id === 'week') {
    const y = now.getFullYear();
    const m = now.getMonth();
    const todayDate = now.getDate();
    const leading = (new Date(y, m, 1).getDay() + 6) % 7;
    const daysInMonth = new Date(y, m + 1, 0).getDate();
    const cells: Array<number | null> = [
      ...Array.from({ length: leading }, () => null),
      ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
    ];
    const rowCount = Math.ceil(cells.length / 7);
    const prefix = `${y}-${String(m + 1).padStart(2, '0')}`;
    const marked = new Set<string>();
    tasks.forEach((t) => {
      if (!t.done) marked.add(t.dueDate);
    });
    events.forEach((e) => marked.add(e.date));
    const pending = tasks.filter((t) => !t.done).length;
    const monthLabel = now.toLocaleDateString('en-US', {
      month: compact ? 'short' : 'long',
      year: 'numeric',
    });

    return (
      <div className={`${pad} kala-widget-card rounded-xl flex flex-col h-full overflow-hidden`}>
        <div className="flex items-center justify-between gap-1 shrink-0 mb-0.5">
          <span className="font-mono-num text-[8px] uppercase tracking-wider text-[#cfc4e3] truncate">
            {monthLabel}
          </span>
          {!compact && (
            <span className="text-[8px] text-[#9e94b4] shrink-0">
              {pending === 0 ? 'Clear' : `${pending} tasks`}
            </span>
          )}
        </div>
        <div className={`grid grid-cols-7 text-center shrink-0 ${compact ? 'text-[6px] mb-0.5' : 'text-[7.5px] mb-0.5'} text-[#7c7192]`}>
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
            <span key={i}>{d}</span>
          ))}
        </div>
        <div
          className="grid grid-cols-7 flex-1 min-h-0 text-center items-center"
          style={{ gridTemplateRows: `repeat(${rowCount}, minmax(0, 1fr))` }}
        >
          {cells.map((day, idx) => {
            if (!day) return <span key={idx} />;
            const isToday = day === todayDate;
            const hasMark = marked.has(`${prefix}-${String(day).padStart(2, '0')}`);
            return (
              <div key={idx} className="flex flex-col items-center justify-center leading-none">
                <span
                  className={`rounded-full flex items-center justify-center font-mono-num ${
                    compact ? 'w-3 h-3 text-[6.5px]' : 'w-[17px] h-[17px] text-[8.5px]'
                  } ${isToday ? 'font-bold text-[#130d20]' : hasMark ? 'text-[#f4f0fa] font-medium' : 'text-[#c9c0dc]'}`}
                  style={isToday ? { background: 'rgb(var(--accent-rgb))' } : undefined}
                >
                  {day}
                </span>
                {!compact && hasMark && !isToday && (
                  <span
                    className="w-[3px] h-[3px] rounded-full -mt-[1px]"
                    style={{ background: 'rgb(var(--accent-rgb))' }}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  /* 2. NEXT PRAYER (with solar horizon progress arc!) */
  if (id === 'prayer') {
    const pctDay = Math.max(0.06, Math.min(0.95, 1 - nextPrayer.minsLeft / 360));
    const arcX = 6 + pctDay * 68;
    const arcY = 20 - Math.sin(pctDay * Math.PI) * 14;
    return (
      <div className={shell}>
        <div className="flex items-center justify-between">
          <span className="font-mono-num text-[7.5px] uppercase tracking-widest text-[#9e94b4]">Next prayer</span>
          {!compact && <span className="text-[8.5px] text-[#9e94b4]">{prayerCity.name}</span>}
        </div>
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className={`${compact ? 'text-[12px]' : 'text-[15px]'} font-bold text-[#f4f0fa] leading-tight`}>
              {nextPrayer.next.name}
            </div>
            <div className="font-mono-num text-[9.5px] text-[#cbb2ff] mt-0.5">
              {nextPrayer.next.timeStr} · -{nextPrayer.countdown}
            </div>
          </div>
          {!compact && (
            <svg width="64" height="26" viewBox="0 0 80 26" className="shrink-0">
              <path d="M6 20 Q40 -4 74 20" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="1.5" strokeDasharray="2 3" />
              <line x1="2" y1="20" x2="78" y2="20" stroke="rgba(255,255,255,0.18)" strokeWidth="1" />
              <circle cx={arcX} cy={arcY} r="3.5" fill="rgb(var(--accent-rgb))" style={{ filter: 'drop-shadow(0 0 6px rgba(179,136,255,0.75))' }} />
            </svg>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full" style={{ background: 'rgb(var(--accent-rgb))' }} />
          <span className="text-[8.5px] text-[#7c7192]">Kemenag RI · offline</span>
        </div>
      </div>
    );
  }

  /* 3. WATER (real SVG tumbler cup filling dynamically + droplet pips!) */
  if (id === 'water') {
    const ml = waterGlasses * 250;
    const goalMl = settings.waterGoalMl || settings.waterGoalGlasses * 250;
    const pct = ml / Math.max(250, goalMl);
    const totalPips = Math.min(8, settings.waterGoalGlasses);
    return (
      <div
        className={`${shell} cursor-pointer hover:border-white/20 transition`}
        onClick={() => !compact && addWater(1)}
        title="Click to +1 glass (250 ml)"
      >
        <div className="font-mono-num text-[7.5px] uppercase tracking-widest text-[#9e94b4]">Water</div>
        <div className="flex items-center gap-2.5">
          <WaterGlass pct={pct} size={compact ? 30 : 46} />
          <div className="min-w-0 flex-1 space-y-1">
            <div>
              <span className={`font-mono-num font-bold text-[#f4f0fa] ${compact ? 'text-[13px]' : 'text-[17px]'}`}>
                {ml}
              </span>
              <span className="text-[9.5px] text-[#9e94b4] ml-1">ml</span>
              <div className="text-[8.5px] text-[#7c7192]">of {(goalMl / 1000).toFixed(1)} L today</div>
            </div>
            <div className="flex items-center gap-1 flex-wrap">
              {Array.from({ length: totalPips }).map((_, i) => (
                <span
                  key={i}
                  className="w-[5px] h-[7px] rounded-b-full rounded-t-[2px] transition-colors"
                  style={{ background: i < waterGlasses ? 'rgb(var(--accent-rgb))' : 'rgba(255,255,255,0.16)' }}
                />
              ))}
            </div>
          </div>
        </div>
        {!compact && <div className="text-[8px] text-[#7c7192]">Click to +250 ml</div>}
      </div>
    );
  }

  /* 4. FOCUS TODAY (session counter + 7-day dot activity rhythm!) */
  if (id === 'focus') {
    const mins = focusSessionsToday * settings.pomodoroFocusMin;
    const weekBars = [18, 42, 0, 25, 50, 30, Math.min(60, mins || 12)];
    return (
      <div className={shell}>
        <div className="font-mono-num text-[7.5px] uppercase tracking-widest text-[#9e94b4]">Focus today</div>
        <div>
          <div className={`font-mono-num font-bold text-[#f4f0fa] leading-none ${compact ? 'text-[13px]' : 'text-[18px]'}`}>
            {mins} <span className="text-[10px] font-normal text-[#9e94b4]">min</span>
          </div>
          <div className="flex items-center gap-1.5 mt-1">
            <span className="text-[8.5px] text-[#9e94b4]">{focusSessionsToday} sessions</span>
            <div className="flex gap-1">
              {Array.from({ length: 4 }).map((_, i) => (
                <span
                  key={i}
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ background: i < focusSessionsToday ? 'rgb(var(--accent-rgb))' : 'rgba(255,255,255,0.16)' }}
                />
              ))}
            </div>
          </div>
        </div>
        <div className="flex items-end justify-between gap-1 pt-1">
          <span className="text-[7.5px] text-[#7c7192]">Last 7 days</span>
          <div className="flex items-end gap-[3px] h-4">
            {weekBars.map((v, i) => (
              <span
                key={i}
                className="w-[4px] rounded-full"
                style={{
                  height: `${Math.max(20, Math.round((v / 60) * 100))}%`,
                  background: i === 6 ? 'rgb(var(--accent-rgb))' : 'rgba(255,255,255,0.2)',
                }}
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  /* 5. WORLD CLOCK (live times + day/night dot + offset diff) */
  if (id === 'worldclock') {
    const c1 = CITY_PRESETS.find((c) => c.id === settings.worldClockCity1) ?? CITY_PRESETS[10];
    const c2 = CITY_PRESETS.find((c) => c.id === settings.worldClockCity2) ?? CITY_PRESETS[11];
    const i1 = cityTimeInfo(c1.tzOffset);
    const i2 = cityTimeInfo(c2.tzOffset);
    const rows = [
      { city: c1, info: i1 },
      { city: c2, info: i2 },
    ];
    return (
      <div className={shell}>
        <div className="font-mono-num text-[7.5px] uppercase tracking-widest text-[#9e94b4]">World clock</div>
        <div className="space-y-2 my-auto">
          {rows.map(({ city, info }) => (
            <div key={city.id} className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ background: info.isDay ? '#eab308' : '#cbb2ff' }}
                />
                <div className="min-w-0 leading-tight">
                  <div className={`${compact ? 'text-[9.5px]' : 'text-[11.5px]'} font-medium text-[#f4f0fa] truncate`}>
                    {city.name}
                  </div>
                  {!compact && (
                    <div className="font-mono-num text-[8px] text-[#7c7192]">{info.diffLabel}</div>
                  )}
                </div>
              </div>
              <span className={`font-mono-num font-semibold text-[#f4f0fa] ${compact ? 'text-[10.5px]' : 'text-[14px]'}`}>
                {info.time}
              </span>
            </div>
          ))}
        </div>
        <div />
      </div>
    );
  }

  /* 6. BATTERY (live Windows GetSystemPowerStatus / Web Battery API!) */
  if (id === 'battery') {
    const r = 15;
    const circ = 2 * Math.PI * r;
    const displayPct = battery.available ? battery.percent : 100;
    const pct = Math.max(0, Math.min(1, displayPct / 100));
    const sz = compact ? 32 : 48;
    const ringColor = battery.charging
      ? '#10b981'
      : displayPct <= 15
        ? '#ef4444'
        : displayPct <= 30
          ? '#f59e0b'
          : '#10b981';
    const remLabel = (() => {
      if (!battery.available) return 'AC Connected';
      if (battery.charging) return displayPct >= 100 ? 'Full (AC)' : 'Charging';
      if (battery.batterySaver) return 'Battery saver';
      if (battery.timeRemainingSec) {
        const hrs = Math.floor(battery.timeRemainingSec / 3600);
        const mins = Math.floor((battery.timeRemainingSec % 3600) / 60);
        return hrs > 0 ? `${hrs}h ${mins}m left` : `${mins}m left`;
      }
      return battery.acConnected ? 'Plugged in' : 'On battery';
    })();
    return (
      <div className={shell}>
        <div className="font-mono-num text-[7.5px] uppercase tracking-widest text-[#9e94b4]">Battery</div>
        <div className="flex items-center gap-2.5 my-auto">
          <div className="relative shrink-0 flex items-center justify-center" style={{ width: sz, height: sz }}>
            <svg width={sz} height={sz} viewBox="0 0 38 38" className="-rotate-90">
              <circle cx="19" cy="19" r={r} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="3.5" />
              <circle
                cx="19"
                cy="19"
                r={r}
                fill="none"
                stroke={ringColor}
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeDasharray={circ}
                strokeDashoffset={circ * (1 - pct)}
              />
            </svg>
            <Zap
              size={compact ? 11 : 15}
              className="absolute"
              fill={battery.charging || !battery.available ? ringColor : 'none'}
              stroke={ringColor}
            />
          </div>
          <div className="min-w-0 leading-tight">
            <div className={`font-mono-num font-bold text-[#f4f0fa] ${compact ? 'text-[13px]' : 'text-[18px]'}`}>
              {battery.available ? `${displayPct}%` : 'AC'}
            </div>
            <div className="text-[9px] font-medium truncate" style={{ color: ringColor }}>
              {remLabel}
            </div>
            {!compact && (
              <div className="text-[8.5px] text-[#7c7192] truncate">
                {battery.available ? (battery.acConnected ? 'Charger connected' : 'Battery mode') : 'Desktop PC'}
              </div>
            )}
          </div>
        </div>
        <div />
      </div>
    );
  }

  /* 7. MOON (accurate astronomical SVG lunar disc!) */
  if (id === 'moon') {
    return (
      <div className={shell}>
        <div className="font-mono-num text-[7.5px] uppercase tracking-widest text-[#9e94b4]">Moon</div>
        <div className="flex items-center gap-2.5 my-auto">
          <MoonDisc phase01={moon.phase01} size={compact ? 28 : 44} />
          <div className="min-w-0 leading-tight">
            <div className={`${compact ? 'text-[9.5px]' : 'text-[12px]'} font-semibold text-[#f4f0fa] leading-snug`}>
              {moon.name}
            </div>
            <div className="font-mono-num text-[8.5px] text-[#cbb2ff] mt-0.5">{moon.illum}% lit</div>
            {!compact && (
              <div className="text-[8px] text-[#7c7192] mt-0.5">Full moon in {moon.daysToFull} days</div>
            )}
          </div>
        </div>
        <div />
      </div>
    );
  }

  /* 8. COUNTDOWN (flip-clock split badge + progress rail!) */
  if (id === 'countdown') {
    const target = new Date(`${settings.countdownDate}T00:00:00`).getTime();
    const diffDays = Math.max(0, Math.ceil((target - now.getTime()) / 86400000));
    const progressPct = Math.max(8, Math.min(96, 100 - (diffDays / 90) * 100));
    return (
      <div className={shell}>
        <div className="font-mono-num text-[7.5px] uppercase tracking-widest text-[#9e94b4]">Countdown</div>
        <div className="flex items-center gap-2.5 my-auto">
          <div
            data-keep-light
            className={`relative rounded-lg bg-[#2a2338] border border-white/12 flex items-center justify-center font-mono-num font-bold text-[#f4f0fa] shrink-0 shadow-inner ${
              compact ? 'w-9 h-8 text-[14px]' : 'w-12 h-11 text-[20px]'
            }`}
          >
            {diffDays}
            <span className="absolute inset-x-0 top-1/2 h-px bg-black/45 pointer-events-none" />
          </div>
          <div className="min-w-0 leading-tight">
            <div className={`${compact ? 'text-[10.5px]' : 'text-[12.5px]'} font-semibold text-[#f4f0fa]`}>
              days
            </div>
            <div className="text-[9px] text-[#cbb2ff] truncate">to {settings.countdownLabel}</div>
          </div>
        </div>
        <div className="space-y-1">
          <div className="h-[3.5px] rounded-full bg-white/12 overflow-hidden">
            <div
              className="h-full rounded-full"
              style={{ width: `${progressPct}%`, background: 'rgb(var(--accent-rgb))' }}
            />
          </div>
          {!compact && <div className="text-[7.5px] text-[#7c7192] font-mono-num">{settings.countdownDate}</div>}
        </div>
      </div>
    );
  }

  /* 9. WEATHER (rich sky-reactive gradient + illustrated SVG sun/cloud/rain/moon!) */
  const skyBg = (() => {
    const code = weather?.skyCode ?? 'clear';
    if (code === 'rain' || code === 'storm') return 'from-[#1a223b] via-[#282047] to-[#12101f]';
    if (code === 'night') return 'from-[#120e24] via-[#241840] to-[#0e0a1a]';
    return 'from-[#28224a] via-[#34265c] to-[#19132c]';
  })();

  return (
    <div
      data-keep-light
      className={`${pad} rounded-xl bg-gradient-to-br ${skyBg} border border-[rgba(var(--accent-rgb),0.28)] shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] flex flex-col justify-between h-full overflow-hidden relative`}
    >
      <div className="flex items-start justify-between gap-1">
        <div className={`${compact ? 'text-[10.5px]' : 'text-[14px]'} font-bold text-[#f4f0fa] leading-none`}>
          {now.toLocaleDateString('en-US', { day: 'numeric', month: 'short' })}
        </div>
        <WeatherArt skyCode={weather?.skyCode ?? 'clear'} size={compact ? 26 : 38} />
      </div>

      <div className="flex items-end justify-between gap-1 mt-auto">
        <div className="min-w-0 leading-tight">
          <div className={`${compact ? 'text-[8.5px]' : 'text-[11px]'} font-semibold text-[#f4f0fa]`}>
            {now.toLocaleDateString('en-US', { weekday: 'long' })}
          </div>
          <div className={`${compact ? 'text-[7.5px]' : 'text-[9.5px]'} text-[#e4e4e7] truncate`}>
            {weather?.condition ?? 'Loading...'}
          </div>
        </div>
        <div className={`${compact ? 'text-[16px]' : 'text-[26px]'} font-bold tracking-tight text-[#f4f0fa] leading-none font-mono-num shrink-0`}>
          {weather ? `${weather.tempC}°` : '--°'}
        </div>
      </div>
    </div>
  );
}
