import React, { useRef, useState } from 'react';
import { CHARACTERS } from '../data/roster';
import { CharacterId, HudSnapshot } from '../types/game';

interface BottomHudProps {
  charId: CharacterId;
  hud: HudSnapshot;
  forceLandscape: boolean;
  onJoystickMove: (x: number, y: number) => void;
  onTriggerSkill: (slot: number) => void;
}

export const BottomHud: React.FC<BottomHudProps> = ({
  charId,
  hud,
  forceLandscape,
  onJoystickMove,
  onTriggerSkill,
}) => {
  const zoneRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });

  if (hud.cutsceneActive) return null;

  const hero = CHARACTERS[charId];
  const skills = hud.activeSkills ?? hero.skills;
  const isSevenSkills = skills.length >= 7;
  const isSixSkills = skills.length >= 6;
  const isBattleMode = Boolean(hud.titanBattleMode);
  const tvmanMode = charId === 'tvman' ? hud.tvmanScreenMode ?? 'red' : null;
  const tvmanModeMeta =
    tvmanMode === 'red'
      ? { label: '🟥 Экран: Красный', cls: 'bg-red-500/20 border-red-400/70 text-red-200' }
      : tvmanMode === 'orange'
        ? { label: '🟧 Экран: Оранжевый', cls: 'bg-orange-500/20 border-orange-400/70 text-orange-200' }
        : tvmanMode === 'white'
          ? { label: '⬜ Экран: Белый', cls: 'bg-slate-200/20 border-slate-300/70 text-slate-100' }
          : null;

  const updateJoystick = (clientX: number, clientY: number) => {
    const zone = zoneRef.current;
    if (!zone) return;
    const rect = zone.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;

    let dx = clientX - cx;
    let dy = clientY - cy;

    if (forceLandscape) {
      const rotX = dy;
      const rotY = -dx;
      dx = rotX;
      dy = rotY;
    }

    const maxR = Math.max(18, rect.width * 0.36);
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }

    setKnobOffset({ x: dx, y: dy });
    onJoystickMove(dx / maxR, dy / maxR);
  };

  const resetJoystick = () => {
    pointerIdRef.current = null;
    setKnobOffset({ x: 0, y: 0 });
    onJoystickMove(0, 0);
  };

  return (
    <div className="bottom-hud-root pointer-events-none fixed bottom-0 left-0 right-0 z-10 p-1.5 sm:p-2.5 flex justify-between items-end">
      {/* Compact Touch Joystick */}
      <div className="pointer-events-auto flex flex-col items-start">
        <div
          ref={zoneRef}
          onPointerDown={(e) => {
            e.stopPropagation();
            pointerIdRef.current = e.pointerId;
            e.currentTarget.setPointerCapture(e.pointerId);
            updateJoystick(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (pointerIdRef.current !== e.pointerId) return;
            e.stopPropagation();
            updateJoystick(e.clientX, e.clientY);
          }}
          onPointerUp={(e) => {
            if (pointerIdRef.current !== e.pointerId) return;
            e.stopPropagation();
            resetJoystick();
          }}
          onPointerCancel={resetJoystick}
          style={{ touchAction: 'none' }}
          className="relative w-[74px] h-[74px] sm:w-[84px] sm:h-[84px] bg-slate-950/75 border-2 border-slate-500/80 clip-chamfer-sm flex items-center justify-center opacity-85 hover:opacity-100"
        >
          <div
            className="w-7 h-7 sm:w-8 sm:h-8 bg-teal-400 border-2 border-white shadow-[0_0_8px_rgba(30,242,200,0.65)] pointer-events-none"
            style={{
              transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
            }}
          />
        </div>
      </div>

      {/* Sharp Chamfered Ability Buttons */}
      <div className="pointer-events-auto flex flex-col items-end gap-1 max-w-[78%]">
        {isBattleMode && (
          <div className="px-2 py-0.5 bg-amber-500/20 border border-amber-400/70 text-[10px] font-display font-bold text-amber-300 tracking-wide uppercase">
            🔨 Боевой режим (-35% урона)
          </div>
        )}
        {tvmanModeMeta && (
          <div className="flex flex-wrap justify-end gap-1">
            {hud.tvmanSwordLost && (
              <div className="px-2 py-0.5 bg-purple-950/80 border border-purple-400/70 text-[10px] font-display font-bold text-purple-200 tracking-wide uppercase">
                ✊ Без меча
              </div>
            )}
            <div className={`px-2 py-0.5 border text-[10px] font-display font-bold tracking-wide uppercase ${tvmanModeMeta.cls}`}>
              {tvmanModeMeta.label}
            </div>
          </div>
        )}
        {charId === 'speakerman' && (hud.speakermanCoreLaserActive || hud.speakermanJetpackActive) && (
          <div className="flex flex-wrap justify-end gap-1">
            {hud.speakermanCoreLaserActive && (
              <div className="px-2 py-0.5 bg-red-500/25 border border-red-400/80 text-[10px] font-display font-bold text-red-200 tracking-wide uppercase">
                🔴 Ядро активно (нажмите для выкл)
              </div>
            )}
            {hud.speakermanJetpackActive && (
              <div className="px-2 py-0.5 bg-orange-500/20 border border-orange-400/75 text-[10px] font-display font-bold text-orange-200 tracking-wide uppercase">
                🚀 Джетпак: только Бластеры и Ядро
              </div>
            )}
          </div>
        )}
        <div className="flex flex-wrap justify-end gap-1 sm:gap-1.5">
          {skills.map((skill, idx) => {
            const cd = hud.cooldowns[idx] ?? 0;
            const maxCd = hud.maxCooldowns[idx] || 1;
            const isInfinite = !Number.isFinite(cd);
            const isSpeakerCoreToggleOn = charId === 'speakerman' && idx === 2 && Boolean(hud.speakermanCoreLaserActive);
            const isJetpackRestricted =
              charId === 'speakerman' && Boolean(hud.speakermanJetpackActive) && idx !== 2 && idx !== 4;
            const onCooldown = isInfinite || (cd > 0.05 && !isSpeakerCoreToggleOn);
            const isDisabled = onCooldown || isJetpackRestricted;
            const pct = isInfinite
              ? 100
              : onCooldown
                ? Math.min(100, (cd / (Number.isFinite(maxCd) ? maxCd : 1)) * 100)
                : 0;

            return (
              <button
                key={skill.id}
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onTriggerSkill(skill.slot);
                }}
                disabled={isDisabled}
                title={`${skill.name} (${skill.keyHint})`}
                className={`skill-btn clip-chamfer-sm relative overflow-hidden ${
                  isSevenSkills
                    ? 'w-[44px] h-[46px] sm:w-[56px] sm:h-[58px]'
                    : isSixSkills
                      ? 'w-[48px] h-[48px] sm:w-[60px] sm:h-[60px]'
                      : 'w-[56px] h-[56px] sm:w-[64px] sm:h-[64px]'
                } bg-slate-950/95 border-2 flex flex-col items-center justify-center cursor-pointer select-none ${
                  isSpeakerCoreToggleOn
                    ? 'border-red-400 bg-red-950/80 ring-2 ring-red-400/50 animate-pulse'
                    : isDisabled
                      ? 'border-slate-700 opacity-60 cursor-not-allowed'
                      : isBattleMode
                        ? 'border-amber-400 hover:border-amber-200'
                        : charId === 'tvman'
                          ? 'border-purple-400 hover:border-purple-200'
                          : charId === 'speakerman'
                            ? 'border-red-500 hover:border-red-300'
                            : 'border-teal-400 hover:border-teal-200'
                }`}
              >
                {onCooldown && (
                  <div
                    className="absolute bottom-0 left-0 right-0 bg-slate-900/85 pointer-events-none"
                    style={{ height: `${pct}%` }}
                  />
                )}
                <span className="relative z-10 text-base sm:text-lg leading-none">{skill.icon}</span>
                <span className="relative z-10 text-[9px] sm:text-[10px] font-bold text-slate-100 leading-tight mt-0.5 truncate max-w-[92%]">
                  {isInfinite
                    ? 'Сломана'
                    : isSpeakerCoreToggleOn
                      ? 'ВЫКЛ'
                      : onCooldown
                        ? `${cd.toFixed(1)}с`
                        : isJetpackRestricted
                          ? 'Блок'
                          : skill.shortLabel}
                </span>
                <span className="relative z-10 text-[8px] font-mono-num text-slate-400 leading-none">
                  {isInfinite ? '∞' : skill.keyHint}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
