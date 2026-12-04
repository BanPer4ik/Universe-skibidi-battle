import React, { useEffect, useRef } from 'react';
import { drawLobbyDiorama, drawPreviewSprite } from '../canvas/renderSprites';
import { subscribeSpritesLoaded } from '../canvas/spriteLoader';
import { CHARACTER_LIST, CHARACTERS, ENEMIES, ENEMY_LIST } from '../data/roster';
import { BattleResult, CharacterId, EnemyId, GamePhase } from '../types/game';
import { UserProfile } from '../utils/userProfile';

interface PreviewCanvasProps {
  kind: 'char' | 'enemy';
  id: CharacterId | EnemyId;
  active?: boolean;
  oldGt4Model?: boolean;
}

export const PreviewCanvas: React.FC<PreviewCanvasProps> = ({ kind, id, active = false, oldGt4Model = false }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    let lastDraw = 0;

    const tick = (now: number) => {
      if (ref.current && now - lastDraw >= 32) {
        lastDraw = now;
        const t = (now - start) / 1000;
        drawPreviewSprite(ref.current, kind, id, t, oldGt4Model);
      }
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    const unsub = subscribeSpritesLoaded(() => {
      if (ref.current) {
        drawPreviewSprite(ref.current, kind, id, 0, oldGt4Model);
      }
    });

    return () => {
      cancelAnimationFrame(raf);
      unsub();
    };
  }, [kind, id, oldGt4Model]);

  return (
    <canvas
      ref={ref}
      width={72}
      height={72}
      className={`w-14 h-14 sm:w-16 sm:h-16 bg-slate-950 border-2 shrink-0 clip-chamfer-sm ${
        active ? 'border-white/75' : 'border-slate-700'
      }`}
    />
  );
};

interface LobbyDioramaCanvasProps {
  articulatedKnees?: boolean;
}

const LobbyDioramaCanvas: React.FC<LobbyDioramaCanvasProps> = ({ articulatedKnees = false }) => {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;

    const updateSize = () => {
      const rect = wrap.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const nextW = Math.round(rect.width * dpr);
      const nextH = Math.round(rect.height * dpr);
      if (canvas.width !== nextW || canvas.height !== nextH) {
        canvas.width = nextW;
        canvas.height = nextH;
      }
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(wrap);

    let raf = 0;
    const start = performance.now();
    let lastDraw = 0;

    const tick = (now: number) => {
      if (canvasRef.current && now - lastDraw >= 32) {
        lastDraw = now;
        const t = (now - start) / 1000;
        drawLobbyDiorama(canvasRef.current, t, articulatedKnees);
      }
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    const unsub = subscribeSpritesLoaded(() => {
      if (canvasRef.current) {
        const t = (performance.now() - start) / 1000;
        drawLobbyDiorama(canvasRef.current, t, articulatedKnees);
      }
    });

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      unsub();
    };
  }, [articulatedKnees]);

  return (
    <div ref={wrapRef} className="w-full h-full">
      <canvas ref={canvasRef} className="block w-full h-full" />
    </div>
  );
};

interface SelectionModalProps {
  phase: GamePhase;
  selectedChar: CharacterId;
  selectedEnemy: EnemyId;
  forceLandscape: boolean;
  lastResult: BattleResult | null;
  coins?: number;
  userProfile?: UserProfile;
  oldGt4Model?: boolean;
  articulatedKnees?: boolean;
  unlockedChars: Record<string, boolean>;
  onSelectCharAndPlay: (charId: CharacterId) => void;
  onSelectEnemy: (enemyId: EnemyId) => void;
  onStartBattle: () => void;
  onToggleLandscape: () => void;
  onUnlockChar: (charId: CharacterId) => void;
  onOpenSecretCode: () => void;
  onOpenSettings?: () => void;
  onOpenPvp?: () => void;
}

export const SelectionModal: React.FC<SelectionModalProps> = ({
  phase,
  selectedChar,
  selectedEnemy,
  forceLandscape,
  coins = 0,
  userProfile,
  oldGt4Model = false,
  articulatedKnees = false,
  unlockedChars,
  onSelectCharAndPlay,
  onSelectEnemy,
  onStartBattle,
  onToggleLandscape,
  onUnlockChar,
  onOpenSecretCode,
  onOpenSettings,
  onOpenPvp,
}) => {
  if (phase === 'PLAYING' || phase === 'VICTORY' || phase === 'DEFEAT') return null;

  const currentHero = CHARACTERS[selectedChar];
  const currentBoss = ENEMIES[selectedEnemy];

  const modalTitle = 'ВЫБОР БОЙЦА';

  return (
    <div className="fixed inset-0 z-40 bg-slate-950/90 bg-tactical-grid backdrop-blur-sm flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 sm:gap-4 p-2 sm:p-4 overflow-y-auto sm:overflow-hidden">
      {/* Left Side: Animated Titan Trio Diorama (Upgrade Titan Cameraman + Upgrade Titan Speaker Man + Upgrade Titan TV Man, equal height) */}
      <div className="relative w-full sm:w-[40%] lg:w-[44%] h-44 sm:h-[88vh] shrink-0 flex items-center justify-center pointer-events-none">
        <LobbyDioramaCanvas articulatedKnees={articulatedKnees} />
      </div>

      {/* Right Side: Character & Boss Selection Menu */}
      <div
        className="relative w-full sm:w-[60%] lg:w-[56%] max-w-2xl sm:ml-auto bg-slate-900/95 border-2 border-teal-400 clip-chamfer p-3 sm:p-4 text-center shadow-[8px_8px_0px_#020617] my-auto max-h-[95vh] overflow-y-auto"
      >
        <div className="pointer-events-none absolute inset-0 bg-scanlines opacity-50" />

        <div className="relative z-10">
          {/* Very top secret button */}
          <div className="flex justify-end -mt-1 -mr-1 mb-1">
            <button
              type="button"
              onClick={onOpenSecretCode}
              className="text-slate-600 hover:text-teal-400 text-xs px-1.5 py-0.5 transition-colors cursor-pointer"
              title="Секрет"
            >
              .
            </button>
          </div>

          {/* Header */}
          <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
            <div className="flex items-center gap-2">
              <h1
                className="font-display text-lg sm:text-2xl font-black text-white tracking-wide uppercase"
                style={{ textShadow: '3px 3px 0px #020617' }}
              >
                {modalTitle}
              </h1>

              {/* Coins Counter Badge */}
              {typeof coins === 'number' && (
                <div
                  className="flex items-center gap-1.5 px-2.5 py-1 bg-amber-950/80 border-2 border-amber-400 clip-chamfer-sm text-amber-300 font-mono-num font-extrabold text-xs sm:text-sm shadow-[2px_2px_0px_#020617]"
                  title="Ваш баланс монет"
                >
                  <span className="text-sm sm:text-base leading-none">🪙</span>
                  <span>{coins}</span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
              {userProfile && (
                <div
                  className="px-2 py-1 bg-slate-950/90 border border-slate-700 clip-chamfer-sm text-[10px] sm:text-xs font-display text-slate-300 flex items-center gap-1"
                  title={userProfile.isTelegram ? `Привязано к Telegram ID: ${userProfile.id}` : `Гостевой ID: ${userProfile.id}`}
                >
                  <span>{userProfile.isTelegram ? '✈️' : '👤'}</span>
                  <span className="max-w-[110px] sm:max-w-[140px] truncate font-bold text-teal-300">
                    {userProfile.displayName}
                  </span>
                </div>
              )}
              {onOpenSettings && (
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="arcade-btn px-2.5 py-1 bg-teal-950/70 hover:bg-teal-900 border-2 border-teal-400 text-teal-200 text-xs font-bold cursor-pointer shrink-0 shadow-[2px_2px_0px_#020617]"
                  title="Открыть настройки игры"
                >
                  ⚙ Настройки
                </button>
              )}
              <button
                type="button"
                onClick={onToggleLandscape}
                className={`arcade-btn px-2.5 py-1 border-2 text-xs font-bold cursor-pointer shrink-0 ${
                  forceLandscape
                    ? 'bg-cyan-400 border-cyan-200 text-slate-950'
                    : 'bg-slate-800 border-slate-600 text-cyan-200 hover:border-cyan-400'
                }`}
              >
                ↔ Гориз.
              </button>
            </div>
          </div>

          {/* Heroes */}
          <div className="text-left mb-1.5">
            <span className="font-display text-xs text-teal-300 tracking-wide">ГЕРОИ</span>
          </div>

          <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-2.5 mb-3 text-left">
            {CHARACTER_LIST.map((char) => {
              const isSelected = selectedChar === char.id;
              const isUnlocked = Boolean(unlockedChars[char.id]);
              const price = char.coinPrice ?? 0;
              const canAfford = coins >= price;
              return (
                <div
                  key={char.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    if (isUnlocked) {
                      onSelectCharAndPlay(char.id);
                    }
                  }}
                  onKeyDown={(e) => {
                    if ((e.key === 'Enter' || e.key === ' ') && isUnlocked) {
                      e.preventDefault();
                      onSelectCharAndPlay(char.id);
                    }
                  }}
                  style={{
                    borderColor: isSelected ? char.accentHex : undefined,
                  }}
                  className={`arcade-card p-2.5 bg-slate-950 border-2 flex flex-col justify-between gap-2 ${
                    isUnlocked ? 'cursor-pointer' : 'opacity-85'
                  } ${
                    isSelected
                      ? 'bg-slate-900'
                      : 'border-slate-700 hover:border-slate-400'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <PreviewCanvas kind="char" id={char.id} active={isSelected} />
                    <div className="min-w-0 flex-1">
                      <div
                        className="font-display text-sm leading-tight truncate flex items-center gap-1.5"
                        style={{ color: char.accentHex }}
                      >
                        <span>{char.name}</span>
                        {!isUnlocked && <span className="text-xs">🔒</span>}
                      </div>
                      <div className="mt-1 text-xs font-mono-num font-bold text-slate-200">
                        {char.maxHp} HP
                        {char.maxShield > 0 && (
                          <span className="text-sky-300"> · {char.maxShield} ЩИТ</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {isUnlocked ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectCharAndPlay(char.id);
                      }}
                      style={{ backgroundColor: char.accentHex }}
                      className="arcade-btn w-full py-1.5 font-display text-xs text-slate-950 tracking-wider uppercase cursor-pointer"
                    >
                      ▶ ИГРАТЬ
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onUnlockChar(char.id);
                      }}
                      disabled={!canAfford}
                      className={`arcade-btn w-full py-1.5 font-display text-xs tracking-wider uppercase flex items-center justify-center gap-1.5 ${
                        canAfford
                          ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer'
                          : 'bg-slate-800 border border-slate-600 text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      <span>🔓 КУПИТЬ</span>
                      <span className="font-mono-num font-black">({price} 🪙)</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Bosses */}
          <div className="text-left mb-1.5">
            <span className="font-display text-xs text-amber-300 tracking-wide">БОССЫ</span>
          </div>

          <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-2.5 mb-3.5 text-left">
            {ENEMY_LIST.map((enemy) => {
              const isSelected = selectedEnemy === enemy.id;
              return (
                <div
                  key={enemy.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onSelectEnemy(enemy.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectEnemy(enemy.id);
                    }
                  }}
                  style={{
                    borderColor: isSelected ? enemy.accentHex : undefined,
                  }}
                  className={`arcade-card cursor-pointer p-2.5 bg-slate-950 border-2 ${
                    isSelected
                      ? 'bg-slate-900'
                      : 'border-slate-700 hover:border-slate-400'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <PreviewCanvas kind="enemy" id={enemy.id} active={isSelected} oldGt4Model={oldGt4Model} />
                    <div className="min-w-0 flex-1">
                      <div
                        className="font-display text-sm leading-tight truncate"
                        style={{ color: enemy.accentHex }}
                      >
                        {enemy.name}
                      </div>
                      <div className="mt-1 text-xs font-mono-num font-bold text-slate-200">
                        {enemy.maxHp} HP
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Matchup & Start Button */}
          <div className="bg-slate-950 border-2 border-slate-700 p-2.5 flex flex-col sm:flex-row items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-bold flex-wrap justify-center">
              <span className="font-display" style={{ color: currentHero.accentHex }}>
                {currentHero.name}
              </span>
              <span className="px-2 py-0.5 bg-rose-600 text-white font-display text-xs -skew-x-12">
                VS
              </span>
              <span className="font-display" style={{ color: currentBoss.accentHex }}>
                {currentBoss.name}
              </span>
            </div>

            <button
              type="button"
              onClick={onStartBattle}
              className="arcade-btn clip-chamfer-sm w-full sm:w-auto px-7 py-2 bg-teal-400 hover:bg-teal-300 border-2 border-teal-200 text-slate-950 font-display text-sm tracking-wider uppercase cursor-pointer"
            >
              ▶ В БОЙ
            </button>
          </div>

          {/* PvP Mode Button at bottom of lobby */}
          <div className="mt-3 pt-2.5 border-t-2 border-slate-800">
            <button
              type="button"
              onClick={onOpenPvp}
              className="arcade-btn w-full py-2.5 px-4 bg-gradient-to-r from-rose-600 via-purple-600 to-rose-600 hover:from-rose-500 hover:via-purple-500 hover:to-rose-500 border-2 border-rose-300 text-white font-display text-xs sm:text-sm tracking-wider uppercase cursor-pointer flex items-center justify-center gap-2.5 shadow-[0_0_15px_rgba(225,29,72,0.35)] clip-chamfer-sm"
            >
              <span className="text-base sm:text-lg">⚔️</span>
              <span className="font-black">ОНЛАЙН ПВП (КОМНАТА НА 2 ИГРОКА)</span>
              <span className="px-1.5 py-0.5 bg-rose-950/80 border border-rose-400 text-[10px] text-rose-200 uppercase font-mono">
                1 VS 1
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
