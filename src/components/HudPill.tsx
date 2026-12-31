import { AnimatePresence, motion } from 'framer-motion';
import { BatteryCharging, Info, Keyboard, Mic, MicOff, Sun, Volume2, VolumeX } from 'lucide-react';
import { useEffect } from 'react';
import { useKalaStore } from '../core/store';

/**
 * Fallback inline HUD pill — ONLY shown when the main notch is expanded,
 * because when idle/compact, HUD toasts morph directly OUT OF THE TOP NOTCH!
 */
export function HudPill() {
  const hud = useKalaStore((s) => s.hudToast);
  const notchState = useKalaStore((s) => s.notchState);
  const clearHud = useKalaStore((s) => s.clearHud);

  useEffect(() => {
    if (!hud) return;
    const t = window.setTimeout(clearHud, 1600);
    return () => window.clearTimeout(t);
  }, [hud, clearHud]);

  const showFallback = Boolean(hud) && notchState === 'expanded';

  const hudColor = !hud
    ? 'rgb(var(--accent-rgb))'
    : hud.kind === 'volume'
      ? '#3b82f6'
      : hud.kind === 'brightness' || hud.kind === 'caps'
        ? '#f59e0b'
        : hud.kind === 'mic'
          ? hud.label.includes('Muted') || hud.label.includes('Dibisukan')
            ? '#ef4444'
            : '#10b981'
          : hud.kind === 'battery'
            ? '#10b981'
            : 'rgb(var(--accent-rgb))';

  const icon = (() => {
    if (!hud) return null;
    if (hud.kind === 'volume') return hud.value === 0 ? <VolumeX size={14} style={{ color: hudColor }} /> : <Volume2 size={14} style={{ color: hudColor }} />;
    if (hud.kind === 'brightness') return <Sun size={14} style={{ color: hudColor }} />;
    if (hud.kind === 'mic') return hud.label.includes('Muted') || hud.label.includes('Dibisukan') ? <MicOff size={14} style={{ color: hudColor }} /> : <Mic size={14} style={{ color: hudColor }} />;
    if (hud.kind === 'caps') return <Keyboard size={14} style={{ color: hudColor }} />;
    if (hud.kind === 'battery') return <BatteryCharging size={14} style={{ color: hudColor }} />;
    return <Info size={14} style={{ color: hudColor }} />;
  })();

  return (
    <AnimatePresence>
      {showFallback && hud && (
        <motion.div
          key={hud.at}
          initial={{ opacity: 0, y: 12, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 8, scale: 0.95 }}
          transition={{ type: 'spring', stiffness: 420, damping: 30 }}
          className="fixed bottom-16 left-1/2 -translate-x-1/2 z-50 kala-notch-shell kala-notch-adaptive rounded-full px-4 py-2 flex items-center gap-2.5 min-w-[210px] max-w-[340px]"
        >
          <span className="shrink-0">{icon}</span>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2.5">
              <span className="text-[11.5px] font-medium text-[#f4f0fa] truncate">{hud.label}</span>
              {typeof hud.value === 'number' && (
                <span className="font-mono-num text-[10.5px] font-semibold" style={{ color: hudColor }}>
                  {hud.value}%
                </span>
              )}
            </div>
            {typeof hud.value === 'number' && (
              <div className="h-[4px] w-full rounded-full bg-white/16 mt-1 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-150"
                  style={{ width: `${hud.value}%`, background: hudColor }}
                />
              </div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
