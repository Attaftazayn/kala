import { useState } from 'react';
import { useKalaStore } from '../../core/store';
import type { WidgetSlotId } from '../../core/types';
import { MiniWidgetCard, WIDGET_SLOTS } from '../widgets/MiniWidgets';

export function WidgetsView() {
  const settings = useKalaStore((s) => s.settings);
  const updateSettings = useKalaStore((s) => s.updateSettings);
  const [slot, setSlot] = useState<'left' | 'right'>('left');

  const assign = (id: WidgetSlotId) => {
    if (slot === 'left') updateSettings({ widgetLeft: id });
    else updateSettings({ widgetRight: id });
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12px] text-[#9e94b4]">
          Click a card to assign it to the compact notch
        </span>
        <div className="flex gap-1 bg-white/[0.05] p-0.5 rounded-full">
          {(['left', 'right'] as const).map((s) => (
            <button
              key={s}
              onClick={() => setSlot(s)}
              className={`px-3 py-0.5 rounded-full text-[11px] font-medium cursor-pointer transition ${
                slot === s ? 'kala-accent-pill' : 'text-[#9e94b4] hover:text-white'
              }`}
            >
              {s === 'left' ? 'Left slot (L)' : 'Right slot (R)'}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {WIDGET_SLOTS.map((w) => {
          const isL = settings.widgetLeft === w.id;
          const isR = settings.widgetRight === w.id;
          return (
            <button
              key={w.id}
              onClick={() => assign(w.id)}
              className="relative h-[78px] text-left cursor-pointer group rounded-xl focus:outline-none"
            >
              <div
                className={`h-full rounded-xl transition ${
                  isL || isR
                    ? 'ring-1 ring-[rgb(var(--accent-rgb))]'
                    : 'hover:ring-1 hover:ring-white/25'
                }`}
              >
                <MiniWidgetCard id={w.id} compact />
              </div>
              {(isL || isR) && (
                <span className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full kala-accent-pill font-mono-num text-[9px] flex items-center justify-center ring-2 ring-[#120d1d] z-10">
                  {isL ? 'L' : 'R'}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
