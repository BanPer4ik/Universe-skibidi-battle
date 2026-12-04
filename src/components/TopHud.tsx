import React from 'react';
import { HudSnapshot } from '../types/game';

interface TopHudProps {
  hud: HudSnapshot;
  coins?: number;
  muted: boolean;
  forceLandscape: boolean;
  onOpenMenu: () => void;
  onOpenSettings?: () => void;
  onToggleLandscape: () => void;
  onToggleMute: () => void;
}

export const TopHud: React.FC<TopHudProps> = ({
  hud,
  coins,
  muted,
  forceLandscape,
  onOpenMenu,
  onOpenSettings,
  onToggleLandscape,
  onToggleMute,
}) => {
  if (hud.cutsceneActive) return null;

  const playerPct = Math.max(0, Math.min(100, (hud.playerHp / hud.playerMaxHp) * 100));
  const shieldPct =
    hud.playerMaxShield > 0
      ? Math.max(0, Math.min(100, (hud.playerShield / hud.playerMaxShield) * 100))
      : 0;
  const bossPct = Math.max(0, Math.min(100, (hud.bossHp / hud.bossMaxHp) * 100));

  // In horizontal mode on mobile or when forceLandscape is enabled, the vertical height
  // is strictly constrained (~360-400px). We lock TopHud to an ultra-compact size so it never expands.
  const isCompact = forceLandscape;

  return (
    <div
      className={`top-hud-root pointer-events-none fixed top-0 left-0 right-0 z-10 flex flex-row items-center justify-between bg-gradient-to-b from-slate-950/90 via-slate-950/30 to-transparent ${
        isCompact
          ? 'px-2 py-0.5 gap-1'
          : 'px-1.5 py-1 sm:px-3 sm:py-1.5 gap-1 sm:gap-2.5'
      }`}
    >
      {/* Player HP & Shield */}
      <div
        className={`top-hud-card flex-1 min-w-0 bg-slate-950/90 border border-teal-400/80 clip-chamfer-sm shadow-[2px_2px_0px_#020617] ${
          isCompact
            ? 'max-w-[120px] p-1'
            : 'max-w-[125px] md:max-w-[240px] p-1 md:p-1.5 sm:border-2'
        }`}
      >
        <div className="flex justify-between items-center mb-0.5 gap-1">
          <span
            className={`top-hud-name font-display text-teal-300 truncate leading-none ${
              isCompact ? 'text-[8px]' : 'text-[8.5px] md:text-xs'
            }`}
          >
            {hud.playerName}
          </span>
          <span
            className={`top-hud-hp font-mono-num font-extrabold text-white shrink-0 leading-none ${
              isCompact ? 'text-[8px]' : 'text-[8.5px] md:text-xs'
            }`}
          >
            {hud.playerHp}/{hud.playerMaxHp}
          </span>
        </div>
        <div
          className={`top-hud-bar-wrap w-full bg-slate-900 border border-slate-700/80 p-[1px] ${
            isCompact ? 'h-1.5' : 'h-1.5 md:h-2.5'
          }`}
        >
          <div
            className="h-full bg-gradient-to-r from-teal-500 to-cyan-300 transition-all duration-150"
            style={{ width: `${playerPct}%` }}
          />
        </div>

        {hud.playerMaxShield > 0 && (
          <div className="mt-0.5">
            <div className="flex justify-between items-center text-[7.5px] md:text-[9px] font-bold text-sky-300 leading-none mb-0.5">
              <span>ЩИТ</span>
              <span className="font-mono-num">
                {hud.playerShield}/{hud.playerMaxShield}
              </span>
            </div>
            <div className="w-full h-1 bg-slate-900 border border-sky-500/50">
              <div
                className="h-full bg-sky-400 transition-all duration-100"
                style={{ width: `${shieldPct}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Center Controls - locked compact */}
      <div className="pointer-events-auto flex items-center gap-0.5 sm:gap-1 shrink-0">
        <button
          type="button"
          onClick={onOpenMenu}
          className={`top-hud-btn arcade-btn bg-slate-900 hover:bg-slate-800 border border-slate-500 text-slate-100 font-display cursor-pointer whitespace-nowrap ${
            isCompact
              ? 'px-1.5 py-0.5 text-[8.5px]'
              : 'px-1.5 py-0.5 md:px-2 md:py-1 text-[8.5px] md:text-xs'
          }`}
          title="Вернуться в главное меню"
        >
          ✕<span className={isCompact ? 'hidden' : 'hidden md:inline ml-0.5'}>МЕНЮ</span>
        </button>

        <button
          type="button"
          onClick={onToggleLandscape}
          className={`top-hud-btn arcade-btn border font-display cursor-pointer whitespace-nowrap ${
            forceLandscape
              ? 'bg-cyan-400 border-cyan-200 text-slate-950 font-bold'
              : 'bg-slate-900 hover:bg-slate-800 border-cyan-500/70 text-cyan-200'
          } ${
            isCompact
              ? 'px-1.5 py-0.5 text-[8.5px]'
              : 'px-1.5 py-0.5 md:px-2 md:py-1 text-[8.5px] md:text-xs'
          }`}
          title="Горизонтальный режим"
        >
          ↔<span className={isCompact ? 'hidden' : 'hidden md:inline ml-0.5'}>ГОРИЗ.</span>
        </button>

        <button
          type="button"
          onClick={onToggleMute}
          className={`top-hud-btn arcade-btn bg-slate-900 hover:bg-slate-800 border border-slate-500 text-slate-100 font-bold cursor-pointer whitespace-nowrap ${
            isCompact
              ? 'px-1.5 py-0.5 text-[8.5px]'
              : 'px-1.5 py-0.5 md:px-2 md:py-1 text-[8.5px] md:text-xs'
          }`}
          title={muted ? 'Включить звук' : 'Выключить звук'}
          aria-label={muted ? 'Включить звук' : 'Выключить звук'}
        >
          {muted ? '🔇' : '🔊'}
        </button>

        {onOpenSettings && (
          <button
            type="button"
            onClick={onOpenSettings}
            className={`top-hud-btn arcade-btn bg-slate-900 hover:bg-slate-800 border border-teal-500 text-teal-300 font-display cursor-pointer whitespace-nowrap ${
              isCompact
                ? 'px-1.5 py-0.5 text-[8.5px]'
                : 'px-1.5 py-0.5 md:px-2 md:py-1 text-[8.5px] md:text-xs'
            }`}
            title="Настройки игры"
          >
            ⚙<span className={isCompact ? 'hidden' : 'hidden md:inline ml-0.5'}>ОПЦИИ</span>
          </button>
        )}

        {typeof coins === 'number' && (
          <div
            className={`flex items-center gap-1 bg-amber-950/80 border border-amber-400 text-amber-300 font-mono-num font-bold px-1.5 py-0.5 clip-chamfer-sm shadow-[1px_1px_0px_#020617] ${
              isCompact ? 'text-[8.5px]' : 'text-[8.5px] md:text-xs'
            }`}
            title="Ваши монеты"
          >
            <span className="text-[11px] leading-none">🪙</span>
            <span>{coins}</span>
          </div>
        )}
      </div>

      {/* Boss HP */}
      <div
        className={`top-hud-card flex-1 min-w-0 bg-slate-950/90 border border-amber-400/80 clip-chamfer-sm shadow-[2px_2px_0px_#020617] ${
          isCompact
            ? 'max-w-[120px] p-1'
            : 'max-w-[125px] md:max-w-[240px] p-1 md:p-1.5 sm:border-2'
        }`}
      >
        <div className="flex justify-between items-center mb-0.5 gap-1">
          <span
            className={`top-hud-name font-display text-amber-300 truncate leading-none ${
              isCompact ? 'text-[8px]' : 'text-[8.5px] md:text-xs'
            }`}
          >
            {hud.bossName}
          </span>
          <span
            className={`top-hud-hp font-mono-num font-extrabold text-white shrink-0 leading-none ${
              isCompact ? 'text-[8px]' : 'text-[8.5px] md:text-xs'
            }`}
          >
            {hud.bossHp}/{hud.bossMaxHp}
          </span>
        </div>
        <div
          className={`top-hud-bar-wrap w-full bg-slate-900 border border-slate-700/80 p-[1px] ${
            isCompact ? 'h-1.5' : 'h-1.5 md:h-2.5'
          }`}
        >
          <div
            className="h-full bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-300 transition-all duration-150"
            style={{ width: `${bossPct}%` }}
          />
        </div>
      </div>
    </div>
  );
};
