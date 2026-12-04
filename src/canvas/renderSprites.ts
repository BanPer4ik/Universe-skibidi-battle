import { CharacterId, EnemyId } from '../types/game';
import { getLoadedSprite, LoadedSprite } from './spriteLoader';

export type AttackAnimKind =
  | 'none'
  | 'punch'
  | 'smash'
  | 'lasers'
  | 'orbs'
  | 'shield'
  | 'keyboard'
  | 'sound'
  | 'rtx'
  | 'arm_cannon'
  | 'hammer_swing'
  | 'hammer_throw'
  | 'shoulder_orbs'
  | 'mode_switch'
  | 'scythe_slash'
  | 'scythe_throw'
  | 'scythe_laser'
  | 'sound_blast'
  | 'astro_speed'
  | 'tv_sword_slash'
  | 'tv_sword_slam'
  | 'tv_screen_mode'
  | 'speaker_knife'
  | 'speaker_sound_blast'
  | 'speaker_blasters'
  | 'speaker_spin'
  | 'speaker_jetpack';

export interface DetainerHeldOrbVisual {
  slot: 0 | 1 | 2;
  color: string;
  coreColor: string;
}

export interface SpriteRenderOptions {
  angle: number;
  time: number;
  walkPhase?: number;
  isMoving?: boolean;
  hitFlash?: number;
  shieldRatio?: number;
  attackSwing?: number;
  attackKind?: AttackAnimKind;
  castAnim?: number;
  isFlaming?: boolean;
  isDashing?: boolean;
  teleportAlpha?: number;
  acidTelegraph?: number;
  chargeTelegraph?: number;
  laserWindup?: number;
  alphaOverride?: number;
  detainerHeldOrbs?: DetainerHeldOrbVisual[];
  detainerLaserActive?: boolean;
  lobbyAnim?: boolean;
  articulatedKnees?: boolean;
  scaleMultiplier?: number;
  soundScreenActive?: boolean;
  rtxActive?: boolean;
  coreLaserActive?: boolean;
  stompProgress?: number;
  oldGt4Model?: boolean;
  forceSit?: boolean;
  hideShadow?: boolean;
  titanBattleMode?: boolean;
  titanRushActive?: boolean;
  titanHammerSpin?: boolean;
  titanHammerThrown?: boolean;
  titanModeSwitchProgress?: number;
  astroBroken?: boolean;
  astroFallProgress?: number;
  astroRedCombo?: boolean;
  astroLaserActive?: boolean;
  astroBlasterAnim?: number;
  execScytheThrown?: boolean;
  execScytheBroken?: boolean;
  execScytheLaserCharge?: number;
  execScytheLaserActive?: boolean;
  execAstroSpeedActive?: boolean;
  execSoundBlastAnim?: number;
  tvmanSwordLost?: boolean;
  tvmanHandTeleportHideArm?: boolean;
  tvmanScreenMode?: 'red' | 'orange' | 'white';
  tvmanScreenActive?: boolean;
  tvmanCoreLaserActive?: boolean;
  tvmanSpinActive?: boolean;
  tvmanClawAbsorb?: number;
  speakerCoreLaserActive?: boolean;
  speakerJetpackActive?: boolean;
  speakerSpinActive?: boolean;
  speakerSoundBlastProgress?: number;
  speakerKnifeMissing?: boolean;
}

function lobbyGagProgress(
  time: number,
  offset: number,
  period: number,
  start: number,
  dur: number
): number {
  const phase = (time + offset) % period;
  if (phase < start || phase > start + dur) return 0;
  const u = (phase - start) / dur;
  if (u < 0.2) return Math.sin((u / 0.2) * (Math.PI / 2));
  if (u > 0.8) return Math.sin(((1 - u) / 0.2) * (Math.PI / 2));
  return 1;
}

function drawFastGlow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  alpha: number
) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = color;
  ctx.globalAlpha = alpha * 0.3;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = alpha * 0.6;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawStarFlare(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string,
  alpha: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.lineTo(size * 0.22, -size * 0.22);
  ctx.lineTo(size, 0);
  ctx.lineTo(size * 0.22, size * 0.22);
  ctx.lineTo(0, size);
  ctx.lineTo(-size * 0.22, size * 0.22);
  ctx.lineTo(-size, 0);
  ctx.lineTo(-size * 0.22, -size * 0.22);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawTitanHammerAsset(
  ctx: CanvasRenderingContext2D,
  hammerLoaded: LoadedSprite | undefined,
  size: number,
  rotRad: number,
  glowAlpha = 0,
  glowColor = '#38bdf8'
) {
  ctx.save();
  ctx.rotate(rotRad);
  if (hammerLoaded) {
    // Handle butt is near bottom-left of trimmed sprite (0.24, 0.78), head points top-right (-45 deg).
    // Rotate +Math.PI * 0.25 so rotRad=0 stands hammer upright along -Y axis.
    ctx.rotate(Math.PI * 0.25);
    const scale = size / Math.max(hammerLoaded.width, hammerLoaded.height);
    const dw = hammerLoaded.width * scale;
    const dh = hammerLoaded.height * scale;
    const gripX = dw * 0.24;
    const gripY = dh * 0.78;
    if (glowAlpha > 0.05) {
      drawFastGlow(ctx, dw * 0.72 - gripX, dh * 0.28 - gripY, size * 0.42, glowColor, glowAlpha);
    }
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(hammerLoaded.canvas, -gripX, -gripY, dw, dh);
  } else {
    ctx.fillStyle = '#475569';
    ctx.fillRect(-3, -size * 0.75, 6, size * 0.75);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-size * 0.24, -size * 0.92, size * 0.48, size * 0.26);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(-size * 0.08, -size * 0.88, size * 0.16, size * 0.18);
  }
  ctx.restore();
}

export function drawHammerProjectile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  spinAngle: number,
  time: number
) {
  const hammerLoaded = getLoadedSprite('titan_hammer');
  ctx.save();
  ctx.translate(x, y);

  // Swirling cyan kinetic trail ring
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = '#38bdf8';
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 1.15, spinAngle, spinAngle + Math.PI * 1.35);
  ctx.stroke();

  ctx.strokeStyle = '#e0f2fe';
  ctx.globalAlpha = 0.8;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.95, spinAngle + Math.PI, spinAngle + Math.PI * 1.9);
  ctx.stroke();
  ctx.restore();

  drawFastGlow(ctx, 0, 0, radius * 1.35, '#38bdf8', 0.48 + Math.sin(time * 24) * 0.12);

  // Draw hammer centered around its mass center while spinning
  ctx.rotate(spinAngle);
  if (hammerLoaded) {
    const size = radius * 2.25;
    const scale = size / Math.max(hammerLoaded.width, hammerLoaded.height);
    const dw = hammerLoaded.width * scale;
    const dh = hammerLoaded.height * scale;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(hammerLoaded.canvas, -dw * 0.54, -dh * 0.46, dw, dh);
  } else {
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawExecutionerScythe(
  ctx: CanvasRenderingContext2D,
  size: number,
  rotRad: number,
  opts: {
    crossForm?: boolean;
    chargeRatio?: number;
    laserActive?: boolean;
    glowAlpha?: number;
    spinAroundCenter?: boolean;
    time: number;
  }
) {
  const crossLoaded = getLoadedSprite('exec_scythe_cross');
  const bladeLoaded = getLoadedSprite('exec_scythe_blade');
  const {
    crossForm = false,
    chargeRatio = 0,
    laserActive = false,
    glowAlpha = 0,
    spinAroundCenter = false,
    time,
  } = opts;

  ctx.save();
  ctx.rotate(rotRad);

  // Reference 128x128 template coords:
  // Left hand grip: (38, 82) -> (0.297, 0.641)
  // Blade socket:   (24, 118) -> (0.188, 0.922)
  // Cross center:   (20, 111) -> (0.156, 0.867)
  // Spin center:    (17, 108) -> (0.133, 0.844)
  const refLoaded = crossForm ? (crossLoaded ?? bladeLoaded) : (bladeLoaded ?? crossLoaded);

  if (refLoaded) {
    const origW = refLoaded.origWidth || 128;
    const origH = refLoaded.origHeight || 128;
    const scaleBoost = crossForm ? 1.08 + chargeRatio * 0.25 + (laserActive ? 0.18 : 0) : 1;
    const s = ((size * scaleBoost) / 0.46) / Math.max(origW, origH);

    const pivotX = (spinAroundCenter ? 0.133 : 0.297) * origW;
    const pivotY = (spinAroundCenter ? 0.844 : 0.641) * origH;

    const headX = ((crossForm ? 0.156 : 0.115) * origW - pivotX) * s;
    const headY = ((crossForm ? 0.867 : 0.855) * origH - pivotY) * s;

    if (glowAlpha > 0.05 || chargeRatio > 0 || laserActive) {
      const pulse = 1 + Math.sin(time * 26) * 0.16;
      drawFastGlow(
        ctx,
        headX,
        headY,
        size * (crossForm ? 0.65 : 0.42) * pulse,
        laserActive ? '#f87171' : '#ef4444',
        Math.max(glowAlpha, chargeRatio, laserActive ? 0.95 : 0)
      );
      if (crossForm && (chargeRatio > 0.2 || laserActive)) {
        drawStarFlare(
          ctx,
          headX,
          headY,
          size * (laserActive ? 0.56 : 0.36 * chargeRatio) * pulse,
          '#fecaca',
          Math.min(1, laserActive ? 0.95 : chargeRatio)
        );
      }
    }

    // Morph flash ring right when scythe transforms into the Cross
    if (crossForm && chargeRatio >= 0.18 && chargeRatio <= 0.45 && !laserActive) {
      const morphU = (chargeRatio - 0.18) / 0.27;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = '#fecaca';
      ctx.globalAlpha = 1 - morphU;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(headX, headY, size * (0.2 + morphU * 0.52), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.imageSmoothingEnabled = false;

    if (crossForm) {
      // Reinforce dark-crimson shaft from left hand grip to Cross head
      const sx1 = (0.328 * origW - pivotX) * s;
      const sy1 = (0.578 * origH - pivotY) * s;
      const sx2 = (0.195 * origW - pivotX) * s;
      const sy2 = (0.812 * origH - pivotY) * s;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#450a0a';
      ctx.lineWidth = Math.max(3.5, size * 0.055);
      ctx.beginPath();
      ctx.moveTo(sx1, sy1);
      ctx.lineTo(sx2, sy2);
      ctx.stroke();
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = Math.max(1.5, size * 0.022);
      ctx.stroke();

      if (crossLoaded) {
        const cw = crossLoaded.origWidth || origW;
        const ch = crossLoaded.origHeight || origH;
        const cs = ((size * scaleBoost) / 0.46) / Math.max(cw, ch);
        const cPivotX = (spinAroundCenter ? 0.133 : 0.297) * cw;
        const cPivotY = (spinAroundCenter ? 0.844 : 0.641) * ch;
        ctx.drawImage(
          crossLoaded.canvas,
          (crossLoaded.trimX - cPivotX) * cs,
          (crossLoaded.trimY - cPivotY) * cs,
          crossLoaded.width * cs,
          crossLoaded.height * cs
        );
      }
    } else {
      // Normal Scythe ONLY (shaft from left hand + curved crescent blade, NO cross!)
      const pommelX = (0.344 * origW - pivotX) * s;
      const pommelY = (0.547 * origH - pivotY) * s;
      const sockX = (0.188 * origW - pivotX) * s;
      const sockY = (0.922 * origH - pivotY) * s;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#450a0a';
      ctx.lineWidth = Math.max(3.8, size * 0.058);
      ctx.beginPath();
      ctx.moveTo(pommelX, pommelY);
      ctx.lineTo(sockX, sockY);
      ctx.stroke();
      ctx.strokeStyle = '#991b1b';
      ctx.lineWidth = Math.max(1.6, size * 0.024);
      ctx.stroke();

      if (bladeLoaded) {
        const bw = bladeLoaded.origWidth || origW;
        const bh = bladeLoaded.origHeight || origH;
        const bs = ((size * scaleBoost) / 0.46) / Math.max(bw, bh);
        const bPivotX = (spinAroundCenter ? 0.133 : 0.297) * bw;
        const bPivotY = (spinAroundCenter ? 0.844 : 0.641) * bh;
        ctx.drawImage(
          bladeLoaded.canvas,
          (bladeLoaded.trimX - bPivotX) * bs,
          (bladeLoaded.trimY - bPivotY) * bs,
          bladeLoaded.width * bs,
          bladeLoaded.height * bs
        );
      }
    }
  } else {
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-size * 0.35, size * 0.65);
    ctx.stroke();
    if (!crossForm) {
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(-size * 0.45, size * 0.55, size * 0.26, -Math.PI * 0.7, Math.PI * 0.2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function drawScytheProjectile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  spinAngle: number,
  time: number
) {
  ctx.save();
  ctx.translate(x, y);

  // Crimson whirlwind slash rings around spinning scythe
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = '#ef4444';
  ctx.globalAlpha = 0.62;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 1.18, spinAngle, spinAngle + Math.PI * 1.35);
  ctx.stroke();

  ctx.strokeStyle = '#fecaca';
  ctx.globalAlpha = 0.85;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.94, spinAngle + Math.PI, spinAngle + Math.PI * 1.9);
  ctx.stroke();
  ctx.restore();

  drawFastGlow(ctx, 0, 0, radius * 1.25, '#ef4444', 0.52 + Math.sin(time * 24) * 0.14);
  drawExecutionerScythe(ctx, radius * 2.05, spinAngle, {
    crossForm: false,
    spinAroundCenter: true,
    glowAlpha: 0.5,
    time,
  });

  ctx.restore();
}

function drawSpeakerKnifeAsset(
  ctx: CanvasRenderingContext2D,
  size: number,
  rotRad: number,
  glowAlpha = 0,
  time = 0
) {
  const knifeLoaded = getLoadedSprite('speakerman_knife');
  ctx.save();
  ctx.rotate(rotRad);
  if (knifeLoaded) {
    // Source sprite blade points LEFT (-X) and handle is on RIGHT (+X).
    // Mirror horizontally so handle grip is at origin and blade extends toward +X.
    ctx.scale(-1, 1);
    const scale = size / Math.max(knifeLoaded.width, knifeLoaded.height);
    const dw = knifeLoaded.width * scale;
    const dh = knifeLoaded.height * scale;
    const gripX = dw * 0.82;
    const gripY = dh * 0.54;
    if (glowAlpha > 0.05) {
      drawFastGlow(ctx, dw * 0.16 - gripX, dh * 0.45 - gripY, size * 0.36, '#ef4444', glowAlpha);
    }
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(knifeLoaded.canvas, -gripX, -gripY, dw, dh);
  } else {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-size * 0.15, -3, size * 0.25, 6);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(size * 0.08, -7, 6, 14);
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(size * 0.14, -5);
    ctx.lineTo(size * 0.85, 0);
    ctx.lineTo(size * 0.14, 5);
    ctx.closePath();
    ctx.fill();
  }
  if (glowAlpha > 0.35 && time >= 0) {
    drawStarFlare(ctx, size * 0.72, 0, size * 0.2, '#fecaca', glowAlpha * 0.8);
  }
  ctx.restore();
}

export function drawSpeakerKnifeEmbedded(
  ctx: CanvasRenderingContext2D,
  targetX: number,
  targetY: number,
  targetRadius: number,
  time: number
) {
  const knifeLoaded = getLoadedSprite('speakerman_knife');
  const wx = targetX - targetRadius * 0.14;
  const wy = targetY - targetRadius * 0.08;
  const quiver = Math.sin(time * 34) * 0.04;
  const bleedPulse = 0.6 + Math.sin(time * 14) * 0.25;

  ctx.save();
  ctx.translate(wx, wy);
  // Wound bleed glow
  drawFastGlow(ctx, 0, 0, targetRadius * 0.45, '#dc2626', bleedPulse * 0.85);
  ctx.rotate(2.48 + quiver);
  if (knifeLoaded) {
    const size = Math.max(44, targetRadius * 1.18);
    const scale = size / Math.max(knifeLoaded.width, knifeLoaded.height);
    const dw = knifeLoaded.width * scale;
    const dh = knifeLoaded.height * scale;
    ctx.imageSmoothingEnabled = false;
    // Tip (left edge of sprite, x=0.14*dw) buried right into wound center (0,0)
    ctx.drawImage(knifeLoaded.canvas, -dw * 0.16, -dh * 0.46, dw, dh);
  } else {
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(0, -4, 34, 8);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(30, -8, 6, 16);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(36, -3, 14, 6);
  }
  ctx.restore();
}

export function getHeroCoreOffsetY(radius: number): number {
  return -radius * 0.31;
}

function toWorldPoint(
  originX: number,
  originY: number,
  facingLeft: boolean,
  tilt: number,
  lx: number,
  ly: number
): { x: number; y: number } {
  const c = Math.cos(tilt);
  const s = Math.sin(tilt);
  const rx = lx * c - ly * s;
  const ry = lx * s + ly * c;
  return {
    x: originX + (facingLeft ? -rx : rx),
    y: originY + ry,
  };
}

function computeHeroPose(
  charId: CharacterId,
  opts: {
    angle: number;
    time: number;
    walkPhase: number;
    isMoving: boolean;
    attackSwing: number;
    attackKind: AttackAnimKind;
    castAnim: number;
    isFlaming: boolean;
    isDashing: boolean;
    lobbyAnim: boolean;
    stompProgress?: number;
    soundScreenActive?: boolean;
    rtxActive?: boolean;
    coreLaserActive?: boolean;
    forceSit?: boolean;
    titanBattleMode?: boolean;
    titanRushActive?: boolean;
    titanHammerSpin?: boolean;
    titanHammerThrown?: boolean;
    titanModeSwitchProgress?: number;
    execScytheThrown?: boolean;
    execScytheBroken?: boolean;
    execScytheLaserCharge?: number;
    execScytheLaserActive?: boolean;
    execAstroSpeedActive?: boolean;
    execSoundBlastAnim?: number;
    tvmanSwordLost?: boolean;
    tvmanHandTeleportHideArm?: boolean;
    tvmanScreenMode?: 'red' | 'orange' | 'white';
    tvmanScreenActive?: boolean;
    tvmanCoreLaserActive?: boolean;
    tvmanSpinActive?: boolean;
    tvmanClawAbsorb?: number;
    speakerCoreLaserActive?: boolean;
    speakerJetpackActive?: boolean;
    speakerSpinActive?: boolean;
    speakerSoundBlastProgress?: number;
  }
) {
  const {
    angle,
    time,
    walkPhase,
    isMoving,
    attackSwing,
    attackKind,
    castAnim,
    isFlaming,
    isDashing,
    lobbyAnim,
    stompProgress = 0,
    soundScreenActive = false,
    rtxActive = false,
    coreLaserActive = false,
    forceSit = false,
    titanBattleMode = false,
    titanRushActive = false,
    titanHammerSpin = false,
    titanModeSwitchProgress = 0,
    execScytheLaserCharge = 0,
    execScytheLaserActive = false,
    execAstroSpeedActive = false,
    execSoundBlastAnim = 0,
    tvmanSpinActive = false,
    tvmanScreenActive = false,
    tvmanCoreLaserActive = false,
    speakerCoreLaserActive = false,
    speakerJetpackActive = false,
    speakerSpinActive = false,
    speakerSoundBlastProgress = 0,
  } = opts;
  const facingLeft = Math.cos(angle) < -0.05;
  let stepBounce = isMoving ? Math.abs(Math.sin(walkPhase)) * 6 : 0;
  if (charId === 'executioner' && isMoving && !isDashing) {
    stepBounce = Math.pow(Math.abs(Math.sin(walkPhase)), 0.72) * (execAstroSpeedActive ? 11.5 : 8.5);
  }
  if (charId === 'pcman' && soundScreenActive) {
    stepBounce += Math.abs(Math.sin(time * 14)) * 3.5;
  }
  if (charId === 'titan' && titanRushActive) {
    stepBounce = 10 + Math.sin(time * 13) * 3.5;
  } else if (charId === 'titan' && titanHammerSpin) {
    stepBounce = 4 + Math.abs(Math.sin(time * 18)) * 4;
  } else if (charId === 'speakerman' && speakerSpinActive) {
    stepBounce = 22 + Math.sin(time * 20) * 5;
  } else if (charId === 'speakerman' && speakerJetpackActive) {
    stepBounce = 13 + Math.sin(time * 14) * 3.5;
  } else if (charId === 'tvman' && tvmanSpinActive) {
    stepBounce = 5 + Math.abs(Math.sin(time * 18)) * 4;
  } else if (charId === 'tvman' && attackKind === 'tv_sword_slam' && attackSwing > 0) {
    const prog = 1 - attackSwing;
    if (prog < 0.45) {
      stepBounce = Math.sin((prog / 0.45) * (Math.PI / 2)) * 34;
    } else if (prog < 0.65) {
      const u = (prog - 0.45) / 0.2;
      stepBounce = 34 * (1 - u * u);
    }
  }

  const lobbyTvEmote =
    lobbyAnim && charId === 'tvman' ? lobbyGagProgress(time, 1.5, 6.2, 1.1, 2.8) : 0;
  const lobbySpeakerGroove =
    lobbyAnim && charId === 'speakerman' ? lobbyGagProgress(time, 0.5, 5.8, 0.9, 2.7) : 0;

  if (lobbySpeakerGroove > 0) {
    stepBounce = 14 * lobbySpeakerGroove + Math.sin(time * 13) * 2.5 * lobbySpeakerGroove;
  } else if (
    charId === 'speakerman' &&
    !isMoving &&
    !isDashing &&
    !speakerSpinActive &&
    !speakerJetpackActive &&
    speakerSoundBlastProgress === 0 &&
    attackSwing === 0
  ) {
    // Rhythmic bass groove bounce when Speaker Man stands idle
    stepBounce = Math.pow(Math.max(0, Math.sin(time * 5.2)), 2) * 3.0;
  }

  const swingWave = attackSwing > 0 ? Math.sin(attackSwing * Math.PI) : 0;
  const castWave = castAnim > 0 ? Math.sin(castAnim * Math.PI) : 0;

  let bodyLean = 0;
  if (isDashing || (charId === 'titan' && titanRushActive)) bodyLean = titanRushActive ? 0.32 : 0.28;
  else if (charId === 'executioner' && (execScytheLaserCharge > 0 || execScytheLaserActive)) {
    bodyLean = execScytheLaserActive ? -0.14 : -0.1 * execScytheLaserCharge;
  } else if (charId === 'executioner' && attackKind === 'scythe_slash' && attackSwing > 0) {
    const prog = 1 - attackSwing;
    if (prog < 0.28) {
      bodyLean = -0.25 * (prog / 0.28);
    } else {
      const u = (prog - 0.28) / 0.72;
      const snap = 1 - Math.pow(1 - u, 2.2);
      bodyLean = (-0.25 + snap * 0.64) * Math.max(0, 1 - Math.max(0, u - 0.75) / 0.25);
    }
  } else if (charId === 'executioner' && attackKind === 'punch' && attackSwing > 0) {
    bodyLean = 0.28 * swingWave;
  } else if (charId === 'executioner' && execSoundBlastAnim > 0) {
    bodyLean = -0.14 * Math.sin(execSoundBlastAnim * Math.PI);
  } else if (charId === 'executioner' && execAstroSpeedActive) {
    bodyLean = isMoving ? 0.26 + Math.sin(walkPhase * 2) * 0.04 : 0.08;
  } else if (charId === 'executioner' && isMoving) {
    bodyLean = 0.13 + Math.sin(walkPhase * 2) * 0.045;
  } else if (charId === 'pcman' && stompProgress > 0) {
    if (stompProgress < 0.30) {
      bodyLean = 0.08;
    } else if (stompProgress < 0.375) {
      const u = (stompProgress - 0.30) / 0.075;
      bodyLean = -0.15 * u;
    } else if (stompProgress < 0.62) {
      const u = 1 - (stompProgress - 0.375) / 0.245;
      bodyLean = 0.28 * Math.max(0, u);
    }
  } else if (charId === 'titan' && titanHammerSpin) {
    bodyLean = 0.14;
  } else if (charId === 'tvman' && tvmanSpinActive) {
    bodyLean = 0.14;
  } else if (charId === 'tvman' && tvmanCoreLaserActive) {
    bodyLean = -0.14;
  } else if (charId === 'tvman' && tvmanScreenActive) {
    bodyLean = -0.06 + Math.sin(time * 8) * 0.02;
  } else if (charId === 'tvman' && attackKind === 'tv_sword_slash' && attackSwing > 0) {
    const prog = 1 - attackSwing;
    bodyLean = prog < 0.28 ? -0.2 * (prog / 0.28) : 0.32 * Math.sin(((prog - 0.28) / 0.72) * Math.PI);
  } else if (charId === 'tvman' && attackKind === 'tv_sword_slam' && attackSwing > 0) {
    const prog = 1 - attackSwing;
    bodyLean = prog < 0.42 ? -0.22 * (prog / 0.42) : 0.36 * Math.max(0, 1 - (prog - 0.42) / 0.58);
  } else if (charId === 'titan' && attackKind === 'hammer_swing' && attackSwing > 0) {
    // Windup lean back -> heavy slam lean forward
    bodyLean = attackSwing > 0.65 ? -0.2 * ((attackSwing - 0.65) / 0.35) : 0.34 * Math.sin((1 - attackSwing) * Math.PI);
  } else if (charId === 'titan' && attackKind === 'hammer_throw' && castAnim > 0) {
    bodyLean = 0.28 * castWave;
  } else if (charId === 'titan' && attackKind === 'arm_cannon' && castAnim > 0) {
    bodyLean = -0.09 * castWave;
  } else if (attackSwing > 0) bodyLean = swingWave * (attackKind === 'smash' ? 0.3 : charId === 'pcman' ? 0.26 : 0.22);
  else if (isFlaming) bodyLean = -0.11;
  else if (charId === 'pcman' && coreLaserActive) bodyLean = -0.14;
  else if (castAnim > 0 && (attackKind === 'lasers' || attackKind === 'shoulder_orbs')) {
    bodyLean = charId === 'titan' ? -0.09 : charId === 'pcman' ? -0.14 : 0;
  } else if (charId === 'pcman' && rtxActive) bodyLean = isMoving ? 0.28 : 0.12;
  else if (charId === 'speakerman' && speakerSpinActive) bodyLean = 0.16;
  else if (charId === 'speakerman' && speakerSoundBlastProgress > 0) {
    if (speakerSoundBlastProgress < 0.19) {
      bodyLean = -0.18 * (speakerSoundBlastProgress / 0.19);
    } else if (speakerSoundBlastProgress < 0.30) {
      const u = (speakerSoundBlastProgress - 0.19) / 0.11;
      bodyLean = -0.18 + u * 0.40;
    } else {
      bodyLean = 0.22 * (1 - (speakerSoundBlastProgress - 0.30) / 0.70);
    }
  } else if (charId === 'speakerman' && speakerCoreLaserActive) {
    bodyLean = -0.14;
  } else if (charId === 'speakerman' && attackKind === 'speaker_knife' && attackSwing > 0) {
    const prog = 1 - attackSwing;
    bodyLean = prog < 0.26 ? -0.22 * (prog / 0.26) : 0.35 * Math.sin(((prog - 0.26) / 0.74) * Math.PI);
  } else if (charId === 'speakerman' && speakerJetpackActive) {
    bodyLean = isMoving ? 0.3 : 0.14;
  } else if (lobbyTvEmote > 0) {
    bodyLean = -0.08 * lobbyTvEmote;
  } else if (lobbySpeakerGroove > 0) {
    bodyLean = Math.sin(time * 6.5) * 0.11 * lobbySpeakerGroove;
  } else if (charId === 'speakerman' && !isMoving && !isDashing && !speakerCoreLaserActive && attackSwing === 0) {
    bodyLean = Math.sin(time * 2.6) * 0.035;
  } else if (isMoving) bodyLean = 0.06;

  const lobbySit = forceSit
    ? 1
    : lobbyAnim && charId === 'videotaper'
      ? lobbyGagProgress(time, 0.8, 6.4, 1.1, 3.0)
      : 0;
  const lobbyScratch =
    lobbyAnim && charId === 'brute' ? lobbyGagProgress(time, 2.3, 6.8, 1.3, 2.8) : 0;
  const lobbyFlex =
    lobbyAnim && charId === 'titan' ? lobbyGagProgress(time, 3.8, 7.0, 1.4, 2.6) : 0;
  const lobbyType =
    lobbyAnim && charId === 'pcman' ? lobbyGagProgress(time, 1.0, 5.8, 0.8, 3.2) : 0;
  const lobbyExecLift =
    lobbyAnim && charId === 'executioner' ? lobbyGagProgress(time, 1.6, 6.4, 1.2, 2.6) : 0;

  const armWalk = isMoving ? Math.sin(walkPhase) * 0.38 : Math.sin(time * 2.5) * 0.05;

  let backArmAngle = armWalk;
  let frontArmAngle = -armWalk;
  let frontArmThrust = 0;
  let backArmThrust = 0;

  if (isDashing || (charId === 'titan' && titanRushActive)) {
    backArmAngle = 0.62;
    frontArmAngle = 0.52;
  } else if (charId === 'titan' && titanModeSwitchProgress > 0) {
    // Reaching behind back to pull out / sheathe hammer
    const reach = Math.sin(titanModeSwitchProgress * Math.PI);
    backArmAngle = 0.45 * reach;
    frontArmAngle = -2.35 * reach + -0.35 * (1 - reach);
  } else if (charId === 'titan' && titanHammerSpin) {
    backArmAngle = 0.72;
    frontArmAngle = -1.42;
    frontArmThrust = 10;
  } else if (charId === 'titan' && attackKind === 'hammer_swing' && attackSwing > 0) {
    // attackSwing goes 1.0 -> 0.0: first windup back high (-2.35), then slam forward (+0.32)
    const prog = 1 - attackSwing;
    if (prog < 0.35) {
      const u = prog / 0.35;
      frontArmAngle = -0.35 - u * 2.05;
      backArmAngle = 0.35 * u;
    } else {
      const u = (prog - 0.35) / 0.65;
      frontArmAngle = -2.4 + u * 2.8;
      frontArmThrust = 14 * Math.sin(u * Math.PI);
      backArmAngle = 0.55 * (1 - u);
    }
  } else if (charId === 'titan' && attackKind === 'hammer_throw' && castAnim > 0) {
    backArmAngle = 0.65 * castWave;
    frontArmAngle = -1.65 * castWave;
    frontArmThrust = 16 * castWave;
  } else if (charId === 'titan' && attackKind === 'arm_cannon' && castAnim > 0) {
    const localAim = facingLeft ? Math.atan2(Math.sin(angle), -Math.cos(angle)) : angle;
    const aimArm = localAim - Math.PI / 2 - bodyLean;
    backArmAngle = 0.25 * castWave;
    frontArmAngle = aimArm;
    frontArmThrust = -8 * Math.max(0, castAnim - 0.35); // Kickback recoil!
  } else if (charId === 'titan' && attackKind === 'shoulder_orbs' && castAnim > 0) {
    backArmAngle = 0.32 * castWave;
    frontArmAngle = titanBattleMode ? -0.45 : -0.32 * castWave;
  } else if (charId === 'pcman' && stompProgress > 0) {
    if (stompProgress < 0.30) {
      backArmAngle = 0.28;
      frontArmAngle = -1.95 + Math.sin(time * 42) * 0.22;
      frontArmThrust = 9;
    } else if (stompProgress < 0.62) {
      const flare = stompProgress < 0.375 ? (stompProgress - 0.30) / 0.075 : Math.max(0, 1 - (stompProgress - 0.375) / 0.245);
      backArmAngle = 0.95 * flare;
      frontArmAngle = -0.95 * flare;
    }
  } else if (isFlaming) {
    backArmAngle = 0.48 + Math.sin(time * 18) * 0.06;
    frontArmAngle = -0.48 - Math.sin(time * 18) * 0.06;
  } else if (attackKind === 'punch' && attackSwing > 0) {
    if (charId === 'pcman') {
      backArmAngle = 0.72 * swingWave;
      frontArmAngle = -1.68 * swingWave;
      frontArmThrust = 26 * swingWave;
    } else if (charId === 'titan') {
      backArmAngle = 0.65 * swingWave;
      frontArmAngle = -1.62 * swingWave;
      frontArmThrust = 24 * swingWave;
    } else if (charId === 'executioner') {
      backArmAngle = 0.78 * swingWave;
      frontArmAngle = -1.78 * swingWave;
      frontArmThrust = 28 * swingWave;
    } else {
      backArmAngle = 0.55 * swingWave;
      frontArmAngle = -1.55 * swingWave;
      frontArmThrust = 22 * swingWave;
    }
  } else if (attackKind === 'smash' && attackSwing > 0) {
    backArmAngle = -1.25 * swingWave;
    frontArmAngle = -1.45 * swingWave;
    frontArmThrust = 18 * swingWave;
    backArmThrust = 12 * swingWave;
  } else if ((attackKind === 'lasers' && castAnim > 0) || (charId === 'pcman' && coreLaserActive)) {
    if (charId === 'videotaper') {
      const localAim = facingLeft ? Math.atan2(Math.sin(angle), -Math.cos(angle)) : angle;
      const aimArm = localAim - Math.PI / 2 - bodyLean;
      backArmAngle = aimArm;
      frontArmAngle = aimArm;
    } else if (charId === 'pcman') {
      const vib = Math.sin(time * 34) * 0.045;
      backArmAngle = 0.82 + vib;
      frontArmAngle = -0.82 - vib;
    } else {
      backArmAngle = 0.22 * castWave;
      frontArmAngle = -0.22 * castWave;
    }
  } else if (charId === 'pcman' && soundScreenActive) {
    const pulse = Math.sin(time * 14) * 0.12;
    backArmAngle = 0.95 + pulse;
    frontArmAngle = -0.95 - pulse;
  } else if (charId === 'pcman' && rtxActive) {
    backArmAngle = isMoving ? 0.68 + Math.sin(walkPhase) * 0.16 : 0.42;
    frontArmAngle = isMoving ? 0.45 - Math.sin(walkPhase) * 0.16 : 0.28;
  } else if (attackKind === 'orbs' && castAnim > 0) {
    backArmAngle = -0.95 * castWave;
    frontArmAngle = -1.05 * castWave;
    frontArmThrust = 10 * castWave;
    backArmThrust = 8 * castWave;
  } else if (attackKind === 'shield' && castAnim > 0) {
    backArmAngle = 1.15 * castWave;
    frontArmAngle = -1.15 * castWave;
  } else if (lobbySit > 0) {
    backArmAngle = -0.45 * lobbySit + Math.sin(time * 6) * 0.06 * lobbySit;
    frontArmAngle = -0.35 * lobbySit - Math.sin(time * 6) * 0.06 * lobbySit;
  } else if (lobbyScratch > 0) {
    backArmAngle = 0.22 * lobbyScratch;
    frontArmAngle = -2.25 * lobbyScratch + Math.sin(time * 18) * 0.16 * lobbyScratch;
  } else if (lobbyFlex > 0) {
    backArmAngle = 1.05 * lobbyFlex;
    frontArmAngle = -1.05 * lobbyFlex;
  } else if (lobbyType > 0) {
    backArmAngle = 0.22 * lobbyType;
    frontArmAngle = -1.95 * lobbyType + Math.sin(time * 26) * 0.16 * lobbyType;
    frontArmThrust = 10 * lobbyType;
  } else if (charId === 'executioner' && (execScytheLaserCharge > 0 || execScytheLaserActive)) {
    // Raise Left-Hand Scythe overhead/forward as it morphs into Cross and fires giant laser
    const raise = execScytheLaserActive ? 1 : Math.min(1, execScytheLaserCharge * 1.4);
    backArmAngle =
      (execScytheLaserActive ? -2.28 + Math.sin(time * 28) * 0.04 : -2.38 * raise) +
      0.08 * (1 - raise);
    backArmThrust = 10 * raise;
    frontArmAngle = -0.38 * raise;
  } else if (charId === 'executioner' && attackKind === 'scythe_slash' && attackSwing > 0) {
    // Epic Left-hand reaper overhead coil-back -> explosive 268° forward cleave!
    const prog = 1 - attackSwing;
    if (prog < 0.28) {
      const u = prog / 0.28;
      backArmAngle = 0.14 + u * 2.58;
      frontArmAngle = -0.55 * u;
    } else {
      const u = (prog - 0.28) / 0.72;
      const snap = 1 - Math.pow(1 - u, 2.2);
      backArmAngle = 2.72 - snap * 4.68;
      backArmThrust = 22 * Math.sin(u * Math.PI);
      frontArmAngle = -0.55 + snap * 1.4;
    }
  } else if (charId === 'executioner' && attackKind === 'scythe_throw' && castAnim > 0) {
    // Left-hand whip throw forward
    backArmAngle = -1.75 * castWave + 0.08 * (1 - castWave);
    backArmThrust = 16 * castWave;
    frontArmAngle = 0.45 * castWave;
  } else if (charId === 'executioner' && execSoundBlastAnim > 0) {
    const wave = Math.sin(execSoundBlastAnim * Math.PI);
    backArmAngle = 0.82 * wave;
    frontArmAngle = -0.82 * wave;
  } else if (charId === 'tvman' && tvmanSpinActive) {
    backArmAngle = 1.18;
    backArmThrust = 10;
    frontArmAngle = -1.18;
    frontArmThrust = 6;
  } else if (charId === 'tvman' && tvmanCoreLaserActive) {
    const vib = Math.sin(time * 36) * 0.04;
    backArmAngle = 0.68 + vib;
    frontArmAngle = -0.68 - vib;
  } else if (charId === 'tvman' && tvmanScreenActive) {
    const pulse = Math.sin(time * 12) * 0.08;
    backArmAngle = 0.52 + pulse;
    frontArmAngle = -0.52 - pulse;
  } else if (charId === 'tvman' && attackKind === 'tv_sword_slash' && attackSwing > 0) {
    const prog = 1 - attackSwing;
    if (prog < 0.26) {
      const u = prog / 0.26;
      backArmAngle = 0.15 + u * 1.45;
      frontArmAngle = -0.45 * u;
    } else {
      const u = (prog - 0.26) / 0.74;
      const snap = 1 - Math.pow(1 - u, 2.2);
      backArmAngle = 1.6 - snap * 3.25;
      backArmThrust = 20 * Math.sin(u * Math.PI);
      frontArmAngle = -0.45 + snap * 0.95;
    }
  } else if (charId === 'tvman' && attackKind === 'tv_sword_slam' && attackSwing > 0) {
    const prog = 1 - attackSwing;
    if (prog < 0.45) {
      const u = prog / 0.45;
      backArmAngle = u * 2.5;
      frontArmAngle = -u * 2.1;
    } else {
      const u = (prog - 0.45) / 0.55;
      const slamU = Math.min(1, u * 1.8);
      backArmAngle = 2.5 - slamU * 3.75;
      backArmThrust = 16 * Math.sin(slamU * Math.PI);
      frontArmAngle = -2.1 + slamU * 2.55;
    }
  } else if (charId === 'titan' && titanBattleMode) {
    // Ready battle stance gripping hammer in front arm
    frontArmAngle = -0.36 + Math.sin(time * 2.5) * 0.04;
  } else if (charId === 'executioner') {
    if (lobbyExecLift > 0) {
      backArmAngle = 0.08 + 1.05 * lobbyExecLift;
      frontArmAngle = -0.22 * lobbyExecLift;
    } else if (isMoving) {
      const amp = execAstroSpeedActive ? 0.34 : 0.24;
      backArmAngle = 0.24 + Math.sin(walkPhase) * amp;
      frontArmAngle = -Math.sin(walkPhase) * (execAstroSpeedActive ? 0.64 : 0.54);
    } else {
      backArmAngle = 0.12 + Math.sin(time * 2.5) * 0.045;
    }
  } else if (charId === 'tvman') {
    if (lobbyTvEmote > 0) {
      // Menacing Sword Flourish + Screen Threat pose
      backArmAngle = 1.75 * lobbyTvEmote;
      backArmThrust = 8 * lobbyTvEmote;
      frontArmAngle = 0.45 * lobbyTvEmote;
    } else if (!isMoving && !isDashing && attackSwing === 0 && castAnim === 0) {
      // Distinct asymmetric swordsman guard idle
      backArmAngle = 0.24 + Math.sin(time * 1.6) * 0.035;
      frontArmAngle = 0.06 - Math.sin(time * 1.6) * 0.02;
    }
  } else if (charId === 'speakerman' && speakerSpinActive) {
    backArmAngle = 1.28;
    frontArmAngle = -1.28;
    backArmThrust = 8;
    frontArmThrust = 8;
  } else if (charId === 'speakerman' && speakerSoundBlastProgress > 0) {
    if (speakerSoundBlastProgress < 0.19) {
      // Phase 1: cross both arms high over head
      const u = speakerSoundBlastProgress / 0.19;
      backArmAngle = 2.52 * u;
      frontArmAngle = -2.52 * u;
    } else if (speakerSoundBlastProgress < 0.30) {
      // Phase 2: snap arms sharply down & wide!
      const u = (speakerSoundBlastProgress - 0.19) / 0.11;
      const snap = 1 - Math.pow(1 - u, 2.4);
      backArmAngle = 2.52 - snap * 3.12;
      frontArmAngle = -2.52 + snap * 3.12;
      backArmThrust = 10 * snap;
      frontArmThrust = 10 * snap;
    } else {
      const u = (speakerSoundBlastProgress - 0.30) / 0.70;
      const vib = Math.sin(time * 32) * 0.08 * (1 - u);
      backArmAngle = -0.60 * (1 - u * 0.65) + vib;
      frontArmAngle = 0.60 * (1 - u * 0.65) - vib;
    }
  } else if (charId === 'speakerman' && attackKind === 'speaker_knife' && attackSwing > 0) {
    const prog = 1 - attackSwing;
    if (prog < 0.25) {
      const u = prog / 0.25;
      backArmAngle = 0.45 * u;
      frontArmAngle = -2.15 * u;
    } else {
      const u = (prog - 0.25) / 0.75;
      const snap = 1 - Math.pow(1 - u, 2.2);
      frontArmAngle = -2.15 + snap * 1.45;
      frontArmThrust = 26 * Math.sin(u * Math.PI);
      backArmAngle = 0.55 * (1 - u);
    }
  } else if (charId === 'speakerman' && attackKind === 'speaker_blasters' && castAnim > 0) {
    const localAim = facingLeft ? Math.atan2(Math.sin(angle), -Math.cos(angle)) : angle;
    const aimArm = localAim - Math.PI / 2 - bodyLean;
    backArmAngle = aimArm;
    frontArmAngle = aimArm;
    const recoil = -8 * Math.max(0, castAnim - 0.25);
    backArmThrust = recoil;
    frontArmThrust = recoil;
  } else if (charId === 'speakerman' && speakerCoreLaserActive) {
    const vib = Math.sin(time * 34) * 0.045;
    backArmAngle = 0.76 + vib;
    frontArmAngle = -0.76 - vib;
  } else if (charId === 'speakerman' && speakerJetpackActive) {
    backArmAngle = 0.65;
    frontArmAngle = 0.54;
  } else if (charId === 'speakerman') {
    if (lobbySpeakerGroove > 0) {
      // Jetpack hop + raised twirling knife & pumping blaster arm
      frontArmAngle = -1.72 * lobbySpeakerGroove + Math.sin(time * 14) * 0.18 * lobbySpeakerGroove;
      frontArmThrust = 6 * lobbySpeakerGroove;
      backArmAngle = 0.78 * lobbySpeakerGroove - Math.sin(time * 14) * 0.16 * lobbySpeakerGroove;
    } else if (!isMoving && !isDashing && attackSwing === 0 && castAnim === 0) {
      // Energetic cocked blaster guard bouncing to the beat
      backArmAngle = -0.22 + Math.sin(time * 5.2) * 0.085;
      frontArmAngle = 0.22 - Math.sin(time * 5.2 + 0.4) * 0.085;
    }
  }

  return {
    facingLeft,
    stepBounce,
    bodyLean,
    lobbySit,
    lobbyScratch,
    lobbyFlex,
    lobbyType,
    lobbyTvEmote,
    lobbySpeakerGroove,
    armWalk,
    swingWave,
    castWave,
    backArmAngle,
    frontArmAngle,
    frontArmThrust,
    backArmThrust,
  };
}

function getTitanSprite(titanBattleMode?: boolean): LoadedSprite | undefined {
  if (titanBattleMode) {
    return getLoadedSprite('titan_battle') ?? getLoadedSprite('titan');
  }
  return getLoadedSprite('titan');
}

function getHeroMetrics(charId: CharacterId, loaded: LoadedSprite, radius: number, time: number, lobbySit: number) {
  const { width: sw, height: sh, bounds } = loaded;
  const targetH = radius * 2.58;
  const scale = targetH / sh;
  const drawW = sw * scale;
  const drawH = targetH;
  const { neckY, waistY, torsoLeftX, torsoRightX, centerX } = bounds;
  const midX = centerX;
  const ox = -midX * scale;
  const oy = -drawH / 2;
  const idleBreathe = Math.sin(time * 3.1) * 1.6;
  const sitDrop = lobbySit * radius * 0.42;
  const armTopY =
    charId === 'titan'
      ? neckY + 4
      : charId === 'pcman'
        ? Math.min(neckY, Math.round(sh * 0.22))
        : charId === 'tvman'
          ? Math.round(sh * 0.31)
          : charId === 'speakerman'
            ? Math.round(sh * 0.325)
            : neckY;
  const armBottomY =
    charId === 'titan'
      ? Math.min(sh, neckY + Math.round(sh * 0.50))
      : charId === 'pcman' || charId === 'executioner'
        ? Math.min(sh, waistY + 9)
        : charId === 'tvman'
          ? sh
          : charId === 'speakerman'
            ? Math.round(sh * 0.825)
            : Math.min(sh, neckY + Math.round(sh * 0.52));
  const armH = Math.max(2, armBottomY - armTopY);
  const shoulderY = oy + (neckY + sh * 0.05) * scale + idleBreathe * 0.4 + sitDrop;
  const coreX =
    charId === 'titan'
      ? ox + ((torsoLeftX + torsoRightX) * 0.5 + 1) * scale
      : charId === 'tvman'
        ? ox + sw * 0.508 * scale
        : charId === 'speakerman'
          ? ox + sw * 0.504 * scale
          : 0;
  const titanCoreSrcY = neckY + (waistY - neckY) * 0.326;
  const breatheScale = 1 + Math.sin(time * 3.1) * 0.025;
  const coreY =
    charId === 'titan'
      ? oy + waistY * scale + sitDrop + (-(waistY - neckY + 3) * scale + 2 + (titanCoreSrcY - neckY) * scale) * breatheScale
      : charId === 'tvman'
        ? oy + sh * 0.408 * scale + sitDrop
        : charId === 'speakerman'
          ? oy + sh * 0.40 * scale + sitDrop
          : oy + (neckY + (waistY - neckY) * 0.33) * scale + sitDrop;

  const backBlasterLocalX =
    charId === 'brute'
      ? -torsoLeftX * 0.72 * scale
      : charId === 'speakerman'
        ? (sw * 0.165 - torsoLeftX) * scale
        : -torsoLeftX * 0.48 * scale;
  const frontBlasterLocalX =
    charId === 'brute'
      ? torsoLeftX * 0.72 * scale
      : charId === 'videotaper'
        ? torsoLeftX * 0.48 * scale
        : charId === 'pcman'
          ? torsoLeftX * 0.55 * scale
          : charId === 'speakerman'
            ? (sw * 0.826 - torsoRightX) * scale
            : (sw * 0.905 - torsoRightX) * scale;
  const blasterLocalY =
    charId === 'brute'
      ? armH * 0.9 * scale
      : charId === 'videotaper'
        ? armH * 0.88 * scale
        : charId === 'pcman'
          ? armH * 0.82 * scale
          : charId === 'executioner'
            ? (sh * 0.62 - (neckY + sh * 0.05)) * scale
            : charId === 'speakerman'
              ? (sh * 0.70 - (neckY + sh * 0.05)) * scale
              : (sh * 0.735 - (neckY + sh * 0.05)) * scale;

  // Titan shoulder cannons sit right on top of his left & right shoulders
  const leftCannonX = ox + torsoLeftX * 0.44 * scale;
  const rightCannonX = ox + (torsoRightX + torsoLeftX * 0.65) * scale;
  const cannonY = oy + (neckY - sh * 0.07) * scale + idleBreathe * 0.35 + sitDrop;

  return {
    sw,
    sh,
    scale,
    drawW,
    drawH,
    neckY,
    waistY,
    torsoLeftX,
    torsoRightX,
    midX,
    ox,
    oy,
    idleBreathe,
    sitDrop,
    armTopY,
    armH,
    shoulderY,
    coreX,
    coreY,
    backBlasterLocalX,
    frontBlasterLocalX,
    blasterLocalY,
    leftCannonX,
    rightCannonX,
    cannonY,
  };
}

export function getHeroCoreWorldPos(
  charId: CharacterId,
  x: number,
  y: number,
  radius: number,
  opts: SpriteRenderOptions
): { x: number; y: number } {
  const pose = computeHeroPose(charId, {
    angle: opts.angle,
    time: opts.time,
    walkPhase: opts.walkPhase ?? 0,
    isMoving: opts.isMoving ?? false,
    attackSwing: opts.attackSwing ?? 0,
    attackKind: opts.attackKind ?? 'none',
    castAnim: opts.castAnim ?? 0,
    isFlaming: opts.isFlaming ?? false,
    isDashing: opts.isDashing ?? false,
    lobbyAnim: opts.lobbyAnim ?? false,
    stompProgress: opts.stompProgress ?? 0,
    soundScreenActive: opts.soundScreenActive ?? false,
    rtxActive: opts.rtxActive ?? false,
    coreLaserActive: opts.coreLaserActive ?? false,
    titanBattleMode: opts.titanBattleMode ?? false,
    titanRushActive: opts.titanRushActive ?? false,
    titanHammerSpin: opts.titanHammerSpin ?? false,
    titanModeSwitchProgress: opts.titanModeSwitchProgress ?? 0,
    tvmanSwordLost: opts.tvmanSwordLost ?? false,
    tvmanHandTeleportHideArm: opts.tvmanHandTeleportHideArm ?? false,
    tvmanScreenMode: opts.tvmanScreenMode ?? 'red',
    tvmanScreenActive: opts.tvmanScreenActive ?? false,
    tvmanCoreLaserActive: opts.tvmanCoreLaserActive ?? false,
    tvmanSpinActive: opts.tvmanSpinActive ?? false,
    tvmanClawAbsorb: opts.tvmanClawAbsorb ?? 0,
    speakerCoreLaserActive: opts.speakerCoreLaserActive ?? false,
    speakerJetpackActive: opts.speakerJetpackActive ?? false,
    speakerSpinActive: opts.speakerSpinActive ?? false,
    speakerSoundBlastProgress: opts.speakerSoundBlastProgress ?? 0,
  });
  const loaded = charId === 'titan' ? getTitanSprite(opts.titanBattleMode) : getLoadedSprite(charId);
  const metrics = loaded ? getHeroMetrics(charId, loaded, radius, opts.time, pose.lobbySit) : null;
  const coreX = metrics ? metrics.coreX : 0;
  const coreY = metrics ? metrics.coreY : getHeroCoreOffsetY(radius);
  return toWorldPoint(x, y - pose.stepBounce, pose.facingLeft, pose.bodyLean, coreX, coreY);
}

export function getHeroHandWorldPositions(
  charId: CharacterId,
  x: number,
  y: number,
  radius: number,
  opts: SpriteRenderOptions
): [{ x: number; y: number }, { x: number; y: number }] {
  const pose = computeHeroPose(charId, {
    angle: opts.angle,
    time: opts.time,
    walkPhase: opts.walkPhase ?? 0,
    isMoving: opts.isMoving ?? false,
    attackSwing: opts.attackSwing ?? 0,
    attackKind: opts.attackKind ?? 'none',
    castAnim: opts.castAnim ?? 0,
    isFlaming: opts.isFlaming ?? false,
    isDashing: opts.isDashing ?? false,
    lobbyAnim: opts.lobbyAnim ?? false,
    stompProgress: opts.stompProgress ?? 0,
    soundScreenActive: opts.soundScreenActive ?? false,
    rtxActive: opts.rtxActive ?? false,
    coreLaserActive: opts.coreLaserActive ?? false,
    titanBattleMode: opts.titanBattleMode ?? false,
    titanRushActive: opts.titanRushActive ?? false,
    titanHammerSpin: opts.titanHammerSpin ?? false,
    titanModeSwitchProgress: opts.titanModeSwitchProgress ?? 0,
    execScytheLaserCharge: opts.execScytheLaserCharge ?? 0,
    execScytheLaserActive: opts.execScytheLaserActive ?? false,
    execAstroSpeedActive: opts.execAstroSpeedActive ?? false,
    execSoundBlastAnim: opts.execSoundBlastAnim ?? 0,
    tvmanSwordLost: opts.tvmanSwordLost ?? false,
    tvmanHandTeleportHideArm: opts.tvmanHandTeleportHideArm ?? false,
    tvmanScreenMode: opts.tvmanScreenMode ?? 'red',
    tvmanScreenActive: opts.tvmanScreenActive ?? false,
    tvmanCoreLaserActive: opts.tvmanCoreLaserActive ?? false,
    tvmanSpinActive: opts.tvmanSpinActive ?? false,
    tvmanClawAbsorb: opts.tvmanClawAbsorb ?? 0,
    speakerCoreLaserActive: opts.speakerCoreLaserActive ?? false,
    speakerJetpackActive: opts.speakerJetpackActive ?? false,
    speakerSpinActive: opts.speakerSpinActive ?? false,
    speakerSoundBlastProgress: opts.speakerSoundBlastProgress ?? 0,
  });
  const loaded = charId === 'titan' ? getTitanSprite(opts.titanBattleMode) : getLoadedSprite(charId);
  if (!loaded) {
    const dir = pose.facingLeft ? -1 : 1;
    return [
      { x: x - dir * 16, y: y - radius * 0.1 },
      { x: x + dir * 20, y: y - radius * 0.1 },
    ];
  }
  const m = getHeroMetrics(charId, loaded, radius, opts.time, pose.lobbySit);

  const cosB = Math.cos(pose.backArmAngle);
  const sinB = Math.sin(pose.backArmAngle);
  const bLocalX =
    m.ox + m.torsoLeftX * m.scale + pose.backArmThrust + m.backBlasterLocalX * cosB - m.blasterLocalY * sinB;
  const bLocalY = m.shoulderY + m.backBlasterLocalX * sinB + m.blasterLocalY * cosB;

  const cosF = Math.cos(pose.frontArmAngle);
  const sinF = Math.sin(pose.frontArmAngle);
  const fLocalX =
    m.ox + m.torsoRightX * m.scale + pose.frontArmThrust + m.frontBlasterLocalX * cosF - m.blasterLocalY * sinF;
  const fLocalY = m.shoulderY + m.frontBlasterLocalX * sinF + m.blasterLocalY * cosF;

  return [
    toWorldPoint(x, y - pose.stepBounce, pose.facingLeft, pose.bodyLean, bLocalX, bLocalY),
    toWorldPoint(x, y - pose.stepBounce, pose.facingLeft, pose.bodyLean, fLocalX, fLocalY),
  ];
}

export function getHeroLaserWorldOrigins(
  charId: CharacterId,
  x: number,
  y: number,
  radius: number,
  opts: SpriteRenderOptions
): [{ x: number; y: number }, { x: number; y: number }] {
  if (charId !== 'titan') {
    return getHeroHandWorldPositions(charId, x, y, radius, opts);
  }
  const pose = computeHeroPose(charId, {
    angle: opts.angle,
    time: opts.time,
    walkPhase: opts.walkPhase ?? 0,
    isMoving: opts.isMoving ?? false,
    attackSwing: opts.attackSwing ?? 0,
    attackKind: opts.attackKind ?? 'none',
    castAnim: opts.castAnim ?? 0,
    isFlaming: opts.isFlaming ?? false,
    isDashing: opts.isDashing ?? false,
    lobbyAnim: opts.lobbyAnim ?? false,
    titanBattleMode: opts.titanBattleMode ?? false,
    titanRushActive: opts.titanRushActive ?? false,
  });
  const loaded = getTitanSprite(opts.titanBattleMode);
  if (!loaded) {
    return [
      toWorldPoint(x, y - pose.stepBounce, pose.facingLeft, pose.bodyLean, -radius * 0.56, -radius * 0.65),
      toWorldPoint(x, y - pose.stepBounce, pose.facingLeft, pose.bodyLean, radius * 0.56, -radius * 0.65),
    ];
  }
  const m = getHeroMetrics(charId, loaded, radius, opts.time, pose.lobbySit);
  return [
    toWorldPoint(x, y - pose.stepBounce, pose.facingLeft, pose.bodyLean, m.leftCannonX, m.cannonY),
    toWorldPoint(x, y - pose.stepBounce, pose.facingLeft, pose.bodyLean, m.rightCannonX, m.cannonY),
  ];
}

export function getExecutionerCrossWorldPos(
  x: number,
  y: number,
  radius: number,
  opts: SpriteRenderOptions
): { x: number; y: number } {
  const chargeRatio = opts.execScytheLaserCharge ?? 0;
  const laserActive = opts.execScytheLaserActive ?? false;
  const pose = computeHeroPose('executioner', {
    angle: opts.angle,
    time: opts.time,
    walkPhase: opts.walkPhase ?? 0,
    isMoving: opts.isMoving ?? false,
    attackSwing: opts.attackSwing ?? 0,
    attackKind: opts.attackKind ?? 'none',
    castAnim: opts.castAnim ?? 0,
    isFlaming: false,
    isDashing: false,
    lobbyAnim: false,
    execScytheLaserCharge: chargeRatio,
    execScytheLaserActive: laserActive,
    execAstroSpeedActive: opts.execAstroSpeedActive ?? false,
    execSoundBlastAnim: opts.execSoundBlastAnim ?? 0,
  });
  const loaded = getLoadedSprite('executioner');
  if (!loaded) {
    return toWorldPoint(x, y - pose.stepBounce, pose.facingLeft, pose.bodyLean, radius * 0.65, -radius * 0.55);
  }
  const m = getHeroMetrics('executioner', loaded, radius, opts.time, pose.lobbySit);
  const cosB = Math.cos(pose.backArmAngle);
  const sinB = Math.sin(pose.backArmAngle);
  const gripX = m.backBlasterLocalX;
  const gripY = m.blasterLocalY;
  const scaleBoost = 1.08 + chargeRatio * 0.25 + (laserActive ? 0.18 : 0);
  const fullScale = (radius * 2.05 * scaleBoost) / 0.46;
  const headDx = -0.141 * fullScale;
  const headDy = 0.226 * fullScale;
  const handOffsetX = gripX + headDx;
  const handOffsetY = gripY + headDy;
  const bLocalX = m.ox + m.torsoLeftX * m.scale + pose.backArmThrust + handOffsetX * cosB - handOffsetY * sinB;
  const bLocalY = m.shoulderY + handOffsetX * sinB + handOffsetY * cosB;
  return toWorldPoint(x, y - pose.stepBounce, pose.facingLeft, pose.bodyLean, bLocalX, bLocalY);
}

export function getTvmanClawWorldPositions(
  x: number,
  y: number,
  radius: number,
  opts: SpriteRenderOptions
): [{ x: number; y: number }, { x: number; y: number }] {
  const pose = computeHeroPose('tvman', {
    angle: opts.angle,
    time: opts.time,
    walkPhase: opts.walkPhase ?? 0,
    isMoving: opts.isMoving ?? false,
    attackSwing: opts.attackSwing ?? 0,
    attackKind: opts.attackKind ?? 'none',
    castAnim: opts.castAnim ?? 0,
    isFlaming: false,
    isDashing: opts.isDashing ?? false,
    lobbyAnim: false,
    tvmanSpinActive: opts.tvmanSpinActive ?? false,
    tvmanScreenActive: opts.tvmanScreenActive ?? false,
    tvmanCoreLaserActive: opts.tvmanCoreLaserActive ?? false,
  });
  const loaded = getLoadedSprite('tvman');
  if (!loaded) {
    return [
      toWorldPoint(x, y - pose.stepBounce, pose.facingLeft, pose.bodyLean, -radius * 0.85, -radius * 0.72),
      toWorldPoint(x, y - pose.stepBounce, pose.facingLeft, pose.bodyLean, radius * 0.85, -radius * 0.72),
    ];
  }
  const m = getHeroMetrics('tvman', loaded, radius, opts.time, pose.lobbySit);
  const clawLx = m.ox + m.sw * 0.16 * m.scale;
  const clawRx = m.ox + m.sw * 0.84 * m.scale;
  const clawY = m.oy + m.sh * 0.16 * m.scale + m.idleBreathe * 0.35;
  return [
    toWorldPoint(x, y - pose.stepBounce, pose.facingLeft, pose.bodyLean, clawLx, clawY),
    toWorldPoint(x, y - pose.stepBounce, pose.facingLeft, pose.bodyLean, clawRx, clawY),
  ];
}

export function drawTvmanTeleportPortalAndArm(
  ctx: CanvasRenderingContext2D,
  opts: {
    sourceX: number;
    sourceY: number;
    portalX: number;
    portalY: number;
    strikeAngle: number;
    progress: number; // 0 -> 1 over animation lifetime
    swordLost: boolean;
    time: number;
  }
) {
  const { sourceX, sourceY, portalX, portalY, strikeAngle, progress, swordLost, time } = opts;
  const openScale =
    progress < 0.22
      ? progress / 0.22
      : progress > 0.78
        ? Math.max(0, (1 - progress) / 0.22)
        : 1;
  const thrust = Math.sin(Math.min(1, Math.max(0, (progress - 0.08) / 0.78)) * Math.PI);

  const drawPortalRing = (px: number, py: number, ang: number, rSize: number) => {
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(ang);
    ctx.scale(Math.max(0.05, openScale) * 0.48, Math.max(0.05, openScale));

    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(147, 51, 234, 0.35)';
    ctx.beginPath();
    ctx.arc(0, 0, rSize * 1.25, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, rSize, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, rSize * 0.72, time * 12, time * 12 + Math.PI * 1.4);
    ctx.stroke();
    ctx.restore();
  };

  // Source portal at TV Man's shoulder
  drawPortalRing(sourceX, sourceY, strikeAngle, 34);

  // Target portal behind enemy + emerging arm/sword stab!
  drawPortalRing(portalX, portalY, strikeAngle, 46);

  const loaded = getLoadedSprite('tvman');
  ctx.save();
  ctx.translate(portalX, portalY);
  ctx.rotate(strikeAngle);

  const reach = thrust * 68;
  const armLen = 58 + reach;

  // Clip emerging arm so it cleanly exits the front half of the portal
  ctx.beginPath();
  ctx.rect(-6, -75, 210, 150);
  ctx.clip();

  if (loaded) {
    const sw = loaded.width;
    const sh = loaded.height;
    const scale = (50 * 2.58) / sh;
    // Left arm in sprite is vertical from y=36..78 (and sword extends to y=114 at x=15..27)
    // Rotate -PI/2 so the downward arm + sword points directly along +X (strikeAngle) toward the enemy's back!
    ctx.save();
    ctx.translate(-16 + reach, 0);
    ctx.rotate(-Math.PI / 2);
    ctx.imageSmoothingEnabled = false;
    const armSrcX = Math.round(sw * 0.218); // x=27..45
    const armSrcW = Math.round(sw * 0.145);
    const armSrcY = Math.round(sh * 0.31); // y=37..80
    const armSrcH = Math.round(sh * 0.362);
    ctx.drawImage(
      loaded.canvas,
      armSrcX,
      armSrcY,
      armSrcW,
      armSrcH,
      -(armSrcW * scale) / 2,
      -8 * scale,
      armSrcW * scale,
      armSrcH * scale
    );
    if (!swordLost) {
      const swordSrcX = Math.round(sw * 0.128); // x=16..27
      const swordSrcW = Math.max(2, armSrcX - swordSrcX);
      const swordSrcY = Math.round(sh * 0.496); // y=59..119
      const swordSrcH = sh - swordSrcY;
      ctx.drawImage(
        loaded.canvas,
        swordSrcX,
        swordSrcY,
        swordSrcW,
        swordSrcH,
        -(swordSrcW * scale) / 2,
        14 * scale,
        swordSrcW * scale,
        swordSrcH * scale
      );
      drawFastGlow(ctx, 0, (14 + swordSrcH * 0.65) * scale, 26, '#c084fc', 0.85 * thrust);
    }
    ctx.restore();
  } else {
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(0, -10, armLen * 0.6, 20);
    if (!swordLost) {
      ctx.fillStyle = '#a855f7';
      ctx.fillRect(armLen * 0.55, -5, 58, 10);
    }
  }

  // Impact slash burst at stab tip
  if (thrust > 0.45) {
    drawStarFlare(ctx, swordLost ? reach + 24 : reach + 68, 0, 28 * thrust, swordLost ? '#e879f9' : '#c084fc', 0.9 * thrust);
  }
  ctx.restore();
}

function drawArticulatedHero(
  ctx: CanvasRenderingContext2D,
  charId: CharacterId,
  loaded: LoadedSprite,
  radius: number,
  accent: string,
  opts: {
    angle: number;
    time: number;
    walkPhase: number;
    isMoving: boolean;
    hitFlash: number;
    attackSwing: number;
    attackKind: AttackAnimKind;
    castAnim: number;
    isFlaming: boolean;
    isDashing: boolean;
    alphaOverride: number;
    lobbyAnim: boolean;
    articulatedKnees?: boolean;
    stompProgress?: number;
    soundScreenActive?: boolean;
    rtxActive?: boolean;
    coreLaserActive?: boolean;
    forceSit?: boolean;
    titanBattleMode?: boolean;
    titanRushActive?: boolean;
    titanHammerSpin?: boolean;
    titanHammerThrown?: boolean;
    titanModeSwitchProgress?: number;
    execScytheThrown?: boolean;
    execScytheBroken?: boolean;
    execScytheLaserCharge?: number;
    execScytheLaserActive?: boolean;
    execAstroSpeedActive?: boolean;
    execSoundBlastAnim?: number;
    tvmanSwordLost?: boolean;
    tvmanHandTeleportHideArm?: boolean;
    tvmanScreenMode?: 'red' | 'orange' | 'white';
    tvmanScreenActive?: boolean;
    tvmanCoreLaserActive?: boolean;
    tvmanSpinActive?: boolean;
    tvmanClawAbsorb?: number;
    speakerCoreLaserActive?: boolean;
    speakerJetpackActive?: boolean;
    speakerSpinActive?: boolean;
    speakerSoundBlastProgress?: number;
    speakerKnifeMissing?: boolean;
  }
) {
  const {
    angle,
    time,
    walkPhase,
    isMoving,
    hitFlash,
    attackSwing,
    attackKind,
    castAnim,
    isFlaming,
    isDashing,
    alphaOverride,
    lobbyAnim,
    articulatedKnees = false,
    stompProgress = 0,
    soundScreenActive = false,
    rtxActive = false,
    coreLaserActive = false,
    forceSit = false,
    titanBattleMode = false,
    titanRushActive = false,
    titanHammerSpin = false,
    titanHammerThrown = false,
    titanModeSwitchProgress = 0,
    execScytheThrown = false,
    execScytheBroken = false,
    execScytheLaserCharge = 0,
    execScytheLaserActive = false,
    execAstroSpeedActive = false,
    execSoundBlastAnim = 0,
    tvmanSwordLost = false,
    tvmanHandTeleportHideArm = false,
    tvmanScreenMode = 'red',
    tvmanScreenActive = false,
    tvmanCoreLaserActive = false,
    tvmanSpinActive = false,
    tvmanClawAbsorb = 0,
    speakerCoreLaserActive = false,
    speakerJetpackActive = false,
    speakerSpinActive = false,
    speakerSoundBlastProgress = 0,
    speakerKnifeMissing = false,
  } = opts;

  const imgCanvas = hitFlash > 0 ? loaded.flashCanvas : loaded.canvas;
  const pose = computeHeroPose(charId, {
    angle,
    time,
    walkPhase,
    isMoving,
    attackSwing,
    attackKind,
    castAnim,
    isFlaming,
    isDashing,
    lobbyAnim,
    stompProgress,
    soundScreenActive,
    rtxActive,
    coreLaserActive,
    forceSit,
    titanBattleMode,
    titanRushActive,
    titanHammerSpin,
    titanModeSwitchProgress,
    execScytheLaserCharge,
    execScytheLaserActive,
    execAstroSpeedActive,
    execSoundBlastAnim,
    tvmanSwordLost,
    tvmanHandTeleportHideArm,
    tvmanScreenMode,
    tvmanScreenActive,
    tvmanCoreLaserActive,
    tvmanSpinActive,
    tvmanClawAbsorb,
    speakerCoreLaserActive,
    speakerJetpackActive,
    speakerSpinActive,
    speakerSoundBlastProgress,
  });
  const m = getHeroMetrics(charId, loaded, radius, time, pose.lobbySit);
  const {
    sw,
    sh,
    scale,
    drawH,
    neckY,
    waistY,
    torsoLeftX,
    torsoRightX,
    midX,
    ox,
    oy,
    idleBreathe,
    sitDrop,
    armTopY,
    armH,
    shoulderY,
    coreX,
    coreY,
    backBlasterLocalX,
    frontBlasterLocalX,
    blasterLocalY,
    leftCannonX,
    rightCannonX,
    cannonY,
  } = m;
  const {
    lobbySit,
    lobbyScratch,
    lobbyFlex,
    lobbyType,
    lobbyTvEmote,
    lobbySpeakerGroove,
    swingWave,
    castWave,
    backArmAngle,
    frontArmAngle,
    frontArmThrust,
    backArmThrust,
  } = pose;

  ctx.imageSmoothingEnabled = false;

  // Jetpack thruster flame plumes behind Titan during Rush flight & Speaker Man during Jetpack/Spin/Lobby hover
  if (
    (charId === 'titan' && titanRushActive) ||
    (charId === 'speakerman' && (speakerJetpackActive || speakerSpinActive || lobbySpeakerGroove > 0.15))
  ) {
    const flameFlicker = 0.85 + Math.sin(time * 38) * 0.2;
    const isRedFlame = charId === 'speakerman';
    const isLobbyHover = charId === 'speakerman' && !speakerJetpackActive && !speakerSpinActive;
    const flameScale = isLobbyHover ? lobbySpeakerGroove : 1;
    if (isLobbyHover) {
      for (const jx of [-radius * 0.28, radius * 0.28]) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = '#ef4444';
        ctx.globalAlpha = alphaOverride * 0.56 * flameScale;
        ctx.beginPath();
        ctx.ellipse(jx, shoulderY + radius * 0.62, radius * 0.13, radius * 0.46 * flameFlicker * flameScale, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fecaca';
        ctx.globalAlpha = alphaOverride * 0.88 * flameScale;
        ctx.beginPath();
        ctx.ellipse(jx, shoulderY + radius * 0.46, radius * 0.065, radius * 0.22 * flameFlicker * flameScale, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else {
      for (const jy of [shoulderY + radius * 0.05, shoulderY + radius * 0.3]) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = isRedFlame ? '#ef4444' : '#38bdf8';
        ctx.globalAlpha = alphaOverride * 0.58;
        ctx.beginPath();
        ctx.ellipse(-radius * (0.75 + flameFlicker * 0.25), jy, radius * 0.58 * flameFlicker, radius * 0.15, -0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = isRedFlame ? '#fecaca' : '#e0f2fe';
        ctx.globalAlpha = alphaOverride * 0.92;
        ctx.beginPath();
        ctx.ellipse(-radius * 0.56, jy, radius * 0.28 * flameFlicker, radius * 0.075, -0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  // Hammer peeking from behind Titan's back during early Battle Mode unsheathe or idle sheathe transition
  const hammerLoaded = charId === 'titan' ? getLoadedSprite('titan_hammer') : undefined;
  if (charId === 'titan' && titanModeSwitchProgress > 0 && titanModeSwitchProgress < 0.45 && titanBattleMode) {
    const peek = titanModeSwitchProgress / 0.45;
    ctx.save();
    ctx.translate(ox + (midX + 6) * scale, shoulderY - radius * (0.2 + peek * 0.35));
    drawTitanHammerAsset(ctx, hammerLoaded, radius * 1.48, -0.65 + peek * 0.35, 0.45, '#38bdf8');
    ctx.restore();
  }

  // Semi-Titan Executioner Rear Astro Coil (spins slowly normally, surges on stride/strike, spins fast on Astro Speed)
  if (charId === 'executioner') {
    const coilLoaded = getLoadedSprite('exec_coil');
    const coilCenterX = ox + midX * scale;
    const coilCenterY = shoulderY - radius * 0.24 + idleBreathe * 0.35;
    const isSlashing = attackKind === 'scythe_slash' && attackSwing > 0;
    const coilSize = radius * (execAstroSpeedActive ? 1.58 : isSlashing ? 1.44 : 1.32);
    const coilRot = execAstroSpeedActive
      ? time * 17
      : time * 1.4 + (isMoving ? Math.sin(walkPhase) * 0.25 : 0) + (isSlashing ? (1 - attackSwing) * 2.4 : 0);
    ctx.save();
    ctx.translate(coilCenterX, coilCenterY);
    if (execAstroSpeedActive || isSlashing) {
      drawFastGlow(ctx, 0, 0, coilSize * 0.85, '#ef4444', alphaOverride * (execAstroSpeedActive ? 0.78 : 0.65 * attackSwing));
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = '#ef4444';
      ctx.globalAlpha = alphaOverride * (execAstroSpeedActive ? 0.65 : 0.55 * attackSwing);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, coilSize * 0.62, coilRot, coilRot + Math.PI * 1.3);
      ctx.stroke();
      ctx.restore();
    } else {
      const stepPulse = isMoving ? 0.32 + Math.abs(Math.cos(walkPhase)) * 0.22 : 0.28;
      drawFastGlow(ctx, 0, 0, coilSize * 0.58, '#ef4444', alphaOverride * stepPulse);
    }
    ctx.rotate(coilRot);
    if (coilLoaded) {
      const cScale = coilSize / Math.max(coilLoaded.width, coilLoaded.height);
      const cw = coilLoaded.width * cScale;
      const ch = coilLoaded.height * cScale;
      ctx.drawImage(hitFlash > 0 ? coilLoaded.flashCanvas : coilLoaded.canvas, -cw / 2, -ch / 2, cw, ch);
    } else {
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, coilSize * 0.42, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // PC Man Titan RTX 5090 Dual Spinning GPU Cooling Fans behind shoulders
  if (charId === 'pcman' && rtxActive) {
    const fanR = radius * 0.34;
    const fanSpin = time * 26;
    for (const fx of [ox + torsoLeftX * scale - fanR * 0.5, ox + torsoRightX * scale + fanR * 0.5]) {
      const fy = shoulderY - radius * 0.08;
      ctx.save();
      ctx.translate(fx, fy);
      ctx.fillStyle = 'rgba(6, 78, 59, 0.85)';
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, fanR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.rotate(fanSpin);
      ctx.fillStyle = '#34d399';
      for (let b = 0; b < 4; b++) {
        ctx.rotate(Math.PI / 2);
        ctx.fillRect(-2, -fanR * 0.82, 4, fanR * 0.72);
      }
      ctx.restore();
      drawFastGlow(ctx, fx, fy, fanR * 1.4, '#10b981', alphaOverride * 0.45);
    }
  }

  // PC Man Titan Sound Screen Deployed Shoulder Speakers
  if (charId === 'pcman' && soundScreenActive) {
    const bass = Math.abs(Math.sin(time * 16));
    const spkOffset = radius * (0.68 + bass * 0.09);
    for (const dir of [-1, 1] as const) {
      const sx = dir * spkOffset;
      const sy = shoulderY - radius * 0.14;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(dir * 0.16);
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.fillRect(-radius * 0.18, -radius * 0.28, radius * 0.36, radius * 0.56);
      ctx.strokeRect(-radius * 0.18, -radius * 0.28, radius * 0.36, radius * 0.56);
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.arc(0, -radius * 0.1, radius * (0.09 + bass * 0.03), 0, Math.PI * 2);
      ctx.arc(0, radius * 0.11, radius * (0.1 + bass * 0.03), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.4 + bass * 0.45})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(dir * radius * 0.1, 0, radius * (0.34 + bass * 0.18), dir > 0 ? -0.8 : Math.PI - 0.8, dir > 0 ? 0.8 : Math.PI + 0.8);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Upgrade Titan TV Man Rear Purple Shoulder Claws (rendered behind torso/arms; always purple — laser heal goes to Core)
  if (charId === 'tvman') {
    const clawBounce = Math.sin(time * 2.2) * 2.4 - 5.5 * lobbyTvEmote;
    const clawSrcY = 4; // skip top-left JPEG border speck while preserving full claws
    const leftClawW = Math.max(2, Math.max(0, torsoLeftX - 3)); // 0..42 (stops strictly before left ear TV)
    const rightClawX = Math.min(sw - 2, torsoRightX + 3); // 83..124 (starts strictly after right ear TV)
    const clawH = Math.max(2, neckY + 4 - clawSrcY);
    ctx.save();
    ctx.translate(0, sitDrop + clawBounce);
    ctx.drawImage(imgCanvas, 0, clawSrcY, leftClawW, clawH, ox, oy + clawSrcY * scale, leftClawW * scale, clawH * scale);
    ctx.drawImage(
      imgCanvas,
      rightClawX,
      clawSrcY,
      sw - rightClawX,
      clawH,
      ox + rightClawX * scale,
      oy + clawSrcY * scale,
      (sw - rightClawX) * scale,
      clawH * scale
    );
    const clawGlowAlpha = 0.38 + Math.sin(time * 5) * 0.1 + lobbyTvEmote * 0.48;
    drawFastGlow(ctx, ox + sw * 0.16 * scale, oy + sh * 0.16 * scale, radius * (0.28 + lobbyTvEmote * 0.14), '#a855f7', alphaOverride * clawGlowAlpha);
    drawFastGlow(ctx, ox + sw * 0.84 * scale, oy + sh * 0.16 * scale, radius * (0.28 + lobbyTvEmote * 0.14), '#a855f7', alphaOverride * clawGlowAlpha);
    ctx.restore();
  }

  // Upgrade Titan Speaker Man Rear Shoulder Speakers (rendered independently from arms so arms can cross/swing cleanly!)
  if (charId === 'speakerman') {
    const blasting = speakerSoundBlastProgress >= 0.19;
    const idleBass = !isMoving ? Math.pow(Math.max(0, Math.sin(time * 5.2)), 4) : 0;
    const grooveBass = lobbySpeakerGroove > 0.2 ? Math.abs(Math.sin(time * 12)) * lobbySpeakerGroove : 0;
    const bass = blasting ? Math.abs(Math.sin(time * 32)) : Math.max(idleBass * 0.45, grooveBass);
    const spkShakeX = blasting ? Math.sin(time * 48) * 2.2 : grooveBass * Math.sin(time * 28) * 1.3;
    const spkShakeY = blasting ? Math.cos(time * 42) * 1.8 : -bass * 2.2;
    const leftSpkEnd = Math.round(sw * 0.305);
    const rightSpkStart = Math.round(sw * 0.695);
    const spkTopY = Math.round(sh * 0.03);
    const spkBotY = Math.round(sh * 0.34);
    const spkH = Math.max(2, spkBotY - spkTopY);

    ctx.save();
    ctx.translate(spkShakeX, sitDrop + idleBreathe * 0.35 + spkShakeY);
    ctx.drawImage(imgCanvas, 0, spkTopY, leftSpkEnd, spkH, ox, oy + spkTopY * scale, leftSpkEnd * scale, spkH * scale);
    ctx.drawImage(
      imgCanvas,
      rightSpkStart,
      spkTopY,
      sw - rightSpkStart,
      spkH,
      ox + rightSpkStart * scale,
      oy + spkTopY * scale,
      (sw - rightSpkStart) * scale,
      spkH * scale
    );
    const spkGlow = blasting ? 0.72 + bass * 0.28 : 0.28 + bass * 0.55;
    drawFastGlow(ctx, ox + sw * 0.16 * scale, oy + sh * 0.19 * scale, radius * (blasting ? 0.44 : 0.26 + bass * 0.14), '#ef4444', alphaOverride * spkGlow);
    drawFastGlow(ctx, ox + sw * 0.84 * scale, oy + sh * 0.19 * scale, radius * (blasting ? 0.44 : 0.26 + bass * 0.14), '#ef4444', alphaOverride * spkGlow);

    // Subtle pulsing sonic wave arcs from shoulder speakers during Speaker Man lobby bass groove
    if (lobbySpeakerGroove > 0.25) {
      const waveProg = (time * 2.4) % 1;
      ctx.save();
      ctx.strokeStyle = `rgba(239, 68, 68, ${(1 - waveProg) * 0.75 * lobbySpeakerGroove})`;
      ctx.lineWidth = 2.2;
      const wRad = radius * (0.22 + waveProg * 0.42);
      ctx.beginPath();
      ctx.arc(ox + sw * 0.12 * scale, oy + sh * 0.15 * scale, wRad, Math.PI * 0.65, Math.PI * 1.35);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(ox + sw * 0.88 * scale, oy + sh * 0.15 * scale, wRad, -Math.PI * 0.35, Math.PI * 0.35);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  const execStrideAmp = charId === 'executioner' ? (execAstroSpeedActive ? 0.68 : 0.58) : 0.46;
  const execLiftAmp = charId === 'executioner' ? (execAstroSpeedActive ? 12 : 9.5) : 7;
  const legSwing = isDashing || (charId === 'titan' && titanRushActive)
    ? -0.48
    : isMoving
      ? Math.sin(walkPhase) * execStrideAmp
      : 0;
  const legLiftL = titanRushActive ? 3 : isMoving ? Math.max(0, Math.sin(walkPhase)) * execLiftAmp : 0;
  let legLiftR = titanRushActive ? 4 : isMoving ? Math.max(0, -Math.sin(walkPhase)) * execLiftAmp : 0;

  let stompLegAngleOffset = 0;
  if (charId === 'pcman' && stompProgress > 0) {
    if (stompProgress >= 0.24 && stompProgress < 0.375) {
      const liftU = (stompProgress - 0.24) / 0.135;
      legLiftR += liftU * radius * 0.56;
      stompLegAngleOffset = -1.05 * liftU;
    } else if (stompProgress >= 0.375 && stompProgress < 0.62) {
      const slamU = Math.max(0, 1 - (stompProgress - 0.375) / 0.245);
      stompLegAngleOffset = 0.28 * slamU;
    }
  }

  // 1. Back Leg
  const legH = sh - waistY;
  const hipY = oy + waistY * scale + sitDrop;
  const legLSrcX = charId === 'titan' ? torsoLeftX : Math.max(0, torsoLeftX - 1);
  const legLSrcW = Math.max(2, midX + 1 - legLSrcX);
  const legLPivotX = (torsoLeftX + midX) * 0.5;
  const backLegAngle =
    lobbySit > 0
      ? -1.22 * lobbySit + Math.sin(time * 7) * 0.08 * lobbySit
      : legSwing;

  if (articulatedKnees) {
    const halfH = Math.round(legH / 2);
    const kneeBend = isMoving ? Math.max(0, Math.sin(walkPhase * 2)) * 0.55 : isDashing || titanRushActive ? 0.35 : 0;
    const upperAngle = lobbySit > 0 ? backLegAngle : backLegAngle * 0.6;
    const lowerAngle =
      lobbySit > 0
        ? 0.08 + Math.sin(time * 7) * 0.08 * lobbySit
        : upperAngle - kneeBend;

    ctx.save();
    ctx.translate(ox + legLPivotX * scale, hipY - legLiftL);
    ctx.rotate(upperAngle);
    ctx.drawImage(imgCanvas, legLSrcX, waistY, legLSrcW, halfH, (legLSrcX - legLPivotX) * scale, -2, legLSrcW * scale, halfH * scale + 2);
    ctx.translate(0, halfH * scale);
    ctx.rotate(lowerAngle - upperAngle);
    ctx.drawImage(imgCanvas, legLSrcX, waistY + halfH, legLSrcW, legH - halfH, (legLSrcX - legLPivotX) * scale, 0, legLSrcW * scale, (legH - halfH) * scale + 2);
    ctx.restore();
  } else {
    ctx.save();
    ctx.translate(ox + legLPivotX * scale, hipY - legLiftL);
    ctx.rotate(backLegAngle);
    ctx.drawImage(imgCanvas, legLSrcX, waistY, legLSrcW, legH, (legLSrcX - legLPivotX) * scale, -2, legLSrcW * scale, legH * scale + 2);
    ctx.restore();
  }

  // 2. Front Leg
  const legRSrcX = Math.max(0, midX - 1);
  const legRSrcEnd = Math.min(sw, torsoRightX + 1);
  const legRSrcW = Math.max(2, legRSrcEnd - legRSrcX);
  const legRPivotX = (midX + torsoRightX) * 0.5;
  const frontLegAngle =
    lobbySit > 0
      ? -1.05 * lobbySit - Math.sin(time * 7) * 0.08 * lobbySit
      : charId === 'pcman' && stompProgress > 0.24 && stompProgress < 0.62
        ? stompLegAngleOffset
        : isDashing || titanRushActive
          ? -0.35
          : -legSwing;

  if (articulatedKnees) {
    const halfH = Math.round(legH / 2);
    const kneeBend =
      charId === 'pcman' && stompProgress >= 0.24 && stompProgress < 0.375
        ? ((stompProgress - 0.24) / 0.135) * 0.75
        : isMoving
          ? Math.max(0, -Math.sin(walkPhase * 2)) * 0.55
          : isDashing || titanRushActive
            ? 0.35
            : 0;
    const upperAngle = lobbySit > 0 ? frontLegAngle : frontLegAngle * 0.6;
    const lowerAngle =
      lobbySit > 0
        ? 0.12 - Math.sin(time * 7) * 0.08 * lobbySit
        : upperAngle - kneeBend;

    ctx.save();
    ctx.translate(ox + legRPivotX * scale, hipY - legLiftR);
    ctx.rotate(upperAngle);
    ctx.drawImage(imgCanvas, legRSrcX, waistY, legRSrcW, halfH, (legRSrcX - legRPivotX) * scale, -2, legRSrcW * scale, halfH * scale + 2);
    ctx.translate(0, halfH * scale);
    ctx.rotate(lowerAngle - upperAngle);
    ctx.drawImage(imgCanvas, legRSrcX, waistY + halfH, legRSrcW, legH - halfH, (legRSrcX - legRPivotX) * scale, 0, legRSrcW * scale, (legH - halfH) * scale + 2);
    ctx.restore();
  } else {
    ctx.save();
    ctx.translate(ox + legRPivotX * scale, hipY - legLiftR);
    ctx.rotate(frontLegAngle);
    ctx.drawImage(imgCanvas, legRSrcX, waistY, legRSrcW, legH, (legRSrcX - legRPivotX) * scale, -2, legRSrcW * scale, legH * scale + 2);
    ctx.restore();
  }

  // Ground stomp shock-ring right beneath PC Man's stomping foot
  if (charId === 'pcman' && stompProgress >= 0.375 && stompProgress < 0.58) {
    const impactU = (stompProgress - 0.375) / 0.205;
    ctx.save();
    ctx.strokeStyle = '#c084fc';
    ctx.globalAlpha = alphaOverride * (1 - impactU);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(ox + legRPivotX * scale, oy + drawH, radius * (0.5 + impactU * 1.35), radius * (0.18 + impactU * 0.45), 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 3. Back Arm (for TV Man: draw shoulder TV separately, and draw swinging sword-arm over torso when slashing/slamming/spinning/inspecting!)
  const tvmanBackArmInFront =
    charId === 'tvman' &&
    (tvmanSpinActive || lobbyTvEmote > 0.22 || ((attackKind === 'tv_sword_slash' || attackKind === 'tv_sword_slam') && attackSwing > 0));

  const drawTvmanBackArmAndSword = () => {
    const shTvSrcX = Math.round(sw * 0.145); // x=18 (full outer frame of left shoulder TV)
    const armBodyX = Math.round(sw * 0.218); // x=27 (left edge of arm shaft right of hilt)
    const shTvEndY = Math.round(sh * 0.488); // y=58 (bottom edge of shoulder TV)
    const upperH = Math.max(2, shTvEndY - armTopY);
    const armDestY = (armTopY - (neckY + sh * 0.05)) * scale;
    const tvColorHex =
      tvmanScreenMode === 'red' ? '#ef4444' : tvmanScreenMode === 'orange' ? '#f97316' : '#ffffff';

    const drawLeftShoulderTvOverlay = () => {
      const lScrX = (sw * 0.1855 - torsoLeftX) * scale;
      const lScrY = (sh * 0.3361 - (neckY + sh * 0.05)) * scale;
      const lScrW = sw * 0.0403 * scale;
      const lScrH = sh * 0.1345 * scale;
      const tvLit = tvmanScreenActive || attackKind === 'tv_screen_mode' || lobbyTvEmote > 0.25;
      if (tvLit) {
        const litAlpha = tvmanScreenActive ? 0.92 : lobbyTvEmote > 0.25 ? 0.88 * lobbyTvEmote : 0.72 * castAnim;
        ctx.fillStyle = tvColorHex;
        ctx.globalAlpha = alphaOverride * litAlpha;
        ctx.fillRect(lScrX, lScrY, lScrW, lScrH);
        ctx.globalAlpha = alphaOverride;
        drawFastGlow(
          ctx,
          lScrX + lScrW / 2,
          lScrY + lScrH / 2,
          radius * 0.38,
          tvColorHex,
          alphaOverride * (tvmanScreenActive ? 0.85 : Math.max(0.45, 0.72 * lobbyTvEmote))
        );
      } else {
        ctx.fillStyle = tvColorHex;
        ctx.globalAlpha = alphaOverride * 0.32;
        ctx.fillRect(lScrX, lScrY, lScrW, lScrH);
        ctx.globalAlpha = alphaOverride;
      }
    };

    if (tvmanHandTeleportHideArm) {
      // Keep only the shoulder TV pod on the shoulder while the arm+sword teleports through the portal
      const podW = Math.max(2, Math.round(sw * 0.258) - shTvSrcX);
      ctx.save();
      ctx.translate(ox + torsoLeftX * scale, shoulderY);
      ctx.drawImage(
        imgCanvas,
        shTvSrcX,
        armTopY,
        podW,
        upperH,
        (shTvSrcX - torsoLeftX) * scale,
        armDestY,
        podW * scale,
        upperH * scale
      );
      drawLeftShoulderTvOverlay();
      ctx.restore();
      drawFastGlow(ctx, ox + (torsoLeftX - 16) * scale, shoulderY + radius * 0.16, radius * 0.42, '#c084fc', alphaOverride * 0.9);
      return;
    }

    // Unified Left Shoulder TV + Left Arm + Sword rotating together as one rigid limb
    ctx.save();
    ctx.translate(ox + torsoLeftX * scale + backArmThrust, shoulderY);
    ctx.rotate(backArmAngle);

    // 1) Upper Arm + Left Shoulder TV pod (x=18..46, y=37..58) — zero seam, never detaches!
    const upperW = Math.max(2, torsoLeftX + 1 - shTvSrcX);
    ctx.drawImage(
      imgCanvas,
      shTvSrcX,
      armTopY,
      upperW,
      upperH,
      (shTvSrcX - torsoLeftX) * scale,
      armDestY,
      upperW * scale,
      upperH * scale
    );

    // 2) Lower Left Arm below Shoulder TV (x=27..46, y=58..80)
    const lowerEndY = Math.round(sh * 0.672); // y=80
    const lowerH = Math.max(2, lowerEndY - shTvEndY);
    const armBodyW = Math.max(2, torsoLeftX + 1 - armBodyX);
    ctx.drawImage(
      imgCanvas,
      armBodyX,
      shTvEndY,
      armBodyW,
      lowerH,
      (armBodyX - torsoLeftX) * scale,
      (shTvEndY - (neckY + sh * 0.05)) * scale,
      armBodyW * scale,
      lowerH * scale
    );

    drawLeftShoulderTvOverlay();

    // 3) Purple Energy Sword (x=16..27, y=59..119) — cleanly separated from shoulder TV & lower arm
    if (!tvmanSwordLost) {
      const swordSrcX = Math.round(sw * 0.128); // x=16
      const swordSrcW = Math.max(2, armBodyX - swordSrcX);
      const swordSrcY = Math.round(sh * 0.496); // y=59
      const swordSrcH = Math.max(2, sh - swordSrcY);
      ctx.drawImage(
        imgCanvas,
        swordSrcX,
        swordSrcY,
        swordSrcW,
        swordSrcH,
        (swordSrcX - torsoLeftX) * scale,
        (swordSrcY - (neckY + sh * 0.05)) * scale,
        swordSrcW * scale,
        swordSrcH * scale
      );
      const swordGlow =
        tvmanSpinActive || ((attackKind === 'tv_sword_slash' || attackKind === 'tv_sword_slam') && attackSwing > 0)
          ? 0.92
          : lobbyTvEmote > 0.25
            ? 0.35 + lobbyTvEmote * 0.58
            : 0.34 + Math.sin(time * 4.5) * 0.1;
      const tipX = (sw * 0.175 - torsoLeftX) * scale;
      const tipY = (sh * 0.88 - (neckY + sh * 0.05)) * scale;
      drawFastGlow(ctx, tipX, tipY, radius * (swordGlow > 0.5 ? 0.56 : 0.32), '#c084fc', alphaOverride * swordGlow);
      if (swordGlow > 0.5) {
        drawStarFlare(ctx, tipX, tipY, radius * 0.44, '#f3e8ff', alphaOverride * 0.9);
      }
    }
    ctx.restore();
  };

  if (charId === 'tvman') {
    if (!tvmanBackArmInFront) {
      drawTvmanBackArmAndSword();
    }
  } else {
    const backArmSrcX = charId === 'speakerman' ? Math.round(sw * 0.11) : 0;
    const backArmSrcW =
      charId === 'pcman'
        ? torsoLeftX - 3
        : charId === 'titan'
          ? torsoLeftX
          : charId === 'speakerman'
            ? Math.max(2, torsoLeftX - backArmSrcX)
            : torsoLeftX + 2;
    const backArmH =
      charId === 'pcman'
        ? Math.min(armH, waistY - armTopY + 8)
        : charId === 'titan'
          ? Math.max(2, Math.min(armH, waistY - armTopY))
          : armH;
    const armDestY = -(neckY - armTopY + sh * 0.05) * scale;
    ctx.save();
    ctx.translate(ox + torsoLeftX * scale + backArmThrust, shoulderY);
    ctx.rotate(backArmAngle);
    ctx.drawImage(
      imgCanvas,
      backArmSrcX,
      armTopY,
      backArmSrcW,
      backArmH,
      (backArmSrcX - torsoLeftX) * scale,
      armDestY,
      backArmSrcW * scale,
      backArmH * scale
    );
    if (charId !== 'titan' && charId !== 'pcman' && charId !== 'speakerman' && attackKind === 'lasers' && castAnim > 0.15) {
      drawStarFlare(ctx, backBlasterLocalX, blasterLocalY, radius * 0.48 * Math.max(0.65, castAnim), accent, alphaOverride);
    }
    if (charId === 'speakerman' && (speakerSpinActive || (attackKind === 'speaker_blasters' && castAnim > 0.1) || lobbySpeakerGroove > 0.35)) {
      const mAlpha = speakerSpinActive
        ? 0.9
        : lobbySpeakerGroove > 0.35
          ? (0.45 + Math.abs(Math.sin(time * 12)) * 0.45) * lobbySpeakerGroove
          : Math.max(0.55, castAnim);
      drawFastGlow(ctx, backBlasterLocalX, blasterLocalY, radius * 0.48, '#ef4444', alphaOverride * mAlpha);
      drawStarFlare(ctx, backBlasterLocalX, blasterLocalY, radius * 0.38 * mAlpha, '#fecaca', alphaOverride);
    }
    ctx.restore();
  }

  // Titan Shoulder Cannons (cropped outside mini-cameras so cannons stay complete & recoil cleanly!)
  const cannonRecoilY = charId === 'titan' && attackKind === 'shoulder_orbs' && castAnim > 0 ? -castWave * 4.5 : 0;
  const cannonRecoilX = charId === 'titan' && attackKind === 'shoulder_orbs' && castAnim > 0 ? -castWave * 3.5 : 0;
  if (charId === 'titan') {
    const leftCannonSrcW = Math.max(2, torsoLeftX - 4);
    const cannonTopY = 5;
    const cannonSrcH = Math.max(2, neckY + 4 - cannonTopY);
    const rightCannonSrcX = Math.min(sw - 2, torsoRightX + 6);
    const rightCannonSrcW = Math.max(2, sw - rightCannonSrcX);

    // Left shoulder cannon
    ctx.save();
    ctx.translate(cannonRecoilX, idleBreathe * 0.35 + sitDrop + cannonRecoilY);
    ctx.drawImage(
      imgCanvas,
      0,
      cannonTopY,
      leftCannonSrcW,
      cannonSrcH,
      ox,
      oy + cannonTopY * scale,
      leftCannonSrcW * scale,
      cannonSrcH * scale
    );
    ctx.restore();
  }

  // 4. Torso
  const torsoW = charId === 'titan' ? torsoRightX - torsoLeftX + 1 : torsoRightX - torsoLeftX;
  const torsoH = waistY - neckY + 3;
  const breatheScale = 1 + Math.sin(time * 3.1) * 0.025;
  ctx.save();
  ctx.translate(0, oy + waistY * scale + sitDrop);
  ctx.scale(1, breatheScale);
  ctx.drawImage(
    imgCanvas,
    torsoLeftX,
    neckY,
    torsoW,
    torsoH,
    ox + torsoLeftX * scale,
    -torsoH * scale + 2,
    torsoW * scale,
    torsoH * scale
  );
  // TV Man Waist/Belt TV Screen glow overlay (x=56..72, y=68..73)
  if (charId === 'tvman') {
    const tvColorHex =
      tvmanScreenMode === 'red' ? '#ef4444' : tvmanScreenMode === 'orange' ? '#f97316' : '#ffffff';
    const wScrX = ox + sw * 0.4516 * scale;
    const wScrY = -torsoH * scale + 2 + (sh * 0.5714 - neckY) * scale;
    const wScrW = sw * 0.129 * scale;
    const wScrH = sh * 0.042 * scale;
    if (tvmanScreenActive || attackKind === 'tv_screen_mode' || lobbyTvEmote > 0.25) {
      ctx.fillStyle = tvColorHex;
      ctx.globalAlpha = alphaOverride * (tvmanScreenActive ? 0.92 : lobbyTvEmote > 0.25 ? 0.88 * lobbyTvEmote : 0.72 * castAnim);
      ctx.fillRect(wScrX, wScrY, wScrW, wScrH);
      ctx.globalAlpha = alphaOverride;
      drawFastGlow(
        ctx,
        wScrX + wScrW / 2,
        wScrY + wScrH / 2,
        radius * 0.36,
        tvColorHex,
        alphaOverride * (tvmanScreenActive ? 0.85 : Math.max(0.45, 0.72 * lobbyTvEmote))
      );
    } else {
      ctx.fillStyle = tvColorHex;
      ctx.globalAlpha = alphaOverride * 0.32;
      ctx.fillRect(wScrX, wScrY, wScrW, wScrH);
      ctx.globalAlpha = alphaOverride;
    }
  }
  ctx.restore();

  // Chest Core Reactor Glow (Normal Mode glowing reactor; armored plate in Battle Mode glows subtler cyan edge)
  const pcmanCoreFiring = charId === 'pcman' && (coreLaserActive || (attackKind === 'lasers' && castAnim > 0.15));
  const tvmanCoreAbsorbing = charId === 'tvman' && tvmanClawAbsorb > 0;
  const speakerCoreFiring = charId === 'speakerman' && speakerCoreLaserActive;
  const titanArmored = charId === 'titan' && titanBattleMode;
  const coreGlow = isFlaming || pcmanCoreFiring || tvmanCoreAbsorbing || speakerCoreFiring || (charId === 'tvman' && tvmanCoreLaserActive)
    ? 1.55 + Math.sin(time * 28) * 0.22
    : titanModeSwitchProgress > 0
      ? 1.35 + Math.sin(titanModeSwitchProgress * Math.PI) * 0.5
      : castAnim > 0
        ? 1.2 + castWave * 0.3
        : lobbyFlex > 0
          ? 1.15 + lobbyFlex * 0.45
          : titanArmored
            ? 0.32 + Math.sin(time * 5) * 0.08
            : 0.65 + Math.sin(time * 6) * 0.15;
  const coreColor = tvmanCoreAbsorbing ? '#4ade80' : accent;
  if (charId !== 'executioner') {
    drawFastGlow(
      ctx,
      coreX,
      coreY,
      radius * (titanArmored ? 0.36 : 0.52) * coreGlow,
      coreColor,
      alphaOverride * (isFlaming || pcmanCoreFiring || speakerCoreFiring || tvmanCoreAbsorbing || lobbyFlex > 0.3 ? 0.94 : titanArmored ? 0.42 : 0.7)
    );
  } else if (execSoundBlastAnim > 0 || execScytheLaserActive) {
    const pulse = execScytheLaserActive ? 0.8 + Math.sin(time * 24) * 0.2 : Math.sin(execSoundBlastAnim * Math.PI);
    drawFastGlow(ctx, ox + torsoLeftX * scale, shoulderY, radius * 0.48 * pulse, '#ef4444', alphaOverride * 0.85);
    drawFastGlow(ctx, ox + torsoRightX * scale, shoulderY, radius * 0.48 * pulse, '#ef4444', alphaOverride * 0.85);
  }
  if (pcmanCoreFiring) {
    drawStarFlare(ctx, coreX, coreY, radius * 0.62, '#67e8f9', alphaOverride * 0.95);
  }
  if (speakerCoreFiring) {
    drawStarFlare(ctx, coreX, coreY, radius * 0.66, '#fecaca', alphaOverride * 0.98);
  }
  if (tvmanCoreAbsorbing) {
    drawStarFlare(ctx, coreX, coreY, radius * 0.62, '#bbf7d0', alphaOverride * 0.95);
  } else if (charId === 'tvman' && tvmanCoreLaserActive) {
    drawStarFlare(ctx, coreX, coreY, radius * 0.65, '#e9d5ff', alphaOverride * 0.95);
  }

  // 5. Head (plus Titan's side mini-cameras & TV Man's full ear TVs)
  const headBobY = oy + neckY * scale + idleBreathe * 0.5 + sitDrop;
  const headTilt =
    hitFlash > 0
      ? -0.18
      : charId === 'speakerman' && speakerSoundBlastProgress > 0
        ? speakerSoundBlastProgress < 0.19
          ? 0.12
          : -0.22 * Math.sin(Math.min(1, (speakerSoundBlastProgress - 0.19) / 0.81) * Math.PI)
        : charId === 'pcman' && stompProgress > 0 && stompProgress < 0.30
          ? 0.14
          : charId === 'executioner' && attackKind === 'scythe_slash' && attackSwing > 0
            ? ((1 - attackSwing) < 0.28 ? -0.18 * ((1 - attackSwing) / 0.28) : 0.22 * attackSwing)
            : attackSwing > 0
              ? 0.1 * swingWave
              : lobbyScratch > 0
                ? -0.18 * lobbyScratch + Math.sin(time * 18) * 0.04 * lobbyScratch
                : lobbySit > 0
                  ? Math.sin(time * 6) * 0.08 * lobbySit
                  : lobbyTvEmote > 0
                    ? -0.14 * lobbyTvEmote
                    : lobbySpeakerGroove > 0
                      ? Math.sin(time * 10.4) * 0.095 * lobbySpeakerGroove
                      : isMoving
                        ? Math.sin(walkPhase * 2) * (charId === 'executioner' ? 0.08 : 0.05) - (charId === 'executioner' ? 0.04 : 0)
                        : charId === 'speakerman'
                          ? Math.sin(time * 5.2) * 0.065
                          : charId === 'tvman'
                            ? Math.sin(time * 1.4) * 0.045
                            : Math.sin(time * 2.2) * 0.03;
  const headSrcX =
    charId === 'titan'
      ? Math.max(0, torsoLeftX - 3)
      : charId === 'tvman'
        ? Math.max(0, torsoLeftX - 3)
        : charId === 'speakerman'
          ? Math.round(sw * 0.27)
          : charId === 'pcman'
            ? Math.round(sw * 0.18)
            : 0;
  const headSrcEnd =
    charId === 'titan'
      ? Math.min(sw, torsoRightX + 5)
      : charId === 'tvman'
        ? Math.min(sw, torsoRightX + 3)
        : charId === 'speakerman'
          ? Math.round(sw * 0.73)
          : charId === 'pcman'
            ? Math.round(sw * 0.82)
            : sw;
  const headSrcW = Math.max(2, headSrcEnd - headSrcX);
  const headSrcH = charId === 'titan' || charId === 'executioner' || charId === 'tvman' || charId === 'speakerman' ? neckY : neckY + 2;
  ctx.save();
  ctx.translate(0, headBobY);
  ctx.rotate(headTilt);
  ctx.drawImage(
    imgCanvas,
    headSrcX,
    0,
    headSrcW,
    headSrcH,
    ox + headSrcX * scale,
    -headSrcH * scale,
    headSrcW * scale,
    headSrcH * scale
  );

  // TV Man Left & Right Ear TV Screens (x=45..49 & x=75..79, y=13..25)
  if (charId === 'tvman') {
    const tvColorHex =
      tvmanScreenMode === 'red' ? '#ef4444' : tvmanScreenMode === 'orange' ? '#f97316' : '#ffffff';
    const earY = -headSrcH * scale + sh * 0.109 * scale;
    const earH = sh * 0.109 * scale;
    const earW = sw * 0.0403 * scale;
    const earL = ox + sw * 0.3629 * scale;
    const earR = ox + sw * 0.6048 * scale;
    if (tvmanScreenActive || attackKind === 'tv_screen_mode' || lobbyTvEmote > 0.25) {
      ctx.fillStyle = tvColorHex;
      ctx.globalAlpha = alphaOverride * (tvmanScreenActive ? 0.94 : lobbyTvEmote > 0.25 ? 0.9 * lobbyTvEmote : 0.75 * castAnim);
      ctx.fillRect(earL, earY, earW, earH);
      ctx.fillRect(earR, earY, earW, earH);
      ctx.globalAlpha = alphaOverride;
      drawFastGlow(ctx, earL + earW / 2, earY + earH / 2, radius * 0.34, tvColorHex, alphaOverride * (tvmanScreenActive ? 0.85 : Math.max(0.45, 0.75 * lobbyTvEmote)));
      drawFastGlow(ctx, earR + earW / 2, earY + earH / 2, radius * 0.34, tvColorHex, alphaOverride * (tvmanScreenActive ? 0.85 : Math.max(0.45, 0.75 * lobbyTvEmote)));
    } else {
      ctx.fillStyle = tvColorHex;
      ctx.globalAlpha = alphaOverride * 0.34;
      ctx.fillRect(earL, earY, earW, earH);
      ctx.fillRect(earR, earY, earW, earH);
      ctx.globalAlpha = alphaOverride;
    }
  }

  // PC Man Titan Monitor Screen Attack Overlays
  if (charId === 'pcman') {
    const scrX = ox + sw * 0.33 * scale;
    const scrY = -headSrcH * scale + sh * 0.095 * scale;
    const scrW = sw * 0.34 * scale;
    const scrH = sh * 0.105 * scale;
    if (soundScreenActive) {
      ctx.fillStyle = `rgba(255, 255, 255, ${0.82 + Math.sin(time * 24) * 0.16})`;
      ctx.fillRect(scrX, scrY, scrW, scrH);
      ctx.fillStyle = '#0ea5e9';
      for (let b = 0; b < 5; b++) {
        const bh = scrH * (0.28 + Math.abs(Math.sin(time * 18 + b * 1.1)) * 0.68);
        ctx.fillRect(scrX + b * (scrW / 5) + 1, scrY + scrH - bh, scrW / 5 - 2, bh);
      }
    } else if (pcmanCoreFiring) {
      ctx.fillStyle = 'rgba(34, 211, 238, 0.72)';
      ctx.fillRect(scrX, scrY + scrH * 0.35, scrW, scrH * 0.3);
    } else if (stompProgress > 0 && stompProgress < 0.32) {
      ctx.fillStyle = 'rgba(168, 85, 247, 0.65)';
      for (let l = 0; l < 3; l++) {
        const lw = scrW * (0.4 + ((Math.floor(time * 16) + l * 3) % 5) * 0.12);
        ctx.fillRect(scrX + 2, scrY + 2 + l * (scrH / 3), lw, Math.max(1.5, scrH * 0.18));
      }
    } else if (attackKind === 'punch' && attackSwing > 0.1) {
      ctx.fillStyle = '#00f5d4';
      ctx.fillRect(scrX + scrW * 0.12, scrY + scrH * 0.32, scrW * 0.28, scrH * 0.28);
      ctx.fillRect(scrX + scrW * 0.6, scrY + scrH * 0.32, scrW * 0.28, scrH * 0.28);
    } else if (rtxActive) {
      ctx.fillStyle = 'rgba(16, 185, 129, 0.62)';
      ctx.fillRect(scrX, scrY + scrH * 0.3, scrW, scrH * 0.38);
    }
  }
  ctx.restore();

  // Holographic Floating Keyboard near PC Man's right shoulder when typing
  if (charId === 'pcman' && ((stompProgress > 0 && stompProgress < 0.32) || lobbyType > 0.15)) {
    const kbAlpha = stompProgress > 0 ? Math.min(1, stompProgress * 6) : lobbyType;
    const kbX = ox + torsoRightX * scale + radius * 0.28;
    const kbY = shoulderY - radius * 0.32;
    ctx.save();
    ctx.translate(kbX, kbY);
    ctx.rotate(-0.22);
    ctx.globalAlpha = alphaOverride * kbAlpha;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.strokeStyle = stompProgress > 0 ? '#c084fc' : '#00f5d4';
    ctx.lineWidth = 1.6;
    ctx.fillRect(-radius * 0.34, -radius * 0.12, radius * 0.68, radius * 0.24);
    ctx.strokeRect(-radius * 0.34, -radius * 0.12, radius * 0.68, radius * 0.24);
    const activeKey = Math.floor(time * 24) % 6;
    for (let k = 0; k < 6; k++) {
      ctx.fillStyle = k === activeKey ? '#ffffff' : stompProgress > 0 ? '#a855f7' : '#2dd4bf';
      ctx.fillRect(-radius * 0.28 + k * radius * 0.095, -radius * 0.05, radius * 0.07, radius * 0.1);
    }
    ctx.restore();
  }

  // Right shoulder cannon (foreground shoulder)
  if (charId === 'titan') {
    const cannonTopY = 5;
    const cannonSrcH = Math.max(2, neckY + 4 - cannonTopY);
    const rightCannonSrcX = Math.min(sw - 2, torsoRightX + 6);
    const rightCannonSrcW = Math.max(2, sw - rightCannonSrcX);

    ctx.save();
    ctx.translate(cannonRecoilX, idleBreathe * 0.35 + sitDrop + cannonRecoilY);
    ctx.drawImage(
      imgCanvas,
      rightCannonSrcX,
      cannonTopY,
      rightCannonSrcW,
      cannonSrcH,
      ox + rightCannonSrcX * scale,
      oy + cannonTopY * scale,
      rightCannonSrcW * scale,
      cannonSrcH * scale
    );
    ctx.restore();
  }

  // 6. Front Arm + Held Hammer / Knife
  const frontArmSrcX =
    charId === 'pcman'
      ? torsoRightX + 2
      : charId === 'titan' || charId === 'speakerman'
        ? torsoRightX + 1
        : charId === 'tvman'
          ? torsoRightX
          : torsoRightX - 2;
  const frontArmSrcW =
    charId === 'speakerman'
      ? Math.max(2, Math.round(sw * 0.895) - frontArmSrcX)
      : sw - frontArmSrcX;
  const frontArmH =
    charId === 'pcman'
      ? Math.min(armH, waistY - armTopY + 2)
      : charId === 'tvman'
        ? Math.min(armH, Math.round(sh * 0.672) - armTopY)
        : armH;
  const frontArmDestX =
    charId === 'pcman'
      ? 2 * scale
      : charId === 'titan' || charId === 'speakerman'
        ? 1 * scale
        : charId === 'tvman'
          ? 0
          : -2 * scale;
  const armDestYShared = (armTopY - (neckY + sh * 0.05)) * scale;
  ctx.save();
  ctx.translate(ox + torsoRightX * scale + frontArmThrust, shoulderY);
  ctx.rotate(frontArmAngle);
  ctx.drawImage(
    imgCanvas,
    frontArmSrcX,
    armTopY,
    frontArmSrcW,
    frontArmH,
    frontArmDestX,
    armDestYShared,
    frontArmSrcW * scale,
    frontArmH * scale
  );
  // TV Man Right Shoulder TV Screen overlay (x=97..101, y=40..55)
  if (charId === 'tvman') {
    const tvColorHex =
      tvmanScreenMode === 'red' ? '#ef4444' : tvmanScreenMode === 'orange' ? '#f97316' : '#ffffff';
    const rScrX = (sw * 0.7823 - torsoRightX) * scale;
    const rScrY = (sh * 0.3361 - (neckY + sh * 0.05)) * scale;
    const rScrW = sw * 0.0403 * scale;
    const rScrH = sh * 0.1345 * scale;
    if (tvmanScreenActive || attackKind === 'tv_screen_mode' || lobbyTvEmote > 0.25) {
      ctx.fillStyle = tvColorHex;
      ctx.globalAlpha = alphaOverride * (tvmanScreenActive ? 0.92 : lobbyTvEmote > 0.25 ? 0.88 * lobbyTvEmote : 0.72 * castAnim);
      ctx.fillRect(rScrX, rScrY, rScrW, rScrH);
      ctx.globalAlpha = alphaOverride;
      drawFastGlow(ctx, rScrX + rScrW / 2, rScrY + rScrH / 2, radius * 0.38, tvColorHex, alphaOverride * (tvmanScreenActive ? 0.85 : Math.max(0.45, 0.72 * lobbyTvEmote)));
    } else {
      ctx.fillStyle = tvColorHex;
      ctx.globalAlpha = alphaOverride * 0.32;
      ctx.fillRect(rScrX, rScrY, rScrW, rScrH);
      ctx.globalAlpha = alphaOverride;
    }
  }

  // Speaker Man Blaster Muzzle Flash & Held / Twirling Knife
  if (charId === 'speakerman' && (speakerSpinActive || (attackKind === 'speaker_blasters' && castAnim > 0.1))) {
    const mAlpha = speakerSpinActive ? 0.9 : Math.max(0.55, castAnim);
    drawFastGlow(ctx, frontBlasterLocalX, blasterLocalY, radius * 0.5, '#ef4444', alphaOverride * mAlpha);
    drawStarFlare(ctx, frontBlasterLocalX, blasterLocalY, radius * 0.42 * mAlpha, '#fecaca', alphaOverride);
  }
  if (charId === 'speakerman' && attackKind === 'speaker_knife' && attackSwing > 0 && !speakerKnifeMissing) {
    const prog = 1 - attackSwing;
    const kRot = prog < 0.25 ? -0.85 : 0.45 + ((prog - 0.25) / 0.75) * 0.55;
    ctx.save();
    ctx.translate(frontBlasterLocalX * 0.88, blasterLocalY * 0.92);
    drawSpeakerKnifeAsset(ctx, radius * 1.15, kRot, 0.92, time);
    ctx.restore();
  } else if (charId === 'speakerman' && lobbySpeakerGroove > 0.28 && !speakerKnifeMissing) {
    ctx.save();
    ctx.translate(frontBlasterLocalX * 0.9, blasterLocalY * 0.96);
    drawSpeakerKnifeAsset(ctx, radius * 1.05, time * 11, 0.78 * lobbySpeakerGroove, time);
    ctx.restore();
  }

  // Titan Arm Cannon Shot muzzle flash right on barrel tip!
  if (charId === 'titan' && attackKind === 'arm_cannon' && castAnim > 0.1) {
    drawFastGlow(ctx, frontBlasterLocalX, blasterLocalY, radius * 0.62 * Math.max(0.5, castAnim), '#38bdf8', alphaOverride);
    drawStarFlare(ctx, frontBlasterLocalX, blasterLocalY, radius * 0.52 * Math.max(0.5, castAnim), '#7dd3fc', alphaOverride);
  }

  // Titan Battle Mode Hammer held in hand (hidden when thrown!)
  const showHeldHammer =
    charId === 'titan' &&
    titanBattleMode &&
    !titanHammerThrown &&
    (titanModeSwitchProgress === 0 || titanModeSwitchProgress >= 0.45);
  if (showHeldHammer) {
    const gripX = frontBlasterLocalX * 0.56;
    const gripY = blasterLocalY * 0.78;
    let hammerRot = 0.24;
    let hammerGlow = 0.15;
    if (titanHammerSpin) {
      hammerRot = 0.95;
      hammerGlow = 0.95;
    } else if (attackKind === 'hammer_swing' && attackSwing > 0) {
      const prog = 1 - attackSwing;
      hammerRot = prog < 0.35 ? -0.35 : 0.15 + ((prog - 0.35) / 0.65) * 0.85;
      hammerGlow = 0.9;
    } else if (titanModeSwitchProgress >= 0.45) {
      const u = (titanModeSwitchProgress - 0.45) / 0.55;
      hammerRot = -0.5 + u * 0.74;
      hammerGlow = 0.75 * (1 - u);
    }
    ctx.save();
    ctx.translate(gripX, gripY);
    drawTitanHammerAsset(ctx, hammerLoaded, radius * 1.56, hammerRot, hammerGlow, '#38bdf8');
    ctx.restore();
  }

  // Hand / Gauntlet Attack Flare
  if (attackSwing > 0.15 && !(charId === 'executioner' && attackKind === 'scythe_slash')) {
    drawFastGlow(ctx, frontBlasterLocalX, blasterLocalY, radius * (charId === 'pcman' ? 0.56 : 0.48) * attackSwing, accent, alphaOverride * 0.92);
    if ((charId === 'pcman' || charId === 'titan' || charId === 'executioner' || charId === 'tvman' || charId === 'speakerman') && (attackKind === 'punch' || attackKind === 'hammer_swing' || attackKind === 'speaker_knife')) {
      drawStarFlare(ctx, frontBlasterLocalX, blasterLocalY, radius * 0.45 * attackSwing, '#ffffff', alphaOverride * 0.85);
    }
  } else if (charId !== 'titan' && charId !== 'pcman' && charId !== 'executioner' && charId !== 'tvman' && charId !== 'speakerman' && castAnim > 0.15) {
    drawStarFlare(ctx, frontBlasterLocalX, blasterLocalY, radius * 0.5 * Math.max(0.65, castAnim), accent, alphaOverride);
  }
  ctx.restore();

  if (charId === 'tvman' && tvmanBackArmInFront) {
    drawTvmanBackArmAndSword();
  }

  // 6b. Executioner Held Scythe (or Transformed Cross during Scythe Laser windup & beam) in his LEFT hand (backArm)
  const showExecScythe =
    charId === 'executioner' &&
    !execScytheBroken &&
    (!execScytheThrown || execScytheLaserCharge > 0 || execScytheLaserActive);
  if (showExecScythe) {
    const isCrossForm = execScytheLaserActive || execScytheLaserCharge >= 0.18;
    let scytheRot = 0;
    let scytheGlow = 0.18;
    if (isCrossForm) {
      scytheRot = execScytheLaserActive ? Math.sin(time * 22) * 0.04 : Math.sin(time * 18) * 0.06;
      scytheGlow = 0.95;
    } else if (execScytheLaserCharge > 0) {
      scytheRot = Math.sin(time * 24) * 0.08;
      scytheGlow = 0.85;
    } else if (attackKind === 'scythe_slash' && attackSwing > 0) {
      const prog = 1 - attackSwing;
      if (prog < 0.28) {
        scytheRot = (prog / 0.28) * 0.35;
      } else {
        const u = (prog - 0.28) / 0.72;
        const snap = 1 - Math.pow(1 - u, 2.2);
        scytheRot = 0.35 - snap * 1.18;
      }
      scytheGlow = 1.0;
    } else if (isMoving) {
      scytheRot = -0.14 + Math.sin(walkPhase) * 0.09;
      scytheGlow = execAstroSpeedActive ? 0.55 : 0.28;
    }
    ctx.save();
    ctx.translate(ox + torsoLeftX * scale + backArmThrust, shoulderY);
    ctx.rotate(backArmAngle);
    ctx.translate(backBlasterLocalX, blasterLocalY);
    drawExecutionerScythe(ctx, radius * 2.05, scytheRot, {
      crossForm: isCrossForm,
      chargeRatio: execScytheLaserCharge,
      laserActive: execScytheLaserActive,
      glowAlpha: scytheGlow,
      time,
    });
    if (attackKind === 'scythe_slash' && attackSwing > 0.12) {
      const prog = 1 - attackSwing;
      drawFastGlow(ctx, -radius * 0.35, radius * 0.45, radius * 0.68 * attackSwing, '#ef4444', alphaOverride * 0.95);
      if (prog < 0.32) {
        drawStarFlare(ctx, -radius * 0.35, radius * 0.45, radius * 0.56 * (prog / 0.32 + 0.3), '#fecaca', alphaOverride * 0.9);
      }
    }
    ctx.restore();

    // Real-time blazing crimson scythe slash crescent sweeping around Executioner during cleave
    if (attackKind === 'scythe_slash' && attackSwing > 0) {
      const prog = 1 - attackSwing;
      if (prog >= 0.26 && prog < 0.92) {
        const u = (prog - 0.26) / 0.66;
        const fade = Math.sin(u * Math.PI);
        const sweepHead = -1.95 + (1 - Math.pow(1 - Math.min(1, u * 1.15), 2)) * 2.75;
        const sweepTail = sweepHead - (1.45 - u * 0.55);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        ctx.strokeStyle = '#dc2626';
        ctx.globalAlpha = alphaOverride * fade * 0.52;
        ctx.lineWidth = radius * 0.42 * fade;
        ctx.beginPath();
        ctx.arc(radius * 0.18, shoulderY * 0.45, radius * 1.88, sweepTail, sweepHead);
        ctx.stroke();

        ctx.strokeStyle = '#ef4444';
        ctx.globalAlpha = alphaOverride * fade * 0.88;
        ctx.lineWidth = radius * 0.2 * fade;
        ctx.beginPath();
        ctx.arc(radius * 0.18, shoulderY * 0.45, radius * 1.86, sweepTail + 0.15, sweepHead);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.globalAlpha = alphaOverride * fade;
        ctx.lineWidth = radius * 0.08 * fade;
        ctx.beginPath();
        ctx.arc(radius * 0.18, shoulderY * 0.45, radius * 1.84, sweepTail + 0.32, sweepHead);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  // 7. Upgrade Titan Camera Man Shoulder Cannon Flares (Yellow flares for Battle Mode 'Пушки', cyan idle/mode-switch glow)
  if (charId === 'titan') {
    const yellowShotsActive = attackKind === 'shoulder_orbs' && castAnim > 0.1;
    const cannonColor = yellowShotsActive || titanBattleMode ? '#facc15' : accent;
    const baseGlow = yellowShotsActive ? 1.3 + Math.sin(time * 28) * 0.15 : 0.42 + Math.sin(time * 6) * 0.1;
    drawFastGlow(ctx, leftCannonX + cannonRecoilX, cannonY + cannonRecoilY, radius * 0.24 * baseGlow, cannonColor, alphaOverride * (yellowShotsActive ? 0.95 : 0.42));
    drawFastGlow(ctx, rightCannonX + cannonRecoilX, cannonY + cannonRecoilY, radius * 0.24 * baseGlow, cannonColor, alphaOverride * (yellowShotsActive ? 0.95 : 0.42));
    if (yellowShotsActive) {
      drawStarFlare(ctx, leftCannonX + cannonRecoilX, cannonY + cannonRecoilY, radius * 0.48 * Math.max(0.7, castAnim), '#fde047', alphaOverride);
      drawStarFlare(ctx, rightCannonX + cannonRecoilX, cannonY + cannonRecoilY, radius * 0.48 * Math.max(0.7, castAnim), '#fde047', alphaOverride);
    }
  }
}

export function drawHeroSprite(
  ctx: CanvasRenderingContext2D,
  charId: CharacterId,
  x: number,
  y: number,
  radius: number,
  opts: SpriteRenderOptions
) {
  const {
    angle,
    time,
    walkPhase = 0,
    isMoving = false,
    hitFlash = 0,
    shieldRatio = 0,
    attackSwing = 0,
    attackKind = 'none',
    castAnim = 0,
    isFlaming = false,
    isDashing = false,
    alphaOverride = 1,
    lobbyAnim = false,
    stompProgress = 0,
    soundScreenActive = false,
    rtxActive = false,
    coreLaserActive = false,
    forceSit = false,
    hideShadow = false,
    titanBattleMode = false,
    titanRushActive = false,
    titanHammerSpin = false,
    titanHammerThrown = false,
    titanModeSwitchProgress = 0,
    execScytheThrown = false,
    execScytheBroken = false,
    execScytheLaserCharge = 0,
    execScytheLaserActive = false,
    execAstroSpeedActive = false,
    execSoundBlastAnim = 0,
    tvmanSwordLost = false,
    tvmanHandTeleportHideArm = false,
    tvmanScreenMode = 'red',
    tvmanScreenActive = false,
    tvmanCoreLaserActive = false,
    tvmanSpinActive = false,
    tvmanClawAbsorb = 0,
    speakerCoreLaserActive = false,
    speakerJetpackActive = false,
    speakerSpinActive = false,
    speakerSoundBlastProgress = 0,
    speakerKnifeMissing = false,
  } = opts;

  const pose = computeHeroPose(charId, {
    angle,
    time,
    walkPhase,
    isMoving,
    attackSwing,
    attackKind,
    castAnim,
    isFlaming,
    isDashing,
    lobbyAnim,
    stompProgress,
    soundScreenActive,
    rtxActive,
    coreLaserActive,
    forceSit,
    titanBattleMode,
    titanRushActive,
    titanHammerSpin,
    titanModeSwitchProgress,
    execScytheLaserCharge,
    execScytheLaserActive,
    execAstroSpeedActive,
    execSoundBlastAnim,
    tvmanSwordLost,
    tvmanHandTeleportHideArm,
    tvmanScreenMode,
    tvmanScreenActive,
    tvmanCoreLaserActive,
    tvmanSpinActive,
    tvmanClawAbsorb,
    speakerCoreLaserActive,
    speakerJetpackActive,
    speakerSpinActive,
    speakerSoundBlastProgress,
  });
  const facingLeft = pose.facingLeft;
  const stepBounce = pose.stepBounce;
  const bodyLean = pose.bodyLean;
  const accent =
    charId === 'videotaper'
      ? '#14f1d9'
      : charId === 'brute'
        ? '#3b82f6'
        : charId === 'pcman'
          ? '#00f5d4'
          : charId === 'executioner' || charId === 'speakerman'
            ? '#ef4444'
            : charId === 'tvman'
              ? '#a855f7'
              : '#38bdf8';

  ctx.save();
  ctx.globalAlpha = alphaOverride;
  ctx.translate(x, y);

  const scaleMult = opts.scaleMultiplier ?? 1;
  if (scaleMult !== 1) {
    ctx.scale(scaleMult, scaleMult);
  }

  if (alphaOverride > 0.7 && !hideShadow) {
    ctx.fillStyle = 'rgba(2, 6, 23, 0.55)';
    const shadowScale = titanRushActive ? 0.8 : isDashing ? 1.15 : 1 - stepBounce * 0.02;
    ctx.beginPath();
    ctx.ellipse(0, radius * 1.12, radius * 0.9 * shadowScale, radius * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();

    // Executioner crimson reaper ground aura on march & slash
    if (charId === 'executioner' && (isMoving || (attackKind === 'scythe_slash' && attackSwing > 0) || execAstroSpeedActive)) {
      const pulse = 0.75 + Math.abs(Math.sin(walkPhase)) * 0.35;
      ctx.save();
      ctx.strokeStyle = `rgba(239, 68, 68, ${execAstroSpeedActive ? 0.65 : isMoving ? 0.38 * pulse : 0.55 * attackSwing})`;
      ctx.lineWidth = execAstroSpeedActive ? 2.6 : 2;
      ctx.beginPath();
      ctx.ellipse(0, radius * 1.1, radius * (0.98 * pulse), radius * (0.34 * pulse), 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Upgrade Titan Camera Man: Front-Only Energy Shield Barrier aligned strictly with facing angle!
  if (shieldRatio > 0 && alphaOverride > 0.7) {
    ctx.save();
    const pulse = 0.85 + Math.sin(time * 7) * 0.15;
    if (charId === 'titan') {
      ctx.rotate(angle);
      const rShield = radius * 1.38;
      // Glowing front shield wall
      ctx.strokeStyle = `rgba(56, 189, 248, ${0.72 + shieldRatio * 0.25})`;
      ctx.lineWidth = 4.5;
      ctx.fillStyle = `rgba(56, 189, 248, ${0.14 + shieldRatio * 0.1 * pulse})`;
      ctx.beginPath();
      ctx.arc(0, 0, rShield, -Math.PI * 0.52, Math.PI * 0.52);
      ctx.stroke();
      ctx.lineTo(Math.cos(Math.PI * 0.52) * radius * 0.85, Math.sin(Math.PI * 0.52) * radius * 0.85);
      ctx.arc(0, 0, radius * 0.85, Math.PI * 0.52, -Math.PI * 0.52, true);
      ctx.closePath();
      ctx.fill();

      // Secondary holographic front edge segments
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.9)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, rShield * 1.05, -Math.PI * 0.36, Math.PI * 0.36);
      ctx.stroke();
    } else {
      ctx.strokeStyle = `rgba(56, 189, 248, ${0.6 + shieldRatio * 0.35})`;
      ctx.lineWidth = 3;
      ctx.fillStyle = `rgba(56, 189, 248, ${0.09 + shieldRatio * 0.08 * pulse})`;
      ctx.beginPath();
      ctx.arc(0, 0, radius * 1.38, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // Titan Hammer Spin 360° whirlwind vortex rings around player!
  if (charId === 'titan' && titanHammerSpin && alphaOverride > 0.6) {
    const spinAng = time * 17;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let ring = 0; ring < 2; ring++) {
      const rRing = radius * (1.85 + ring * 0.42);
      const aStart = spinAng + ring * 2.1;
      ctx.strokeStyle = ring === 0 ? '#38bdf8' : '#e0f2fe';
      ctx.globalAlpha = alphaOverride * (ring === 0 ? 0.72 : 0.9);
      ctx.lineWidth = ring === 0 ? 12 : 4.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, -stepBounce * 0.5, rRing, aStart, aStart + Math.PI * 1.35);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Titan Battle Mode subtle passive armor aura
  if (charId === 'titan' && titanBattleMode && alphaOverride > 0.7) {
    ctx.save();
    ctx.strokeStyle = `rgba(250, 204, 21, ${0.28 + Math.sin(time * 6) * 0.1})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, radius * 1.05, radius * 1.06, radius * 0.38, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  if (isDashing || titanRushActive || (charId === 'speakerman' && (speakerJetpackActive || speakerSpinActive)) || (charId === 'pcman' && rtxActive && isMoving) || (charId === 'executioner' && execAstroSpeedActive && isMoving)) {
    ctx.save();
    if (facingLeft) ctx.scale(-1, 1);
    ctx.fillStyle = charId === 'pcman' && rtxActive ? '#10b981' : accent;
    ctx.globalAlpha = alphaOverride * (titanRushActive || speakerJetpackActive || speakerSpinActive ? 0.55 : 0.45);
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(-radius * (0.7 + i * 0.45), (i - 1) * 10 - (titanRushActive || speakerJetpackActive || speakerSpinActive ? 8 : 0), radius * 0.5, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  if (charId === 'executioner' && (execScytheLaserActive || execScytheLaserCharge > 0) && alphaOverride > 0.6) {
    const pulse = 0.85 + Math.sin(time * 18) * 0.15;
    ctx.save();
    ctx.strokeStyle = `rgba(254, 202, 202, ${execScytheLaserActive ? 0.78 * pulse : 0.45 * execScytheLaserCharge})`;
    ctx.lineWidth = execScytheLaserActive ? 3.2 : 2.2;
    ctx.fillStyle = `rgba(239, 68, 68, ${execScytheLaserActive ? 0.12 * pulse : 0.06 * execScytheLaserCharge})`;
    ctx.beginPath();
    ctx.arc(0, -radius * 0.08, radius * 1.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  if (charId === 'executioner' && execSoundBlastAnim > 0) {
    const wave = Math.sin(execSoundBlastAnim * Math.PI);
    ctx.save();
    ctx.strokeStyle = `rgba(239, 68, 68, ${0.75 * wave})`;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, -radius * 0.15, radius * (1.2 + (1 - execSoundBlastAnim) * 0.9), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  if (soundScreenActive) {
    ctx.save();
    const pulse = 0.8 + Math.sin(time * 16) * 0.2;
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.75 * pulse})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(0, 245, 212, ${0.5 * pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.95, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  if (rtxActive) {
    ctx.save();
    const rtxPulse = 0.8 + Math.sin(time * 20) * 0.2;
    ctx.strokeStyle = `rgba(16, 185, 129, ${0.65 * rtxPulse})`;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(-radius * 0.65, -radius * 1.15, radius * 1.3, radius * 2.3);
    ctx.restore();
  }

  // TV Man 360° Sword / Fist Spin whirlwind vortex rings & radiating Screen Beam Aura
  if (charId === 'tvman' && tvmanSpinActive && alphaOverride > 0.6) {
    const spinAng = time * 19;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let ring = 0; ring < 2; ring++) {
      const rRing = radius * (1.85 + ring * 0.42);
      const aStart = spinAng + ring * 2.1;
      ctx.strokeStyle = ring === 0 ? '#a855f7' : '#f3e8ff';
      ctx.globalAlpha = alphaOverride * (ring === 0 ? 0.72 : 0.9);
      ctx.lineWidth = ring === 0 ? 12 : 4.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, -stepBounce * 0.5, rRing, aStart, aStart + Math.PI * 1.35);
      ctx.stroke();
    }
    ctx.restore();
  }

  if (charId === 'tvman' && tvmanScreenActive && alphaOverride > 0.6) {
    const scrRgb =
      tvmanScreenMode === 'red'
        ? '239, 68, 68'
        : tvmanScreenMode === 'orange'
          ? '249, 115, 22'
          : '248, 250, 252';
    const pulse = 0.82 + Math.sin(time * 16) * 0.18;
    ctx.save();
    ctx.strokeStyle = `rgba(${scrRgb}, ${0.78 * pulse})`;
    ctx.lineWidth = 3.5;
    ctx.fillStyle = `rgba(${scrRgb}, 0.08)`;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.65, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = `rgba(${scrRgb}, ${0.48 * pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 2.15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Speaker Man Spin 360° crimson barrage vortex rings & Sound Blast radiating sonic rings
  if (charId === 'speakerman' && speakerSpinActive && alphaOverride > 0.6) {
    const spinAng = time * 21;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let ring = 0; ring < 2; ring++) {
      const rRing = radius * (1.75 + ring * 0.4);
      const aStart = spinAng + ring * 2.1;
      ctx.strokeStyle = ring === 0 ? '#ef4444' : '#fecaca';
      ctx.globalAlpha = alphaOverride * (ring === 0 ? 0.72 : 0.9);
      ctx.lineWidth = ring === 0 ? 11 : 4.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, -stepBounce * 0.5, rRing, aStart, aStart + Math.PI * 1.35);
      ctx.stroke();
    }
    ctx.restore();
  }

  if (charId === 'speakerman' && speakerSoundBlastProgress >= 0.19 && alphaOverride > 0.6) {
    const u = (speakerSoundBlastProgress - 0.19) / 0.81;
    const pulse = 0.75 + Math.abs(Math.sin(time * 22)) * 0.25;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = `rgba(239, 68, 68, ${0.85 * (1 - u * 0.4) * pulse})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, -radius * 0.15, radius * (1.4 + ((time * 2.5) % 1) * 1.8), 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(254, 202, 202, ${0.65 * (1 - u * 0.4) * pulse})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, -radius * 0.15, radius * (2.2 + ((time * 2.5 + 0.5) % 1) * 1.8), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.translate(0, -stepBounce);
  if ((charId === 'titan' && titanHammerSpin) || (charId === 'tvman' && tvmanSpinActive) || (charId === 'speakerman' && speakerSpinActive)) {
    // 360-degree continuous horizontal spin illusion while spinning
    const spinFlip = Math.cos(time * (charId === 'speakerman' ? 22 : charId === 'tvman' ? 19 : 17));
    ctx.scale(Math.abs(spinFlip) < 0.22 ? (spinFlip >= 0 ? 0.22 : -0.22) : spinFlip, 1);
  } else if (facingLeft) {
    ctx.scale(-1, 1);
  }
  ctx.rotate(bodyLean);

  const loaded = charId === 'titan' ? getTitanSprite(titanBattleMode) : getLoadedSprite(charId);
  if (loaded) {
    drawArticulatedHero(ctx, charId, loaded, radius, accent, {
      angle,
      time,
      walkPhase,
      isMoving,
      hitFlash,
      attackSwing,
      attackKind,
      castAnim,
      isFlaming,
      isDashing,
      alphaOverride,
      lobbyAnim,
      articulatedKnees: opts.articulatedKnees,
      stompProgress,
      soundScreenActive,
      rtxActive,
      coreLaserActive,
      forceSit,
      titanBattleMode,
      titanRushActive,
      titanHammerSpin,
      titanHammerThrown,
      titanModeSwitchProgress,
      execScytheThrown,
      execScytheBroken,
      execScytheLaserCharge,
      execScytheLaserActive,
      execAstroSpeedActive,
      execSoundBlastAnim,
      tvmanSwordLost,
      tvmanHandTeleportHideArm,
      tvmanScreenMode,
      tvmanScreenActive,
      tvmanCoreLaserActive,
      tvmanSpinActive,
      tvmanClawAbsorb,
      speakerCoreLaserActive,
      speakerJetpackActive,
      speakerSpinActive,
      speakerSoundBlastProgress,
      speakerKnifeMissing,
    });
  } else {
    ctx.fillStyle = hitFlash > 0 ? '#ffffff' : '#94a3b8';
    ctx.fillRect(-radius * 0.45, -radius * 0.45, radius * 0.9, radius * 0.9);
    ctx.beginPath();
    ctx.arc(0, -radius * 0.75, radius * 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(0, -radius * 0.1, radius * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sweeping orbiting hammer head / purple energy blade during 360 spin
  if (charId === 'titan' && titanHammerSpin) {
    const hammerLoaded = getLoadedSprite('titan_hammer');
    ctx.save();
    ctx.translate(radius * 0.65, -radius * 0.08);
    drawTitanHammerAsset(ctx, hammerLoaded, radius * 1.65, Math.PI * 0.42, 0.95, '#7dd3fc');
    ctx.restore();
  } else if (charId === 'tvman' && tvmanSpinActive && !tvmanSwordLost) {
    ctx.save();
    ctx.translate(radius * 0.72, -radius * 0.02);
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = '#a855f7';
    ctx.fillRect(-4, -radius * 0.1, radius * 1.25, radius * 0.2);
    ctx.fillStyle = '#f3e8ff';
    ctx.fillRect(0, -radius * 0.04, radius * 1.15, radius * 0.08);
    drawStarFlare(ctx, radius * 1.22, 0, radius * 0.38, '#e879f9', alphaOverride * 0.95);
    ctx.restore();
  }

  ctx.restore();
}

export function drawEnemySprite(
  ctx: CanvasRenderingContext2D,
  enemyId: EnemyId,
  x: number,
  y: number,
  radius: number,
  opts: SpriteRenderOptions
) {
  const {
    angle,
    time,
    walkPhase = 0,
    isMoving = false,
    hitFlash = 0,
    teleportAlpha = 1,
    acidTelegraph = 0,
    chargeTelegraph = 0,
    attackSwing = 0,
    castAnim = 0,
    isDashing = false,
    alphaOverride = 1,
    detainerHeldOrbs = [],
    detainerLaserActive = false,
    lobbyAnim = false,
  } = opts;

  const facingLeft = Math.cos(angle) < 0;
  const astroFall = opts.astroFallProgress ?? 0;
  const hover =
    enemyId === 'gman4'
      ? Math.sin(time * 4.2) * (isMoving ? 5.5 : 3)
      : enemyId === 'astroufo'
        ? (isMoving ? Math.abs(Math.sin(walkPhase)) * 4.5 : Math.sin(time * 3.1) * 2.5) * (1 - astroFall)
        : isMoving
          ? Math.abs(Math.sin(walkPhase)) * 5
          : Math.sin(time * 2.8) * 1.5;

  ctx.save();
  ctx.globalAlpha = Math.max(0.15, teleportAlpha) * alphaOverride;
  ctx.translate(x, y);

  if (acidTelegraph > 0 && alphaOverride > 0.7) {
    ctx.save();
    ctx.rotate(angle);
    ctx.fillStyle = `rgba(163, 230, 53, ${0.16 + acidTelegraph * 0.3})`;
    ctx.strokeStyle = `rgba(190, 242, 100, ${0.55 + acidTelegraph * 0.45})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 205, -0.58, 0.58);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  if (chargeTelegraph > 0 && alphaOverride > 0.7) {
    ctx.save();
    ctx.rotate(angle);
    ctx.strokeStyle =
      enemyId === 'astroufo'
        ? `rgba(239, 68, 68, ${0.45 + chargeTelegraph * 0.55})`
        : `rgba(251, 191, 36, ${0.4 + chargeTelegraph * 0.6})`;
    ctx.lineWidth = 3.5;
    ctx.setLineDash([10, 7]);
    ctx.beginPath();
    ctx.moveTo(radius, 0);
    ctx.lineTo(radius + 320, 0);
    ctx.stroke();
    ctx.restore();
  }

  if (alphaOverride > 0.7) {
    ctx.fillStyle = 'rgba(2, 6, 23, 0.6)';
    ctx.beginPath();
    ctx.ellipse(0, radius * 1.05, radius * (1.0 + astroFall * 0.25), radius * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.translate(0, -hover + astroFall * radius * 0.55);
  if (facingLeft) ctx.scale(-1, 1);

  let tilt = Math.sin(time * 2.5) * 0.025;
  if (astroFall > 0) tilt = astroFall * 1.38;
  else if (chargeTelegraph > 0) tilt = -0.18 * chargeTelegraph;
  else if (isDashing) tilt = 0.24;
  else if (attackSwing > 0) tilt = Math.sin(attackSwing * Math.PI) * 0.24;
  else if (hitFlash > 0) tilt = -0.15;
  else if (isMoving && enemyId !== 'gman4') tilt = enemyId === 'detainer' ? 0.14 : 0.05;
  ctx.rotate(tilt);

  const useOldGt4 = !!opts.oldGt4Model;
  const loaded =
    enemyId === 'gman4' && useOldGt4
      ? (getLoadedSprite('gman4_old') || getLoadedSprite('gman4'))
      : enemyId === 'astroufo' && opts.astroBroken
        ? (getLoadedSprite('astroufo_broken') || getLoadedSprite('astroufo'))
        : getLoadedSprite(enemyId);

  if (enemyId === 'gman4') {
    const laserWindup = opts.laserWindup ?? 0;
    const gAnim = computeGman4Anim(time, {
      isMoving,
      hitFlash,
      castAnim,
      laserWindup,
      chargeTelegraph,
      isDashing,
      lobbyAnim,
    });

    ctx.translate(gAnim.flyShakeX, gAnim.flyOffsetY);

    if (loaded) {
      const sw = loaded.width;
      const sh = loaded.height;
      const drawH = radius * 2.25;
      const drawW = drawH * (sw / sh);
      const scale = drawH / sh;
      const ox = -drawW / 2;
      const oy = -drawH / 2;
      const imgCanvas = hitFlash > 0 ? loaded.flashCanvas : loaded.canvas;
      ctx.imageSmoothingEnabled = false;

      if (useOldGt4) {
        // Classic G-T 4.0 with breathing squash/stretch, thruster flames, recoil & headbutt cone
        const flameLen = (isDashing ? 32 : 14) + gAnim.extraFlame + Math.sin(time * 28) * 5;
        for (const tx of [-radius * 0.45, radius * 0.18]) {
          ctx.fillStyle = '#f59e0b';
          ctx.beginPath();
          ctx.moveTo(tx - 9, radius * 0.7);
          ctx.lineTo(tx + 9, radius * 0.7);
          ctx.lineTo(tx, radius * 0.7 + flameLen);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.moveTo(tx - 4.5, radius * 0.7);
          ctx.lineTo(tx + 4.5, radius * 0.7);
          ctx.lineTo(tx, radius * 0.7 + flameLen * 0.62);
          ctx.closePath();
          ctx.fill();
        }

        ctx.save();
        ctx.translate(gAnim.recoilX, 0);
        ctx.scale(1 + gAnim.chestBreathe * 0.4, 1 - gAnim.chestBreathe * 0.3);
        ctx.drawImage(imgCanvas, ox, oy, drawW, drawH);
        ctx.restore();
      } else {
        // Articulated G-T 4.0 Remodel (Head + Shades, Central Torso + Core, Left/Right Cannon Pods, Lower Chassis)
        const neckCutY = Math.round(sh * 0.28);
        const waistCutY = Math.round(sh * 0.652);
        const wingBottomY = Math.round(sh * 0.746);
        const leftWingCutX = Math.round(sw * 0.284);
        const rightWingCutX = Math.round(sw * 0.704);
        const torsoSrcW = rightWingCutX - leftWingCutX;

        const flameLen = (isDashing ? 32 : 13) + gAnim.extraFlame + Math.sin(time * 30) * 4.5;

        // Central bottom booster flame under lower chassis
        const coreJetLen = flameLen * 0.72;
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.moveTo(-9, oy + drawH - 2);
        ctx.lineTo(9, oy + drawH - 2);
        ctx.lineTo(0, oy + drawH + coreJetLen);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.moveTo(-4, oy + drawH - 2);
        ctx.lineTo(4, oy + drawH - 2);
        ctx.lineTo(0, oy + drawH + coreJetLen * 0.6);
        ctx.closePath();
        ctx.fill();

        // 1. Lower Chassis (waistCutY .. sh, central column + lower skirt/stabilizers)
        const lowerScaleY = 1 - 0.09 * chargeTelegraph + Math.sin(time * 4.2) * 0.025;
        ctx.save();
        ctx.translate(0, oy + waistCutY * scale);
        ctx.scale(1, lowerScaleY);
        ctx.drawImage(
          imgCanvas,
          leftWingCutX,
          waistCutY,
          torsoSrcW,
          wingBottomY - waistCutY,
          ox + leftWingCutX * scale,
          0,
          torsoSrcW * scale,
          (wingBottomY - waistCutY) * scale + 1
        );
        ctx.drawImage(
          imgCanvas,
          0,
          wingBottomY,
          sw,
          sh - wingBottomY,
          ox,
          (wingBottomY - waistCutY) * scale,
          drawW,
          (sh - wingBottomY) * scale
        );
        ctx.restore();

        // 2. Central Torso & Reactor Chest
        const torsoH = waistCutY - neckCutY + 2;
        const torsoScale = 1 + gAnim.chestBreathe;
        ctx.save();
        ctx.translate(gAnim.recoilX * 0.5, oy + waistCutY * scale);
        ctx.scale(torsoScale, 1 + gAnim.chestBreathe * 0.65);
        ctx.drawImage(
          imgCanvas,
          leftWingCutX,
          neckCutY,
          torsoSrcW,
          torsoH,
          ox + leftWingCutX * scale,
          -torsoH * scale + 2,
          torsoSrcW * scale,
          torsoH * scale
        );
        ctx.restore();

        // 3. Left & Right Laser Cannon Pod Wings (Articulated at shoulder mounts + thruster flames)
        const podPivotY = oy + sh * 0.39 * scale;
        const podSrcH = wingBottomY - neckCutY;
        const leftPivotX = ox + leftWingCutX * scale;
        const rightPivotX = ox + rightWingCutX * scale;

        // Left Pod
        ctx.save();
        ctx.translate(leftPivotX - gAnim.podShiftX, podPivotY + gAnim.podLift);
        ctx.rotate(gAnim.podSpread + gAnim.podBob);
        // Pod thruster flame
        const lNozX = -drawW * 0.11;
        const lNozY = drawH * 0.25;
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.moveTo(lNozX - 7.5, lNozY);
        ctx.lineTo(lNozX + 7.5, lNozY);
        ctx.lineTo(lNozX, lNozY + flameLen);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.moveTo(lNozX - 3.5, lNozY);
        ctx.lineTo(lNozX + 3.5, lNozY);
        ctx.lineTo(lNozX, lNozY + flameLen * 0.62);
        ctx.closePath();
        ctx.fill();
        ctx.drawImage(
          imgCanvas,
          0,
          neckCutY,
          leftWingCutX + 1,
          podSrcH,
          -leftWingCutX * scale,
          (neckCutY - sh * 0.39) * scale,
          (leftWingCutX + 1) * scale,
          podSrcH * scale
        );
        ctx.restore();

        // Right Pod
        ctx.save();
        ctx.translate(rightPivotX + gAnim.podShiftX, podPivotY + gAnim.podLift);
        ctx.rotate(-gAnim.podSpread - gAnim.podBob);
        const rNozX = drawW * 0.105;
        const rNozY = drawH * 0.25;
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.moveTo(rNozX - 7.5, rNozY);
        ctx.lineTo(rNozX + 7.5, rNozY);
        ctx.lineTo(rNozX, rNozY + flameLen);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.moveTo(rNozX - 3.5, rNozY);
        ctx.lineTo(rNozX + 3.5, rNozY);
        ctx.lineTo(rNozX, rNozY + flameLen * 0.62);
        ctx.closePath();
        ctx.fill();
        ctx.drawImage(
          imgCanvas,
          rightWingCutX - 1,
          neckCutY,
          sw - (rightWingCutX - 1),
          podSrcH,
          -1 * scale,
          (neckCutY - sh * 0.39) * scale,
          (sw - (rightWingCutX - 1)) * scale,
          podSrcH * scale
        );
        ctx.restore();

        // 4. Head + Sunglasses (independent neck pivot, headbutt lunge, and shades gleam)
        ctx.save();
        ctx.translate(gAnim.headThrustX, oy + neckCutY * scale + gAnim.headBobY);
        ctx.rotate(gAnim.headTilt);
        ctx.drawImage(
          imgCanvas,
          0,
          0,
          sw,
          neckCutY + 1,
          ox,
          -(neckCutY + 1) * scale,
          drawW,
          (neckCutY + 1) * scale
        );

        // Sunglasses glint & combat visor glow
        if (gAnim.glint > 0.05 || chargeTelegraph > 0.2 || castAnim > 0.25) {
          const gAlpha = Math.max(gAnim.glint * 0.85, chargeTelegraph * 0.7, castAnim * 0.55);
          ctx.fillStyle = `rgba(254, 240, 138, ${gAlpha})`;
          const lensY = -(neckCutY + 1) * scale + sh * 0.132 * scale;
          const lensH = sh * 0.036 * scale;
          ctx.fillRect(ox + sw * 0.36 * scale, lensY, sw * 0.105 * scale, lensH);
          ctx.fillRect(ox + sw * 0.53 * scale, lensY, sw * 0.105 * scale, lensH);
        }
        ctx.restore();
      }

      // Headbutt Dash Plasma Shock Cone
      if (isDashing && alphaOverride > 0.7) {
        ctx.save();
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.82)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(drawW * 0.18, -drawH * 0.16, radius * 0.78, -0.85, 0.85);
        ctx.stroke();
        ctx.restore();
      }

      // Emitters Glow & Star Flares (synced to animated pod positions!)
      const pulse = castAnim > 0
        ? 1.25 + Math.sin(time * 28) * 0.16
        : laserWindup > 0
          ? 0.95 + laserWindup * 0.5
          : 0.65 + Math.sin(time * 7) * 0.15;
      const emitters = getGman4LocalEmitters(drawW, drawH, useOldGt4, gAnim);
      for (const em of emitters) {
        const ex = em.lx;
        const ey = em.ly;
        const glowR = radius * (em.isCore ? 0.44 : 0.27) * pulse;
        drawFastGlow(ctx, ex, ey, glowR, '#facc15', alphaOverride * (em.isCore ? 0.88 : 0.68));
        if (castAnim > 0.18 || laserWindup > 0.55) {
          const flareAmt = Math.max(castAnim, laserWindup * 0.75);
          drawStarFlare(
            ctx,
            ex,
            ey,
            radius * (em.isCore ? 0.58 : 0.36) * Math.max(0.65, flareAmt),
            '#fef08a',
            alphaOverride
          );
        }
      }
    }
    ctx.restore();
    return;
  }

  if (enemyId === 'scientist' && loaded) {
    const { width: sw, height: sh } = loaded;
    const imgCanvas = hitFlash > 0 ? loaded.flashCanvas : loaded.canvas;
    const targetH = radius * 2.5;
    const scale = targetH / sh;
    const drawW = sw * scale;
    const drawH = targetH;
    const ox = -drawW / 2;
    const oy = -drawH / 2;

    const lobbyWave = lobbyAnim ? lobbyGagProgress(time, 0.5, 6.2, 1.1, 2.8) : 0;

    ctx.imageSmoothingEnabled = false;

    const waistY = Math.round(sh * 0.66);
    const legH = sh - waistY;
    const midX = sw / 2;
    const legSwing = isMoving ? Math.sin(walkPhase) * 0.34 : 0;
    const legLiftL = isMoving ? Math.max(0, Math.sin(walkPhase)) * 6 : 0;
    const legLiftR = isMoving ? Math.max(0, -Math.sin(walkPhase)) * 6 : 0;

    ctx.save();
    ctx.translate(ox + sw * 0.41 * scale, oy + waistY * scale - legLiftL);
    ctx.rotate(legSwing);
    ctx.drawImage(
      imgCanvas,
      0,
      waistY,
      midX + 1,
      legH,
      -sw * 0.41 * scale,
      -2,
      (midX + 1) * scale,
      legH * scale + 2
    );
    ctx.restore();

    ctx.save();
    ctx.translate(ox + sw * 0.59 * scale, oy + waistY * scale - legLiftR);
    ctx.rotate(-legSwing);
    ctx.drawImage(
      imgCanvas,
      midX - 1,
      waistY,
      sw - (midX - 1),
      legH,
      -(sw * 0.59 - (midX - 1)) * scale,
      -2,
      (sw - (midX - 1)) * scale,
      legH * scale + 2
    );
    ctx.restore();

    const breathe = 1 + Math.sin(time * 3.5) * 0.025 + (castAnim > 0 ? 0.04 * castAnim : 0);
    const bodySway = lobbyWave > 0 ? Math.sin(time * 7) * 0.07 * lobbyWave : 0;
    const clawSplitX = Math.round(sw * 0.195);
    const clawH = Math.round(sh * 0.42);

    ctx.save();
    ctx.translate(0, oy + waistY * scale);
    ctx.rotate(bodySway);
    ctx.scale(1 + (castAnim > 0 ? 0.05 * castAnim : 0), breathe);

    if (lobbyWave > 0) {
      // Draw upper body excluding the left acid claw arm
      ctx.drawImage(
        imgCanvas,
        clawSplitX,
        0,
        sw - clawSplitX,
        waistY + 2,
        ox + clawSplitX * scale,
        -(waistY + 2) * scale,
        (sw - clawSplitX) * scale,
        (waistY + 2) * scale
      );
      // Pivot & wave the left claw-hand cheerfully!
      ctx.save();
      ctx.translate(ox + clawSplitX * scale, -(waistY - sh * 0.29) * scale);
      ctx.rotate(0.42 * lobbyWave + Math.sin(time * 16) * 0.42 * lobbyWave);
      ctx.drawImage(
        imgCanvas,
        0,
        0,
        clawSplitX + 1,
        clawH,
        -clawSplitX * scale,
        -sh * 0.29 * scale,
        (clawSplitX + 1) * scale,
        clawH * scale
      );
      ctx.restore();
    } else {
      ctx.drawImage(
        imgCanvas,
        0,
        0,
        sw,
        waistY + 2,
        ox,
        -(waistY + 2) * scale,
        drawW,
        (waistY + 2) * scale
      );
    }
    ctx.restore();

    const acidPulse = 0.6 + Math.sin(time * 9) * 0.25 + castAnim * 0.4;
    if (lobbyWave <= 0.05) {
      drawFastGlow(ctx, ox + drawW * 0.075, oy + drawH * 0.125, radius * 0.36 * acidPulse, '#a3e635', alphaOverride * 0.72);
    }
    const laserPulse = 0.65 + Math.cos(time * 9) * 0.2 + castAnim * 0.6;
    drawFastGlow(ctx, ox + drawW * 0.917, oy + drawH * 0.202, radius * 0.38 * laserPulse, '#facc15', alphaOverride * 0.8);
    if (castAnim > 0.2) {
      drawStarFlare(ctx, ox + drawW * 0.917, oy + drawH * 0.202, radius * 0.48 * Math.max(0.65, castAnim), '#fef08a', alphaOverride * 0.9);
    }

    ctx.restore();
    return;
  }

  if (enemyId === 'skull' && loaded) {
    const { width: sw, height: sh } = loaded;
    const imgCanvas = hitFlash > 0 ? loaded.flashCanvas : loaded.canvas;
    const targetH = radius * 2.52;
    const scale = targetH / sh;
    const drawW = sw * scale;
    const drawH = targetH;
    const ox = -drawW / 2;
    const oy = -drawH / 2;

    ctx.imageSmoothingEnabled = false;

    const neckY = Math.round(sh * 0.322);
    const waistY = Math.round(sh * 0.678);
    const midX = sw / 2;
    const torsoLeftX = Math.round(sw * 0.298);
    const torsoRightX = Math.round(sw * 0.702);
    const legH = sh - waistY;

    const legSwing = Math.sin(walkPhase) * 0.48;
    const legLiftL = Math.max(0, Math.sin(walkPhase)) * 7;
    const legLiftR = Math.max(0, -Math.sin(walkPhase)) * 7;
    const armSwing = Math.sin(walkPhase) * 0.42;

    // Left Leg (strictly torsoLeftX .. midX below waistY)
    const legLSrcX = Math.max(0, torsoLeftX - 1);
    const legLSrcW = Math.max(2, midX + 1 - legLSrcX);
    const legLPivotX = (torsoLeftX + midX) * 0.5;
    ctx.save();
    ctx.translate(ox + legLPivotX * scale, oy + waistY * scale - legLiftL);
    ctx.rotate(legSwing);
    ctx.drawImage(
      imgCanvas,
      legLSrcX,
      waistY,
      legLSrcW,
      legH,
      (legLSrcX - legLPivotX) * scale,
      -2,
      legLSrcW * scale,
      legH * scale + 2
    );
    ctx.restore();

    // Right Leg (strictly midX .. torsoRightX below waistY)
    const legRSrcX = Math.max(0, midX - 1);
    const legRSrcEnd = Math.min(sw, torsoRightX + 1);
    const legRSrcW = Math.max(2, legRSrcEnd - legRSrcX);
    const legRPivotX = (midX + torsoRightX) * 0.5;
    ctx.save();
    ctx.translate(ox + legRPivotX * scale, oy + waistY * scale - legLiftR);
    ctx.rotate(-legSwing);
    ctx.drawImage(
      imgCanvas,
      legRSrcX,
      waistY,
      legRSrcW,
      legH,
      (legRSrcX - legRPivotX) * scale,
      -2,
      legRSrcW * scale,
      legH * scale + 2
    );
    ctx.restore();

    const lobbyChomp = lobbyAnim ? lobbyGagProgress(time, 3.0, 6.0, 1.3, 2.2) : 0;
    const armH = waistY - neckY;
    const shoulderY = oy + (neckY + sh * 0.04) * scale;
    ctx.save();
    ctx.translate(ox + torsoLeftX * scale, shoulderY);
    ctx.rotate(armSwing - (acidTelegraph > 0 ? 0.6 : 0) + lobbyChomp * 0.75);
    ctx.drawImage(
      imgCanvas,
      0,
      neckY,
      torsoLeftX + 1,
      armH,
      -torsoLeftX * scale,
      -sh * 0.04 * scale,
      (torsoLeftX + 1) * scale,
      armH * scale
    );
    ctx.restore();

    const torsoW = torsoRightX - torsoLeftX;
    const torsoH = waistY - neckY;
    ctx.drawImage(
      imgCanvas,
      torsoLeftX,
      neckY,
      torsoW,
      torsoH,
      ox + torsoLeftX * scale,
      oy + neckY * scale,
      torsoW * scale,
      torsoH * scale
    );

    const headTilt =
      acidTelegraph > 0
        ? -0.22 * acidTelegraph
        : lobbyChomp > 0
          ? -0.32 * lobbyChomp + Math.sin(time * 22) * 0.12 * lobbyChomp
          : Math.sin(walkPhase * 2) * 0.06;
    ctx.save();
    ctx.translate(0, oy + neckY * scale);
    ctx.rotate(headTilt);
    ctx.drawImage(
      imgCanvas,
      0,
      0,
      sw,
      neckY,
      ox,
      -neckY * scale,
      drawW,
      neckY * scale
    );
    ctx.restore();

    ctx.save();
    ctx.translate(ox + torsoRightX * scale, shoulderY);
    ctx.rotate(-armSwing - (acidTelegraph > 0 ? 0.6 : 0) - lobbyChomp * 0.75);
    ctx.drawImage(
      imgCanvas,
      torsoRightX - 1,
      neckY,
      sw - (torsoRightX - 1),
      armH,
      -1 * scale,
      -sh * 0.04 * scale,
      (sw - (torsoRightX - 1)) * scale,
      armH * scale
    );
    ctx.restore();

    if (acidTelegraph > 0 || lobbyChomp > 0.25) {
      const glowStrength = Math.max(acidTelegraph, lobbyChomp * 0.8);
      drawFastGlow(ctx, 0, oy + drawH * 0.24, radius * 0.55 * glowStrength, '#bef264', alphaOverride * 0.85);
    }

    ctx.restore();
    return;
  }

  if (enemyId === 'detainer' && loaded) {
    // Astro warp speed trails when rushing
    if (isMoving && alphaOverride > 0.7) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = '#fb923c';
      ctx.globalAlpha = alphaOverride * 0.34;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.ellipse(-radius * (0.6 + i * 0.38), (i - 1) * 14, radius * 0.42, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    const { width: sw, height: sh, bounds } = loaded;
    const imgCanvas = hitFlash > 0 ? loaded.flashCanvas : loaded.canvas;
    const targetH = radius * 2.55;
    const scale = targetH / sh;
    const drawH = targetH;
    const { neckY, waistY, torsoLeftX, torsoRightX, centerX } = bounds;
    const midX = centerX;
    const ox = -midX * scale;
    const oy = -drawH / 2;

    ctx.imageSmoothingEnabled = false;

    const legH = sh - waistY;
    const hipY = oy + waistY * scale;
    const legSwing = isMoving ? Math.sin(walkPhase) * 0.52 : 0;
    const legLiftL = isMoving ? Math.max(0, Math.sin(walkPhase)) * 7 : 0;
    const legLiftR = isMoving ? Math.max(0, -Math.sin(walkPhase)) * 7 : 0;

    // 1. Left Leg
    const legLSrcX = Math.max(0, torsoLeftX - 1);
    const legLSrcW = Math.max(2, midX + 1 - legLSrcX);
    const legLPivotX = (torsoLeftX + midX) * 0.5;
    ctx.save();
    ctx.translate(ox + legLPivotX * scale, hipY - legLiftL);
    ctx.rotate(legSwing);
    ctx.drawImage(
      imgCanvas,
      legLSrcX,
      waistY,
      legLSrcW,
      legH,
      (legLSrcX - legLPivotX) * scale,
      -2,
      legLSrcW * scale,
      legH * scale + 2
    );
    ctx.restore();

    // 2. Right Leg
    const legRSrcX = Math.max(0, midX - 1);
    const legRSrcEnd = Math.min(sw, torsoRightX + 1);
    const legRSrcW = Math.max(2, legRSrcEnd - legRSrcX);
    const legRPivotX = (midX + torsoRightX) * 0.5;
    ctx.save();
    ctx.translate(ox + legRPivotX * scale, hipY - legLiftR);
    ctx.rotate(-legSwing);
    ctx.drawImage(
      imgCanvas,
      legRSrcX,
      waistY,
      legRSrcW,
      legH,
      (legRSrcX - legRPivotX) * scale,
      -2,
      legRSrcW * scale,
      legH * scale + 2
    );
    ctx.restore();

    const swingWave = attackSwing > 0 ? Math.sin(attackSwing * Math.PI) : 0;
    const castWave = castAnim > 0 ? Math.sin(castAnim * Math.PI) : 0;
    const lobbyJuggle = lobbyAnim ? lobbyGagProgress(time, 1.1, 6.6, 1.2, 3.4) : 0;
    const juggleStep = (time * 3.4) % 3;
    const jugglePhase = (juggleStep / 3) * Math.PI * 2;

    // 3. Left Arm + Claw (0 .. torsoLeftX+1, neckY .. 0.85*sh)
    const armH = Math.min(sh - neckY, Math.round(sh * 0.54));
    const shoulderY = oy + (neckY + sh * 0.05) * scale;
    const leftArmAngle =
      attackSwing > 0
        ? 0.45 * swingWave
        : detainerLaserActive
          ? -1.05
          : lobbyJuggle > 0
            ? -0.45 * lobbyJuggle + Math.sin(jugglePhase + 0.5) * 0.52 * lobbyJuggle
            : isMoving
              ? Math.sin(walkPhase) * 0.35
              : Math.sin(time * 3) * 0.05;
    ctx.save();
    ctx.translate(ox + torsoLeftX * scale, shoulderY);
    ctx.rotate(leftArmAngle);
    ctx.drawImage(
      imgCanvas,
      0,
      neckY,
      torsoLeftX + 1,
      armH,
      -torsoLeftX * scale,
      -sh * 0.05 * scale,
      (torsoLeftX + 1) * scale,
      armH * scale
    );
    ctx.restore();

    // 4. Torso + Head + Back Shoulder Claw + Right Arm
    // Head + Torso (0..torsoRightX+1 for head, torsoLeftX..torsoRightX for torso)
    const torsoW = torsoRightX - torsoLeftX + 2;
    const torsoH = waistY - neckY + 3;
    ctx.drawImage(
      imgCanvas,
      torsoLeftX - 1,
      neckY,
      torsoW,
      torsoH,
      ox + (torsoLeftX - 1) * scale,
      oy + neckY * scale,
      torsoW * scale,
      torsoH * scale
    );

    const headBob = Math.sin(time * 3.4) * 1.3;
    const headTilt = lobbyJuggle > 0 ? Math.sin(jugglePhase) * 0.1 * lobbyJuggle : 0;
    ctx.save();
    ctx.translate(0, oy + neckY * scale + headBob);
    ctx.rotate(headTilt);
    ctx.drawImage(
      imgCanvas,
      0,
      0,
      torsoRightX + 1,
      neckY + 2,
      ox,
      -(neckY + 2) * scale,
      (torsoRightX + 1) * scale,
      (neckY + 2) * scale
    );
    ctx.restore();

    // Right side (Back Claw + Right Arm) with punch thrust, laser aim, and juggle motion
    const rightSpanW = sw - (torsoRightX - 1);
    const rightSideH = Math.min(sh, Math.round(sh * 0.86));
    const rightThrust =
      attackSwing > 0
        ? 18 * swingWave
        : detainerLaserActive
          ? 6
          : lobbyJuggle > 0
            ? Math.cos(jugglePhase) * 4 * lobbyJuggle
            : 0;
    const rightPivotAngle =
      attackSwing > 0
        ? -0.38 * swingWave
        : detainerLaserActive
          ? -0.18
          : lobbyJuggle > 0
            ? -0.18 * lobbyJuggle - Math.sin(jugglePhase - 0.6) * 0.34 * lobbyJuggle
            : castAnim > 0
              ? -0.12 * castWave
              : 0;
    ctx.save();
    ctx.translate(ox + (torsoRightX - 1) * scale + rightThrust, oy + neckY * scale);
    ctx.rotate(rightPivotAngle);
    ctx.drawImage(
      imgCanvas,
      torsoRightX - 1,
      0,
      rightSpanW,
      rightSideH,
      0,
      -neckY * scale,
      rightSpanW * scale,
      rightSideH * scale
    );
    ctx.restore();

    // 5. Three Detainer Claw Positions (Left Hand = 0, Right Hand = 1, Back Claw = 2), matching exact yellow bars & tracking arm rotation
    const leftPivotX = ox + torsoLeftX * scale;
    const leftRelX = (sw * 0.106 - torsoLeftX) * scale;
    const leftRelY = oy + sh * 0.733 * scale - shoulderY;
    const cosL = Math.cos(leftArmAngle);
    const sinL = Math.sin(leftArmAngle);
    const leftClawX = leftPivotX + leftRelX * cosL - leftRelY * sinL;
    const leftClawY = shoulderY + leftRelX * sinL + leftRelY * cosL;

    const rightPivotX = ox + (torsoRightX - 1) * scale + rightThrust;
    const rightPivotY = oy + neckY * scale;
    const cosR = Math.cos(rightPivotAngle);
    const sinR = Math.sin(rightPivotAngle);
    const rHandRelX = (sw * 0.664 - (torsoRightX - 1)) * scale;
    const rHandRelY = (sh * 0.732 - neckY) * scale;
    const bClawRelX = (sw * 0.899 - (torsoRightX - 1)) * scale;
    const bClawRelY = (sh * 0.220 - neckY) * scale;

    const clawCoords: [number, number][] = [
      [leftClawX, leftClawY],
      [
        rightPivotX + rHandRelX * cosR - rHandRelY * sinR,
        rightPivotY + rHandRelX * sinR + rHandRelY * cosR,
      ],
      [
        rightPivotX + bClawRelX * cosR - bClawRelY * sinR,
        rightPivotY + bClawRelX * sinR + bClawRelY * cosR,
      ],
    ];

    const clawPulse = detainerLaserActive ? 1.35 + Math.sin(time * 24) * 0.25 : 0.65 + Math.sin(time * 8) * 0.15 + castAnim * 0.45;
    for (let s = 0; s < 3; s++) {
      const [cx, cy] = clawCoords[s];
      drawFastGlow(ctx, cx, cy, radius * 0.28 * clawPulse, '#fbbf24', alphaOverride * 0.75);
      if (detainerLaserActive && s < 2) {
        drawStarFlare(ctx, cx, cy, radius * 0.42, '#fde047', alphaOverride * 0.9);
      }
    }

    // 6. Render Caught Player Orbs held inside his 3 claws!
    for (const orb of detainerHeldOrbs) {
      const [cx, cy] = clawCoords[orb.slot] ?? clawCoords[0];
      const wobble = Math.sin(time * 16 + orb.slot * 2.1) * 2.5;
      drawFastGlow(ctx, cx + wobble, cy, radius * 0.34, orb.color, alphaOverride * 0.85);
      ctx.save();
      ctx.fillStyle = orb.color;
      ctx.beginPath();
      ctx.arc(cx + wobble, cy, radius * 0.21, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = orb.coreColor;
      ctx.beginPath();
      ctx.arc(cx + wobble, cy, radius * 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Lobby gag: Astro Deteiner juggles a bright YELLOW orb between his moving arms & back claw!
    if (lobbyJuggle > 0.1) {
      const seq = [0, 2, 1];
      const idxA = seq[Math.floor(juggleStep) % 3];
      const idxB = seq[(Math.floor(juggleStep) + 1) % 3];
      const frac = juggleStep - Math.floor(juggleStep);
      const smooth = frac * frac * (3 - 2 * frac);
      const [ax, ay] = clawCoords[idxA];
      const [bx, by] = clawCoords[idxB];
      const jx = ax + (bx - ax) * smooth;
      const jy = ay + (by - ay) * smooth - Math.sin(frac * Math.PI) * radius * 0.42;
      drawFastGlow(ctx, jx, jy, radius * 0.38 * lobbyJuggle, '#facc15', alphaOverride * 0.9);
      ctx.save();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(jx, jy, radius * 0.2 * lobbyJuggle, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.arc(jx, jy, radius * 0.1 * lobbyJuggle, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
    return;
  }

  if (enemyId === 'astroufo' && loaded) {
    const isBroken = !!opts.astroBroken;
    const isRedCombo = !!opts.astroRedCombo;
    const isLaserActive = !!opts.astroLaserActive;
    const blasterAnim = opts.astroBlasterAnim ?? 0;

    if (isDashing && alphaOverride > 0.65) {
      ctx.save();
      ctx.fillStyle = isRedCombo ? 'rgba(220, 38, 38, 0.45)' : 'rgba(239, 68, 68, 0.36)';
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.ellipse(-radius * (0.65 + i * 0.4), (i - 1) * 14, radius * 0.48, 5, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    const { width: sw, height: sh, bounds } = loaded;
    const imgCanvas = hitFlash > 0 ? loaded.flashCanvas : loaded.canvas;
    const targetH = radius * 2.52;
    const scale = targetH / sh;
    const drawW = sw * scale;
    const drawH = targetH;
    const { neckY, waistY, torsoLeftX, torsoRightX, centerX } = bounds;
    const midX = centerX;
    const ox = -midX * scale;
    const oy = -drawH / 2;

    ctx.imageSmoothingEnabled = false;

    const legH = sh - waistY;
    const hipY = oy + waistY * scale;
    const legSwing =
      astroFall > 0
        ? 0.18 * astroFall
        : isDashing
          ? -0.45
          : isMoving
            ? Math.sin(walkPhase) * 0.46
            : 0;
    const legLiftL = astroFall > 0 ? 0 : isMoving ? Math.max(0, Math.sin(walkPhase)) * 6 : 0;
    const legLiftR = astroFall > 0 ? 0 : isMoving ? Math.max(0, -Math.sin(walkPhase)) * 6 : 0;

    const swingWave = attackSwing > 0 ? Math.sin(attackSwing * Math.PI) : 0;
    const blasterWave = blasterAnim > 0 ? Math.sin(blasterAnim * Math.PI) : 0;
    const castWave = castAnim > 0 ? Math.sin(castAnim * Math.PI) : 0;
    const lobbyScan = lobbyAnim ? lobbyGagProgress(time, 0.9, 6.2, 1.0, 2.8) : 0;

    if (isBroken) {
      // Multi-layer transparent red overlay silhouettes behind & around Broken Astro UFO (no neon bloom!)
      if (isRedCombo && alphaOverride > 0.3) {
        const layerOffsets: [number, number, number, number][] = [
          [-9, -3, 1.14, 0.24],
          [-5, 2, 1.11, 0.26],
          [6, -2, 1.09, 0.26],
          [3, 4, 1.07, 0.28],
          [0, 0, 1.04, 0.3],
        ];
        for (const [lx, ly, sc, a] of layerOffsets) {
          const jitterX = lx + Math.sin(time * 34 + sc * 12) * 2.5;
          const jitterY = ly + Math.cos(time * 28 + sc * 9) * 2.0;
          ctx.save();
          ctx.globalAlpha = alphaOverride * a;
          ctx.translate(jitterX, jitterY);
          ctx.scale(sc, sc);
          ctx.drawImage(loaded.redCanvas, ox, oy, drawW, drawH);
          ctx.restore();
        }
      }

      // 1. Legs (limp stride or dash)
      const legLSrcX = Math.max(0, torsoLeftX - 1);
      const legLSrcW = Math.max(2, midX + 1 - legLSrcX);
      const legLPivotX = (torsoLeftX + midX) * 0.5;
      ctx.save();
      ctx.translate(ox + legLPivotX * scale, hipY - legLiftL);
      ctx.rotate(legSwing);
      ctx.drawImage(
        imgCanvas,
        legLSrcX,
        waistY,
        legLSrcW,
        legH,
        (legLSrcX - legLPivotX) * scale,
        -2,
        legLSrcW * scale,
        legH * scale + 2
      );
      ctx.restore();

      const legRSrcX = Math.max(0, midX - 1);
      const legRSrcEnd = Math.min(sw, torsoRightX + 1);
      const legRSrcW = Math.max(2, legRSrcEnd - legRSrcX);
      const legRPivotX = (midX + torsoRightX) * 0.5;
      ctx.save();
      ctx.translate(ox + legRPivotX * scale, hipY - legLiftR);
      ctx.rotate(-legSwing);
      ctx.drawImage(
        imgCanvas,
        legRSrcX,
        waistY,
        legRSrcW,
        legH,
        (legRSrcX - legRPivotX) * scale,
        -2,
        legRSrcW * scale,
        legH * scale + 2
      );
      ctx.restore();

      // 2. Torso + Broken Arm Stumps (no arms, no blaster!)
      const torsoH = waistY - neckY + 3;
      const breatheY = 1 + Math.sin(time * 4.2) * 0.025;
      ctx.save();
      ctx.translate(0, oy + waistY * scale);
      ctx.scale(1, breatheY);
      ctx.drawImage(imgCanvas, 0, neckY, sw, torsoH, ox, -torsoH * scale + 2, drawW, torsoH * scale);
      ctx.restore();

      // 3. Head + Crown + Glowing Red Eyes
      const headTilt =
        astroFall > 0
          ? 0.14 * astroFall
          : isRedCombo
            ? 0.08 + Math.sin(time * 28) * 0.05
            : isLaserActive
              ? -0.06
              : hitFlash > 0
                ? -0.18
                : Math.sin(time * 3.5) * 0.04;
      ctx.save();
      ctx.translate(0, oy + neckY * scale);
      ctx.rotate(headTilt);
      ctx.drawImage(imgCanvas, 0, 0, sw, neckY + 2, ox, -(neckY + 2) * scale, drawW, (neckY + 2) * scale);
      if (isLaserActive || chargeTelegraph > 0) {
        const eyeY = -(neckY + 2) * scale + sh * 0.21 * scale;
        drawFastGlow(
          ctx,
          0,
          eyeY,
          radius * (isLaserActive ? 0.45 : 0.32 + chargeTelegraph * 0.2),
          '#ef4444',
          alphaOverride * 0.85
        );
      }
      ctx.restore();

      // Top red translucent layers on Broken Astro UFO during Dash Combo (no glow!)
      if (isRedCombo && alphaOverride > 0.3) {
        for (const [lx, ly, sc, a] of [
          [-3, -1, 1.02, 0.26],
          [3, 1, 1.05, 0.22],
        ] as const) {
          ctx.save();
          ctx.globalAlpha = alphaOverride * a;
          ctx.translate(lx, ly);
          ctx.scale(sc, sc);
          ctx.drawImage(loaded.redCanvas, ox, oy, drawW, drawH);
          ctx.restore();
        }
      }
    } else {
      // Normal Astro UFO: Legs + Left Arm + Torso + Head/Visor + Blaster Right Arm
      const legLSrcX = torsoLeftX;
      const legLSrcW = Math.max(2, midX + 1 - legLSrcX);
      const legLPivotX = (torsoLeftX + midX) * 0.5;
      ctx.save();
      ctx.translate(ox + legLPivotX * scale, hipY - legLiftL);
      ctx.rotate(legSwing);
      ctx.drawImage(
        imgCanvas,
        legLSrcX,
        waistY,
        legLSrcW,
        legH,
        (legLSrcX - legLPivotX) * scale,
        -2,
        legLSrcW * scale,
        legH * scale + 2
      );
      ctx.restore();

      const legRSrcX = Math.max(0, midX - 1);
      const legRSrcEnd = Math.min(sw, torsoRightX + 1);
      const legRSrcW = Math.max(2, legRSrcEnd - legRSrcX);
      const legRPivotX = (midX + torsoRightX) * 0.5;
      ctx.save();
      ctx.translate(ox + legRPivotX * scale, hipY - legLiftR);
      ctx.rotate(-legSwing);
      ctx.drawImage(
        imgCanvas,
        legRSrcX,
        waistY,
        legRSrcW,
        legH,
        (legRSrcX - legRPivotX) * scale,
        -2,
        legRSrcW * scale,
        legH * scale + 2
      );
      ctx.restore();

      // Left Arm (0 .. torsoLeftX, neckY .. waistY)
      const shoulderY = oy + (neckY + sh * 0.05) * scale;
      const leftArmH = Math.max(2, waistY - neckY);
      const leftArmAngle = isDashing
        ? 0.55
        : attackSwing > 0
          ? -1.45 * swingWave
          : blasterAnim > 0
            ? 0.28 * blasterWave
            : isMoving
              ? Math.sin(walkPhase) * 0.38
              : Math.sin(time * 2.7) * 0.05;
      const leftThrust = attackSwing > 0 ? 16 * swingWave : 0;
      ctx.save();
      ctx.translate(ox + torsoLeftX * scale + leftThrust, shoulderY);
      ctx.rotate(leftArmAngle);
      ctx.drawImage(
        imgCanvas,
        0,
        neckY,
        torsoLeftX,
        leftArmH,
        -torsoLeftX * scale,
        -sh * 0.05 * scale,
        torsoLeftX * scale,
        leftArmH * scale
      );
      ctx.restore();

      // Torso (torsoLeftX .. torsoRightX + 1)
      const torsoW = torsoRightX - torsoLeftX + 1;
      const torsoH = waistY - neckY + 3;
      const breathe = 1 + Math.sin(time * 3.2) * 0.022;
      ctx.save();
      ctx.translate(0, oy + waistY * scale);
      ctx.scale(1, breathe);
      ctx.drawImage(
        imgCanvas,
        torsoLeftX,
        neckY,
        torsoW,
        torsoH,
        ox + torsoLeftX * scale,
        -torsoH * scale + 2,
        torsoW * scale,
        torsoH * scale
      );
      ctx.restore();

      // Head + Astro Helmet + Red Visor
      const headSrcX = Math.max(0, torsoLeftX - 7);
      const headSrcEnd = Math.min(sw, torsoRightX + 7);
      const headSrcW = Math.max(2, headSrcEnd - headSrcX);
      const headTilt =
        hitFlash > 0
          ? -0.18
          : isLaserActive
            ? 0.06
            : lobbyScan > 0
              ? Math.sin(time * 5.2) * 0.14 * lobbyScan
              : Math.sin(time * 2.4) * 0.03;
      ctx.save();
      ctx.translate(0, oy + neckY * scale + Math.sin(time * 3.2) * 1.1);
      ctx.rotate(headTilt);
      ctx.drawImage(
        imgCanvas,
        headSrcX,
        0,
        headSrcW,
        neckY + 2,
        ox + headSrcX * scale,
        -(neckY + 2) * scale,
        headSrcW * scale,
        (neckY + 2) * scale
      );
      if (isLaserActive || lobbyScan > 0.2 || castAnim > 0.2) {
        const visorY = -(neckY + 2) * scale + sh * 0.21 * scale;
        drawFastGlow(
          ctx,
          0,
          visorY,
          radius * (isLaserActive ? 0.56 : 0.34),
          '#ef4444',
          alphaOverride * (isLaserActive ? 0.92 : 0.58)
        );
        if (isLaserActive) {
          drawStarFlare(ctx, 0, visorY, radius * 0.46, '#fca5a5', alphaOverride * 0.9);
        }
      }
      ctx.restore();

      // Right Arm + Red Blaster (torsoRightX + 1 .. sw, neckY .. 0.84*sh)
      const rightArmSrcX = Math.min(sw - 2, torsoRightX + 1);
      const rightArmSrcW = Math.max(2, sw - rightArmSrcX);
      const rightArmH = Math.max(2, Math.min(sh - neckY, Math.round(sh * 0.54)));
      const rightArmAngle = isDashing
        ? 0.45
        : attackSwing > 0
          ? -1.25 * swingWave
          : blasterAnim > 0
            ? -1.15 * blasterWave - 0.15
            : lobbyScan > 0
              ? -0.55 * lobbyScan
              : isMoving
                ? -Math.sin(walkPhase) * 0.32
                : -0.08 + Math.sin(time * 2.7) * 0.04;
      const rightThrust =
        attackSwing > 0 ? 18 * swingWave : blasterAnim > 0 ? -7 * Math.max(0, blasterAnim - 0.3) : 0;
      ctx.save();
      ctx.translate(ox + torsoRightX * scale + rightThrust, shoulderY);
      ctx.rotate(rightArmAngle);
      ctx.drawImage(
        imgCanvas,
        rightArmSrcX,
        neckY,
        rightArmSrcW,
        rightArmH,
        1 * scale,
        -sh * 0.05 * scale,
        rightArmSrcW * scale,
        rightArmH * scale
      );
      const muzzleX = (sw * 0.83 - torsoRightX) * scale;
      const muzzleY = (sh * 0.72 - (neckY + sh * 0.05)) * scale;
      if (blasterAnim > 0.12 || castWave > 0.25) {
        const flareAmt = Math.max(blasterAnim, castWave * 0.7);
        drawFastGlow(ctx, muzzleX, muzzleY, radius * 0.48 * flareAmt, '#ef4444', alphaOverride * 0.9);
        drawStarFlare(ctx, muzzleX, muzzleY, radius * 0.4 * flareAmt, '#fca5a5', alphaOverride);
      }
      ctx.restore();
    }

    ctx.restore();
    return;
  }

  ctx.fillStyle = hitFlash > 0 ? '#ffffff' : '#334155';
  ctx.fillRect(-radius * 0.6, -radius * 0.6, radius * 1.2, radius * 1.2);
  ctx.restore();
}

const GMAN4_OLD_EMITTERS: ReadonlyArray<{ dx: number; dy: number; isCore?: boolean }> = [
  { dx: 0.0, dy: -0.234 },
  { dx: 0.304, dy: -0.248 },
  { dx: 0.028, dy: 0.062 },
  { dx: 0.356, dy: 0.03 },
  { dx: 0.248, dy: 0.194, isCore: true },
  { dx: 0.033, dy: 0.37 },
  { dx: 0.338, dy: 0.347 },
];

const GMAN4_REMODEL_EMITTERS: ReadonlyArray<{ dx: number; dy: number; isCore?: boolean }> = [
  { dx: -0.315, dy: -0.18 },
  { dx: -0.315, dy: -0.04 },
  { dx: -0.315, dy: 0.1 },
  { dx: 0.301, dy: -0.18 },
  { dx: 0.301, dy: -0.04 },
  { dx: 0.301, dy: 0.1 },
  { dx: -0.014, dy: -0.12, isCore: true },
];

export function getGman4Emitters(oldGt4Model = false): ReadonlyArray<{ dx: number; dy: number; isCore?: boolean }> {
  return oldGt4Model ? GMAN4_OLD_EMITTERS : GMAN4_REMODEL_EMITTERS;
}

function computeEnemyBaseTransform(
  enemyId: EnemyId,
  x: number,
  y: number,
  opts: SpriteRenderOptions
) {
  const {
    angle,
    time,
    walkPhase = 0,
    isMoving = false,
    hitFlash = 0,
    attackSwing = 0,
    chargeTelegraph = 0,
    isDashing = false,
  } = opts;
  const facingLeft = Math.cos(angle) < 0;
  const astroFall = opts.astroFallProgress ?? 0;
  const hover =
    enemyId === 'gman4'
      ? Math.sin(time * 4.2) * (isMoving ? 5.5 : 3)
      : enemyId === 'astroufo'
        ? (isMoving ? Math.abs(Math.sin(walkPhase)) * 4.5 : Math.sin(time * 3.1) * 2.5) * (1 - astroFall)
        : isMoving
          ? Math.abs(Math.sin(walkPhase)) * 5
          : Math.sin(time * 2.8) * 1.5;

  let tilt = Math.sin(time * 2.5) * 0.025;
  if (astroFall > 0) tilt = astroFall * 1.38;
  else if (chargeTelegraph > 0) tilt = -0.18 * chargeTelegraph;
  else if (isDashing) tilt = 0.24;
  else if (attackSwing > 0) tilt = Math.sin(attackSwing * Math.PI) * 0.24;
  else if (hitFlash > 0) tilt = -0.15;
  else if (isMoving && enemyId !== 'gman4') tilt = enemyId === 'detainer' ? 0.14 : 0.05;

  return { facingLeft, originX: x, originY: y - hover + astroFall * 26, tilt };
}

interface Gman4AnimState {
  flyOffsetY: number;
  extraFlame: number;
  flyShakeX: number;
  podSpread: number;
  podBob: number;
  podLift: number;
  podShiftX: number;
  recoilX: number;
  chestBreathe: number;
  headBobY: number;
  headTilt: number;
  headThrustX: number;
  glint: number;
}

function computeGman4Anim(
  time: number,
  opts: {
    isMoving: boolean;
    hitFlash: number;
    castAnim: number;
    laserWindup: number;
    chargeTelegraph: number;
    isDashing: boolean;
    lobbyAnim: boolean;
  }
): Gman4AnimState {
  const { isMoving, hitFlash, castAnim, laserWindup, chargeTelegraph, isDashing, lobbyAnim } = opts;

  let flyOffsetY = 0;
  let extraFlame = 0;
  let flyShakeX = 0;
  let lobbyFlex = 0;
  let glint = 0;

  if (lobbyAnim) {
    const phase = (time + 1.6) % 7.4;
    if (phase >= 0.3 && phase < 1.4) {
      lobbyFlex = Math.sin(((phase - 0.3) / 1.1) * Math.PI);
      glint = lobbyFlex;
    } else if (phase >= 1.4 && phase < 2.0) {
      const prep = (phase - 1.4) / 0.6;
      extraFlame = prep * 18;
      flyShakeX = Math.sin(time * 48) * 1.8 * prep;
      lobbyFlex = 0.4 * (1 - prep);
    } else if (phase >= 2.0 && phase < 3.1) {
      const u = (phase - 2.0) / 0.7;
      flyOffsetY = -Math.pow(u, 2) * 105;
      extraFlame = 22;
    } else if (phase >= 3.1 && phase < 4.2) {
      const u = Math.max(0, (4.0 - phase) / 0.9);
      flyOffsetY = -Math.pow(u, 2) * 105;
      if (phase > 4.0) {
        flyOffsetY += Math.sin((phase - 4.0) * 18) * 4 * (1 - (phase - 4.0) / 0.2);
      }
      extraFlame = 16 * u;
    }
  }

  const castWave = castAnim > 0 ? Math.sin(castAnim * Math.PI) : 0;
  if (chargeTelegraph > 0) extraFlame += 14 * chargeTelegraph;
  if (castAnim > 0) extraFlame += 8 * castAnim;

  const podSpread =
    0.16 * laserWindup +
    0.14 * castWave +
    0.2 * lobbyFlex -
    0.24 * chargeTelegraph -
    (isDashing ? 0.3 : 0);
  const podBob = Math.sin(time * 3.8) * (isMoving ? 0.045 : 0.025);
  const podLift = -castWave * 3.2 - lobbyFlex * 4 + (isDashing ? 4 : 0);
  const podShiftX = castWave * 3 + laserWindup * 2.5 + lobbyFlex * 3.5;
  const recoilX = castAnim > 0 ? -Math.abs(Math.sin(time * 32)) * 3.2 * castAnim : 0;
  const chestBreathe = Math.sin(time * 3.4) * 0.026 + castWave * 0.045;
  const headBobY = Math.sin(time * 3.4) * 1.3;
  const headTilt =
    hitFlash > 0
      ? -0.22
      : isDashing
        ? 0.22
        : chargeTelegraph > 0
          ? 0.16 * chargeTelegraph
          : castAnim > 0
            ? -0.06 * castWave
            : Math.sin(time * 2.4) * 0.045;
  const headThrustX = isDashing ? 5.5 : chargeTelegraph > 0 ? -3 * chargeTelegraph : 0;

  return {
    flyOffsetY,
    extraFlame,
    flyShakeX,
    podSpread,
    podBob,
    podLift,
    podShiftX,
    recoilX,
    chestBreathe,
    headBobY,
    headTilt,
    headThrustX,
    glint,
  };
}

function getGman4LocalEmitters(
  drawW: number,
  drawH: number,
  oldGt4Model: boolean,
  gAnim: Gman4AnimState
): ReadonlyArray<{ lx: number; ly: number; isCore?: boolean }> {
  const baseEmitters = getGman4Emitters(oldGt4Model);
  if (oldGt4Model) {
    return baseEmitters.map((em) => ({
      lx: em.dx * drawW + gAnim.recoilX,
      ly: em.dy * drawH,
      isCore: em.isCore,
    }));
  }

  const leftPivX = (0.284 - 0.5) * drawW - gAnim.podShiftX;
  const rightPivX = (0.704 - 0.5) * drawW + gAnim.podShiftX;
  const pivY = (0.39 - 0.5) * drawH + gAnim.podLift;
  const leftAng = gAnim.podSpread + gAnim.podBob;
  const rightAng = -gAnim.podSpread - gAnim.podBob;

  return baseEmitters.map((em) => {
    const rawX = em.dx * drawW;
    const rawY = em.dy * drawH;
    if (em.isCore) {
      return {
        lx: rawX + gAnim.recoilX * 0.5,
        ly: rawY,
        isCore: true,
      };
    }
    const isLeftPod = em.dx < 0;
    const px = isLeftPod ? leftPivX : rightPivX;
    const ang = isLeftPod ? leftAng : rightAng;
    const rx = rawX - px;
    const ry = rawY - pivY;
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    return {
      lx: px + rx * c - ry * s,
      ly: pivY + rx * s + ry * c,
      isCore: false,
    };
  });
}

export function getGman4EmitterWorldPositions(
  x: number,
  y: number,
  radius: number,
  opts: SpriteRenderOptions
): { x: number; y: number; isCore: boolean }[] {
  const { facingLeft, originX, originY, tilt } = computeEnemyBaseTransform('gman4', x, y, opts);
  const useOldGt4 = !!opts.oldGt4Model;
  const loaded = useOldGt4
    ? (getLoadedSprite('gman4_old') || getLoadedSprite('gman4'))
    : getLoadedSprite('gman4');
  const drawH = radius * 2.25;
  const drawW = loaded ? drawH * (loaded.width / loaded.height) : (useOldGt4 ? drawH * (123 / 105) : drawH * (88 / 118));
  const gAnim = computeGman4Anim(opts.time, {
    isMoving: opts.isMoving ?? false,
    hitFlash: opts.hitFlash ?? 0,
    castAnim: opts.castAnim ?? 0,
    laserWindup: opts.laserWindup ?? 0,
    chargeTelegraph: opts.chargeTelegraph ?? 0,
    isDashing: opts.isDashing ?? false,
    lobbyAnim: opts.lobbyAnim ?? false,
  });
  const emitters = getGman4LocalEmitters(drawW, drawH, useOldGt4, gAnim);
  return emitters.map((em) => ({
    ...toWorldPoint(originX, originY, facingLeft, tilt, em.lx, em.ly),
    isCore: !!em.isCore,
  }));
}

export function getScientistEmitterWorldPositions(
  x: number,
  y: number,
  radius: number,
  opts: SpriteRenderOptions
): { acid: { x: number; y: number }; laser: { x: number; y: number } } {
  const { facingLeft, originX, originY, tilt } = computeEnemyBaseTransform('scientist', x, y, opts);
  const loaded = getLoadedSprite('scientist');
  const drawH = radius * 2.5;
  const drawW = loaded ? drawH * (loaded.width / loaded.height) : drawH * (126 / 122);
  const ox = -drawW / 2;
  const oy = -drawH / 2;
  return {
    acid: toWorldPoint(originX, originY, facingLeft, tilt, ox + drawW * 0.075, oy + drawH * 0.125),
    laser: toWorldPoint(originX, originY, facingLeft, tilt, ox + drawW * 0.917, oy + drawH * 0.202),
  };
}

export function getDetainerClawWorldPositions(
  x: number,
  y: number,
  radius: number,
  opts: SpriteRenderOptions
): [{ x: number; y: number }, { x: number; y: number }, { x: number; y: number }] {
  const { facingLeft, originX, originY, tilt } = computeEnemyBaseTransform('detainer', x, y, opts);
  const loaded = getLoadedSprite('detainer');
  if (!loaded) {
    return [
      toWorldPoint(originX, originY, facingLeft, tilt, -radius * 0.7, radius * 0.55),
      toWorldPoint(originX, originY, facingLeft, tilt, radius * 0.4, radius * 0.55),
      toWorldPoint(originX, originY, facingLeft, tilt, radius * 0.85, -radius * 0.7),
    ];
  }
  const { width: sw, height: sh, bounds } = loaded;
  const targetH = radius * 2.55;
  const scale = targetH / sh;
  const drawH = targetH;
  const { neckY, torsoLeftX, torsoRightX, centerX } = bounds;
  const ox = -centerX * scale;
  const oy = -drawH / 2;

  const walkPhase = opts.walkPhase ?? 0;
  const isMoving = opts.isMoving ?? false;
  const attackSwing = opts.attackSwing ?? 0;
  const castAnim = opts.castAnim ?? 0;
  const detainerLaserActive = opts.detainerLaserActive ?? false;
  const swingWave = attackSwing > 0 ? Math.sin(attackSwing * Math.PI) : 0;
  const castWave = castAnim > 0 ? Math.sin(castAnim * Math.PI) : 0;

  const shoulderY = oy + (neckY + sh * 0.05) * scale;
  const leftArmAngle =
    attackSwing > 0
      ? 0.45 * swingWave
      : detainerLaserActive
        ? -1.05
        : isMoving
          ? Math.sin(walkPhase) * 0.35
          : Math.sin(opts.time * 3) * 0.05;

  const rightThrust = attackSwing > 0 ? 18 * swingWave : detainerLaserActive ? 6 : 0;
  const rightPivotAngle =
    attackSwing > 0
      ? -0.38 * swingWave
      : detainerLaserActive
        ? -0.18
        : castAnim > 0
          ? -0.12 * castWave
          : 0;

  const leftPivotX = ox + torsoLeftX * scale;
  const leftRelX = (sw * 0.106 - torsoLeftX) * scale;
  const leftRelY = oy + sh * 0.733 * scale - shoulderY;
  const cosL = Math.cos(leftArmAngle);
  const sinL = Math.sin(leftArmAngle);
  const leftClawX = leftPivotX + leftRelX * cosL - leftRelY * sinL;
  const leftClawY = shoulderY + leftRelX * sinL + leftRelY * cosL;

  const rightPivotX = ox + (torsoRightX - 1) * scale + rightThrust;
  const rightPivotY = oy + neckY * scale;
  const cosR = Math.cos(rightPivotAngle);
  const sinR = Math.sin(rightPivotAngle);
  const rHandRelX = (sw * 0.664 - (torsoRightX - 1)) * scale;
  const rHandRelY = (sh * 0.732 - neckY) * scale;
  const bClawRelX = (sw * 0.899 - (torsoRightX - 1)) * scale;
  const bClawRelY = (sh * 0.22 - neckY) * scale;

  return [
    toWorldPoint(originX, originY, facingLeft, tilt, leftClawX, leftClawY),
    toWorldPoint(
      originX,
      originY,
      facingLeft,
      tilt,
      rightPivotX + rHandRelX * cosR - rHandRelY * sinR,
      rightPivotY + rHandRelX * sinR + rHandRelY * cosR
    ),
    toWorldPoint(
      originX,
      originY,
      facingLeft,
      tilt,
      rightPivotX + bClawRelX * cosR - bClawRelY * sinR,
      rightPivotY + bClawRelX * sinR + bClawRelY * cosR
    ),
  ];
}

export function getAstroUfoEmitterWorldPositions(
  x: number,
  y: number,
  radius: number,
  opts: SpriteRenderOptions
): { eyes: { x: number; y: number }; blaster: { x: number; y: number } } {
  const { facingLeft, originX, originY, tilt } = computeEnemyBaseTransform('astroufo', x, y, opts);
  const loaded = opts.astroBroken
    ? (getLoadedSprite('astroufo_broken') || getLoadedSprite('astroufo'))
    : getLoadedSprite('astroufo');
  if (!loaded) {
    return {
      eyes: toWorldPoint(originX, originY, facingLeft, tilt, 0, -radius * 0.65),
      blaster: toWorldPoint(originX, originY, facingLeft, tilt, radius * 0.65, radius * 0.35),
    };
  }
  const { width: sw, height: sh, bounds } = loaded;
  const targetH = radius * 2.52;
  const scale = targetH / sh;
  const oy = -targetH / 2;
  const ox = -bounds.centerX * scale;
  const eyes = toWorldPoint(originX, originY, facingLeft, tilt, 0, oy + sh * 0.21 * scale);

  const blasterAnim = opts.astroBlasterAnim ?? 0;
  const blasterWave = blasterAnim > 0 ? Math.sin(blasterAnim * Math.PI) : 0;
  const rightArmAngle = opts.isDashing
    ? 0.45
    : blasterAnim > 0
      ? -1.15 * blasterWave - 0.15
      : -0.08;
  const shoulderY = oy + (bounds.neckY + sh * 0.05) * scale;
  const pivX = ox + bounds.torsoRightX * scale;
  const muzzleRelX = (sw * 0.83 - bounds.torsoRightX) * scale;
  const muzzleRelY = (sh * 0.72 - (bounds.neckY + sh * 0.05)) * scale;
  const cosR = Math.cos(rightArmAngle);
  const sinR = Math.sin(rightArmAngle);
  const blaster = toWorldPoint(
    originX,
    originY,
    facingLeft,
    tilt,
    pivX + muzzleRelX * cosR - muzzleRelY * sinR,
    shoulderY + muzzleRelX * sinR + muzzleRelY * cosR
  );
  return { eyes, blaster };
}

export function drawPreviewSprite(
  canvas: HTMLCanvasElement,
  kind: 'char' | 'enemy',
  id: CharacterId | EnemyId,
  time = 0,
  oldGt4Model = false
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  ctx.save();
  ctx.translate(w / 2, h / 2);

  if (kind === 'char') {
    drawHeroSprite(ctx, id as CharacterId, 0, 2, w * 0.34, {
      angle: 0,
      time,
      shieldRatio: id === 'titan' ? 1 : 0,
      lobbyAnim: true,
    });
  } else {
    drawEnemySprite(ctx, id as EnemyId, 0, 2, w * 0.36, {
      angle: 0,
      time,
      lobbyAnim: true,
      oldGt4Model,
    });
  }
  ctx.restore();
}

export function drawLobbyDiorama(
  canvas: HTMLCanvasElement,
  time: number,
  articulatedKnees = false
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = canvas.width / dpr;
  const h = canvas.height / dpr;
  if (w <= 0 || h <= 0) return;

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  // All three Titans share the exact same height (same radius & ground baseline)
  const titanR = Math.max(18, Math.min(h * 0.275, w * 0.138));
  const groundY = h * 0.87;
  const titanY = groundY - titanR * 1.22;
  const centerX = w * 0.5;
  const spacing = Math.min(w * 0.305, titanR * 2.25);
  const camX = centerX - spacing;
  const spkX = centerX;
  const tvX = centerX + spacing;

  // Holographic Titan Trio stage spotlight on the arena floor
  const stageW = Math.min(w * 0.48, spacing + titanR * 1.55);
  const stageH = Math.max(12, h * 0.062);
  const floorGrad = ctx.createLinearGradient(centerX - stageW, groundY, centerX + stageW, groundY);
  floorGrad.addColorStop(0, 'rgba(56, 189, 248, 0.22)');
  floorGrad.addColorStop(0.5, 'rgba(239, 68, 68, 0.24)');
  floorGrad.addColorStop(1, 'rgba(168, 85, 247, 0.22)');
  ctx.fillStyle = floorGrad;
  ctx.beginPath();
  ctx.ellipse(centerX, groundY + 4, stageW, stageH, 0, 0, Math.PI * 2);
  ctx.fill();

  const ringGrad = ctx.createLinearGradient(centerX - stageW, groundY, centerX + stageW, groundY);
  ringGrad.addColorStop(0, 'rgba(56, 189, 248, 0.36)');
  ringGrad.addColorStop(0.5, 'rgba(239, 68, 68, 0.36)');
  ringGrad.addColorStop(1, 'rgba(168, 85, 247, 0.36)');
  ctx.strokeStyle = ringGrad;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(centerX, groundY + 4, stageW * 0.94, stageH * 0.82, 0, 0, Math.PI * 2);
  ctx.stroke();

  // 1. Upgrade Titan Cameraman (left)
  drawHeroSprite(ctx, 'titan', camX, titanY, titanR, {
    angle: 0,
    time,
    lobbyAnim: true,
    articulatedKnees,
  });

  // 2. Upgrade Titan TV Man (right)
  drawHeroSprite(ctx, 'tvman', tvX, titanY, titanR, {
    angle: 0,
    time,
    lobbyAnim: true,
    tvmanScreenMode: 'red',
    articulatedKnees,
  });

  // 3. Upgrade Titan Speaker Man (center, equal height)
  drawHeroSprite(ctx, 'speakerman', spkX, titanY, titanR, {
    angle: 0,
    time,
    lobbyAnim: true,
    articulatedKnees,
  });

  ctx.restore();
}
