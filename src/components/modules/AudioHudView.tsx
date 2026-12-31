import { BatteryCharging, Cpu, Headphones, Mic, MicOff, Sun, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useKalaStore } from '../../core/store';

const OUTPUTS = ['WH-1000XM5 (Bluetooth)', 'Speaker Laptop (Realtek)', 'HDMI Audio Monitor'];

export function AudioHudView() {
  const masterVolume = useKalaStore((s) => s.masterVolume);
  const setMasterVolume = useKalaStore((s) => s.setMasterVolume);
  const brightness = useKalaStore((s) => s.brightness);
  const setBrightness = useKalaStore((s) => s.setBrightness);
  const micMuted = useKalaStore((s) => s.micMuted);
  const toggleMicMute = useKalaStore((s) => s.toggleMicMute);
  const audioOutput = useKalaStore((s) => s.audioOutput);
  const setAudioOutput = useKalaStore((s) => s.setAudioOutput);
  const channels = useKalaStore((s) => s.audioChannels);
  const setChannelVolume = useKalaStore((s) => s.setChannelVolume);
  const toggleChannelMute = useKalaStore((s) => s.toggleChannelMute);
  const btBattery = useKalaStore((s) => s.btBattery);

  const [stats, setStats] = useState({ cpu: 24, ram: 31, gpu: 18, netDown: 4.2, netUp: 1.1 });

  useEffect(() => {
    const id = window.setInterval(() => {
      setStats((prev) => ({
        cpu: Math.max(8, Math.min(92, Math.round(prev.cpu + (Math.random() - 0.48) * 10))),
        ram: Math.max(24, Math.min(84, Math.round(prev.ram + (Math.random() - 0.5) * 2))),
        gpu: Math.max(4, Math.min(88, Math.round(prev.gpu + (Math.random() - 0.5) * 8))),
        netDown: Number(Math.max(0.2, prev.netDown + (Math.random() - 0.45) * 2.4).toFixed(1)),
        netUp: Number(Math.max(0.1, prev.netUp + (Math.random() - 0.5) * 0.7).toFixed(1)),
      }));
    }, 1500);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
      {/* Studio fader console */}
      <div className="md:col-span-3 space-y-3">
        <div className="flex items-center justify-between">
          <span className="kala-rule-label">Per-App Mixer · WASAPI</span>
          <button
            onClick={toggleMicMute}
            className={`px-2.5 py-0.5 rounded-md font-mono-num text-[9.5px] uppercase flex items-center gap-1 cursor-pointer transition ${
              micMuted ? 'kala-accent-pill' : 'kala-btn text-[#f4f0fa]'
            }`}
          >
            {micMuted ? <MicOff size={10} /> : <Mic size={10} />}
            {micMuted ? 'Mic Muted' : 'Mic Live'}
          </button>
        </div>

        <div className="space-y-2.5">
          {channels.map((ch) => (
            <div key={ch.id} className="flex items-center gap-2.5">
              <button
                onClick={() => toggleChannelMute(ch.id)}
                className="w-6 h-6 rounded-md hover:bg-[#f4f0fa]/10 flex items-center justify-center text-[#9e94b4] hover:text-[#f4f0fa] shrink-0 cursor-pointer"
              >
                {ch.muted || ch.volume === 0 ? (
                  <VolumeX size={13} style={{ color: 'rgb(var(--accent-rgb))' }} />
                ) : (
                  <Volume2 size={13} />
                )}
              </button>
              <span className="text-[12px] text-[#f4f0fa] w-16 truncate shrink-0">{ch.name}</span>
              <input
                type="range"
                min={0}
                max={100}
                value={ch.muted ? 0 : ch.volume}
                onChange={(e) => setChannelVolume(ch.id, Number(e.target.value))}
                className="flex-1 kala-range"
              />
              <span className="font-mono-num text-[10px] text-[#9e94b4] w-9 text-right">
                {ch.muted ? '0%' : `${ch.volume}%`}
              </span>
            </div>
          ))}
        </div>

        <div className="pt-3 border-t border-[#f4f0fa]/10 flex items-center gap-2">
          <Headphones size={13} style={{ color: 'rgb(var(--accent-rgb))' }} className="shrink-0" />
          <select
            value={audioOutput}
            onChange={(e) => setAudioOutput(e.target.value)}
            className="flex-1 kala-well rounded-lg px-2.5 py-1.5 text-[11px] text-[#f4f0fa] outline-none"
          >
            {OUTPUTS.map((o) => (
              <option key={o} value={o} className="bg-[#161024]">
                {o}
              </option>
            ))}
          </select>
          <span className="font-mono-num text-[10px] text-[#cbb2ff] flex items-center gap-1 shrink-0">
            <BatteryCharging size={12} /> {btBattery}%
          </span>
        </div>
      </div>

      {/* Right: Master + Hardware LED Telemetry */}
      <div className="md:col-span-2 md:border-l border-[#f4f0fa]/10 md:pl-4 flex flex-col justify-between gap-4">
        <div className="space-y-3">
          <div>
            <div className="flex justify-between font-mono-num text-[10px] text-[#9e94b4] mb-1.5">
              <span className="flex items-center gap-1">
                <Volume2 size={11} /> MASTER
              </span>
              <span className="text-[#f4f0fa]">{masterVolume}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={masterVolume}
              onChange={(e) => setMasterVolume(Number(e.target.value))}
              className="w-full kala-range"
            />
          </div>
          <div>
            <div className="flex justify-between font-mono-num text-[10px] text-[#9e94b4] mb-1.5">
              <span className="flex items-center gap-1">
                <Sun size={11} /> BRIGHTNESS
              </span>
              <span className="text-[#f4f0fa]">{brightness}%</span>
            </div>
            <input
              type="range"
              min={10}
              max={100}
              value={brightness}
              onChange={(e) => setBrightness(Number(e.target.value))}
              className="w-full kala-range"
            />
          </div>
        </div>

        <div className="pt-3 border-t border-[#f4f0fa]/10">
          <div className="kala-rule-label flex items-center gap-1.5 mb-2.5">
            <Cpu size={11} /> Telemetry
          </div>
          <div className="space-y-2">
            {[
              { label: 'CPU', val: stats.cpu, color: 'rgb(var(--accent-rgb))' },
              { label: 'RAM', val: stats.ram, color: '#cbb2ff' },
              { label: 'GPU', val: stats.gpu, color: '#9f86e0' },
            ].map((m) => (
              <div key={m.label} className="flex items-center gap-2 font-mono-num text-[10px]">
                <span className="w-8 text-[#9e94b4]">{m.label}</span>
                <div className="flex-1 flex gap-[2px]">
                  {Array.from({ length: 14 }).map((_, i) => (
                    <span
                      key={i}
                      className="h-[6px] flex-1 rounded-[1px]"
                      style={{
                        background:
                          i < Math.round((m.val / 100) * 14) ? m.color : 'rgba(242,237,228,0.1)',
                      }}
                    />
                  ))}
                </div>
                <span className="w-8 text-right text-[#f4f0fa]">{m.val}%</span>
              </div>
            ))}
          </div>
          <div className="flex justify-between font-mono-num text-[9.5px] text-[#9e94b4] mt-3 pt-2 border-t border-[#f4f0fa]/10">
            <span>↓ {stats.netDown} MB/s</span>
            <span>↑ {stats.netUp} MB/s</span>
          </div>
        </div>
      </div>
    </div>
  );
}
