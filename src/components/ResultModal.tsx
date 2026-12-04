import React from 'react';
import { CHARACTERS, ENEMIES } from '../data/roster';
import { BattleResult, CharacterId, EnemyId, GamePhase } from '../types/game';

interface ResultModalProps {
  phase: GamePhase;
  selectedChar: CharacterId;
  selectedEnemy: EnemyId;
  lastResult: BattleResult | null;
  coins?: number;
  onRestart: () => void;
  onGoToMenu: () => void;
}

export const ResultModal: React.FC<ResultModalProps> = ({
  phase,
  selectedChar,
  selectedEnemy,
  lastResult,
  coins,
  onRestart,
  onGoToMenu,
}) => {
  if (phase !== 'VICTORY' && phase !== 'DEFEAT') return null;

  const isVictory = phase === 'VICTORY';
  const currentHero = CHARACTERS[selectedChar];
  const isPvp = Boolean(lastResult?.pvpOpponentName);
  const oppCharId = lastResult?.pvpOpponentCharId || 'videotaper';
  const oppHeroName = CHARACTERS[oppCharId]?.name || 'Боец';
  const opponentLabel = isPvp
    ? `${lastResult?.pvpOpponentName} (${oppHeroName})`
    : (ENEMIES[lastResult?.enemyId ?? selectedEnemy]?.name || 'Босс');

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/90 bg-tactical-grid backdrop-blur-sm flex items-center justify-center p-4">
      <div
        className={`relative max-w-md w-full bg-slate-900 border-2 clip-chamfer p-6 text-center shadow-[8px_8px_0px_#020617] ${
          isVictory ? 'border-emerald-400' : 'border-rose-500'
        }`}
      >
        <div className="pointer-events-none absolute inset-0 bg-scanlines opacity-50" />

        <div className="relative z-10">
          <h1
            className={`font-display text-2xl sm:text-3xl font-black uppercase tracking-wider mb-2 ${
              isVictory ? 'text-emerald-400' : 'text-rose-500'
            }`}
            style={{ textShadow: '3px 3px 0px #020617' }}
          >
            {isVictory ? 'ПОБЕДА!' : 'ПОРАЖЕНИЕ'}
          </h1>

          <div className="text-xs font-display text-slate-400 mb-4">
            {currentHero.name} VS {opponentLabel}
          </div>

          {isVictory && typeof coins === 'number' && (
            <div className="bg-amber-950/60 border-2 border-amber-400 p-2.5 mb-4 flex items-center justify-between clip-chamfer-sm shadow-[2px_2px_0px_#020617]">
              <div className="flex items-center gap-2.5">
                <span className="text-2xl leading-none animate-bounce">🪙</span>
                <div className="text-left">
                  <div className="text-[11px] font-display font-black text-amber-300 uppercase tracking-wide">
                    НАГРАДА ЗА ПОБЕДУ
                  </div>
                  <div className="text-[10px] text-amber-200/80">Побеждён {opponentLabel}</div>
                </div>
              </div>
              <div className="text-right">
                <div className="font-mono-num font-black text-amber-300 text-lg leading-none">
                  +{lastResult?.enemyId && ENEMIES[lastResult.enemyId] ? ENEMIES[lastResult.enemyId].coinReward : 150} 🪙
                </div>
                <div className="text-[10px] font-display text-slate-300 mt-0.5">Баланс: {coins}</div>
              </div>
            </div>
          )}

          {lastResult && (
            <div className="bg-slate-950 border-2 border-slate-800 p-3 mb-5 grid grid-cols-2 gap-3 text-center">
              <div>
                <div className="text-[10px] font-display text-slate-400">УРОН</div>
                <div className="text-base font-mono-num font-bold text-teal-300">
                  {lastResult.damageDealt}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-display text-slate-400">ВРЕМЯ БОЯ</div>
                <div className="text-base font-mono-num font-bold text-amber-300">
                  {lastResult.elapsedSeconds.toFixed(1)}с
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={onRestart}
              className="arcade-btn flex-1 py-3 bg-teal-400 hover:bg-teal-300 border-2 border-teal-200 text-slate-950 font-display text-xs tracking-wider uppercase cursor-pointer font-bold"
            >
              {isPvp ? '⚔️ В КОМНАТУ PVP' : '▶ ЕЩЁ РАЗ'}
            </button>
            <button
              type="button"
              onClick={onGoToMenu}
              className="arcade-btn flex-1 py-3 bg-slate-800 hover:bg-slate-700 border-2 border-slate-600 text-slate-200 font-display text-xs tracking-wider uppercase cursor-pointer font-bold"
            >
              МЕНЮ
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
