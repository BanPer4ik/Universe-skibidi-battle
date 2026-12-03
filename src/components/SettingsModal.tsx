import React from 'react';

interface SettingsModalProps {
  isOpen: boolean;
  muted: boolean;
  articulatedKnees: boolean;
  oldGt4Model: boolean;
  onClose: () => void;
  onToggleMute: () => void;
  onToggleArticulatedKnees: () => void;
  onToggleOldGt4Model: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  muted,
  articulatedKnees,
  oldGt4Model,
  onClose,
  onToggleMute,
  onToggleArticulatedKnees,
  onToggleOldGt4Model,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 bg-tactical-grid backdrop-blur-sm flex items-center justify-center p-4">
      <div className="relative max-w-md w-full bg-slate-900 border-2 border-teal-400 clip-chamfer p-5 shadow-[8px_8px_0px_#020617] text-left">
        <div className="pointer-events-none absolute inset-0 bg-scanlines opacity-50" />

        <div className="relative z-10">
          <div className="flex justify-between items-center mb-4">
            <h2 className="font-display text-lg font-black text-white uppercase tracking-wide">
              НАСТРОЙКИ
            </h2>
            <button
              type="button"
              onClick={onClose}
              className="arcade-btn px-2.5 py-1 bg-slate-800 border border-slate-600 text-slate-300 font-display text-xs cursor-pointer hover:border-teal-400"
            >
              ✕
            </button>
          </div>

          <div className="space-y-3 mb-5">
            {/* Sound Toggle */}
            <div className="flex items-center justify-between bg-slate-950 border-2 border-slate-800 p-3">
              <div>
                <div className="font-display text-xs text-white">ЗВУКОВЫЕ ЭФФЕКТЫ</div>
                <div className="text-[11px] text-slate-400">Включить или выключить звук</div>
              </div>
              <button
                type="button"
                onClick={onToggleMute}
                className={`arcade-btn px-4 py-1.5 border-2 font-display text-xs cursor-pointer ${
                  muted
                    ? 'bg-rose-500/20 border-rose-500 text-rose-300'
                    : 'bg-teal-400 border-teal-200 text-slate-950 font-bold'
                }`}
              >
                {muted ? 'ВЫКЛ' : 'ВКЛ'}
              </button>
            </div>

            {/* Articulated Knees Toggle */}
            <div className="flex items-center justify-between bg-slate-950 border-2 border-slate-800 p-3">
              <div>
                <div className="font-display text-xs text-white">КОЛЕНИ ПЕРСОНАЖЕЙ</div>
                <div className="text-[11px] text-slate-400">Разделение ног в коленях и анимация ходьбы</div>
              </div>
              <button
                type="button"
                onClick={onToggleArticulatedKnees}
                className={`arcade-btn px-4 py-1.5 border-2 font-display text-xs cursor-pointer ${
                  articulatedKnees
                    ? 'bg-teal-400 border-teal-200 text-slate-950 font-bold'
                    : 'bg-slate-800 border-slate-600 text-slate-400'
                }`}
              >
                {articulatedKnees ? 'ВКЛ' : 'ВЫКЛ'}
              </button>
            </div>

            {/* Old G-T 4.0 Model Toggle */}
            <div className="flex items-center justify-between bg-slate-950 border-2 border-slate-800 p-3">
              <div>
                <div className="font-display text-xs text-white">СТАРАЯ МОДЕЛЬ G-T4.0</div>
                <div className="text-[11px] text-slate-400">Включить классическую модель босса вместо ремодели</div>
              </div>
              <button
                type="button"
                onClick={onToggleOldGt4Model}
                className={`arcade-btn px-4 py-1.5 border-2 font-display text-xs cursor-pointer ${
                  oldGt4Model
                    ? 'bg-amber-400 border-amber-200 text-slate-950 font-bold'
                    : 'bg-slate-800 border-slate-600 text-slate-400'
                }`}
              >
                {oldGt4Model ? 'ВКЛ' : 'ВЫКЛ'}
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="arcade-btn w-full py-2.5 bg-teal-400 hover:bg-teal-300 border-2 border-teal-200 text-slate-950 font-display text-xs tracking-wider uppercase cursor-pointer"
          >
            ГОТОВО
          </button>
        </div>
      </div>
    </div>
  );
};
