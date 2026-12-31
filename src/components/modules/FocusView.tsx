import { Droplets, Minus, Pause, Play, Plus, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { useState } from 'react';
import { ambientMixer, type AmbientChannelId } from '../../core/audio';
import { useKalaStore } from '../../core/store';
import { MagneticPill, MechanicalDigits } from '../motion/KalaMotion';

const AMBIENT_LIST: Array<{ id: AmbientChannelId; label: string }> = [
  { id: 'rain', label: 'Rain' },
  { id: 'brown', label: 'Brown noise' },
  { id: 'white', label: 'White noise' },
  { id: 'drone', label: 'Ambient drone' },
];

export function FocusView() {
  const focusMode = useKalaStore((s) => s.focusMode);
  const focusRunning = useKalaStore((s) => s.focusRunning);
  const focusRemainingSec = useKalaStore((s) => s.focusRemainingSec);
  const focusSessionsToday = useKalaStore((s) => s.focusSessionsToday);
  const waterGlasses = useKalaStore((s) => s.waterGlasses);
  const settings = useKalaStore((s) => s.settings);

  const toggleFocusRunning = useKalaStore((s) => s.toggleFocusRunning);
  const resetFocus = useKalaStore((s) => s.resetFocus);
  const addWater = useKalaStore((s) => s.addWater);

  const [levels, setLevels] = useState<Record<AmbientChannelId, number>>({
    rain: 0,
    brown: 0,
    white: 0,
    drone: 0,
  });

  const totalSec =
    (focusMode === 'focus' ? settings.pomodoroFocusMin : settings.pomodoroBreakMin) * 60;
  const pct = Math.max(0, Math.min(1, 1 - focusRemainingSec / Math.max(1, totalSec)));
  const r = 52;
  const c = 2 * Math.PI * r;
  const mins = String(Math.floor(focusRemainingSec / 60)).padStart(2, '0');
  const secs = String(focusRemainingSec % 60).padStart(2, '0');

  const setLevel = (id: AmbientChannelId, val: number) => {
    setLevels((prev) => ({ ...prev, [id]: val }));
    ambientMixer.setLevel(id, val / 100);
  };

  const muteAmbient = () => {
    setLevels({ rain: 0, brown: 0, white: 0, drone: 0 });
    ambientMixer.muteAll();
  };

  const anyAmbientOn = Object.values(levels).some((v) => v > 0);
  const waterPct = Math.min(100, (waterGlasses / Math.max(1, settings.waterGoalGlasses)) * 100);

  return (
    <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
      {/* Hardware Chronograph Dial */}
      <div className="md:col-span-2 flex flex-col items-center justify-center">
        <div className="flex gap-1.5 mb-2">
          {(['focus', 'break'] as const).map((m) => (
            <button
              key={m}
              onClick={() => resetFocus(m)}
              className={`px-2.5 py-0.5 rounded-md font-mono-num text-[9.5px] uppercase cursor-pointer transition ${
                focusMode === m ? 'kala-accent-pill' : 'kala-btn text-[#9e94b4]'
              }`}
            >
              {m === 'focus' ? `Focus ${settings.pomodoroFocusMin}m` : `Break ${settings.pomodoroBreakMin}m`}
            </button>
          ))}
        </div>

        <div className="relative w-32 h-32 flex items-center justify-center">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 124 124">
            {/* Outer instrument tick ring */}
            <circle
              cx="62"
              cy="62"
              r="58"
              fill="none"
              stroke="rgba(242,237,228,0.22)"
              strokeWidth="2"
              strokeDasharray="1 5.07"
              className={focusRunning ? 'kala-dial-slow origin-center' : ''}
            />
            <circle cx="62" cy="62" r={r} fill="none" stroke="rgba(242,237,228,0.1)" strokeWidth="5" />
            <circle
              cx="62"
              cy="62"
              r={r}
              fill="none"
              stroke="rgb(var(--accent-rgb))"
              strokeWidth="5"
              strokeLinecap="butt"
              strokeDasharray={c}
              strokeDashoffset={c * (1 - pct)}
              className="transition-[stroke-dashoffset] duration-700"
            />
          </svg>
          <div className="absolute text-center">
            <MechanicalDigits
              text={`${mins}:${secs}`}
              className="font-mono-num text-[22px] font-semibold tracking-tight text-[#f4f0fa]"
            />
            <div className="font-mono-num text-[8.5px] uppercase text-[#9e94b4] mt-0.5">
              {focusSessionsToday} {focusSessionsToday === 1 ? 'SESSION' : 'SESSIONS'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 mt-2.5">
          <MagneticPill
            onClick={toggleFocusRunning}
            className="px-4 py-1.5 rounded-full kala-accent-pill text-[11px] flex items-center gap-1.5 cursor-pointer"
          >
            {focusRunning ? <Pause size={12} /> : <Play size={12} className="ml-0.5" />}
            {focusRunning ? 'Pause' : 'Start'}
          </MagneticPill>
          <button
            onClick={() => resetFocus()}
            className="p-2 rounded-full kala-btn text-[#9e94b4] hover:text-[#f4f0fa] cursor-pointer"
            title="Reset timer"
          >
            <RotateCcw size={13} />
          </button>
        </div>
      </div>

      {/* Right: Studio fader bank + Hydration gauge */}
      <div className="md:col-span-3 md:border-l border-[#f4f0fa]/10 md:pl-4 flex flex-col justify-between gap-4">
        <div>
          <div className="flex items-center justify-between mb-2.5">
            <span className="kala-rule-label flex items-center gap-1.5">
              <Volume2 size={11} /> Ambient Mixer · Offline
            </span>
            {anyAmbientOn && (
              <button
                onClick={muteAmbient}
                className="font-mono-num text-[9.5px] uppercase text-[#9e94b4] hover:text-[#f4f0fa] flex items-center gap-1 cursor-pointer"
              >
                <VolumeX size={11} /> Mute
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            {AMBIENT_LIST.map((ch) => (
              <div key={ch.id} className="kala-well rounded-lg px-3 py-2.5">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[11.5px] font-medium text-[#f4f0fa]">{ch.label}</span>
                  <span className="font-mono-num text-[10px] text-[#9e94b4]">{levels[ch.id]}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={levels[ch.id]}
                  onChange={(e) => setLevel(ch.id, Number(e.target.value))}
                  className="w-full kala-range"
                />
              </div>
            ))}
          </div>
        </div>

        <div className="pt-3 border-t border-[#f4f0fa]/10 flex items-center gap-3">
          <Droplets size={16} style={{ color: 'rgb(var(--accent-rgb))' }} className="shrink-0" />
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between mb-1.5">
              <span className="kala-rule-label">Daily Hydration</span>
              <span className="font-mono-num text-[10.5px] text-[#f4f0fa]">
                {waterGlasses} / {settings.waterGoalGlasses} glasses
              </span>
            </div>
            <div className="h-[5px] w-full rounded-sm bg-[#f4f0fa]/10 overflow-hidden">
              <div
                className="h-full transition-all duration-300"
                style={{ width: `${waterPct}%`, background: 'rgb(var(--accent-rgb))' }}
              />
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button onClick={() => addWater(-1)} className="w-7 h-7 rounded-md kala-btn flex items-center justify-center cursor-pointer">
              <Minus size={12} />
            </button>
            <button onClick={() => addWater(1)} className="w-7 h-7 rounded-md kala-accent-pill flex items-center justify-center cursor-pointer">
              <Plus size={12} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
