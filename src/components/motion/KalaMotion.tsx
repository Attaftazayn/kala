import { AnimatePresence, motion, useMotionValue, useSpring } from 'framer-motion';
import { useRef, type ReactNode } from 'react';

/**
 * Custom Kala brand mark — minimal sundial / split-horizon emblem.
 */
export function KalaMark({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.45" />
      <path d="M4.5 13.5h15" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path
        d="M7.5 13.5a4.5 4.5 0 0 1 9 0"
        fill="rgb(var(--accent-rgb))"
      />
      <circle cx="12" cy="6.2" r="1.15" fill="currentColor" fillOpacity="0.7" />
    </svg>
  );
}

/**
 * Machined micro speaker-grille perforations for the notch bezel.
 */
export function SpeakerGrille({ count = 7, className = '' }: { count?: number; className?: string }) {
  return (
    <div className={`flex items-center gap-[3px] ${className}`} aria-hidden="true">
      {Array.from({ length: count }).map((_, i) => (
        <span
          key={i}
          className="w-[2px] h-[2px] rounded-full bg-[#f4f0fa]/25"
        />
      ))}
    </div>
  );
}

/**
 * Tactile vinyl record disc with concentric grooves and mechanical tonearm.
 */
export function SpinningVinyl({
  playing,
  size = 28,
  colorA,
  colorB,
  showArm = false,
}: {
  playing: boolean;
  size?: number;
  colorA: string;
  colorB: string;
  showArm?: boolean;
}) {
  return (
    <div className="relative shrink-0" style={{ width: size + (showArm ? 10 : 0), height: size }}>
      <div
        className={`relative rounded-full overflow-hidden border border-[#f4f0fa]/25 shadow-md ${
          playing ? 'kala-vinyl-spin' : ''
        }`}
        style={{
          width: size,
          height: size,
          background:
            'radial-gradient(circle, #181715 0%, #262320 26%, #121110 38%, #24211e 52%, #11100f 68%, #292522 86%, #141311 100%)',
        }}
      >
        {/* Specular vinyl sheen wedge */}
        <div
          className="absolute inset-0 opacity-35"
          style={{
            background:
              'conic-gradient(from 35deg, transparent 0deg, rgba(242,237,228,0.45) 28deg, transparent 62deg, transparent 180deg, rgba(242,237,228,0.3) 210deg, transparent 245deg)',
          }}
        />
        {/* Center label */}
        <div
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-black/40 flex items-center justify-center"
          style={{
            width: Math.max(9, size * 0.36),
            height: Math.max(9, size * 0.36),
            background: `linear-gradient(135deg, ${colorA}, ${colorB})`,
          }}
        >
          <span className="w-[3px] h-[3px] rounded-full bg-[#121110]" />
        </div>
      </div>

      {/* Mechanical pivoting tonearm */}
      {showArm && (
        <motion.svg
          width="18"
          height={size}
          viewBox="0 0 18 64"
          className="absolute top-0 right-0 pointer-events-none origin-[13px_8px]"
          animate={{ rotate: playing ? 16 : -6 }}
          transition={{ type: 'spring', stiffness: 180, damping: 18 }}
        >
          <circle cx="13" cy="8" r="3.5" fill="#221a33" stroke="#f4f0fa" strokeOpacity="0.45" strokeWidth="1" />
          <path d="M13 8 L10 38 L5 49" stroke="#cfc4e3" strokeWidth="1.8" strokeLinecap="round" fill="none" />
          <rect x="2.5" y="47.5" width="5" height="6" rx="1" transform="rotate(24 5 50.5)" fill="rgb(var(--accent-rgb))" />
        </motion.svg>
      )}
    </div>
  );
}

/**
 * Dual miniature cassette deck reels for "Tape" notch mode.
 */
export function TapeReel({ spinning, size = 14 }: { spinning: boolean; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      className={spinning ? 'kala-vinyl-spin' : ''}
      style={{ animationDuration: '2.8s' }}
    >
      <circle cx="10" cy="10" r="8.2" fill="#0d0c0b" stroke="#f4f0fa" strokeOpacity="0.35" strokeWidth="1.2" />
      <circle cx="10" cy="10" r="2.6" fill="rgb(var(--accent-rgb))" />
      {[0, 120, 240].map((deg) => (
        <rect
          key={deg}
          x="9.1"
          y="3.1"
          width="1.8"
          height="3.4"
          rx="0.6"
          fill="#f4f0fa"
          fillOpacity="0.7"
          transform={`rotate(${deg} 10 10)`}
        />
      ))}
    </svg>
  );
}

/**
 * Hardware VU-meter bar ladder with warm bone -> brass -> vermilion styling.
 */
export function AnalogVuMeter({
  playing,
  bars = 5,
  height = 14,
}: {
  playing: boolean;
  bars?: number;
  height?: number;
}) {
  const delays = [0, 0.18, 0.32, 0.12, 0.27, 0.4, 0.08];
  const colors = ['#f4f0fa', '#f4f0fa', '#cbb2ff', 'rgb(var(--accent-rgb))', 'rgb(var(--accent-rgb))', '#cbb2ff', '#f4f0fa'];

  return (
    <div className="flex items-end gap-[2px]" style={{ height }} aria-hidden="true">
      {Array.from({ length: bars }).map((_, i) => (
        <span
          key={i}
          className={`w-[2.5px] h-full rounded-[1px] ${playing ? 'kala-vu-bar' : 'scale-y-[0.22] opacity-55'}`}
          style={{
            background: colors[i % colors.length],
            animationDelay: `${delays[i % delays.length]}s`,
          }}
        />
      ))}
    </div>
  );
}

/**
 * Split-flap / slot-roll digit ticker for clocks, countdowns, and numbers.
 */
export function MechanicalDigits({ text, className = '' }: { text: string; className?: string }) {
  return (
    <span className={`inline-flex items-baseline overflow-hidden ${className}`}>
      {text.split('').map((ch, idx) => (
        <span key={idx} className="relative inline-block overflow-hidden">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={`${idx}-${ch}`}
              initial={{ y: '68%', opacity: 0 }}
              animate={{ y: '0%', opacity: 1 }}
              exit={{ y: '-68%', opacity: 0 }}
              transition={{ type: 'spring', stiffness: 460, damping: 32 }}
              className="inline-block"
            >
              {ch}
            </motion.span>
          </AnimatePresence>
        </span>
      ))}
    </span>
  );
}

/**
 * Pointer-tracking magnetic detent button for tactile primary controls.
 */
export function MagneticPill({
  children,
  className = '',
  onClick,
  title,
  strength = 0.22,
}: {
  children: ReactNode;
  className?: string;
  onClick?: () => void;
  title?: string;
  strength?: number;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const x = useSpring(mx, { stiffness: 320, damping: 20 });
  const y = useSpring(my, { stiffness: 320, damping: 20 });

  const handleMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    mx.set((e.clientX - (rect.left + rect.width / 2)) * strength);
    my.set((e.clientY - (rect.top + rect.height / 2)) * strength);
  };

  const reset = () => {
    mx.set(0);
    my.set(0);
  };

  return (
    <motion.button
      ref={ref}
      style={{ x, y }}
      onMouseMove={handleMove}
      onMouseLeave={reset}
      whileTap={{ scale: 0.94 }}
      onClick={onClick}
      title={title}
      className={className}
    >
      {children}
    </motion.button>
  );
}

/**
 * Shutter / aperture wipe reveal for module switches inside Kala.
 */
export function ApertureStage({ id, children }: { id: string; children: ReactNode }) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={id}
        initial={{ opacity: 0, y: 10, clipPath: 'inset(0 0 18% 0)' }}
        animate={{ opacity: 1, y: 0, clipPath: 'inset(0 0 0% 0)' }}
        exit={{ opacity: 0, y: -6, clipPath: 'inset(12% 0 0 0)' }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}
