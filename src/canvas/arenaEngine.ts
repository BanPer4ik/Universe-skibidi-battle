import { SoundFX } from '../audio/soundFx';
import {
  CHARACTERS,
  ENEMIES,
  EXECUTIONER_PUNCH_SKILL,
  TITAN_BATTLE_SKILLS,
  TITAN_NORMAL_SKILLS,
  TVMAN_CORE_ORB_SKILL,
  TVMAN_HAND_SKILLS,
  TVMAN_SCREEN_SKILLS,
} from '../data/roster';
import {
  BattleResult,
  CharacterId,
  EnemyId,
  HudSnapshot,
} from '../types/game';
import {
  AttackAnimKind,
  drawEnemySprite,
  drawHammerProjectile,
  drawHeroSprite,
  drawScytheProjectile,
  drawSpeakerKnifeEmbedded,
  drawTvmanTeleportPortalAndArm,
  getAstroUfoEmitterWorldPositions,
  getDetainerClawWorldPositions,
  getExecutionerCrossWorldPos,
  getGman4EmitterWorldPositions,
  getHeroCoreWorldPos,
  getHeroHandWorldPositions,
  getHeroLaserWorldOrigins,
  getScientistEmitterWorldPositions,
  SpriteRenderOptions,
} from './renderSprites';
import { ensureSpritesLoaded } from './spriteLoader';

export const ARENA_W = 2100;
export const ARENA_H = 1320;

interface Projectile {
  fromPlayer: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  knockback: number;
  color: string;
  coreColor: string;
  life: number;
  splashRadius?: number;
  kind: 'orb' | 'acid' | 'bolt' | 'hammer' | 'scythe';
  spinAngle?: number;
  targetKey?: 'main' | 'ally';
}

interface ActiveBeam {
  fromPlayer: boolean;
  emitterIndex: number;
  getOrigin: () => { x: number; y: number };
  angle: number;
  length: number;
  width: number;
  color: string;
  followOwnerAim: boolean;
  trackRate: number;
  remainingTime: number;
  maxTime: number;
  tickInterval: number;
  tickTimer: number;
  ticksRemaining: number;
  damagePerTick: number;
  knockbackPerTick: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  hitting: boolean;
  uncatchableByDetainer?: boolean;
  slowAmount?: number;
  infinite?: boolean;
  tag?: string;
}

interface TelegraphLine {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  life: number;
  maxLife: number;
  getEndpoints?: () => { x1: number; y1: number; x2: number; y2: number };
  onFire: () => void;
}

interface AcidPool {
  x: number;
  y: number;
  radius: number;
  life: number;
  tickTimer: number;
}

interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
}

interface SlashEffect {
  x: number;
  y: number;
  angle: number;
  radius: number;
  color: string;
  isSmash: boolean;
  life: number;
  maxLife: number;
  style?: 'default' | 'scythe_crescent';
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  big?: boolean;
}

interface Afterimage {
  kind: 'hero' | 'enemy' | 'ally';
  x: number;
  y: number;
  angle: number;
  life: number;
  maxLife: number;
  astroBroken?: boolean;
  astroRedCombo?: boolean;
}

interface EnemyTarget {
  key: 'main' | 'ally';
  enemyId: EnemyId;
  x: number;
  y: number;
  radius: number;
  hp: number;
}

export class ArenaEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private sfx: SoundFX;
  private onHudUpdate: (hud: HudSnapshot) => void;
  private onBattleEnd: (result: BattleResult) => void;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private running = false;
  private time = 0;
  private elapsedSeconds = 0;
  private hudSyncTimer = 0;

  private charId: CharacterId = 'videotaper';
  private enemyId: EnemyId = 'gman4';

  // Camera state (world center)
  private camX = ARENA_W / 2;
  private camY = ARENA_H / 2;

  // Player state
  private px = ARENA_W / 2 - 220;
  private py = ARENA_H / 2;
  private pvx = 0;
  private pvy = 0;
  private pAngle = 0;
  private pHp = 320;
  private pMaxHp = 320;
  private pShield = 0;
  private pMaxShield = 0;
  private pRadius = 38;
  private pHitFlash = 0;
  private pSwing = 0;
  private pAttackKind: AttackAnimKind = 'none';
  private pCastAnim = 0;
  private pWalkPhase = 0;
  private pFootstepTimer = 0;
  private pDashTimer = 0;
  private pDashVx = 0;
  private pDashVy = 0;
  private pFlameTimer = 0;
  private pFlameTick = 0;
  private pFlameDmg = 10;
  private pFlameColor = '#60a5fa';
  private cooldowns: number[] = [0, 0, 0, 0];
  private pScaleMultiplier = 1;
  private pStompTimer = 0;
  private pStompExecuted = false;
  private pCoreLaserSlowTimer = 0;
  private pSoundScreenTimer = 0;
  private pSoundScreenTick = 0;
  private pRtxTimer = 0;
  private pTitanBattleMode = false;
  private pTitanRushTimer = 0;
  private pTitanHammerSpinTimer = 0;
  private pTitanHammerSpinTick = 0;
  private pTitanHammerSpinSfxTimer = 0;
  private pTitanHammerThrownTimer = 0;
  private pTitanModeSwitchTimer = 0;
  private pTitanModeSwitchDuration = 0.44;
  private titanNormalCooldowns: number[] = TITAN_NORMAL_SKILLS.map(() => 0);
  private titanBattleCooldowns: number[] = TITAN_BATTLE_SKILLS.map(() => 0);
  private pBackHitTextCd = 0;

  // Semi-Titan Executioner state
  private pExecScytheBroken = false;
  private pExecScytheFlightState: 'held' | 'flying' | 'spinning' = 'held';
  private pExecScytheSpinTarget: 'main' | 'ally' = 'main';
  private pExecScytheSpinTimer = 0;
  private pExecScytheSpinTick = 0;
  private pExecScytheSpinAngle = 0;
  private pExecScytheSpinX = 0;
  private pExecScytheSpinY = 0;
  private pExecScytheLaserWindup = 0;
  private pExecScytheLaserTimer = 0;
  private pExecAstroSpeedTimer = 0;
  private pExecSoundBlastAnim = 0;
  private pExecSlowMainTimer = 0;
  private pExecSlowAllyTimer = 0;
  private pExecSlashLungeTimer = 0;
  private pExecSlashLungeVx = 0;
  private pExecSlashLungeVy = 0;

  // Upgrade Titan TV Man state
  private pTvmanSwordLost = false;
  private pTvmanScreenMode: 'red' | 'orange' | 'white' = 'red';
  private pTvmanActiveScreenMode: 'red' | 'orange' | 'white' = 'red';
  private pTvmanCoreNext: 'laser' | 'orb' = 'laser';
  private pTvmanSpinTimer = 0;
  private pTvmanSpinTick = 0;
  private pTvmanSpinSfxTimer = 0;
  private pTvmanScreenTimer = 0;
  private pTvmanScreenTick = 0;
  private pTvmanScreenFreezeMainTimer = 0;
  private pTvmanScreenFreezeAllyTimer = 0;
  private pTvmanScreenSlowMainTimer = 0;
  private pTvmanScreenSlowAllyTimer = 0;
  private pTvmanFireMainTimer = 0;
  private pTvmanFireAllyTimer = 0;
  private pTvmanFireTick = 0;
  private pTvmanCoreLaserTimer = 0;
  private pTvmanSlamTimer = 0;
  private pTvmanSlamExecuted = false;
  private pTvmanSlamAngle = 0;
  private pTvmanSlamDamage = 150;
  private pTvmanSlamCrackTimer = 0;
  private pTvmanSlamCrackX = 0;
  private pTvmanSlamCrackY = 0;
  private pTvmanPortalTimer = 0;
  private pTvmanPortalMax = 0.52;
  private pTvmanPortalTargetKey: 'main' | 'ally' = 'main';
  private pTvmanPortalX = 0;
  private pTvmanPortalY = 0;
  private pTvmanPortalAngle = 0;
  private pTvmanPortalDealt = false;
  private pTvmanClawAbsorbTimer = 0;

  // Upgrade Titan Speaker Man state
  private pSpeakerCoreLaserActive = false;
  private pSpeakerCoreLaserSfxTimer = 0;
  private pSpeakerJetpackTimer = 0;
  private pSpeakerSpinTimer = 0;
  private pSpeakerSpinTick = 0;
  private pSpeakerSpinVolleyAngle = 0;
  private pSpeakerSoundBlastTimer = 0;
  private pSpeakerSoundBlastTriggered = false;
  private pSpeakerSoundBlastTick = 0;
  private pSpeakerSoundBlastEnemySlowMain = 0;
  private pSpeakerSoundBlastEnemySlowAlly = 0;
  private pSpeakerKnifeTargetKey: 'main' | 'ally' | null = null;
  private pSpeakerKnifeTimer = 0;
  private pSpeakerKnifeTick = 0;
  private pPvpSlowTimer = 0;
  private pPvpSlowMult = 1;

  // PvP Online Multiplayer state
  public isPvpMode = false;
  public pvpOpponentCharId: CharacterId = 'videotaper';
  public pvpOpponentName = 'Соперник';
  public isPvpHost = false;
  private pvpSyncTimer = 0;
  private oppSwing = 0;
  private oppAttackKind: AttackAnimKind = 'none';
  private oppCastAnim = 0;
  private oppWalkPhase = 0;
  private oppTitanBattleMode = false;
  private oppTvmanScreenMode?: 'red' | 'orange' | 'white';
  private oppTvmanSwordLost = false;
  private oppTitanHammerSpinTimer = 0;
  private oppTitanHammerThrown = false;
  private onPvpSyncState?: (state: any) => void;
  private onPvpEvent?: (event: any) => void;
  private oppTargetX = ARENA_W / 2 + 220;
  private oppTargetY = ARENA_H / 2;
  private oppTargetAngle = Math.PI;
  private oppShield = 0;
  private oppMaxShield = 0;
  private oppIsMoving = false;
  private oppIsDashing = false;
  private oppIsFlaming = false;
  private oppSoundScreenActive = false;
  private oppRtxActive = false;
  private oppScaleMultiplier = 1;
  private oppStompProgress = 0;
  private oppCoreLaserActive = false;
  private oppTitanRushActive = false;
  private oppExecScytheThrown = false;
  private oppExecScytheBroken = false;
  private oppExecAstroSpeedActive = false;
  private oppTvmanScreenActive = false;
  private oppTvmanCoreLaserActive = false;
  private oppTvmanSpinActive = false;
  private oppSpeakerCoreLaserActive = false;
  private oppSpeakerJetpackActive = false;
  private oppSpeakerSpinActive = false;
  private oppSpeakerSoundBlastProgress = 0;
  private oppSpeakerKnifeMissing = false;
  private oppLastDealtHitTime = 0;

  // Boss state
  private ex = ARENA_W / 2 + 220;
  private ey = ARENA_H / 2;
  private evx = 0;
  private evy = 0;
  private eAngle = Math.PI;
  private eHp = 1475;
  private eMaxHp = 1475;
  private eRadius = 52;
  private eHitFlash = 0;
  private eCastAnim = 0;
  private eTeleportAlpha = 1;
  private eLaserCd = 2.0;
  private eVolleyCd = 1.4;
  private eDashCd = 3.8;
  private eDashTimer = 0;
  private eDashVx = 0;
  private eDashVy = 0;
  private eChargeWindup = 0;
  private eTeleportCd = 5.5;
  private eSpeakerCd = 3.2;
  private eSawCd = 0.4;
  private eAcidCd = 1.8;
  private eVomitWindup = 0;
  private eVomitSprayTimer = 0;
  private eVomitCd = 3.0;
  private eRamAngle = Math.PI;
  private eRamSpeed = 430;
  private eDetainerPunchCd = 0.6;
  private eDetainerPunchAnim = 0;
  private eDetainerLaserCd = 3.5;
  private eDetainerLaserWindup = 0;
  private eDetainerLaserTimer = 0;
  private eDetainerLaserTick = 0;
  private eDetainerLaserAngle = Math.PI;
  private eDetainerTrailTimer = 0;
  private eOrbHoldTimer = 0;
  private eHeldOrbs: {
    slot: 0 | 1 | 2;
    color: string;
    coreColor: string;
    damage: number;
    radius: number;
  }[] = [];

  // Astro UFO & Phase 2 Ally (Astro Deteiner) state
  private eAstroPhase: 'phase1' | 'cutscene' | 'phase2' = 'phase1';
  private eAstroCutsceneTimer = 0;
  private eAstroFallProgress = 0;
  private eAstroPunchCd = 1.2;
  private eAstroPunchAnim = 0;
  private eAstroBlasterCd = 2.4;
  private eAstroBlasterAnim = 0;
  private eAstroDashCd = 2.5;
  private eAstroLaserCd = 4.2;
  private eAstroLaserTimer = 0;
  private eAstroComboCd = 6.5;
  private eAstroComboWindup = 0;
  private eAstroComboDashTimer = 0;
  private eAstroComboAngle = Math.PI;
  private eAstroRedLaserCd = 3.2;
  private eAstroRedLaserWindup = 0;
  private eAstroTrailTimer = 0;

  private allyActive = false;
  private allyEx = ARENA_W / 2 + 420;
  private allyEy = ARENA_H / 2;
  private allyVx = 0;
  private allyVy = 0;
  private allyAngle = Math.PI;
  private allyHp = 0;
  private allyMaxHp = 1200;
  private allyRadius = 48;
  private allyHitFlash = 0;
  private allyCastAnim = 0;
  private allyPunchCd = 0.8;
  private allyPunchAnim = 0;
  private allyLaserCd = 4.5;
  private allyLaserWindup = 0;
  private allyLaserTimer = 0;
  private allyLaserTick = 0;
  private allyLaserAngle = Math.PI;
  private allyTrailTimer = 0;
  private allyOrbHoldTimer = 0;
  private allyHeldOrbs: {
    slot: 0 | 1 | 2;
    color: string;
    coreColor: string;
    damage: number;
    radius: number;
  }[] = [];

  // Effects
  private projectiles: Projectile[] = [];
  private beams: ActiveBeam[] = [];
  private telegraphs: TelegraphLine[] = [];
  private acidPools: AcidPool[] = [];
  private shockwaves: Shockwave[] = [];
  private slashes: SlashEffect[] = [];
  private particles: Particle[] = [];
  private texts: FloatingText[] = [];
  private afterimages: Afterimage[] = [];
  private floorCanvas: HTMLCanvasElement | null = null;
  private screenShake = 0;
  private damageDealt = 0;

  // Input state
  private keys = new Set<string>();
  private joystickVec = { x: 0, y: 0 };
  private mouseArena = { x: ARENA_W / 2 + 220, y: ARENA_H / 2, active: false };
  private forceLandscape = false;
  private articulatedKnees = false;
  private oldGt4Model = false;

  constructor(
    canvas: HTMLCanvasElement,
    sfx: SoundFX,
    onHudUpdate: (hud: HudSnapshot) => void,
    onBattleEnd: (result: BattleResult) => void
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = context;
    this.sfx = sfx;
    this.onHudUpdate = onHudUpdate;
    this.onBattleEnd = onBattleEnd;
    ensureSpritesLoaded();
    this.buildFloorCache();
  }

  public setForceLandscape(enabled: boolean) {
    this.forceLandscape = enabled;
  }

  public setArticulatedKnees(enabled: boolean) {
    this.articulatedKnees = enabled;
  }

  public setOldGt4Model(enabled: boolean) {
    this.oldGt4Model = enabled;
  }

  public setKey(code: string, down: boolean) {
    if (down) this.keys.add(code);
    else this.keys.delete(code);
  }

  public setJoystick(x: number, y: number) {
    this.joystickVec.x = x;
    this.joystickVec.y = y;
  }

  public setMouseScreenPosition(clientX: number, clientY: number) {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    let normX: number;
    let normY: number;

    if (this.forceLandscape) {
      const relX = (clientY - rect.top) / rect.height;
      const relY = 1 - (clientX - rect.left) / rect.width;
      normX = relX;
      normY = relY;
    } else {
      normX = (clientX - rect.left) / rect.width;
      normY = (clientY - rect.top) / rect.height;
    }

    const { scale, offsetX, offsetY } = this.getViewportTransform();
    const canvasX = normX * this.canvas.width;
    const canvasY = normY * this.canvas.height;
    this.mouseArena.x = (canvasX - offsetX) / scale;
    this.mouseArena.y = (canvasY - offsetY) / scale;
    this.mouseArena.active = true;
  }

  public startBattle(charId: CharacterId, enemyId: EnemyId) {
    this.stop();
    this.isPvpMode = false;
    this.onPvpSyncState = undefined;
    this.onPvpEvent = undefined;
    this.charId = charId;
    this.enemyId = enemyId;

    const hero = CHARACTERS[charId];
    const boss = ENEMIES[enemyId];

    // Spawn near arena center so both big fighters are visible immediately on frame 1,
    // with the entire 2100x1320 map surrounding them!
    this.px = ARENA_W / 2 - 220;
    this.py = ARENA_H / 2;
    this.pvx = 0;
    this.pvy = 0;
    this.pAngle = 0;
    const pvpMult = this.isPvpMode ? 6 : 1;
    this.pHp = hero.maxHp * pvpMult;
    this.pMaxHp = hero.maxHp * pvpMult;
    this.pShield = hero.maxShield * pvpMult;
    this.pMaxShield = hero.maxShield * pvpMult;
    this.pRadius = hero.radius;
    this.pHitFlash = 0;
    this.pSwing = 0;
    this.pAttackKind = 'none';
    this.pCastAnim = 0;
    this.pWalkPhase = 0;
    this.pFootstepTimer = 0;
    this.pDashTimer = 0;
    this.pFlameTimer = 0;
    this.cooldowns = hero.skills.map(() => 0);
    this.pScaleMultiplier = 1;
    this.pStompTimer = 0;
    this.pStompExecuted = false;
    this.pCoreLaserSlowTimer = 0;
    this.pSoundScreenTimer = 0;
    this.pSoundScreenTick = 0;
    this.pRtxTimer = 0;
    this.pTitanBattleMode = false;
    this.pTitanRushTimer = 0;
    this.pTitanHammerSpinTimer = 0;
    this.pTitanHammerSpinTick = 0;
    this.pTitanHammerSpinSfxTimer = 0;
    this.pTitanHammerThrownTimer = 0;
    this.pTitanModeSwitchTimer = 0;
    this.pTitanModeSwitchDuration = 0.44;
    this.titanNormalCooldowns = TITAN_NORMAL_SKILLS.map(() => 0);
    this.titanBattleCooldowns = TITAN_BATTLE_SKILLS.map(() => 0);
    this.pBackHitTextCd = 0;

    this.pExecScytheBroken = false;
    this.pExecScytheFlightState = 'held';
    this.pExecScytheSpinTarget = 'main';
    this.pExecScytheSpinTimer = 0;
    this.pExecScytheSpinTick = 0;
    this.pExecScytheSpinAngle = 0;
    this.pExecScytheSpinX = 0;
    this.pExecScytheSpinY = 0;
    this.pExecScytheLaserWindup = 0;
    this.pExecScytheLaserTimer = 0;
    this.pExecAstroSpeedTimer = 0;
    this.pExecSoundBlastAnim = 0;
    this.pExecSlowMainTimer = 0;
    this.pExecSlowAllyTimer = 0;
    this.pExecSlashLungeTimer = 0;
    this.pExecSlashLungeVx = 0;
    this.pExecSlashLungeVy = 0;

    this.pTvmanSwordLost = false;
    this.pTvmanScreenMode = 'red';
    this.pTvmanActiveScreenMode = 'red';
    this.pTvmanCoreNext = 'laser';
    this.pTvmanSpinTimer = 0;
    this.pTvmanSpinTick = 0;
    this.pTvmanSpinSfxTimer = 0;
    this.pTvmanScreenTimer = 0;
    this.pTvmanScreenTick = 0;
    this.pTvmanScreenFreezeMainTimer = 0;
    this.pTvmanScreenFreezeAllyTimer = 0;
    this.pTvmanScreenSlowMainTimer = 0;
    this.pTvmanScreenSlowAllyTimer = 0;
    this.pTvmanFireMainTimer = 0;
    this.pTvmanFireAllyTimer = 0;
    this.pTvmanFireTick = 0;
    this.pTvmanCoreLaserTimer = 0;
    this.pTvmanSlamTimer = 0;
    this.pTvmanSlamExecuted = false;
    this.pTvmanSlamAngle = 0;
    this.pTvmanSlamDamage = 150;
    this.pTvmanSlamCrackTimer = 0;
    this.pTvmanSlamCrackX = 0;
    this.pTvmanSlamCrackY = 0;
    this.pTvmanPortalTimer = 0;
    this.pTvmanPortalMax = 0.52;
    this.pTvmanPortalTargetKey = 'main';
    this.pTvmanPortalX = 0;
    this.pTvmanPortalY = 0;
    this.pTvmanPortalAngle = 0;
    this.pTvmanPortalDealt = false;
    this.pTvmanClawAbsorbTimer = 0;

    this.pSpeakerCoreLaserActive = false;
    this.pSpeakerCoreLaserSfxTimer = 0;
    this.pSpeakerJetpackTimer = 0;
    this.pSpeakerSpinTimer = 0;
    this.pSpeakerSpinTick = 0;
    this.pSpeakerSpinVolleyAngle = 0;
    this.pSpeakerSoundBlastTimer = 0;
    this.pSpeakerSoundBlastTriggered = false;
    this.pSpeakerSoundBlastTick = 0;
    this.pSpeakerSoundBlastEnemySlowMain = 0;
    this.pSpeakerSoundBlastEnemySlowAlly = 0;
    this.pSpeakerKnifeTargetKey = null;
    this.pSpeakerKnifeTimer = 0;
    this.pSpeakerKnifeTick = 0;
    this.pPvpSlowTimer = 0;
    this.pPvpSlowMult = 1;

    this.ex = ARENA_W / 2 + 220;
    this.ey = ARENA_H / 2;
    this.evx = 0;
    this.evy = 0;
    this.eAngle = Math.PI;
    this.eHp = boss.maxHp;
    this.eMaxHp = boss.maxHp;
    this.eRadius = boss.radius;
    this.eHitFlash = 0;
    this.eCastAnim = 0;
    this.eTeleportAlpha = 1;
    this.eLaserCd = 1.6;
    this.eVolleyCd = 1.1;
    this.eDashCd = 3.2;
    this.eDashTimer = 0;
    this.eChargeWindup = 0;
    this.eTeleportCd = 4.8;
    this.eSpeakerCd = 2.6;
    this.eSawCd = 0.4;
    this.eAcidCd = 1.4;
    this.eVomitWindup = 0;
    this.eVomitSprayTimer = 0;
    this.eVomitCd = 2.6;
    this.eRamAngle = Math.atan2(this.py - this.ey, this.px - this.ex);
    this.eRamSpeed = 430;
    this.eDetainerPunchCd = 0.6;
    this.eDetainerPunchAnim = 0;
    this.eDetainerLaserCd = 3.5;
    this.eDetainerLaserWindup = 0;
    this.eDetainerLaserTimer = 0;
    this.eDetainerLaserTick = 0;
    this.eDetainerLaserAngle = Math.atan2(this.py - this.ey, this.px - this.ex);
    this.eDetainerTrailTimer = 0;
    this.eOrbHoldTimer = 0;
    this.eHeldOrbs = [];

    this.eAstroPhase = 'phase1';
    this.eAstroCutsceneTimer = 0;
    this.eAstroFallProgress = 0;
    this.eAstroPunchCd = 1.2;
    this.eAstroPunchAnim = 0;
    this.eAstroBlasterCd = 2.6;
    this.eAstroBlasterAnim = 0;
    this.eAstroDashCd = 2.4;
    this.eAstroLaserCd = 4.2;
    this.eAstroLaserTimer = 0;
    this.eAstroComboCd = 6.5;
    this.eAstroComboWindup = 0;
    this.eAstroComboDashTimer = 0;
    this.eAstroComboAngle = Math.PI;
    this.eAstroRedLaserCd = 3.2;
    this.eAstroRedLaserWindup = 0;
    this.eAstroTrailTimer = 0;

    this.allyActive = false;
    this.allyEx = this.ex + 420;
    this.allyEy = this.ey;
    this.allyVx = 0;
    this.allyVy = 0;
    this.allyAngle = Math.PI;
    this.allyHp = 0;
    this.allyMaxHp = ENEMIES.detainer.maxHp;
    this.allyRadius = ENEMIES.detainer.radius;
    this.allyHitFlash = 0;
    this.allyCastAnim = 0;
    this.allyPunchCd = 0.8;
    this.allyPunchAnim = 0;
    this.allyLaserCd = 4.5;
    this.allyLaserWindup = 0;
    this.allyLaserTimer = 0;
    this.allyLaserTick = 0;
    this.allyLaserAngle = Math.PI;
    this.allyTrailTimer = 0;
    this.allyOrbHoldTimer = 0;
    this.allyHeldOrbs = [];

    this.camX = (this.px + this.ex) / 2;
    this.camY = (this.py + this.ey) / 2;

    this.projectiles = [];
    this.beams = [];
    this.telegraphs = [];
    this.acidPools = [];
    this.shockwaves = [];
    this.slashes = [];
    this.particles = [];
    this.texts = [];
    this.afterimages = [];
    this.screenShake = 0;
    this.damageDealt = 0;
    this.elapsedSeconds = 0;
    this.time = 0;
    this.keys.clear();

    this.running = true;
    this.lastTimestamp = performance.now();
    this.emitHud();
    this.loop(this.lastTimestamp);
  }

  public startPvpBattle(opts: {
    myCharId: CharacterId;
    opponentCharId: CharacterId;
    opponentName: string;
    isHost: boolean;
    onSyncState: (state: any) => void;
    onEvent: (event: any) => void;
  }) {
    this.startBattle(opts.myCharId, 'gman4');
    this.isPvpMode = true;
    this.pvpOpponentCharId = opts.opponentCharId;
    this.pvpOpponentName = opts.opponentName;
    this.isPvpHost = opts.isHost;
    this.onPvpSyncState = opts.onSyncState;
    this.onPvpEvent = opts.onEvent;
    this.pvpSyncTimer = 0;
    this.oppLastDealtHitTime = 0;

    const oppHero = CHARACTERS[opts.opponentCharId];
    this.px = opts.isHost ? ARENA_W / 2 - 280 : ARENA_W / 2 + 280;
    this.py = ARENA_H / 2;
    this.pAngle = opts.isHost ? 0 : Math.PI;

    this.ex = opts.isHost ? ARENA_W / 2 + 280 : ARENA_W / 2 - 280;
    this.ey = ARENA_H / 2;
    this.oppTargetX = this.ex;
    this.oppTargetY = this.ey;
    this.eAngle = opts.isHost ? Math.PI : 0;
    this.oppTargetAngle = this.eAngle;

    this.eHp = oppHero.maxHp * 6;
    this.eMaxHp = oppHero.maxHp * 6;
    this.oppShield = oppHero.maxShield * 6;
    this.oppMaxShield = oppHero.maxShield * 6;
    this.eRadius = oppHero.radius;
    this.oppSwing = 0;
    this.oppAttackKind = 'none';
    this.oppCastAnim = 0;
    this.oppWalkPhase = 0;
    this.oppIsMoving = false;
    this.oppIsDashing = false;
    this.oppIsFlaming = false;
    this.oppSoundScreenActive = false;
    this.oppRtxActive = false;
    this.oppScaleMultiplier = 1;
    this.oppStompProgress = 0;
    this.oppCoreLaserActive = false;
    this.oppTitanBattleMode = false;
    this.oppTitanRushActive = false;
    this.oppTitanHammerSpinTimer = 0;
    this.oppTitanHammerThrown = false;
    this.oppExecScytheThrown = false;
    this.oppExecScytheBroken = false;
    this.oppExecAstroSpeedActive = false;
    this.oppTvmanScreenMode = opts.opponentCharId === 'tvman' ? 'red' : undefined;
    this.oppTvmanSwordLost = false;
    this.oppTvmanScreenActive = false;
    this.oppTvmanCoreLaserActive = false;
    this.oppTvmanSpinActive = false;
    this.oppSpeakerCoreLaserActive = false;
    this.oppSpeakerJetpackActive = false;
    this.oppSpeakerSpinActive = false;
    this.oppSpeakerSoundBlastProgress = 0;
    this.oppSpeakerKnifeMissing = false;

    this.camX = (this.px + this.ex) / 2;
    this.camY = (this.py + this.ey) / 2;
    this.emitHud();
  }

  public applyRemoteSync(state: any) {
    if (!this.isPvpMode || !state) return;
    if (typeof state.x === 'number') this.oppTargetX = state.x;
    if (typeof state.y === 'number') this.oppTargetY = state.y;
    if (typeof state.angle === 'number') this.oppTargetAngle = state.angle;
    if (typeof state.hp === 'number') {
      const recentlyHitLocally = performance.now() - this.oppLastDealtHitTime < 350;
      if (!recentlyHitLocally || state.hp < this.eHp) {
        this.eHp = Math.max(0, state.hp);
      }
      if (state.hp <= 0 && this.running) {
        this.finishBattle('VICTORY');
        return;
      }
    }
    if (typeof state.maxHp === 'number') this.eMaxHp = state.maxHp;
    if (typeof state.shield === 'number') this.oppShield = state.shield;
    if (typeof state.maxShield === 'number') this.oppMaxShield = state.maxShield;
    if (typeof state.swing === 'number') this.oppSwing = state.swing;
    if (typeof state.attackKind === 'string') this.oppAttackKind = state.attackKind as AttackAnimKind;
    if (typeof state.castAnim === 'number') this.oppCastAnim = state.castAnim;
    if (typeof state.walkPhase === 'number') this.oppWalkPhase = state.walkPhase;
    if (typeof state.isMoving === 'boolean') this.oppIsMoving = state.isMoving;
    if (typeof state.isDashing === 'boolean') this.oppIsDashing = state.isDashing;
    if (typeof state.isFlaming === 'boolean') this.oppIsFlaming = state.isFlaming;
    if (typeof state.soundScreenActive === 'boolean') this.oppSoundScreenActive = state.soundScreenActive;
    if (typeof state.rtxActive === 'boolean') this.oppRtxActive = state.rtxActive;
    if (typeof state.scaleMultiplier === 'number') this.oppScaleMultiplier = state.scaleMultiplier;
    if (typeof state.stompProgress === 'number') this.oppStompProgress = state.stompProgress;
    if (typeof state.coreLaserActive === 'boolean') this.oppCoreLaserActive = state.coreLaserActive;
    if (typeof state.titanBattleMode === 'boolean') this.oppTitanBattleMode = state.titanBattleMode;
    if (typeof state.titanRushActive === 'boolean') this.oppTitanRushActive = state.titanRushActive;
    if (typeof state.titanHammerSpin === 'boolean') this.oppTitanHammerSpinTimer = state.titanHammerSpin ? 0.2 : 0;
    if (typeof state.titanHammerThrown === 'boolean') this.oppTitanHammerThrown = state.titanHammerThrown;
    if (typeof state.execScytheThrown === 'boolean') this.oppExecScytheThrown = state.execScytheThrown;
    if (typeof state.execScytheBroken === 'boolean') this.oppExecScytheBroken = state.execScytheBroken;
    if (typeof state.execAstroSpeedActive === 'boolean') this.oppExecAstroSpeedActive = state.execAstroSpeedActive;
    if (typeof state.tvmanScreenMode === 'string') this.oppTvmanScreenMode = state.tvmanScreenMode;
    if (typeof state.tvmanSwordLost === 'boolean') this.oppTvmanSwordLost = state.tvmanSwordLost;
    if (typeof state.tvmanScreenActive === 'boolean') this.oppTvmanScreenActive = state.tvmanScreenActive;
    if (typeof state.tvmanCoreLaserActive === 'boolean') this.oppTvmanCoreLaserActive = state.tvmanCoreLaserActive;
    if (typeof state.tvmanSpinActive === 'boolean') this.oppTvmanSpinActive = state.tvmanSpinActive;
    if (typeof state.speakerCoreLaserActive === 'boolean') this.oppSpeakerCoreLaserActive = state.speakerCoreLaserActive;
    if (typeof state.speakerJetpackActive === 'boolean') this.oppSpeakerJetpackActive = state.speakerJetpackActive;
    if (typeof state.speakerSpinActive === 'boolean') this.oppSpeakerSpinActive = state.speakerSpinActive;
    if (typeof state.speakerSoundBlastProgress === 'number') this.oppSpeakerSoundBlastProgress = state.speakerSoundBlastProgress;
    if (typeof state.speakerKnifeMissing === 'boolean') this.oppSpeakerKnifeMissing = state.speakerKnifeMissing;
  }

  public applyRemoteEvent(event: any) {
    if (!this.isPvpMode || !this.running || !event) return;
    switch (event.kind) {
      case 'hit': {
        const amount = Number(event.amount || 0);
        if (amount <= 0) break;
        if (event.isLaser && this.charId === 'tvman') {
          const healAmt = Math.max(1, Math.round(amount * 0.85));
          this.healTvmanFromLaser(healAmt);
        } else {
          this.damagePlayer(amount, Number(event.kbx || 0), Number(event.kby || 0), event.srcX, event.srcY);
        }
        break;
      }
      case 'defeated': {
        this.eHp = 0;
        if (this.running) {
          this.finishBattle('VICTORY');
        }
        break;
      }
      case 'forfeit': {
        this.eHp = 0;
        this.spawnFloatingText(this.ex, this.ey - 55, 'СОПЕРНИК ПОКИНУЛ БОЙ', '#fbbf24', true);
        if (this.running) {
          this.finishBattle('VICTORY');
        }
        break;
      }
      case 'visual_slash': {
        this.sfx.punch();
        this.slashes.push({
          x: Number(event.x ?? this.ex),
          y: Number(event.y ?? this.ey),
          angle: Number(event.angle ?? this.eAngle),
          radius: Number(event.radius ?? 90),
          color: String(event.color ?? '#f43f5e'),
          isSmash: Boolean(event.isSmash),
          life: Number(event.life ?? 0.2),
          maxLife: Number(event.life ?? 0.2),
          style: event.style || 'default',
        });
        this.shockwaves.push({
          x: Number(event.x ?? this.ex),
          y: Number(event.y ?? this.ey),
          radius: 20,
          maxRadius: Number(event.shockRadius ?? 110),
          color: String(event.color ?? '#f43f5e'),
          life: 0.22,
          maxLife: 0.22,
        });
        break;
      }
      case 'visual_projectile': {
        this.sfx.orb();
        this.projectiles.push({
          fromPlayer: false,
          x: Number(event.x ?? this.ex),
          y: Number(event.y ?? this.ey),
          vx: Number(event.vx ?? 0),
          vy: Number(event.vy ?? 0),
          radius: Number(event.radius ?? 14),
          damage: 0, // Damage comes from attacker's authoritative hit event
          knockback: 0,
          color: String(event.color ?? '#f43f5e'),
          coreColor: String(event.coreColor ?? '#ffe4e6'),
          life: Number(event.life ?? 2.0),
          splashRadius: event.splashRadius,
          kind: event.projKind || 'orb',
          spinAngle: event.spinAngle,
        });
        break;
      }
      case 'visual_beam': {
        this.sfx.laser(0.75);
        const startX = Number(event.x1 ?? this.ex);
        const startY = Number(event.y1 ?? this.ey);
        const offsetX = startX - this.ex;
        const offsetY = startY - this.ey;
        const dur = Number(event.duration ?? 0.8);
        this.beams.push({
          fromPlayer: false,
          emitterIndex: Number(event.emitterIndex ?? 0),
          getOrigin: () => ({ x: this.ex + offsetX, y: this.ey + offsetY }),
          angle: Number(event.angle ?? this.eAngle),
          length: Number(event.length ?? 900),
          width: Number(event.width ?? 14),
          color: String(event.color ?? '#f43f5e'),
          followOwnerAim: Boolean(event.followOwnerAim),
          trackRate: 0,
          remainingTime: dur,
          maxTime: dur,
          tickInterval: dur,
          tickTimer: dur,
          ticksRemaining: 0,
          damagePerTick: 0,
          knockbackPerTick: 0,
          x1: startX,
          y1: startY,
          x2: startX + Math.cos(Number(event.angle ?? 0)) * Number(event.length ?? 900),
          y2: startY + Math.sin(Number(event.angle ?? 0)) * Number(event.length ?? 900),
          hitting: false,
        });
        break;
      }
      case 'visual_shockwave': {
        if (event.sfx === 'utsmSoundWave') this.sfx.utsmSoundWave();
        this.shockwaves.push({
          x: Number(event.x ?? this.ex),
          y: Number(event.y ?? this.ey),
          radius: Number(event.radius ?? 24),
          maxRadius: Number(event.maxRadius ?? 440),
          color: String(event.color ?? '#ef4444'),
          life: Number(event.life ?? 0.45),
          maxLife: Number(event.life ?? 0.45),
        });
        break;
      }
      case 'pvp_slow': {
        this.pPvpSlowTimer = Math.max(this.pPvpSlowTimer, Number(event.duration ?? 0.32));
        this.pPvpSlowMult = Math.min(this.pPvpSlowMult, Number(event.factor ?? 0.25));
        break;
      }
    }
  }

  private pushPlayerProjectile(p: Projectile) {
    this.projectiles.push(p);
    if (this.isPvpMode && p.fromPlayer) {
      this.onPvpEvent?.({
        kind: 'visual_projectile',
        x: p.x,
        y: p.y,
        vx: p.vx,
        vy: p.vy,
        radius: p.radius,
        color: p.color,
        coreColor: p.coreColor,
        life: p.life,
        splashRadius: p.splashRadius,
        projKind: p.kind,
        spinAngle: p.spinAngle,
      });
    }
  }

  private getOpponentHeroSpriteOpts(): SpriteRenderOptions {
    return {
      angle: this.eAngle,
      time: this.time,
      walkPhase: this.oppWalkPhase,
      isMoving: this.oppIsMoving,
      hitFlash: this.eHitFlash,
      shieldRatio: this.oppMaxShield > 0 ? this.oppShield / this.oppMaxShield : 0,
      attackSwing: this.oppSwing,
      attackKind: this.oppAttackKind,
      castAnim: this.oppCastAnim,
      isFlaming: this.oppIsFlaming,
      isDashing: this.oppIsDashing,
      articulatedKnees: this.articulatedKnees,
      scaleMultiplier: this.oppScaleMultiplier,
      soundScreenActive: this.oppSoundScreenActive,
      rtxActive: this.oppRtxActive,
      coreLaserActive: this.oppCoreLaserActive,
      stompProgress: this.oppStompProgress,
      titanBattleMode: this.pvpOpponentCharId === 'titan' && this.oppTitanBattleMode,
      titanRushActive: this.pvpOpponentCharId === 'titan' && this.oppTitanRushActive,
      titanHammerSpin: this.pvpOpponentCharId === 'titan' && this.oppTitanHammerSpinTimer > 0,
      titanHammerThrown: this.pvpOpponentCharId === 'titan' && this.oppTitanHammerThrown,
      execScytheThrown: this.pvpOpponentCharId === 'executioner' && this.oppExecScytheThrown,
      execScytheBroken: this.pvpOpponentCharId === 'executioner' && this.oppExecScytheBroken,
      execAstroSpeedActive: this.pvpOpponentCharId === 'executioner' && this.oppExecAstroSpeedActive,
      tvmanSwordLost: this.pvpOpponentCharId === 'tvman' && this.oppTvmanSwordLost,
      tvmanScreenMode: this.pvpOpponentCharId === 'tvman' ? (this.oppTvmanScreenMode || 'red') : 'red',
      tvmanScreenActive: this.pvpOpponentCharId === 'tvman' && this.oppTvmanScreenActive,
      tvmanCoreLaserActive: this.pvpOpponentCharId === 'tvman' && this.oppTvmanCoreLaserActive,
      tvmanSpinActive: this.pvpOpponentCharId === 'tvman' && this.oppTvmanSpinActive,
      speakerCoreLaserActive: this.pvpOpponentCharId === 'speakerman' && this.oppSpeakerCoreLaserActive,
      speakerJetpackActive: this.pvpOpponentCharId === 'speakerman' && this.oppSpeakerJetpackActive,
      speakerSpinActive: this.pvpOpponentCharId === 'speakerman' && this.oppSpeakerSpinActive,
      speakerSoundBlastProgress: this.pvpOpponentCharId === 'speakerman' ? this.oppSpeakerSoundBlastProgress : 0,
      speakerKnifeMissing: this.pvpOpponentCharId === 'speakerman' && this.oppSpeakerKnifeMissing,
    };
  }

  public stop() {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public resize(width: number, height: number) {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.canvas.width = Math.max(1, Math.floor(width * dpr));
    this.canvas.height = Math.max(1, Math.floor(height * dpr));
    if (!this.running) {
      this.render();
    }
  }

  private getActiveSkillsForPlayer() {
    const hero = CHARACTERS[this.charId];
    if (this.charId === 'titan') {
      return this.pTitanBattleMode ? TITAN_BATTLE_SKILLS : TITAN_NORMAL_SKILLS;
    }
    if (this.charId === 'executioner') {
      const skills = [...hero.skills];
      if (this.pExecScytheBroken || this.pExecScytheFlightState !== 'held') {
        skills[0] = EXECUTIONER_PUNCH_SKILL;
      }
      return skills;
    }
    if (this.charId === 'tvman') {
      const skills = [...hero.skills];
      if (this.pTvmanSwordLost) {
        skills[0] = TVMAN_HAND_SKILLS[0];
        skills[1] = TVMAN_HAND_SKILLS[1];
        skills[2] = TVMAN_HAND_SKILLS[2];
        skills[6] = TVMAN_HAND_SKILLS[6];
      }
      skills[4] = TVMAN_SCREEN_SKILLS[this.pTvmanScreenMode];
      if (this.pTvmanCoreNext === 'orb') {
        skills[5] = TVMAN_CORE_ORB_SKILL;
      }
      return skills;
    }
    return hero.skills;
  }

  public triggerSkill(slot: number, autoAimAtBoss = false) {
    if (!this.running) return;
    if (this.enemyId === 'astroufo' && this.eAstroPhase === 'cutscene') return;
    const activeSkills = this.getActiveSkillsForPlayer();
    const activeCooldowns =
      this.charId === 'titan'
        ? this.pTitanBattleMode
          ? this.titanBattleCooldowns
          : this.titanNormalCooldowns
        : this.cooldowns;

    if (this.charId === 'speakerman') {
      if (this.pSpeakerJetpackTimer > 0 && slot !== 2 && slot !== 4) {
        this.spawnFloatingText(this.px, this.py - 56, 'ТОЛЬКО БЛАСТЕРЫ И ЯДРО!', '#fb923c');
        return;
      }
      if (slot === 2 && this.pSpeakerCoreLaserActive) {
        // Turn OFF infinite Core Laser immediately and start 5s cooldown
        this.pSpeakerCoreLaserActive = false;
        this.pSpeakerCoreLaserSfxTimer = 0;
        for (let i = this.beams.length - 1; i >= 0; i--) {
          if (this.beams[i].tag === 'speakerman_core') {
            this.beams.splice(i, 1);
          }
        }
        activeCooldowns[2] = activeSkills[2].cooldown;
        this.cooldowns = [...activeCooldowns];
        this.spawnFloatingText(this.px, this.py - 56, '🔴 ЛАЗЕР ЯДРА ВЫКЛ', '#f87171');
        this.emitHud();
        return;
      }
      if (slot === 3 && this.pSpeakerSoundBlastTimer > 0) return;
      if (slot === 5 && this.pSpeakerSpinTimer > 0) return;
    }

    if (slot < 0 || slot >= activeSkills.length) return;
    if (!Number.isFinite(activeCooldowns[slot]) || activeCooldowns[slot] > 0) return;

    if (this.charId === 'executioner') {
      if (
        (slot === 1 || slot === 2) &&
        (this.pExecScytheBroken ||
          this.pExecScytheFlightState !== 'held' ||
          this.pExecScytheLaserWindup > 0 ||
          this.pExecScytheLaserTimer > 0)
      ) {
        if (this.pExecScytheFlightState !== 'held' && !this.pExecScytheBroken) {
          this.spawnFloatingText(this.px, this.py - 56, 'КОСА В ПОЛЁТЕ!', '#f87171');
        }
        return;
      }
    }

    if (this.charId === 'tvman') {
      if (slot === 4 && this.pTvmanScreenTimer > 0) return;
      if (slot === 5 && this.pTvmanCoreLaserTimer > 0) return;
      if (slot === 1 && this.pTvmanSlamTimer > 0) return;
      if (slot === 6 && this.pTvmanPortalTimer > 0) return;
    }

    const skill = activeSkills[slot];
    // For Upgrade Titan Speaker Man Core Laser: cooldown starts when toggled OFF, not on activation
    if (!(this.charId === 'speakerman' && slot === 2)) {
      activeCooldowns[slot] = skill.cooldown;
    }
    this.cooldowns = [...activeCooldowns];

    const nearest = this.getNearestLivingTarget();
    const aimAngle =
      autoAimAtBoss || !this.mouseArena.active
        ? Math.atan2(nearest.y - this.py, nearest.x - this.px)
        : Math.atan2(this.mouseArena.y - this.py, this.mouseArena.x - this.px);
    this.pAngle = aimAngle;

    const core = this.getPlayerCorePos();

    if (this.charId === 'videotaper') {
      if (slot === 0) {
        // Удар руками
        this.sfx.punch();
        this.pAttackKind = 'punch';
        this.pSwing = 1;
        this.spawnMeleeSlash(aimAngle, 130, '#2dd4bf', 28, 280, false);
      } else if (slot === 1) {
        // Лазеры рук (длительный ДПС-луч из бластеров обеих рук: 8 тиков по 2.75 = ровно 22 урона на луч, 44 суммарно)
        this.sfx.laser(0.85);
        this.pAttackKind = 'lasers';
        this.pCastAnim = 1;
        this.spawnSustainedBeam({
          fromPlayer: true,
          emitterIndex: 0,
          getOrigin: () =>
            getHeroLaserWorldOrigins(this.charId, this.px, this.py, this.pRadius, this.getPlayerSpriteOpts())[0],
          angle: aimAngle,
          length: 920,
          width: 13,
          color: '#2dd4bf',
          followOwnerAim: true,
          trackRate: 0,
          duration: 0.8,
          ticks: 8,
          damagePerTick: 2.75,
          knockbackPerTick: 12.5,
        });
        this.spawnSustainedBeam({
          fromPlayer: true,
          emitterIndex: 1,
          getOrigin: () =>
            getHeroLaserWorldOrigins(this.charId, this.px, this.py, this.pRadius, this.getPlayerSpriteOpts())[1],
          angle: aimAngle,
          length: 920,
          width: 13,
          color: '#5eead4',
          followOwnerAim: true,
          trackRate: 0,
          duration: 0.8,
          ticks: 8,
          damagePerTick: 2.75,
          knockbackPerTick: 12.5,
        });
      } else if (slot === 2) {
        // Бирюзовые шары ровно из ядра и обеих рук
        this.sfx.orb();
        this.pAttackKind = 'orbs';
        this.pCastAnim = 1;
        const hands = getHeroHandWorldPositions(this.charId, this.px, this.py, this.pRadius, this.getPlayerSpriteOpts());
        for (const spread of [-0.17, 0, 0.17]) {
          const a = aimAngle + spread;
          const isCenter = spread === 0;
          const origin = isCenter ? core : spread < 0 ? hands[0] : hands[1];
          this.pushPlayerProjectile({
            fromPlayer: true,
            x: origin.x + Math.cos(a) * 10,
            y: origin.y + Math.sin(a) * 10,
            vx: Math.cos(a) * 680,
            vy: Math.sin(a) * 680,
            radius: isCenter ? 14 : 11,
            damage: isCenter ? 22 : 16,
            knockback: 120,
            color: '#14f1d9',
            coreColor: '#ccfbf1',
            life: 2.0,
            kind: 'orb',
          });
        }
      } else {
        // Рывок ядра
        this.sfx.dash();
        this.pAttackKind = 'none';
        this.pDashTimer = 0.24;
        this.pDashVx = Math.cos(aimAngle) * 960;
        this.pDashVy = Math.sin(aimAngle) * 960;
        this.shockwaves.push({
          x: core.x,
          y: core.y,
          radius: 18,
          maxRadius: 155,
          color: '#2dd4bf',
          life: 0.28,
          maxLife: 0.28,
        });
        for (const t of this.getLivingTargets()) {
          const dist = Math.hypot(t.x - this.px, t.y - this.py);
          if (dist < 175) {
            this.damageTarget(t.key, 36, Math.cos(aimAngle) * 280, Math.sin(aimAngle) * 280, '#2dd4bf');
          }
        }
      }
    } else if (this.charId === 'brute') {
      if (slot === 0) {
        // Удар с отбросом
        this.sfx.punch();
        this.pAttackKind = 'smash';
        this.pSwing = 1;
        this.spawnMeleeSlash(aimAngle, 150, '#60a5fa', 40, 680, true);
      } else if (slot === 1) {
        // Синие шары ровно из пушек на руках
        this.sfx.orb();
        this.pAttackKind = 'orbs';
        this.pCastAnim = 1;
        const hands = getHeroHandWorldPositions(this.charId, this.px, this.py, this.pRadius, this.getPlayerSpriteOpts());
        for (const [idx, spread] of ([-0.1, 0.1] as const).entries()) {
          const a = aimAngle + spread;
          const origin = hands[idx] ?? core;
          this.pushPlayerProjectile({
            fromPlayer: true,
            x: origin.x + Math.cos(a) * 10,
            y: origin.y + Math.sin(a) * 10,
            vx: Math.cos(a) * 580,
            vy: Math.sin(a) * 580,
            radius: 15,
            damage: 25,
            knockback: 220,
            color: '#3b82f6',
            coreColor: '#dbeafe',
            life: 2.2,
            splashRadius: 65,
            kind: 'orb',
          });
        }
      } else if (slot === 2) {
        // Синее пламя ровно из ядра
        this.sfx.flame();
        this.pAttackKind = 'none';
        this.pFlameTimer = 1.05;
        this.pFlameTick = 0;
        this.pFlameDmg = 14;
        this.pFlameColor = '#60a5fa';
      } else {
        // Силовой таран
        this.sfx.dash();
        this.pAttackKind = 'none';
        this.pDashTimer = 0.28;
        this.pDashVx = Math.cos(aimAngle) * 900;
        this.pDashVy = Math.sin(aimAngle) * 900;
        this.shockwaves.push({
          x: this.px,
          y: this.py,
          radius: 20,
          maxRadius: 180,
          color: '#60a5fa',
          life: 0.34,
          maxLife: 0.34,
        });
        for (const t of this.getLivingTargets()) {
          const dist = Math.hypot(t.x - this.px, t.y - this.py);
          if (dist < 195) {
            this.damageTarget(t.key, 46, Math.cos(aimAngle) * 540, Math.sin(aimAngle) * 540, '#60a5fa');
          }
        }
      }
    } else if (this.charId === 'pcman') {
      if (slot === 0) {
        // Hit - 35 урона
        this.sfx.punch();
        this.pAttackKind = 'punch';
        this.pSwing = 1;
        this.spawnMeleeSlash(aimAngle, 140, '#00f5d4', 35, 340, false);
      } else if (slot === 1) {
        // Core Laser - 35/0.5 sec урона в течении 5 секунд [во время атаки им ты замедлен, кд 10сек]
        this.sfx.laser(1.1);
        this.pAttackKind = 'lasers';
        this.pCastAnim = 1;
        this.pCoreLaserSlowTimer = 5.0;
        this.spawnSustainedBeam({
          fromPlayer: true,
          emitterIndex: 0,
          getOrigin: () => this.getPlayerCorePos(),
          angle: aimAngle,
          length: 1100,
          width: 22,
          color: '#00f5d4',
          followOwnerAim: true,
          trackRate: 0,
          duration: 5.0,
          ticks: 10,
          damagePerTick: 35,
          knockbackPerTick: 18,
        });
      } else if (slot === 2) {
        // Keyboard - ты печатает на клавиатуре на правом плече и становишься в 5 раз больше, топаешь ногой нанося 400 урона[кд 15с]
        this.sfx.keyboardType();
        this.pAttackKind = 'keyboard';
        this.pSwing = 0;
        this.pStompTimer = 1.6;
        this.pStompExecuted = false;
        this.pScaleMultiplier = 1;
        this.spawnFloatingText(this.px, this.py - 60, '⌨️ 5X OVERCLOCK!', '#a855f7', true);
      } else if (slot === 3) {
        // Sound Screen - включаешь белый экран и колонки на 5 секунд, во время них не ты не враг(если он попадает в зону действия) не можете двигатся, и враг получает 20 урона/сек[кд 8сек]
        this.sfx.speakerWave();
        this.pAttackKind = 'sound';
        this.pSoundScreenTimer = 5.0;
        this.pSoundScreenTick = 0;
        this.screenShake = 10;
        this.spawnFloatingText(this.px, this.py - 60, '🔊 SOUND SCREEN (5s)', '#ffffff', true);
        this.shockwaves.push({
          x: this.px,
          y: this.py,
          radius: 25,
          maxRadius: 400,
          color: '#ffffff',
          life: 0.5,
          maxLife: 0.5,
        });
      } else if (slot === 4) {
        // RTX 5090 - ты становишься в 2 раза быстрее на 3 сек[кд 6сек]
        this.sfx.dash();
        this.pAttackKind = 'rtx';
        this.pRtxTimer = 3.0;
        this.spawnFloatingText(this.px, this.py - 55, '🚀 RTX 5090 x2 SPEED!', '#10b981', true);
        for (let i = 0; i < 20; i++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 60 + Math.random() * 220;
          this.addParticle({
            x: this.px,
            y: this.py,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            size: 5 + Math.random() * 5,
            color: '#10b981',
            life: 0.35,
            maxLife: 0.35,
          });
        }
      }
    } else if (this.charId === 'executioner') {
      if (slot === 0) {
        if (!this.pExecScytheBroken && this.pExecScytheFlightState === 'held') {
          // Scythe - 70 урона [кд 3с]
          this.sfx.hammerHit();
          this.pAttackKind = 'scythe_slash';
          this.pSwing = 1;
          this.pExecSlashLungeTimer = 0.13;
          this.pExecSlashLungeVx = Math.cos(aimAngle) * 290;
          this.pExecSlashLungeVy = Math.sin(aimAngle) * 290;
          this.screenShake = Math.min(15, this.screenShake + 8);
          this.spawnMeleeSlash(aimAngle, 185, '#ef4444', 70, 460, true, 'scythe_crescent');
          for (let i = 0; i < 14; i++) {
            const ang = aimAngle + (i / 13 - 0.5) * 2.1;
            const spd = 160 + Math.random() * 240;
            this.addParticle({
              x: this.px + Math.cos(ang) * 42,
              y: this.py + Math.sin(ang) * 42,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd,
              size: 4 + Math.random() * 4.5,
              color: Math.random() > 0.3 ? '#ef4444' : '#fecaca',
              life: 0.3,
              maxLife: 0.3,
            });
          }
        } else {
          // Обычный удар (когда коса брошена или сломана) - 25 урона [кд 0.9с]
          this.sfx.punch();
          this.pAttackKind = 'punch';
          this.pSwing = 1;
          this.pExecSlashLungeTimer = 0.08;
          this.pExecSlashLungeVx = Math.cos(aimAngle) * 190;
          this.pExecSlashLungeVy = Math.sin(aimAngle) * 190;
          this.screenShake = Math.min(10, this.screenShake + 4);
          this.spawnMeleeSlash(aimAngle, 144, '#f87171', 25, 310, false);
        }
      } else if (slot === 1) {
        // Scythe throwing - коса летит к врагу и крутится на нём 10с (30/с), слот 0 -> обычный удар [кд 17с]
        this.sfx.hammerSpin();
        this.pAttackKind = 'scythe_throw';
        this.pCastAnim = 1;
        this.pExecScytheFlightState = 'flying';
        this.pExecScytheSpinTimer = 0;
        this.cooldowns[0] = Math.min(this.cooldowns[0], 0.15);
        const hands = getHeroHandWorldPositions(
          this.charId,
          this.px,
          this.py,
          this.pRadius,
          this.getPlayerSpriteOpts()
        );
        const origin = hands[0] ?? core;
        this.pushPlayerProjectile({
          fromPlayer: true,
          x: origin.x + Math.cos(aimAngle) * 14,
          y: origin.y + Math.sin(aimAngle) * 14,
          vx: Math.cos(aimAngle) * 940,
          vy: Math.sin(aimAngle) * 940,
          radius: 34,
          damage: 0,
          knockback: 0,
          color: '#ef4444',
          coreColor: '#fecaca',
          life: 2.4,
          kind: 'scythe',
          spinAngle: aimAngle,
          targetKey: nearest.key,
        });
        this.spawnFloatingText(this.px, this.py - 58, '🌀 БРОСОК КОСЫ!', '#ef4444', true);
      } else if (slot === 2) {
        // Scythe laser - поднимает косу -> крест (1.5с заряд) -> крик отталкивает в край карты -> лазер 10с (100/с ДПС, 60% замедление, не ловится Детенером) -> коса ломается [inf кд]
        this.sfx.modeSwitch(true);
        this.pAttackKind = 'scythe_laser';
        this.pCastAnim = 1;
        this.pExecScytheLaserWindup = 1.5;
        this.pExecScytheLaserTimer = 0;
        this.spawnFloatingText(this.px, this.py - 64, '✝️ ЗАРЯД КРЕСТА (1.5с)!', '#ef4444', true);
      } else if (slot === 3) {
        // Sound Blast - немного отталкивает врага и наносит 50 урона [кд 5с]
        this.sfx.speakerWave();
        this.pAttackKind = 'sound_blast';
        this.pCastAnim = 0.9;
        this.pExecSoundBlastAnim = 1.0;
        this.screenShake = Math.min(13, this.screenShake + 6);
        this.shockwaves.push({
          x: this.px,
          y: this.py,
          radius: 22,
          maxRadius: 270,
          color: '#ef4444',
          life: 0.38,
          maxLife: 0.38,
        });
        this.shockwaves.push({
          x: this.px,
          y: this.py,
          radius: 16,
          maxRadius: 215,
          color: '#fecaca',
          life: 0.3,
          maxLife: 0.3,
        });
        for (const t of this.getLivingTargets()) {
          const dist = Math.hypot(t.x - this.px, t.y - this.py);
          if (dist <= 270 + t.radius) {
            const ang = Math.atan2(t.y - this.py, t.x - this.px);
            this.damageTarget(t.key, 50, Math.cos(ang) * 520, Math.sin(ang) * 520, '#ef4444');
          }
        }
      } else if (slot === 4) {
        // Astro Speed - задняя катушка раскручивается, +50% скорости (×1.5) на 7с [кд 15с]
        this.sfx.dash();
        this.pAttackKind = 'astro_speed';
        this.pCastAnim = 0.7;
        this.pExecAstroSpeedTimer = 7.0;
        this.spawnBurst(this.px, this.py, '#ef4444', 18);
        this.shockwaves.push({
          x: this.px,
          y: this.py,
          radius: 18,
          maxRadius: 150,
          color: '#ef4444',
          life: 0.3,
          maxLife: 0.3,
        });
        this.spawnFloatingText(this.px, this.py - 58, '🔴 АСТРО СКОРОСТЬ ×1.5 (7с)', '#ef4444', true);
      }
    } else if (this.charId === 'tvman') {
      if (slot === 0) {
        if (!this.pTvmanSwordLost) {
          // Меч - 85 урона [кд 1.5с]
          this.sfx.hammerHit();
          this.pAttackKind = 'tv_sword_slash';
          this.pSwing = 1;
          this.screenShake = Math.min(14, this.screenShake + 6);
          this.spawnMeleeSlash(aimAngle, 182, '#a855f7', 85, 420, true);
        } else {
          // Удар рукой (без меча) - 45 урона [кд 0.85с]
          this.sfx.punch();
          this.pAttackKind = 'punch';
          this.pSwing = 1;
          this.screenShake = Math.min(10, this.screenShake + 4);
          this.spawnMeleeSlash(aimAngle, 148, '#c084fc', 45, 340, false);
        }
      } else if (slot === 1) {
        // Меч В пол (150) или Удар в пол (85) [кд 5с]
        this.sfx.dash();
        this.pAttackKind = 'tv_sword_slam';
        this.pSwing = 1;
        this.pTvmanSlamTimer = 0.24;
        this.pTvmanSlamExecuted = false;
        this.pTvmanSlamAngle = aimAngle;
        this.pTvmanSlamDamage = this.pTvmanSwordLost ? 85 : 150;
      } else if (slot === 2) {
        // Спин с мечом (100/с × 3с, +35% скорости) или Вихрь руками (50/с × 3с) [кд 12с]
        this.sfx.hammerSpin();
        this.pTvmanSpinTimer = 3.0;
        this.pTvmanSpinTick = 0;
        this.pTvmanSpinSfxTimer = 0.24;
        this.spawnFloatingText(
          this.px,
          this.py - 60,
          this.pTvmanSwordLost ? '🌀 ВИХРЬ РУКАМИ (3с)' : '🌀 СПИН С МЕЧОМ (3с)',
          '#c084fc',
          true
        );
      } else if (slot === 3) {
        // Смена режима экрана (Красн -> Оранж -> Белый) [кд 0с]
        this.pTvmanScreenMode =
          this.pTvmanScreenMode === 'red'
            ? 'orange'
            : this.pTvmanScreenMode === 'orange'
              ? 'white'
              : 'red';
        this.pAttackKind = 'tv_screen_mode';
        this.pCastAnim = 0.9;
        this.sfx.modeSwitch(true);
        const modeText =
          this.pTvmanScreenMode === 'red'
            ? '🟥 КРАСНЫЙ ЭКРАН'
            : this.pTvmanScreenMode === 'orange'
              ? '🟧 ОРАНЖЕВЫЙ ЭКРАН'
              : '⬜ БЕЛЫЙ ЭКРАН';
        const modeCol =
          this.pTvmanScreenMode === 'red'
            ? '#ef4444'
            : this.pTvmanScreenMode === 'orange'
              ? '#f97316'
              : '#f8fafc';
        this.spawnFloatingText(this.px, this.py - 62, modeText, modeCol, true);
      } else if (slot === 4) {
        // Экран (красный 75/с 13с кд | оранжевый 30/с + огонь 20с кд | белый 10/с + стоп 15с кд)
        this.pTvmanActiveScreenMode = this.pTvmanScreenMode;
        this.pTvmanScreenTimer = 5.0;
        this.pTvmanScreenTick = 0;
        this.pAttackKind = 'sound';
        this.pCastAnim = 1;
        this.sfx.speakerWave();
        this.screenShake = Math.min(14, this.screenShake + 8);
        const modeCol =
          this.pTvmanActiveScreenMode === 'red'
            ? '#ef4444'
            : this.pTvmanActiveScreenMode === 'orange'
              ? '#f97316'
              : '#ffffff';
        const label =
          this.pTvmanActiveScreenMode === 'red'
            ? '🟥 КРАСНЫЙ ЭКРАН (75/с × 5с)!'
            : this.pTvmanActiveScreenMode === 'orange'
              ? '🟧 ОРАНЖЕВЫЙ ЭКРАН (ОГОНЬ + -70% СКОР.)!'
              : '⬜ БЕЛЫЙ ЭКРАН (ПАРАЛИЧ 8с)!';
        this.spawnFloatingText(this.px, this.py - 66, label, modeCol, true);
        this.shockwaves.push({
          x: this.px,
          y: this.py,
          radius: 25,
          maxRadius: 520,
          color: modeCol,
          life: 0.48,
          maxLife: 0.48,
        });
      } else if (slot === 5) {
        if (this.pTvmanCoreNext === 'laser') {
          // Лазер Ядра - 100/0.5с × 2.5с, стоп оба [кд 5с] -> далее Орб
          this.pTvmanCoreNext = 'orb';
          this.pTvmanCoreLaserTimer = 2.5;
          this.pAttackKind = 'lasers';
          this.pCastAnim = 1;
          this.sfx.laser(2.5);
          this.spawnSustainedBeam({
            fromPlayer: true,
            emitterIndex: 0,
            getOrigin: () => this.getPlayerCorePos(),
            angle: aimAngle,
            length: 1320,
            width: 30,
            color: '#a855f7',
            followOwnerAim: true,
            trackRate: 0,
            duration: 2.5,
            ticks: 5,
            damagePerTick: 100,
            knockbackPerTick: 22,
          });
          this.spawnFloatingText(this.px, this.py - 64, '⚡ ЛАЗЕР ЯДРА (100/0.5с)!', '#c084fc', true);
        } else {
          // Орб ядра - 125 урона [кд 12с] -> далее Лазер
          this.pTvmanCoreNext = 'laser';
          this.pAttackKind = 'orbs';
          this.pCastAnim = 1;
          this.sfx.orb();
          this.pushPlayerProjectile({
            fromPlayer: true,
            x: core.x + Math.cos(aimAngle) * 16,
            y: core.y + Math.sin(aimAngle) * 16,
            vx: Math.cos(aimAngle) * 760,
            vy: Math.sin(aimAngle) * 760,
            radius: 24,
            damage: 125,
            knockback: 440,
            color: '#a855f7',
            coreColor: '#f3e8ff',
            life: 2.4,
            splashRadius: 105,
            kind: 'orb',
          });
          this.spawnBurst(core.x, core.y, '#c084fc', 14);
          this.spawnFloatingText(this.px, this.py - 58, '🟣 ОРБ ЯДРА (125)!', '#e879f9', true);
        }
      } else if (slot === 6) {
        // Телепорт руки за спину врагу (100 урона с мечом, 55 без меча) [кд 7с]
        const enemyFacing = nearest.key === 'ally' ? this.allyAngle : this.eAngle;
        const backDist = nearest.radius + 54;
        const pxPortal = Math.max(40, Math.min(ARENA_W - 40, nearest.x - Math.cos(enemyFacing) * backDist));
        const pyPortal = Math.max(40, Math.min(ARENA_H - 40, nearest.y - Math.sin(enemyFacing) * backDist));
        this.pTvmanPortalTargetKey = nearest.key;
        this.pTvmanPortalX = pxPortal;
        this.pTvmanPortalY = pyPortal;
        this.pTvmanPortalAngle = Math.atan2(nearest.y - pyPortal, nearest.x - pxPortal);
        this.pTvmanPortalMax = 0.52;
        this.pTvmanPortalTimer = 0.52;
        this.pTvmanPortalDealt = false;
        this.pAttackKind = 'tv_sword_slash';
        this.pCastAnim = 0.85;
        this.sfx.teleport();
        this.spawnBurst(pxPortal, pyPortal, '#c084fc', 14);
      }
    } else if (this.charId === 'speakerman') {
      if (slot === 0) {
        // Удар - 35 урона [кд 1.4с]
        this.sfx.punch();
        this.pAttackKind = 'punch';
        this.pSwing = 1;
        this.spawnMeleeSlash(aimAngle, 152, '#ef4444', 35, 360, false);
      } else if (slot === 1) {
        // Втыкнуть нож - 125 урона + 15 дпс 5с [кд 14с]
        this.sfx.hammerHit();
        this.pAttackKind = 'speaker_knife';
        this.pSwing = 1;
        this.screenShake = Math.min(14, this.screenShake + 6);
        this.slashes.push({
          x: this.px + Math.cos(aimAngle) * 58,
          y: this.py + Math.sin(aimAngle) * 58,
          angle: aimAngle,
          radius: 120,
          color: '#dc2626',
          isSmash: true,
          life: 0.24,
          maxLife: 0.24,
        });
        if (this.isPvpMode) {
          this.onPvpEvent?.({
            kind: 'visual_slash',
            x: this.px + Math.cos(aimAngle) * 58,
            y: this.py + Math.sin(aimAngle) * 58,
            angle: aimAngle,
            radius: 120,
            color: '#dc2626',
            isSmash: true,
            life: 0.24,
            shockRadius: 135,
          });
        }
        let hitKnifeTarget: EnemyTarget | null = null;
        let bestKnifeDist = Infinity;
        for (const target of this.getLivingTargets()) {
          const dx = target.x - this.px;
          const dy = target.y - this.py;
          const dist = Math.hypot(dx, dy);
          if (dist <= 185 + target.radius) {
            const angleToEnemy = Math.atan2(dy, dx);
            const diff = Math.abs(Math.atan2(Math.sin(angleToEnemy - aimAngle), Math.cos(angleToEnemy - aimAngle)));
            if (diff <= 1.25 || dist < this.pRadius + target.radius + 32) {
              this.damageTarget(target.key, 125, Math.cos(angleToEnemy) * 260, Math.sin(angleToEnemy) * 260, '#ef4444');
              if (dist < bestKnifeDist) {
                bestKnifeDist = dist;
                hitKnifeTarget = target;
              }
            }
          }
        }
        if (hitKnifeTarget && hitKnifeTarget.hp > 125) {
          this.pSpeakerKnifeTargetKey = hitKnifeTarget.key;
          this.pSpeakerKnifeTimer = 5.0;
          this.pSpeakerKnifeTick = 0.2;
          this.spawnBurst(hitKnifeTarget.x, hitKnifeTarget.y, '#dc2626', 18);
          this.spawnFloatingText(hitKnifeTarget.x, hitKnifeTarget.y - hitKnifeTarget.radius - 26, '🔪 НОЖ ВОТКНУТ (15/с)!', '#ef4444', true);
        }
      } else if (slot === 2) {
        // Лазер Ядра - 40 дпс бесконечно, -50% скорости, выкл в любой момент [кд 5с]
        this.pSpeakerCoreLaserActive = true;
        this.pSpeakerCoreLaserSfxTimer = 0.9;
        this.pAttackKind = 'lasers';
        this.pCastAnim = 1;
        this.sfx.laser(1.0);
        this.spawnSustainedBeam({
          fromPlayer: true,
          emitterIndex: 0,
          getOrigin: () => this.getPlayerCorePos(),
          angle: aimAngle,
          length: 1350,
          width: 28,
          color: '#ef4444',
          followOwnerAim: true,
          trackRate: 0,
          duration: 1.0,
          ticks: 5,
          damagePerTick: 8, // 8 dmg every 0.2s = 40 DPS
          knockbackPerTick: 10,
          infinite: true,
          tag: 'speakerman_core',
        });
        this.spawnFloatingText(this.px, this.py - 60, '🔴 ЛАЗЕР ЯДРА (40/с)', '#ef4444', true);
      } else if (slot === 3) {
        // Звуковой взрыв - перекрестить руки на голове -> резко вниз + крик 10/0.2с × 2с, -75% скорость обоих [кд 8.5с]
        this.pSpeakerSoundBlastTimer = 2.22;
        this.pSpeakerSoundBlastTriggered = false;
        this.pSpeakerSoundBlastTick = 0;
        this.pAttackKind = 'speaker_sound_blast';
        this.pCastAnim = 1;
        this.spawnFloatingText(this.px, this.py - 62, '🔊 ЗАРЯД КРИКА...', '#fb7185');
      } else if (slot === 4) {
        // Бластеры - 4 орба (по 2 из каждой пушки) по 25 урона [кд 4с]
        this.sfx.orb();
        this.pAttackKind = 'speaker_blasters';
        this.pCastAnim = 1;
        const hands = getHeroHandWorldPositions(
          this.charId,
          this.px,
          this.py,
          this.pRadius,
          this.getPlayerSpriteOpts()
        );
        for (const muzzle of hands) {
          for (const [spread, lead] of [
            [-0.045, 16],
            [0.045, 2],
          ] as const) {
            const shotAng = aimAngle + spread;
            this.pushPlayerProjectile({
              fromPlayer: true,
              x: muzzle.x + Math.cos(shotAng) * lead,
              y: muzzle.y + Math.sin(shotAng) * lead,
              vx: Math.cos(shotAng) * 780,
              vy: Math.sin(shotAng) * 780,
              radius: 14,
              damage: 25,
              knockback: 180,
              color: '#ef4444',
              coreColor: '#fecaca',
              life: 2.1,
              splashRadius: 55,
              kind: 'orb',
            });
          }
          this.spawnBurst(muzzle.x, muzzle.y, '#ef4444', 7);
        }
      } else if (slot === 5) {
        // Спин - взлёт и раскручивание со стрельбой бластерами во все направления [кд 25с]
        this.sfx.utsmJetpack();
        this.pSpeakerSpinTimer = 2.8;
        this.pSpeakerSpinTick = 0;
        this.pSpeakerSpinVolleyAngle = aimAngle;
        this.pAttackKind = 'speaker_spin';
        this.pCastAnim = 1;
        this.shockwaves.push({
          x: this.px,
          y: this.py,
          radius: 22,
          maxRadius: 190,
          color: '#ef4444',
          life: 0.35,
          maxLife: 0.35,
        });
        this.spawnFloatingText(this.px, this.py - 64, '🌀 СПИН БАРРАЖ!', '#f43f5e', true);
      } else if (slot === 6) {
        // Джетпак - 4с на 70% быстрее, только Бластеры и Ядро [кд 7с]
        this.sfx.dash();
        this.pSpeakerJetpackTimer = 4.0;
        this.pAttackKind = 'speaker_jetpack';
        this.pCastAnim = 0.7;
        this.shockwaves.push({
          x: this.px,
          y: this.py,
          radius: 20,
          maxRadius: 155,
          color: '#fb923c',
          life: 0.32,
          maxLife: 0.32,
        });
        this.spawnFloatingText(this.px, this.py - 60, '🚀 ДЖЕТПАК +70% (4с)', '#fb923c', true);
      }
    } else {
      // Upgrade Titan Camera Man (Normal Mode vs Battle Mode)
      if (!this.pTitanBattleMode) {
        if (slot === 0) {
          // Удар - 50 урона [кд 1.8с]
          this.sfx.punch();
          this.pAttackKind = 'punch';
          this.pSwing = 1;
          this.spawnMeleeSlash(aimAngle, 155, '#38bdf8', 50, 390, false);
        } else if (slot === 1) {
          // Выстрел с пушки на руке - 100 урона [кд 4с]
          this.sfx.orb();
          this.pAttackKind = 'arm_cannon';
          this.pCastAnim = 1;
          const hands = getHeroHandWorldPositions(
            this.charId,
            this.px,
            this.py,
            this.pRadius,
            this.getPlayerSpriteOpts()
          );
          const barrel = hands[1] ?? core;
          this.pushPlayerProjectile({
            fromPlayer: true,
            x: barrel.x + Math.cos(aimAngle) * 14,
            y: barrel.y + Math.sin(aimAngle) * 14,
            vx: Math.cos(aimAngle) * 760,
            vy: Math.sin(aimAngle) * 760,
            radius: 19,
            damage: 100,
            knockback: 360,
            color: '#0ea5e9',
            coreColor: '#e0f2fe',
            life: 2.3,
            splashRadius: 85,
            kind: 'orb',
          });
          this.spawnBurst(barrel.x, barrel.y, '#7dd3fc', 10);
        } else if (slot === 2) {
          // Огонь ядра - тот же самый огонь ядра как и сейчас [кд 3.4с]
          this.sfx.flame();
          this.pAttackKind = 'none';
          this.pFlameTimer = 1.15;
          this.pFlameTick = 0;
          this.pFlameDmg = 15;
          this.pFlameColor = '#38bdf8';
        } else if (slot === 3) {
          // Щит спереди 100 HP [кд 7.5с]
          this.sfx.shield();
          this.pAttackKind = 'shield';
          this.pCastAnim = 1;
          this.pShield = this.pMaxShield;
          this.shockwaves.push({
            x: core.x,
            y: core.y,
            radius: 28,
            maxRadius: 130,
            color: '#22d3ee',
            life: 0.35,
            maxLife: 0.35,
          });
          this.spawnFloatingText(this.px, this.py - 56, '+100 ЩИТ (СПЕРЕДИ)', '#22d3ee', true);
        } else if (slot === 4) {
          // Раш - полёт (+70% скорости) 5 секунд [кд 11с]
          this.sfx.dash();
          this.pAttackKind = 'rtx';
          this.pCastAnim = 0.7;
          this.pTitanRushTimer = 5.0;
          this.shockwaves.push({
            x: this.px,
            y: this.py,
            radius: 20,
            maxRadius: 155,
            color: '#38bdf8',
            life: 0.32,
            maxLife: 0.32,
          });
          this.spawnFloatingText(this.px, this.py - 56, '🚀 РАШ +70% (5с)', '#38bdf8', true);
        } else if (slot === 5) {
          // Смена режима -> Боевой режим + достаёт молот из-за спины [кд 3с]
          this.pTitanBattleMode = true;
          this.pTitanModeSwitchDuration = 0.44;
          this.pTitanModeSwitchTimer = 0.44;
          this.titanBattleCooldowns[4] = 3.0;
          this.cooldowns = [...this.titanBattleCooldowns];
          this.pAttackKind = 'mode_switch';
          this.pCastAnim = 1;
          this.sfx.modeSwitch(true);
          this.shockwaves.push({
            x: core.x,
            y: core.y,
            radius: 20,
            maxRadius: 145,
            color: '#facc15',
            life: 0.34,
            maxLife: 0.34,
          });
          this.spawnBurst(this.px, this.py, '#38bdf8', 16);
          this.spawnFloatingText(this.px, this.py - 62, '🔨 БОЕВОЙ РЕЖИМ (-35% УРОНА)', '#facc15', true);
        }
      } else {
        // Боевой режим (-35% получаемого урона)
        if (slot === 0) {
          // Молот - 100 урона [кд 2.2с]
          this.sfx.hammerHit();
          this.pAttackKind = 'hammer_swing';
          this.pSwing = 1;
          this.screenShake = Math.min(14, this.screenShake + 6);
          this.spawnMeleeSlash(aimAngle, 172, '#38bdf8', 100, 560, true);
        } else if (slot === 1) {
          // Крутится с молотом - 3с, 15 / 0.2с, +35% скорости [кд 12с]
          this.sfx.hammerSpin();
          this.pTitanHammerSpinTimer = 3.0;
          this.pTitanHammerSpinTick = 0;
          this.pTitanHammerSpinSfxTimer = 0.24;
          this.spawnFloatingText(this.px, this.py - 60, '🌀 ВИХРЬ МОЛОТА (3с)', '#60a5fa', true);
        } else if (slot === 2) {
          // Бросок молота - 200 урона [кд 15с]
          this.sfx.hammerHit();
          this.pAttackKind = 'hammer_throw';
          this.pCastAnim = 1;
          this.pTitanHammerThrownTimer = 0.95;
          const hands = getHeroHandWorldPositions(
            this.charId,
            this.px,
            this.py,
            this.pRadius,
            this.getPlayerSpriteOpts()
          );
          const origin = hands[1] ?? core;
          this.pushPlayerProjectile({
            fromPlayer: true,
            x: origin.x + Math.cos(aimAngle) * 16,
            y: origin.y + Math.sin(aimAngle) * 16,
            vx: Math.cos(aimAngle) * 740,
            vy: Math.sin(aimAngle) * 740,
            radius: 30,
            damage: 200,
            knockback: 620,
            color: '#38bdf8',
            coreColor: '#e0f2fe',
            life: 2.0,
            splashRadius: 115,
            kind: 'hammer',
            spinAngle: aimAngle,
          });
          this.spawnFloatingText(this.px, this.py - 56, '☄️ БРОСОК МОЛОТА!', '#22d3ee', true);
        } else if (slot === 3) {
          // Пушки - 2 маленьких жёлтых орба с плеч по 35 урона [кд 4с]
          this.sfx.orb();
          this.pAttackKind = 'shoulder_orbs';
          this.pCastAnim = 1;
          const shoulders = getHeroLaserWorldOrigins(
            this.charId,
            this.px,
            this.py,
            this.pRadius,
            this.getPlayerSpriteOpts()
          );
          for (const origin of shoulders) {
            this.pushPlayerProjectile({
              fromPlayer: true,
              x: origin.x + Math.cos(aimAngle) * 14,
              y: origin.y + Math.sin(aimAngle) * 14,
              vx: Math.cos(aimAngle) * 700,
              vy: Math.sin(aimAngle) * 700,
              radius: 11,
              damage: 35,
              knockback: 140,
              color: '#facc15',
              coreColor: '#fef9c3',
              life: 2.2,
              kind: 'orb',
            });
            this.spawnBurst(origin.x, origin.y, '#fde047', 6);
          }
        } else if (slot === 4) {
          // Смена режима -> Обычный режим [кд 3с]
          this.pTitanBattleMode = false;
          this.pTitanHammerSpinTimer = 0;
          this.pTitanModeSwitchDuration = 0.36;
          this.pTitanModeSwitchTimer = 0.36;
          this.titanNormalCooldowns[5] = 3.0;
          this.cooldowns = [...this.titanNormalCooldowns];
          this.pAttackKind = 'mode_switch';
          this.pCastAnim = 1;
          this.sfx.modeSwitch(false);
          this.spawnBurst(this.px, this.py, '#94a3b8', 12);
          this.spawnFloatingText(this.px, this.py - 60, '🔄 ОБЫЧНЫЙ РЕЖИМ', '#38bdf8', true);
        }
      }
    }

    this.emitHud();
  }

  private isPlayerMoving(): boolean {
    if (this.pSoundScreenTimer > 0) return false;
    if (
      this.charId === 'tvman' &&
      (this.pTvmanCoreLaserTimer > 0 || (this.pTvmanScreenTimer > 0 && this.pTvmanActiveScreenMode === 'red'))
    ) {
      return false;
    }
    return (
      this.pDashTimer > 0 ||
      Math.abs(this.joystickVec.x) > 0.1 ||
      Math.abs(this.joystickVec.y) > 0.1 ||
      this.keys.has('KeyW') ||
      this.keys.has('KeyS') ||
      this.keys.has('KeyA') ||
      this.keys.has('KeyD') ||
      this.keys.has('ArrowUp') ||
      this.keys.has('ArrowDown') ||
      this.keys.has('ArrowLeft') ||
      this.keys.has('ArrowRight')
    );
  }

  private getPlayerSpriteOpts(): SpriteRenderOptions {
    const modeSwitchProg =
      this.pTitanModeSwitchTimer > 0
        ? 1 - this.pTitanModeSwitchTimer / Math.max(0.1, this.pTitanModeSwitchDuration)
        : 0;
    return {
      angle: this.pAngle,
      time: this.time,
      walkPhase: this.pWalkPhase,
      isMoving: this.isPlayerMoving(),
      hitFlash: this.pHitFlash,
      shieldRatio: this.pMaxShield > 0 ? this.pShield / this.pMaxShield : 0,
      attackSwing: this.pSwing,
      attackKind: this.pAttackKind,
      castAnim: this.pCastAnim,
      isFlaming: this.pFlameTimer > 0,
      isDashing: this.pDashTimer > 0,
      articulatedKnees: this.articulatedKnees,
      scaleMultiplier: this.pScaleMultiplier,
      soundScreenActive: this.pSoundScreenTimer > 0,
      rtxActive: this.pRtxTimer > 0,
      coreLaserActive: this.charId === 'pcman' && this.pCoreLaserSlowTimer > 0,
      stompProgress: this.pStompTimer > 0 ? (1.6 - this.pStompTimer) / 1.6 : 0,
      titanBattleMode: this.charId === 'titan' && this.pTitanBattleMode,
      titanRushActive: this.charId === 'titan' && this.pTitanRushTimer > 0,
      titanHammerSpin: this.charId === 'titan' && this.pTitanHammerSpinTimer > 0,
      titanHammerThrown: this.charId === 'titan' && this.pTitanHammerThrownTimer > 0,
      titanModeSwitchProgress: this.charId === 'titan' ? modeSwitchProg : 0,
      execScytheThrown: this.charId === 'executioner' && this.pExecScytheFlightState !== 'held',
      execScytheBroken: this.charId === 'executioner' && this.pExecScytheBroken,
      execScytheLaserCharge:
        this.charId === 'executioner' && this.pExecScytheLaserWindup > 0
          ? 1 - this.pExecScytheLaserWindup / 1.5
          : 0,
      execScytheLaserActive: this.charId === 'executioner' && this.pExecScytheLaserTimer > 0,
      execAstroSpeedActive: this.charId === 'executioner' && this.pExecAstroSpeedTimer > 0,
      execSoundBlastAnim: this.charId === 'executioner' ? this.pExecSoundBlastAnim : 0,
      tvmanSwordLost: this.charId === 'tvman' && this.pTvmanSwordLost,
      tvmanHandTeleportHideArm: this.charId === 'tvman' && this.pTvmanPortalTimer > 0,
      tvmanScreenMode:
        this.charId === 'tvman'
          ? this.pTvmanScreenTimer > 0
            ? this.pTvmanActiveScreenMode
            : this.pTvmanScreenMode
          : 'red',
      tvmanScreenActive: this.charId === 'tvman' && this.pTvmanScreenTimer > 0,
      tvmanCoreLaserActive: this.charId === 'tvman' && this.pTvmanCoreLaserTimer > 0,
      tvmanSpinActive: this.charId === 'tvman' && this.pTvmanSpinTimer > 0,
      tvmanClawAbsorb: this.charId === 'tvman' ? Math.min(1, this.pTvmanClawAbsorbTimer / 0.32) : 0,
      speakerCoreLaserActive: this.charId === 'speakerman' && this.pSpeakerCoreLaserActive,
      speakerJetpackActive: this.charId === 'speakerman' && this.pSpeakerJetpackTimer > 0,
      speakerSpinActive: this.charId === 'speakerman' && this.pSpeakerSpinTimer > 0,
      speakerSoundBlastProgress:
        this.charId === 'speakerman' && this.pSpeakerSoundBlastTimer > 0
          ? Math.max(0, Math.min(1, (2.22 - this.pSpeakerSoundBlastTimer) / 2.22))
          : 0,
      speakerKnifeMissing: this.charId === 'speakerman' && this.pSpeakerKnifeTimer > 0,
    };
  }

  private getLivingTargets(): EnemyTarget[] {
    if (this.isPvpMode) {
      if (this.eHp > 0) {
        return [
          {
            key: 'main',
            enemyId: 'gman4',
            x: this.ex,
            y: this.ey,
            radius: this.eRadius,
            hp: this.eHp,
          },
        ];
      }
      return [];
    }
    const targets: EnemyTarget[] = [];
    if (this.eHp > 0 && !(this.enemyId === 'astroufo' && this.eAstroPhase === 'cutscene')) {
      targets.push({
        key: 'main',
        enemyId: this.enemyId,
        x: this.ex,
        y: this.ey,
        radius: this.eRadius,
        hp: this.eHp,
      });
    }
    if (this.allyActive && this.allyHp > 0 && this.eAstroPhase === 'phase2') {
      targets.push({
        key: 'ally',
        enemyId: 'detainer',
        x: this.allyEx,
        y: this.allyEy,
        radius: this.allyRadius,
        hp: this.allyHp,
      });
    }
    return targets;
  }

  private getNearestLivingTarget(): EnemyTarget {
    const targets = this.getLivingTargets();
    if (targets.length === 0) {
      return {
        key: 'main',
        enemyId: this.enemyId,
        x: this.ex,
        y: this.ey,
        radius: this.eRadius,
        hp: this.eHp,
      };
    }
    let best = targets[0];
    let bestDist = Math.hypot(best.x - this.px, best.y - this.py);
    for (let i = 1; i < targets.length; i++) {
      const d = Math.hypot(targets[i].x - this.px, targets[i].y - this.py);
      if (d < bestDist) {
        bestDist = d;
        best = targets[i];
      }
    }
    return best;
  }

  private getEnemySpriteOpts(): SpriteRenderOptions {
    const gmanWindup =
      this.enemyId === 'gman4' && this.telegraphs.length > 0
        ? Math.max(0, Math.min(1, 1 - this.telegraphs[0].life / this.telegraphs[0].maxLife))
        : 0;
    const astroBroken = this.enemyId === 'astroufo' && this.eAstroPhase !== 'phase1';
    const astroRedCombo =
      this.enemyId === 'astroufo' &&
      this.eAstroPhase === 'phase2' &&
      (this.eAstroComboWindup > 0 || this.eAstroComboDashTimer > 0);
    const astroLaserActive =
      this.enemyId === 'astroufo' && (this.eAstroLaserTimer > 0 || this.eAstroRedLaserWindup > 0);
    return {
      angle: this.eAngle,
      time: this.time,
      walkPhase: this.time * (this.enemyId === 'skull' || this.enemyId === 'detainer' ? 15 : this.enemyId === 'astroufo' ? 11 : 9),
      isMoving:
        this.eVomitWindup <= 0 &&
        this.eChargeWindup <= 0 &&
        !(this.enemyId === 'detainer' && this.eDetainerLaserTimer > 0) &&
        !(this.enemyId === 'astroufo' && (this.eAstroPhase === 'cutscene' || this.eAstroComboWindup > 0 || this.eAstroRedLaserWindup > 0)),
      hitFlash: this.eHitFlash,
      attackSwing:
        this.enemyId === 'detainer'
          ? this.eDetainerPunchAnim
          : this.enemyId === 'astroufo'
            ? this.eAstroPunchAnim
            : 0,
      castAnim: this.eCastAnim,
      isDashing:
        this.eDashTimer > 0 ||
        this.eAstroComboDashTimer > 0 ||
        (this.enemyId === 'skull' && this.eVomitWindup <= 0),
      teleportAlpha: this.eTeleportAlpha,
      acidTelegraph: this.eVomitWindup > 0 ? 1 - this.eVomitWindup / 0.78 : 0,
      chargeTelegraph:
        this.eChargeWindup > 0
          ? 1 - this.eChargeWindup / 0.62
          : this.eAstroComboWindup > 0
            ? 1 - this.eAstroComboWindup / 0.65
            : 0,
      laserWindup: gmanWindup,
      detainerHeldOrbs: this.enemyId === 'detainer' ? this.eHeldOrbs : undefined,
      detainerLaserActive: this.enemyId === 'detainer' && this.eDetainerLaserTimer > 0,
      oldGt4Model: this.oldGt4Model,
      astroBroken,
      astroFallProgress: this.enemyId === 'astroufo' ? this.eAstroFallProgress : 0,
      astroRedCombo,
      astroLaserActive,
      astroBlasterAnim: this.enemyId === 'astroufo' ? this.eAstroBlasterAnim : 0,
    };
  }

  private getAllySpriteOpts(): SpriteRenderOptions {
    return {
      angle: this.allyAngle,
      time: this.time,
      walkPhase: this.time * 15,
      isMoving: this.eAstroPhase === 'cutscene' ? this.eAstroCutsceneTimer >= 1.2 && this.eAstroCutsceneTimer < 2.9 : this.allyLaserTimer <= 0,
      hitFlash: this.allyHitFlash,
      attackSwing: this.allyPunchAnim,
      castAnim: this.allyCastAnim,
      isDashing: this.eAstroPhase === 'cutscene' && this.eAstroCutsceneTimer >= 1.2 && this.eAstroCutsceneTimer < 2.9,
      detainerHeldOrbs: this.allyHeldOrbs,
      detainerLaserActive: this.allyLaserTimer > 0,
    };
  }

  private getPlayerCorePos(): { x: number; y: number } {
    return getHeroCoreWorldPos(this.charId, this.px, this.py, this.pRadius * this.pScaleMultiplier, this.getPlayerSpriteOpts());
  }

  private spawnMeleeSlash(
    angle: number,
    range: number,
    color: string,
    damage: number,
    knockback: number,
    isSmash: boolean,
    style: 'default' | 'scythe_crescent' = 'default'
  ) {
    const slashX = this.px + Math.cos(angle) * (style === 'scythe_crescent' ? 52 : isSmash ? 44 : 36);
    const slashY = this.py - this.pRadius * 0.12 + Math.sin(angle) * (style === 'scythe_crescent' ? 52 : isSmash ? 44 : 36);
    const slashR = range * (style === 'scythe_crescent' ? 0.78 : 0.72);
    const slashLife = style === 'scythe_crescent' ? 0.32 : isSmash ? 0.24 : 0.18;
    const shockR = range * (style === 'scythe_crescent' ? 1.04 : isSmash ? 0.92 : 0.78);

    this.slashes.push({
      x: slashX,
      y: slashY,
      angle,
      radius: slashR,
      color,
      isSmash,
      life: slashLife,
      maxLife: slashLife,
      style,
    });

    this.shockwaves.push({
      x: this.px + Math.cos(angle) * 46,
      y: this.py + Math.sin(angle) * 46,
      radius: 22,
      maxRadius: shockR,
      color,
      life: style === 'scythe_crescent' ? 0.3 : isSmash ? 0.26 : 0.2,
      maxLife: style === 'scythe_crescent' ? 0.3 : isSmash ? 0.26 : 0.2,
    });

    if (this.isPvpMode) {
      this.onPvpEvent?.({
        kind: 'visual_slash',
        x: slashX,
        y: slashY,
        angle,
        radius: slashR,
        color,
        isSmash,
        life: slashLife,
        shockRadius: shockR,
        style,
      });
    }

    for (const target of this.getLivingTargets()) {
      const dx = target.x - this.px;
      const dy = target.y - this.py;
      const dist = Math.hypot(dx, dy);
      if (dist <= range + target.radius) {
        const angleToEnemy = Math.atan2(dy, dx);
        const diff = Math.abs(Math.atan2(Math.sin(angleToEnemy - angle), Math.cos(angleToEnemy - angle)));
        if (diff <= 1.25 || dist < this.pRadius + target.radius + 30) {
          this.damageTarget(
            target.key,
            damage,
            Math.cos(angleToEnemy) * knockback,
            Math.sin(angleToEnemy) * knockback,
            color
          );
          if (style === 'scythe_crescent') {
            this.spawnBurst(target.x, target.y, '#ef4444', 14);
          }
        }
      }
    }
  }

  private computeBeamEndpoints(b: ActiveBeam) {
    const origin = b.getOrigin();
    b.x1 = origin.x;
    b.y1 = origin.y;
    const rawEndX = b.x1 + Math.cos(b.angle) * b.length;
    const rawEndY = b.y1 + Math.sin(b.angle) * b.length;

    if (b.fromPlayer) {
      let bestHit: { x: number; y: number; dist: number; target: EnemyTarget } | null = null;
      for (const target of this.getLivingTargets()) {
        const pt = this.segmentCircleHitPoint(
          b.x1,
          b.y1,
          rawEndX,
          rawEndY,
          target.x,
          target.y,
          target.radius + 10
        );
        if (pt) {
          const d = Math.hypot(pt.x - b.x1, pt.y - b.y1);
          if (!bestHit || d < bestHit.dist) {
            bestHit = { x: pt.x, y: pt.y, dist: d, target };
          }
        }
      }
      if (bestHit) {
        b.hitting = true;
        if (bestHit.target.enemyId === 'detainer' && !b.uncatchableByDetainer) {
          const claws =
            bestHit.target.key === 'ally'
              ? getDetainerClawWorldPositions(this.allyEx, this.allyEy, this.allyRadius, this.getAllySpriteOpts())
              : getDetainerClawWorldPositions(this.ex, this.ey, this.eRadius, this.getEnemySpriteOpts());
          const targetClaw = claws[b.emitterIndex % 2] ?? claws[0];
          b.x2 = targetClaw.x;
          b.y2 = targetClaw.y;
        } else {
          b.x2 = bestHit.x;
          b.y2 = bestHit.y;
        }
      } else {
        b.hitting = false;
        b.x2 = rawEndX;
        b.y2 = rawEndY;
      }
    } else {
      const hitPt = this.segmentCircleHitPoint(
        b.x1,
        b.y1,
        rawEndX,
        rawEndY,
        this.px,
        this.py,
        this.pRadius + 8
      );
      if (hitPt) {
        b.hitting = true;
        if (this.charId === 'tvman') {
          const core = this.getPlayerCorePos();
          b.x2 = core.x;
          b.y2 = core.y;
        } else {
          b.x2 = hitPt.x;
          b.y2 = hitPt.y;
        }
      } else {
        b.hitting = false;
        b.x2 = rawEndX;
        b.y2 = rawEndY;
      }
    }
  }

  private spawnSustainedBeam(opts: {
    fromPlayer: boolean;
    emitterIndex: number;
    getOrigin: () => { x: number; y: number };
    angle: number;
    length: number;
    width: number;
    color: string;
    followOwnerAim: boolean;
    trackRate: number;
    duration: number;
    ticks: number;
    damagePerTick: number;
    knockbackPerTick: number;
    uncatchableByDetainer?: boolean;
    slowAmount?: number;
    infinite?: boolean;
    tag?: string;
  }) {
    const beam: ActiveBeam = {
      fromPlayer: opts.fromPlayer,
      emitterIndex: opts.emitterIndex,
      getOrigin: opts.getOrigin,
      angle: opts.angle,
      length: opts.length,
      width: opts.width,
      color: opts.color,
      followOwnerAim: opts.followOwnerAim,
      trackRate: opts.trackRate,
      remainingTime: opts.duration,
      maxTime: opts.duration,
      tickInterval: opts.duration / opts.ticks,
      tickTimer: 0,
      ticksRemaining: opts.ticks,
      damagePerTick: opts.damagePerTick,
      knockbackPerTick: opts.knockbackPerTick,
      x1: 0,
      y1: 0,
      x2: 0,
      y2: 0,
      hitting: false,
      uncatchableByDetainer: opts.uncatchableByDetainer,
      slowAmount: opts.slowAmount,
      infinite: opts.infinite,
      tag: opts.tag,
    };
    this.computeBeamEndpoints(beam);
    this.beams.push(beam);
    if (this.isPvpMode && opts.fromPlayer && !opts.infinite) {
      this.onPvpEvent?.({
        kind: 'visual_beam',
        x1: beam.x1,
        y1: beam.y1,
        angle: beam.angle,
        length: beam.length,
        width: beam.width,
        color: beam.color,
        duration: opts.duration,
        emitterIndex: opts.emitterIndex,
        followOwnerAim: opts.followOwnerAim,
      });
    }
  }

  private segmentCircleHitPoint(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    cx: number,
    cy: number,
    r: number
  ): { x: number; y: number } | null {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) return null;
    let t = ((cx - x1) * dx + (cy - y1) * dy) / lenSq;
    t = Math.max(0, Math.min(1, t));
    const nearX = x1 + t * dx;
    const nearY = y1 + t * dy;
    if (Math.hypot(cx - nearX, cy - nearY) <= r) {
      return { x: nearX, y: nearY };
    }
    return null;
  }

  private segmentCircleHit(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    cx: number,
    cy: number,
    r: number
  ): boolean {
    return this.segmentCircleHitPoint(x1, y1, x2, y2, cx, cy, r) !== null;
  }

  private startAstroCutscene() {
    this.eAstroPhase = 'cutscene';
    this.eAstroCutsceneTimer = 0;
    this.eAstroFallProgress = 0;
    this.eHp = 0;
    this.evx = 0;
    this.evy = 0;
    this.eDashTimer = 0;
    this.eAstroLaserTimer = 0;
    this.eAstroBlasterAnim = 0;
    this.eAstroPunchAnim = 0;
    this.pDashTimer = 0;
    this.pFlameTimer = 0;
    this.pTitanHammerSpinTimer = 0;
    this.pSoundScreenTimer = 0;
    this.pExecScytheLaserWindup = 0;
    this.pExecScytheLaserTimer = 0;
    this.pExecScytheSpinTimer = 0;
    if (!this.pExecScytheBroken) {
      this.pExecScytheFlightState = 'held';
    }
    this.pTvmanSpinTimer = 0;
    this.pTvmanScreenTimer = 0;
    this.pTvmanCoreLaserTimer = 0;
    this.pTvmanSlamTimer = 0;
    this.pTvmanPortalTimer = 0;
    this.pTvmanScreenFreezeMainTimer = 0;
    this.pTvmanScreenFreezeAllyTimer = 0;
    this.pTvmanScreenSlowMainTimer = 0;
    this.pTvmanScreenSlowAllyTimer = 0;

    // Clear active projectiles/beams/telegraphs so the scene is clean
    this.projectiles = [];
    this.beams = [];
    this.telegraphs = [];
    this.slashes = [];

    this.allyActive = false;
    const spawnSide = this.ex > ARENA_W / 2 ? -1 : 1;
    this.allyEx = Math.max(90, Math.min(ARENA_W - 90, this.ex + spawnSide * 560));
    this.allyEy = Math.max(120, Math.min(ARENA_H - 120, this.ey - 40));
    this.allyHp = this.allyMaxHp;
    this.allyAngle = Math.atan2(this.ey - this.allyEy, this.ex - this.allyEx);

    this.sfx.explosion(0.4);
    this.screenShake = 16;
    this.spawnBurst(this.ex, this.ey, '#ef4444', 28);
    this.shockwaves.push({
      x: this.ex,
      y: this.ey,
      radius: 20,
      maxRadius: 210,
      color: '#ef4444',
      life: 0.45,
      maxLife: 0.45,
    });
    this.emitHud();
  }

  private damageTarget(
    targetKey: 'main' | 'ally',
    amount: number,
    kbx: number,
    kby: number,
    color: string,
    isLaser = false
  ) {
    if (!this.running) return;
    if (!this.isPvpMode && this.enemyId === 'astroufo' && this.eAstroPhase === 'cutscene') return;

    if (this.isPvpMode && targetKey === 'main') {
      if (this.eHp <= 0) return;
      this.oppLastDealtHitTime = performance.now();
      this.eHp = Math.max(0, this.eHp - amount);
      this.damageDealt += amount;
      this.eHitFlash = 0.12;
      this.screenShake = Math.min(12, this.screenShake + 4);
      this.sfx.hit();

      this.spawnFloatingText(
        this.ex + (Math.random() - 0.5) * 32,
        this.ey - this.eRadius - 12,
        `-${Math.round(amount)}`,
        color
      );
      this.spawnBurst(this.ex, this.ey, color, 10);

      this.onPvpEvent?.({
        kind: 'hit',
        amount,
        kbx,
        kby,
        color,
        isLaser,
        srcX: this.px,
        srcY: this.py,
      });

      if (this.eHp <= 0) {
        this.finishBattle('VICTORY');
      }
      return;
    }

    if (targetKey === 'ally') {
      if (!this.allyActive || this.allyHp <= 0) return;
      this.allyHp = Math.max(0, this.allyHp - amount);
      this.damageDealt += amount;
      this.allyVx += kbx;
      this.allyVy += kby;
      this.allyHitFlash = 0.12;
      this.screenShake = Math.min(12, this.screenShake + 4);
      this.sfx.hit();

      this.spawnFloatingText(
        this.allyEx + (Math.random() - 0.5) * 32,
        this.allyEy - this.allyRadius - 12,
        `-${Math.round(amount)}`,
        color
      );
      this.spawnBurst(this.allyEx, this.allyEy, color, 10);

      if (this.allyHp <= 0) {
        this.sfx.explosion(0.36);
        this.spawnBurst(this.allyEx, this.allyEy, '#fb923c', 28);
        this.spawnFloatingText(this.allyEx, this.allyEy - 60, 'ASTRO DETEINER ПОВЕРЖЕН!', '#fb923c', true);
        if (this.eHp <= 0) {
          this.finishBattle('VICTORY');
        }
      }
      return;
    }

    if (this.eHp <= 0) return;
    this.eHp = Math.max(0, this.eHp - amount);
    this.damageDealt += amount;
    this.evx += kbx;
    this.evy += kby;
    this.eHitFlash = 0.12;
    this.screenShake = Math.min(12, this.screenShake + 4);
    this.sfx.hit();

    this.spawnFloatingText(
      this.ex + (Math.random() - 0.5) * 32,
      this.ey - this.eRadius - 12,
      `-${Math.round(amount)}`,
      color
    );
    this.spawnBurst(this.ex, this.ey, color, 10);

    if (this.eHp <= 0) {
      if (this.enemyId === 'astroufo' && this.eAstroPhase === 'phase1') {
        this.startAstroCutscene();
        return;
      }
      if (this.enemyId === 'astroufo' && this.eAstroPhase === 'phase2') {
        this.sfx.explosion(0.32);
        this.spawnBurst(this.ex, this.ey, '#ef4444', 24);
        this.spawnFloatingText(this.ex, this.ey - 60, 'СЛОМАННЫЙ UFO ПОВЕРЖЕН!', '#ef4444', true);
        if (!this.allyActive || this.allyHp <= 0) {
          this.finishBattle('VICTORY');
        }
        return;
      }
      this.finishBattle('VICTORY');
    }
  }

  private damageEnemy(amount: number, kbx: number, kby: number, color: string) {
    this.damageTarget('main', amount, kbx, kby, color);
  }

  private healTvmanFromLaser(amount: number) {
    if (!this.running || this.charId !== 'tvman' || amount <= 0) return;
    this.pHp = Math.min(this.pMaxHp, this.pHp + amount);
    this.pTvmanClawAbsorbTimer = 0.35;
    this.sfx.shield();
    const core = this.getPlayerCorePos();
    this.shockwaves.push({
      x: core.x,
      y: core.y,
      radius: 14,
      maxRadius: 72,
      color: '#4ade80',
      life: 0.22,
      maxLife: 0.22,
    });
    this.spawnBurst(core.x, core.y, '#4ade80', 8);
    this.spawnFloatingText(
      core.x + (Math.random() - 0.5) * 28,
      this.py - this.pRadius - 14,
      `+${amount} ХИЛ`,
      '#4ade80'
    );
  }

  private damagePlayer(amount: number, kbx: number, kby: number, srcX?: number, srcY?: number) {
    if (!this.running) return;
    if (this.pDashTimer > 0) return;
    if (this.charId === 'executioner' && (this.pExecScytheLaserTimer > 0 || this.pExecScytheLaserWindup > 0)) return;

    // Upgrade Titan Camera Man takes 35% less damage in Battle Mode
    let remaining =
      this.charId === 'titan' && this.pTitanBattleMode ? amount * 0.65 : amount;

    if (this.pShield > 0) {
      let shieldBlocks = true;
      if (this.charId === 'titan') {
        const hitAngle =
          srcX !== undefined && srcY !== undefined
            ? Math.atan2(srcY - this.py, srcX - this.px)
            : kbx !== 0 || kby !== 0
              ? Math.atan2(-kby, -kbx)
              : Math.atan2(this.ey - this.py, this.ex - this.px);
        const diff = Math.abs(
          Math.atan2(Math.sin(hitAngle - this.pAngle), Math.cos(hitAngle - this.pAngle))
        );
        shieldBlocks = diff <= Math.PI * 0.56;
      }

      if (shieldBlocks) {
        const absorbed = Math.min(this.pShield, remaining);
        this.pShield -= absorbed;
        remaining -= absorbed;
        this.spawnFloatingText(
          this.px,
          this.py - this.pRadius - 18,
          `-${Math.round(absorbed)} ЩИТ`,
          '#38bdf8'
        );
      } else if (this.pBackHitTextCd <= 0 && remaining >= 8) {
        this.pBackHitTextCd = 0.55;
        this.spawnFloatingText(
          this.px,
          this.py - this.pRadius - 26,
          'В СПИНУ!',
          '#fb7185'
        );
      }
    }

    if (remaining > 0) {
      this.pHp = Math.max(0, this.pHp - remaining);
      this.spawnFloatingText(
        this.px + (Math.random() - 0.5) * 28,
        this.py - this.pRadius - 10,
        `-${Math.round(remaining)}`,
        '#f87171',
        remaining >= 100
      );
    }

    this.pvx += kbx;
    this.pvy += kby;
    this.pHitFlash = 0.14;
    this.screenShake = Math.min(16, this.screenShake + (amount >= 100 ? 12 : 4.5));
    this.sfx.hit();
    this.spawnBurst(this.px, this.py, '#f87171', 10);

    if (this.pHp <= 0) {
      this.finishBattle('DEFEAT');
    }
  }

  private finishBattle(outcome: 'VICTORY' | 'DEFEAT') {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    if (this.isPvpMode && outcome === 'DEFEAT') {
      this.onPvpEvent?.({ kind: 'defeated' });
    }

    this.sfx.explosion(0.36);
    if (outcome === 'VICTORY') {
      this.sfx.victory();
      this.spawnBurst(this.ex, this.ey, '#fbbf24', 34);
    } else {
      this.sfx.defeat();
      this.spawnBurst(this.px, this.py, '#ef4444', 30);
    }

    this.emitHud();
    this.render();
    this.onBattleEnd({
      outcome,
      charId: this.charId,
      enemyId: this.isPvpMode ? undefined : this.enemyId,
      pvpOpponentName: this.isPvpMode ? this.pvpOpponentName : undefined,
      pvpOpponentCharId: this.isPvpMode ? this.pvpOpponentCharId : undefined,
      damageDealt: Math.round(this.damageDealt),
      elapsedSeconds: this.elapsedSeconds,
      remainingHp: Math.round(this.pHp),
    });
  }

  private addParticle(p: Particle) {
    if (this.particles.length >= 110) {
      this.particles.shift();
    }
    this.particles.push(p);
  }

  private spawnBurst(x: number, y: number, color: string, count: number) {
    const capped = Math.min(count, 24);
    for (let i = 0; i < capped; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 80 + Math.random() * 260;
      const life = 0.25 + Math.random() * 0.35;
      this.addParticle({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 3.5 + Math.random() * 5,
        color,
        life,
        maxLife: life,
      });
    }
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string, big = false) {
    this.texts.push({
      x,
      y,
      vy: -56,
      text,
      color,
      life: 0.78,
      maxLife: 0.78,
      big,
    });
  }

  private loop = (now: number) => {
    if (!this.running) return;
    const dt = Math.min(0.05, (now - this.lastTimestamp) / 1000);
    this.lastTimestamp = now;

    this.update(dt);
    this.render();

    if (this.running) {
      this.rafId = requestAnimationFrame(this.loop);
    }
  };

  private update(dt: number) {
    this.time += dt;
    const inCutscene = this.enemyId === 'astroufo' && this.eAstroPhase === 'cutscene';
    if (!inCutscene) {
      this.elapsedSeconds += dt;
    }
    this.screenShake = Math.max(0, this.screenShake - dt * 22);
    this.pHitFlash = Math.max(0, this.pHitFlash - dt);
    this.eHitFlash = Math.max(0, this.eHitFlash - dt);
    this.allyHitFlash = Math.max(0, this.allyHitFlash - dt);
    const playerBeamsActive = this.beams.some((b) => b.fromPlayer);
    const enemyBeamsActive = this.beams.some((b) => !b.fromPlayer);
    const swingRate =
      this.charId === 'executioner' && this.pAttackKind === 'scythe_slash'
        ? 2.65
        : this.charId === 'tvman' && this.pAttackKind === 'tv_sword_slam'
          ? 2.25
          : 3.8;
    this.pSwing = Math.max(0, this.pSwing - dt * swingRate);
    this.pCastAnim = Math.max(0, this.pCastAnim - dt * 3.4);
    if (playerBeamsActive) {
      this.pCastAnim = Math.max(this.pCastAnim, 0.55);
      if (this.pSwing <= 0 && this.pAttackKind === 'none') {
        this.pAttackKind = 'lasers';
      }
    } else if (this.charId === 'tvman' && (this.pTvmanScreenTimer > 0 || this.pTvmanCoreLaserTimer > 0)) {
      this.pCastAnim = Math.max(this.pCastAnim, 0.55);
    } else if (
      this.charId === 'speakerman' &&
      (this.pSpeakerCoreLaserActive || this.pSpeakerSoundBlastTimer > 0 || this.pSpeakerSpinTimer > 0)
    ) {
      this.pCastAnim = Math.max(this.pCastAnim, 0.55);
    } else if (this.pStompTimer > 0) {
      if (this.pSwing <= 0) this.pAttackKind = 'keyboard';
    } else if (this.pSwing <= 0 && this.pCastAnim <= 0) {
      this.pAttackKind = 'none';
    }
    this.eCastAnim = Math.max(0, this.eCastAnim - dt * 3.2);
    this.allyCastAnim = Math.max(0, this.allyCastAnim - dt * 3.2);
    if (enemyBeamsActive) {
      this.eCastAnim = Math.max(this.eCastAnim, 0.55);
    }
    this.eDetainerPunchAnim = Math.max(0, this.eDetainerPunchAnim - dt * 3.8);
    this.eDetainerPunchCd = Math.max(0, this.eDetainerPunchCd - dt);
    this.allyPunchAnim = Math.max(0, this.allyPunchAnim - dt * 3.8);
    this.allyPunchCd = Math.max(0, this.allyPunchCd - dt);
    this.eAstroPunchAnim = Math.max(0, this.eAstroPunchAnim - dt * 3.8);
    this.eAstroBlasterAnim = Math.max(0, this.eAstroBlasterAnim - dt * 2.8);
    this.eVomitSprayTimer = Math.max(0, this.eVomitSprayTimer - dt);
    this.eTeleportAlpha = Math.min(1, this.eTeleportAlpha + dt * 2.5);

    this.pTitanModeSwitchTimer = Math.max(0, this.pTitanModeSwitchTimer - dt);
    this.pTitanHammerThrownTimer = Math.max(0, this.pTitanHammerThrownTimer - dt);
    this.pBackHitTextCd = Math.max(0, this.pBackHitTextCd - dt);
    this.pExecSoundBlastAnim = Math.max(0, this.pExecSoundBlastAnim - dt * 2.6);
    this.pExecSlowMainTimer = Math.max(0, this.pExecSlowMainTimer - dt);
    this.pExecSlowAllyTimer = Math.max(0, this.pExecSlowAllyTimer - dt);
    this.pSpeakerSoundBlastEnemySlowMain = Math.max(0, this.pSpeakerSoundBlastEnemySlowMain - dt);
    this.pSpeakerSoundBlastEnemySlowAlly = Math.max(0, this.pSpeakerSoundBlastEnemySlowAlly - dt);
    this.pTvmanClawAbsorbTimer = Math.max(0, this.pTvmanClawAbsorbTimer - dt);
    this.pTvmanSlamCrackTimer = Math.max(0, this.pTvmanSlamCrackTimer - dt);
    this.pTvmanScreenFreezeMainTimer = Math.max(0, this.pTvmanScreenFreezeMainTimer - dt);
    this.pTvmanScreenFreezeAllyTimer = Math.max(0, this.pTvmanScreenFreezeAllyTimer - dt);
    this.pTvmanScreenSlowMainTimer = Math.max(0, this.pTvmanScreenSlowMainTimer - dt);
    this.pTvmanScreenSlowAllyTimer = Math.max(0, this.pTvmanScreenSlowAllyTimer - dt);

    if (!inCutscene) {
      if (this.pTvmanFireMainTimer > 0 || this.pTvmanFireAllyTimer > 0) {
        if (this.pTvmanFireMainTimer > 0) {
          this.pTvmanFireMainTimer = Math.max(0, this.pTvmanFireMainTimer - dt);
          if (this.eHp > 0 && Math.random() < 0.35) {
            this.addParticle({
              x: this.ex + (Math.random() - 0.5) * this.eRadius * 1.4,
              y: this.ey + (Math.random() - 0.5) * this.eRadius * 1.2,
              vx: (Math.random() - 0.5) * 35,
              vy: -55 - Math.random() * 45,
              size: 5 + Math.random() * 3,
              color: Math.random() > 0.35 ? '#f97316' : '#fde047',
              life: 0.28,
              maxLife: 0.28,
            });
          }
        }
        if (this.pTvmanFireAllyTimer > 0) {
          this.pTvmanFireAllyTimer = Math.max(0, this.pTvmanFireAllyTimer - dt);
          if (this.allyActive && this.allyHp > 0 && Math.random() < 0.35) {
            this.addParticle({
              x: this.allyEx + (Math.random() - 0.5) * this.allyRadius * 1.4,
              y: this.allyEy + (Math.random() - 0.5) * this.allyRadius * 1.2,
              vx: (Math.random() - 0.5) * 35,
              vy: -55 - Math.random() * 45,
              size: 5 + Math.random() * 3,
              color: Math.random() > 0.35 ? '#f97316' : '#fde047',
              life: 0.28,
              maxLife: 0.28,
            });
          }
        }
        this.pTvmanFireTick -= dt;
        if (this.pTvmanFireTick <= 0) {
          this.pTvmanFireTick = 0.2;
          if (this.pTvmanFireMainTimer > 0 && this.eHp > 0) {
            this.damageTarget('main', 2, 0, 0, '#f97316'); // 10/sec burn
          }
          if (this.pTvmanFireAllyTimer > 0 && this.allyActive && this.allyHp > 0) {
            this.damageTarget('ally', 2, 0, 0, '#f97316');
          }
        }
      }

      if (this.charId === 'titan') {
        for (let i = 0; i < this.titanNormalCooldowns.length; i++) {
          this.titanNormalCooldowns[i] = Math.max(0, this.titanNormalCooldowns[i] - dt);
        }
        for (let i = 0; i < this.titanBattleCooldowns.length; i++) {
          this.titanBattleCooldowns[i] = Math.max(0, this.titanBattleCooldowns[i] - dt);
        }
        this.cooldowns = [...(this.pTitanBattleMode ? this.titanBattleCooldowns : this.titanNormalCooldowns)];
      } else {
        for (let i = 0; i < this.cooldowns.length; i++) {
          if (Number.isFinite(this.cooldowns[i])) {
            this.cooldowns[i] = Math.max(0, this.cooldowns[i] - dt);
          }
        }
      }
      this.updatePlayer(dt);
    }

    this.updateBoss(dt);
    this.updateEffects(dt);

    if (this.isPvpMode) {
      const oppLerp = 1 - Math.pow(0.00008, dt);
      this.ex += (this.oppTargetX - this.ex) * oppLerp;
      this.ey += (this.oppTargetY - this.ey) * oppLerp;
      const angDiff = Math.atan2(
        Math.sin(this.oppTargetAngle - this.eAngle),
        Math.cos(this.oppTargetAngle - this.eAngle)
      );
      this.eAngle += angDiff * oppLerp;

      this.pvpSyncTimer += dt;
      if (this.pvpSyncTimer >= 0.04) {
        this.pvpSyncTimer = 0;
        const myOpts = this.getPlayerSpriteOpts();
        this.onPvpSyncState?.({
          x: Math.round(this.px),
          y: Math.round(this.py),
          angle: Number(this.pAngle.toFixed(3)),
          hp: Math.round(this.pHp),
          maxHp: this.pMaxHp,
          shield: Math.round(this.pShield),
          maxShield: this.pMaxShield,
          swing: Number(this.pSwing.toFixed(2)),
          attackKind: this.pAttackKind,
          castAnim: Number(this.pCastAnim.toFixed(2)),
          walkPhase: Number(this.pWalkPhase.toFixed(2)),
          isMoving: myOpts.isMoving,
          isDashing: myOpts.isDashing,
          isFlaming: myOpts.isFlaming,
          soundScreenActive: myOpts.soundScreenActive,
          rtxActive: myOpts.rtxActive,
          scaleMultiplier: myOpts.scaleMultiplier,
          stompProgress: myOpts.stompProgress,
          coreLaserActive: myOpts.coreLaserActive,
          titanBattleMode: myOpts.titanBattleMode,
          titanRushActive: myOpts.titanRushActive,
          titanHammerSpin: myOpts.titanHammerSpin,
          titanHammerThrown: myOpts.titanHammerThrown,
          execScytheThrown: myOpts.execScytheThrown,
          execScytheBroken: myOpts.execScytheBroken,
          execAstroSpeedActive: myOpts.execAstroSpeedActive,
          tvmanScreenMode: myOpts.tvmanScreenMode,
          tvmanSwordLost: myOpts.tvmanSwordLost,
          tvmanScreenActive: myOpts.tvmanScreenActive,
          tvmanCoreLaserActive: myOpts.tvmanCoreLaserActive,
          tvmanSpinActive: myOpts.tvmanSpinActive,
          speakerCoreLaserActive: myOpts.speakerCoreLaserActive,
          speakerJetpackActive: myOpts.speakerJetpackActive,
          speakerSpinActive: myOpts.speakerSpinActive,
          speakerSoundBlastProgress: myOpts.speakerSoundBlastProgress,
          speakerKnifeMissing: myOpts.speakerKnifeMissing,
        });
      }
    }

    if (inCutscene) {
      const focusX = this.allyActive ? (this.ex + this.allyEx) * 0.5 : this.ex;
      const focusY = this.allyActive ? (this.ey + this.allyEy) * 0.5 : this.ey;
      const camLerp = 1 - Math.pow(0.002, dt);
      this.camX += (focusX - this.camX) * camLerp;
      this.camY += (focusY - this.camY) * camLerp;
    } else {
      const nearest = this.getNearestLivingTarget();
      const targetCamX = this.px * 0.82 + nearest.x * 0.18;
      const targetCamY = this.py * 0.82 + nearest.y * 0.18;
      const camLerp = 1 - Math.pow(0.001, dt);
      this.camX += (targetCamX - this.camX) * camLerp;
      this.camY += (targetCamY - this.camY) * camLerp;
    }

    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.05) {
      this.hudSyncTimer = 0;
      this.emitHud();
    }
  }

  private updatePlayer(dt: number) {
    const hero = CHARACTERS[this.charId];
    const nearest = this.getNearestLivingTarget();

    if (this.mouseArena.active) {
      this.pAngle = Math.atan2(this.mouseArena.y - this.py, this.mouseArena.x - this.px);
    } else {
      this.pAngle = Math.atan2(nearest.y - this.py, nearest.x - this.px);
    }

    let mx = this.joystickVec.x;
    let my = this.joystickVec.y;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) my -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) my += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) mx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) mx += 1;

    const mag = Math.hypot(mx, my);
    if (mag > 1) {
      mx /= mag;
      my /= mag;
    }

    let currentSpeed = hero.speed;
    if (this.pPvpSlowTimer > 0) {
      this.pPvpSlowTimer = Math.max(0, this.pPvpSlowTimer - dt);
      currentSpeed *= this.pPvpSlowMult;
      if (this.pPvpSlowTimer <= 0) {
        this.pPvpSlowMult = 1;
      }
    }
    if (this.pTitanRushTimer > 0) {
      this.pTitanRushTimer = Math.max(0, this.pTitanRushTimer - dt);
      currentSpeed *= 1.7;
      if (Math.random() < 0.45) {
        this.afterimages.push({
          kind: 'hero',
          x: this.px,
          y: this.py,
          angle: this.pAngle,
          life: 0.15,
          maxLife: 0.15,
        });
      }
      if (Math.random() < 0.55) {
        this.addParticle({
          x: this.px - Math.cos(this.pAngle) * 18 + (Math.random() - 0.5) * 16,
          y: this.py + (Math.random() - 0.5) * 16,
          vx: -Math.cos(this.pAngle) * 110 + (Math.random() - 0.5) * 40,
          vy: -Math.sin(this.pAngle) * 110 + (Math.random() - 0.5) * 40,
          size: 5.5,
          color: '#38bdf8',
          life: 0.24,
          maxLife: 0.24,
        });
      }
    }
    if (this.pTitanHammerSpinTimer > 0) {
      this.pTitanHammerSpinTimer = Math.max(0, this.pTitanHammerSpinTimer - dt);
      this.pTitanHammerSpinTick -= dt;
      this.pTitanHammerSpinSfxTimer -= dt;
      currentSpeed *= 1.35;
      if (this.pTitanHammerSpinSfxTimer <= 0) {
        this.pTitanHammerSpinSfxTimer = 0.24;
        this.sfx.hammerSpin();
      }
      if (Math.random() < 0.6) {
        const sparkAng = this.time * 17 + (Math.random() - 0.5) * 0.5;
        this.addParticle({
          x: this.px + Math.cos(sparkAng) * (this.pRadius * 1.45),
          y: this.py + Math.sin(sparkAng) * (this.pRadius * 1.15),
          vx: Math.cos(sparkAng + Math.PI / 2) * 140,
          vy: Math.sin(sparkAng + Math.PI / 2) * 140,
          size: 5,
          color: Math.random() > 0.4 ? '#38bdf8' : '#e0f2fe',
          life: 0.22,
          maxLife: 0.22,
        });
      }
      if (this.pTitanHammerSpinTick <= 0) {
        this.pTitanHammerSpinTick = 0.2;
        for (const t of this.getLivingTargets()) {
          const dist = Math.hypot(t.x - this.px, t.y - this.py);
          if (dist <= 165 + t.radius) {
            const ang = Math.atan2(t.y - this.py, t.x - this.px);
            this.damageTarget(t.key, 15, Math.cos(ang) * 90, Math.sin(ang) * 90, '#38bdf8');
          }
        }
      }
    }
    if (this.pRtxTimer > 0) {
      this.pRtxTimer = Math.max(0, this.pRtxTimer - dt);
      currentSpeed *= 2.0;
      this.afterimages.push({
        kind: 'hero',
        x: this.px,
        y: this.py,
        angle: this.pAngle,
        life: 0.16,
        maxLife: 0.16,
      });
      if (Math.random() < 0.45) {
        this.addParticle({
          x: this.px + (Math.random() - 0.5) * 20,
          y: this.py + (Math.random() - 0.5) * 20,
          vx: (Math.random() - 0.5) * 60,
          vy: (Math.random() - 0.5) * 60,
          size: 6,
          color: '#10b981',
          life: 0.25,
          maxLife: 0.25,
        });
      }
    }
    if (this.pCoreLaserSlowTimer > 0) {
      this.pCoreLaserSlowTimer = Math.max(0, this.pCoreLaserSlowTimer - dt);
      currentSpeed *= 0.4;
    }

    // Semi-Titan Executioner timers: Astro Speed (1.5x for 7s), Scythe Laser windup & 10s beam, Spinning Scythe on target
    if (this.pExecAstroSpeedTimer > 0) {
      this.pExecAstroSpeedTimer = Math.max(0, this.pExecAstroSpeedTimer - dt);
      currentSpeed *= 1.5;
      if (Math.random() < 0.45) {
        this.afterimages.push({
          kind: 'hero',
          x: this.px,
          y: this.py,
          angle: this.pAngle,
          life: 0.16,
          maxLife: 0.16,
        });
      }
      if (Math.random() < 0.45) {
        this.addParticle({
          x: this.px + (Math.random() - 0.5) * 20,
          y: this.py + (Math.random() - 0.5) * 20,
          vx: (Math.random() - 0.5) * 65,
          vy: (Math.random() - 0.5) * 65,
          size: 5.5,
          color: '#ef4444',
          life: 0.24,
          maxLife: 0.24,
        });
      }
    }

    if (this.pExecScytheLaserWindup > 0) {
      this.pExecScytheLaserWindup -= dt;
      currentSpeed *= 0.35;
      if (Math.random() < 0.55) {
        const crossPos = getExecutionerCrossWorldPos(this.px, this.py, this.pRadius, this.getPlayerSpriteOpts());
        const ang = Math.random() * Math.PI * 2;
        const distSpark = 34 + Math.random() * 24;
        this.addParticle({
          x: crossPos.x + Math.cos(ang) * distSpark,
          y: crossPos.y + Math.sin(ang) * distSpark,
          vx: -Math.cos(ang) * 95,
          vy: -Math.sin(ang) * 95,
          size: 4.5,
          color: Math.random() > 0.35 ? '#ef4444' : '#fecaca',
          life: 0.25,
          maxLife: 0.25,
        });
      }
      if (this.pExecScytheLaserWindup <= 0) {
        this.pExecScytheLaserWindup = 0;
        this.pExecScytheLaserTimer = 10.0;
        this.pExecSoundBlastAnim = 1.0;
        this.sfx.speakerWave();
        this.sfx.laser(1.4);
        this.screenShake = 20;
        this.spawnFloatingText(this.px, this.py - 68, '🔊 КРИК И ЛАЗЕР КРЕСТА!', '#ef4444', true);
        this.shockwaves.push({
          x: this.px,
          y: this.py,
          radius: 30,
          maxRadius: 520,
          color: '#ef4444',
          life: 0.5,
          maxLife: 0.5,
        });
        this.shockwaves.push({
          x: this.px,
          y: this.py,
          radius: 20,
          maxRadius: 420,
          color: '#ffffff',
          life: 0.42,
          maxLife: 0.42,
        });

        // Push ALL living enemies toward the edge of the map
        this.eDashTimer = 0;
        this.eAstroComboDashTimer = 0;
        for (const t of this.getLivingTargets()) {
          const ang = Math.atan2(t.y - this.py, t.x - this.px);
          const cosA = Math.cos(ang);
          const sinA = Math.sin(ang);
          const pad = t.radius + 32;
          const tx = cosA > 0.01 ? (ARENA_W - pad - t.x) / cosA : cosA < -0.01 ? (pad - t.x) / cosA : Infinity;
          const ty = sinA > 0.01 ? (ARENA_H - pad - t.y) / sinA : sinA < -0.01 ? (pad - t.y) / sinA : Infinity;
          const distToEdge = Math.max(180, Math.min(2000, Math.min(tx, ty)));
          const kbSpeed = distToEdge * 6.2;
          if (t.key === 'ally') {
            this.allyVx += cosA * kbSpeed;
            this.allyVy += sinA * kbSpeed;
          } else {
            this.evx += cosA * kbSpeed;
            this.evy += sinA * kbSpeed;
          }
          this.spawnBurst(t.x, t.y, '#ef4444', 12);
        }

        this.spawnSustainedBeam({
          fromPlayer: true,
          emitterIndex: 0,
          getOrigin: () =>
            getExecutionerCrossWorldPos(this.px, this.py, this.pRadius * this.pScaleMultiplier, this.getPlayerSpriteOpts()),
          angle: this.pAngle,
          length: 1450,
          width: 42,
          color: '#ef4444',
          followOwnerAim: true,
          trackRate: 0,
          duration: 10.0,
          ticks: 50,
          damagePerTick: 40, // 40 dmg every 0.2s = 200 DPS (2x)
          knockbackPerTick: 16,
          uncatchableByDetainer: true,
          slowAmount: 0.6,
        });
      }
    }

    if (this.pExecScytheLaserTimer > 0) {
      this.pExecScytheLaserTimer -= dt;
      currentSpeed *= 0.6;
      if (this.pExecScytheLaserTimer <= 0) {
        this.pExecScytheLaserTimer = 0;
        this.pExecScytheBroken = true;
        this.pExecScytheFlightState = 'held';
        this.cooldowns[1] = Infinity;
        this.cooldowns[2] = Infinity;
        this.cooldowns[0] = Math.min(this.cooldowns[0], 0.15);
        this.sfx.explosion(0.35);
        this.screenShake = Math.min(14, this.screenShake + 7);
        this.spawnBurst(this.px, this.py - 28, '#ef4444', 24);
        this.spawnFloatingText(this.px, this.py - 64, '💔 КОСА СЛОМАНА!', '#f87171', true);
      }
    }

    if (this.pExecScytheFlightState === 'spinning') {
      const targetAlive =
        this.pExecScytheSpinTarget === 'ally'
          ? this.allyActive && this.allyHp > 0
          : this.eHp > 0 && !(this.enemyId === 'astroufo' && this.eAstroPhase === 'cutscene');

      if (!targetAlive || this.pExecScytheSpinTimer <= 0) {
        this.pExecScytheFlightState = 'held';
        this.pExecScytheSpinTimer = 0;
        this.spawnBurst(this.px, this.py, '#ef4444', 10);
      } else {
        this.pExecScytheSpinTimer -= dt;
        this.pExecScytheSpinTick -= dt;
        this.pExecScytheSpinAngle += dt * 24;
        const tx = this.pExecScytheSpinTarget === 'ally' ? this.allyEx : this.ex;
        const ty = this.pExecScytheSpinTarget === 'ally' ? this.allyEy : this.ey;
        this.pExecScytheSpinX = tx;
        this.pExecScytheSpinY = ty;

        if (Math.random() < 0.45) {
          const ang = Math.random() * Math.PI * 2;
          this.addParticle({
            x: tx + Math.cos(ang) * 28,
            y: ty + Math.sin(ang) * 28,
            vx: Math.cos(ang) * 90,
            vy: Math.sin(ang) * 90,
            size: 4.5,
            color: '#ef4444',
            life: 0.22,
            maxLife: 0.22,
          });
        }

        if (this.pExecScytheSpinTick <= 0) {
          this.pExecScytheSpinTick = 0.2;
          this.damageTarget(this.pExecScytheSpinTarget, 6, 0, 0, '#ef4444'); // 6 dmg * 5 ticks/s = 30/s
        }
      }
    }
    if (this.pStompTimer > 0) {
      this.pStompTimer -= dt;
      const elapsed = 1.6 - this.pStompTimer;
      if (elapsed < 0.45) {
        this.pScaleMultiplier = 1 + (elapsed / 0.45) * 4;
      } else if (elapsed < 0.95) {
        this.pScaleMultiplier = 5;
        if (!this.pStompExecuted && elapsed >= 0.6) {
          this.pStompExecuted = true;
          this.sfx.explosion(0.65);
          this.screenShake = 26;
          const stompRadius = 450;
          this.shockwaves.push({
            x: this.px,
            y: this.py,
            radius: 35,
            maxRadius: stompRadius,
            color: '#a855f7',
            life: 0.55,
            maxLife: 0.55,
          });
          this.shockwaves.push({
            x: this.px,
            y: this.py,
            radius: 20,
            maxRadius: stompRadius * 0.72,
            color: '#00f5d4',
            life: 0.45,
            maxLife: 0.45,
          });
          for (let i = 0; i < 35; i++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 120 + Math.random() * 480;
            this.addParticle({
              x: this.px,
              y: this.py + this.pRadius * 1.2,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd,
              size: 6 + Math.random() * 9,
              color: Math.random() > 0.5 ? '#a855f7' : '#00f5d4',
              life: 0.45,
              maxLife: 0.45,
            });
          }
          for (const t of this.getLivingTargets()) {
            const dist = Math.hypot(t.x - this.px, t.y - this.py);
            if (dist <= stompRadius + t.radius) {
              const ang = Math.atan2(t.y - this.py, t.x - this.px);
              this.damageTarget(t.key, 400, Math.cos(ang) * 750, Math.sin(ang) * 750, '#a855f7');
              this.spawnFloatingText(t.x, t.y - 65, '400 💥 MEGA STOMP!', '#c084fc', true);
            }
          }
        }
      } else {
        const shrinkProg = (elapsed - 0.95) / 0.65;
        this.pScaleMultiplier = Math.max(1, 5 - shrinkProg * 4);
      }
      currentSpeed *= 0.15;
    } else {
      this.pScaleMultiplier = 1;
    }

    if (this.pSoundScreenTimer > 0) {
      this.pSoundScreenTimer -= dt;
      this.pSoundScreenTick -= dt;
      currentSpeed = 0;

      if (Math.random() < 0.3) {
        this.shockwaves.push({
          x: this.px,
          y: this.py,
          radius: 20,
          maxRadius: 400,
          color: Math.random() > 0.5 ? '#ffffff' : '#38bdf8',
          life: 0.45,
          maxLife: 0.45,
        });
      }

      if (this.pSoundScreenTick <= 0) {
        this.pSoundScreenTick = 0.5;
        for (const t of this.getLivingTargets()) {
          const dist = Math.hypot(t.x - this.px, t.y - this.py);
          if (dist <= 400 + t.radius) {
            this.damageTarget(t.key, 10, 0, 0, '#ffffff');
            this.sfx.speakerWave();
            this.spawnFloatingText(t.x, t.y - 35, '20/s SOUND', '#ffffff');
          }
        }
      }
    }

    // Upgrade Titan TV Man timers: Spin, Slam, Hand Teleport, TV Screen (red/orange/white), Core Laser
    if (this.pTvmanSpinTimer > 0) {
      this.pTvmanSpinTimer = Math.max(0, this.pTvmanSpinTimer - dt);
      this.pTvmanSpinTick -= dt;
      this.pTvmanSpinSfxTimer -= dt;
      currentSpeed *= 1.35;
      if (this.pTvmanSpinSfxTimer <= 0) {
        this.pTvmanSpinSfxTimer = 0.24;
        this.sfx.hammerSpin();
      }
      if (Math.random() < 0.65) {
        const sparkAng = this.time * 18 + (Math.random() - 0.5) * 0.5;
        this.addParticle({
          x: this.px + Math.cos(sparkAng) * (this.pRadius * 1.45),
          y: this.py + Math.sin(sparkAng) * (this.pRadius * 1.15),
          vx: Math.cos(sparkAng + Math.PI / 2) * 145,
          vy: Math.sin(sparkAng + Math.PI / 2) * 145,
          size: 5,
          color: Math.random() > 0.35 ? '#a855f7' : '#f3e8ff',
          life: 0.22,
          maxLife: 0.22,
        });
      }
      if (this.pTvmanSpinTick <= 0) {
        this.pTvmanSpinTick = 0.2;
        const tickDmg = this.pTvmanSwordLost ? 10 : 20; // 50/sec or 100/sec
        for (const t of this.getLivingTargets()) {
          const dist = Math.hypot(t.x - this.px, t.y - this.py);
          if (dist <= 178 + t.radius) {
            const ang = Math.atan2(t.y - this.py, t.x - this.px);
            this.damageTarget(t.key, tickDmg, Math.cos(ang) * 90, Math.sin(ang) * 90, '#c084fc');
          }
        }
      }
    }

    if (this.pTvmanSlamTimer > 0) {
      this.pTvmanSlamTimer = Math.max(0, this.pTvmanSlamTimer - dt);
      currentSpeed *= 0.45;
      if (!this.pTvmanSlamExecuted && this.pTvmanSlamTimer <= 0.05) {
        this.pTvmanSlamExecuted = true;
        const ix = this.px + Math.cos(this.pTvmanSlamAngle) * 68;
        const iy = this.py + Math.sin(this.pTvmanSlamAngle) * 68;
        this.pTvmanSlamCrackX = ix;
        this.pTvmanSlamCrackY = iy;
        this.pTvmanSlamCrackTimer = 1.05;
        this.sfx.hammerHit();
        this.sfx.explosion(0.38);
        this.screenShake = Math.min(18, this.screenShake + 12);
        this.shockwaves.push({
          x: ix,
          y: iy,
          radius: 22,
          maxRadius: 235,
          color: '#a855f7',
          life: 0.4,
          maxLife: 0.4,
        });
        this.shockwaves.push({
          x: ix,
          y: iy,
          radius: 16,
          maxRadius: 165,
          color: '#f3e8ff',
          life: 0.3,
          maxLife: 0.3,
        });
        this.spawnBurst(ix, iy, '#c084fc', 22);
        for (const t of this.getLivingTargets()) {
          const dImpact = Math.hypot(t.x - ix, t.y - iy);
          const dSelf = Math.hypot(t.x - this.px, t.y - this.py);
          if (dImpact <= 215 + t.radius || dSelf <= 225 + t.radius) {
            const ang = Math.atan2(t.y - this.py, t.x - this.px);
            this.damageTarget(t.key, this.pTvmanSlamDamage, Math.cos(ang) * 520, Math.sin(ang) * 520, '#a855f7');
          }
        }
      }
    }

    if (this.pTvmanPortalTimer > 0) {
      this.pTvmanPortalTimer = Math.max(0, this.pTvmanPortalTimer - dt);
      const elapsed = this.pTvmanPortalMax - this.pTvmanPortalTimer;
      if (!this.pTvmanPortalDealt && elapsed >= 0.16) {
        this.pTvmanPortalDealt = true;
        const targets = this.getLivingTargets();
        const target = targets.find((t) => t.key === this.pTvmanPortalTargetKey) ?? targets[0];
        if (target) {
          const strikeDmg = this.pTvmanSwordLost ? 55 : 100;
          this.sfx.hammerHit();
          this.slashes.push({
            x: target.x - Math.cos(this.pTvmanPortalAngle) * (target.radius * 0.55),
            y: target.y - Math.sin(this.pTvmanPortalAngle) * (target.radius * 0.55),
            angle: this.pTvmanPortalAngle,
            radius: 105,
            color: '#c084fc',
            isSmash: !this.pTvmanSwordLost,
            life: 0.24,
            maxLife: 0.24,
          });
          this.damageTarget(
            target.key,
            strikeDmg,
            Math.cos(this.pTvmanPortalAngle) * 320,
            Math.sin(this.pTvmanPortalAngle) * 320,
            '#c084fc'
          );
          if (!this.pTvmanSwordLost && target.enemyId === 'detainer') {
            this.pTvmanSwordLost = true;
            if (target.key === 'ally') {
              this.allyCastAnim = 1;
              this.allyPunchAnim = 1;
            } else {
              this.eCastAnim = 1;
              this.eDetainerPunchAnim = 1;
            }
            this.sfx.explosion(0.36);
            this.screenShake = Math.min(18, this.screenShake + 10);
            this.spawnBurst(target.x, target.y, '#fb923c', 22);
            this.spawnFloatingText(
              target.x,
              target.y - target.radius - 26,
              '⚔️ ДЕТЕЙНЕР ОТОРВАЛ МЕЧ!',
              '#fb923c',
              true
            );
            this.emitHud();
          }
        }
      }
    }

    if (this.pTvmanScreenTimer > 0) {
      this.pTvmanScreenTimer = Math.max(0, this.pTvmanScreenTimer - dt);
      this.pTvmanScreenTick -= dt;
      const mode = this.pTvmanActiveScreenMode;
      if (mode === 'red') {
        currentSpeed = 0;
      } else if (mode === 'orange') {
        currentSpeed *= 0.3;
      }

      const modeCol = mode === 'red' ? '#ef4444' : mode === 'orange' ? '#f97316' : '#ffffff';
      const screenRange = 520;

      if (Math.random() < 0.32) {
        this.shockwaves.push({
          x: this.px,
          y: this.py,
          radius: 24,
          maxRadius: screenRange,
          color: modeCol,
          life: 0.42,
          maxLife: 0.42,
        });
      }

      if (this.pTvmanScreenTick <= 0) {
        this.pTvmanScreenTick = 0.2;
        const tickDmg = mode === 'red' ? 15 : mode === 'orange' ? 6 : 2; // 75/s, 30/s, 10/s
        for (const t of this.getLivingTargets()) {
          const dist = Math.hypot(t.x - this.px, t.y - this.py);
          if (dist <= screenRange + t.radius) {
            this.damageTarget(t.key, tickDmg, 0, 0, modeCol);
            if (mode === 'red') {
              if (t.key === 'ally') this.pTvmanScreenFreezeAllyTimer = Math.max(this.pTvmanScreenFreezeAllyTimer, 0.32);
              else this.pTvmanScreenFreezeMainTimer = Math.max(this.pTvmanScreenFreezeMainTimer, 0.32);
            } else if (mode === 'orange') {
              if (t.key === 'ally') {
                this.pTvmanScreenSlowAllyTimer = Math.max(this.pTvmanScreenSlowAllyTimer, 0.32);
                this.pTvmanFireAllyTimer = 10.0;
              } else {
                this.pTvmanScreenSlowMainTimer = Math.max(this.pTvmanScreenSlowMainTimer, 0.32);
                this.pTvmanFireMainTimer = 10.0;
              }
            } else {
              // White screen: enemy frozen during screen AND for 3s after screen ends!
              if (t.key === 'ally') this.pTvmanScreenFreezeAllyTimer = Math.max(this.pTvmanScreenFreezeAllyTimer, 3.15);
              else this.pTvmanScreenFreezeMainTimer = Math.max(this.pTvmanScreenFreezeMainTimer, 3.15);
            }
          }
        }
      }
    }

    if (this.pTvmanCoreLaserTimer > 0) {
      this.pTvmanCoreLaserTimer = Math.max(0, this.pTvmanCoreLaserTimer - dt);
      currentSpeed = 0;
    }

    // Upgrade Titan Speaker Man timers: Jetpack, Spin, Core Laser, Sound Blast, Embedded Knife bleed
    if (this.pSpeakerJetpackTimer > 0) {
      this.pSpeakerJetpackTimer = Math.max(0, this.pSpeakerJetpackTimer - dt);
      currentSpeed *= 1.7;
      if (Math.random() < 0.45) {
        this.afterimages.push({
          kind: 'hero',
          x: this.px,
          y: this.py,
          angle: this.pAngle,
          life: 0.15,
          maxLife: 0.15,
        });
      }
      if (Math.random() < 0.55) {
        this.addParticle({
          x: this.px - Math.cos(this.pAngle) * 18 + (Math.random() - 0.5) * 16,
          y: this.py + (Math.random() - 0.5) * 16,
          vx: -Math.cos(this.pAngle) * 120 + (Math.random() - 0.5) * 40,
          vy: -Math.sin(this.pAngle) * 120 + (Math.random() - 0.5) * 40,
          size: 5.5,
          color: Math.random() > 0.35 ? '#ef4444' : '#fb923c',
          life: 0.24,
          maxLife: 0.24,
        });
      }
    }

    if (this.pSpeakerCoreLaserActive) {
      currentSpeed *= 0.5;
      this.pSpeakerCoreLaserSfxTimer -= dt;
      if (this.pSpeakerCoreLaserSfxTimer <= 0) {
        this.pSpeakerCoreLaserSfxTimer = 0.85;
        this.sfx.laser(0.95);
      }
    }

    if (this.pSpeakerSpinTimer > 0) {
      this.pSpeakerSpinTimer = Math.max(0, this.pSpeakerSpinTimer - dt);
      this.pSpeakerSpinTick -= dt;
      currentSpeed *= 1.35;
      if (Math.random() < 0.6) {
        const sparkAng = this.time * 20 + (Math.random() - 0.5) * 0.5;
        this.addParticle({
          x: this.px + Math.cos(sparkAng) * (this.pRadius * 1.45),
          y: this.py + Math.sin(sparkAng) * (this.pRadius * 1.15),
          vx: Math.cos(sparkAng + Math.PI / 2) * 140,
          vy: Math.sin(sparkAng + Math.PI / 2) * 140,
          size: 5,
          color: Math.random() > 0.35 ? '#ef4444' : '#fecaca',
          life: 0.22,
          maxLife: 0.22,
        });
      }
      if (this.pSpeakerSpinTick <= 0) {
        this.pSpeakerSpinTick = 0.28;
        const shots = 8;
        for (let k = 0; k < shots; k++) {
          const shotAng = this.pSpeakerSpinVolleyAngle + (k * Math.PI * 2) / shots;
          this.pushPlayerProjectile({
            fromPlayer: true,
            x: this.px + Math.cos(shotAng) * (this.pRadius * 0.8),
            y: this.py + Math.sin(shotAng) * (this.pRadius * 0.8),
            vx: Math.cos(shotAng) * 690,
            vy: Math.sin(shotAng) * 690,
            radius: 13,
            damage: 25,
            knockback: 130,
            color: '#ef4444',
            coreColor: '#fecaca',
            life: 1.85,
            splashRadius: 45,
            kind: 'orb',
          });
        }
        this.pSpeakerSpinVolleyAngle += 0.39;
        this.sfx.orb();
      }
    }

    if (this.pSpeakerSoundBlastTimer > 0) {
      this.pSpeakerSoundBlastTimer = Math.max(0, this.pSpeakerSoundBlastTimer - dt);
      currentSpeed *= 0.25; // 75% self slow
      if (!this.pSpeakerSoundBlastTriggered && this.pSpeakerSoundBlastTimer <= 2.0) {
        this.pSpeakerSoundBlastTriggered = true;
        this.pSpeakerSoundBlastTick = 0;
        this.sfx.utsmSoundWave();
        this.screenShake = Math.min(18, this.screenShake + 12);
        this.shockwaves.push({
          x: this.px,
          y: this.py,
          radius: 26,
          maxRadius: 460,
          color: '#ef4444',
          life: 0.48,
          maxLife: 0.48,
        });
        this.shockwaves.push({
          x: this.px,
          y: this.py,
          radius: 18,
          maxRadius: 340,
          color: '#fecaca',
          life: 0.36,
          maxLife: 0.36,
        });
        this.spawnFloatingText(this.px, this.py - 64, '🔊 ЗВУКОВОЙ ВЗРЫВ!', '#ef4444', true);
        if (this.isPvpMode) {
          this.onPvpEvent?.({
            kind: 'visual_shockwave',
            sfx: 'utsmSoundWave',
            x: this.px,
            y: this.py,
            radius: 26,
            maxRadius: 460,
            color: '#ef4444',
            life: 0.48,
          });
        }
      }
      if (this.pSpeakerSoundBlastTriggered) {
        this.pSpeakerSoundBlastTick -= dt;
        if (Math.random() < 0.32) {
          this.shockwaves.push({
            x: this.px,
            y: this.py,
            radius: 22,
            maxRadius: 460,
            color: Math.random() > 0.4 ? '#ef4444' : '#fecaca',
            life: 0.38,
            maxLife: 0.38,
          });
        }
        if (this.pSpeakerSoundBlastTick <= 0) {
          this.pSpeakerSoundBlastTick = 0.2;
          for (const t of this.getLivingTargets()) {
            const dist = Math.hypot(t.x - this.px, t.y - this.py);
            if (dist <= 460 + t.radius) {
              this.damageTarget(t.key, 10, 0, 0, '#ef4444');
              if (t.key === 'ally') {
                this.pSpeakerSoundBlastEnemySlowAlly = Math.max(this.pSpeakerSoundBlastEnemySlowAlly, 0.32);
              } else {
                this.pSpeakerSoundBlastEnemySlowMain = Math.max(this.pSpeakerSoundBlastEnemySlowMain, 0.32);
                if (this.isPvpMode) {
                  this.onPvpEvent?.({
                    kind: 'pvp_slow',
                    factor: 0.25,
                    duration: 0.32,
                  });
                }
              }
            }
          }
        }
      }
    }

    if (this.pSpeakerKnifeTimer > 0 && this.pSpeakerKnifeTargetKey) {
      const targetAlive =
        this.pSpeakerKnifeTargetKey === 'ally'
          ? this.allyActive && this.allyHp > 0
          : this.eHp > 0 && !(this.enemyId === 'astroufo' && this.eAstroPhase === 'cutscene');
      if (!targetAlive) {
        this.pSpeakerKnifeTimer = 0;
        this.pSpeakerKnifeTargetKey = null;
      } else {
        this.pSpeakerKnifeTimer = Math.max(0, this.pSpeakerKnifeTimer - dt);
        this.pSpeakerKnifeTick -= dt;
        const tx = this.pSpeakerKnifeTargetKey === 'ally' ? this.allyEx : this.ex;
        const ty = this.pSpeakerKnifeTargetKey === 'ally' ? this.allyEy : this.ey;
        if (Math.random() < 0.38) {
          this.addParticle({
            x: tx + (Math.random() - 0.5) * 20,
            y: ty + (Math.random() - 0.5) * 20,
            vx: (Math.random() - 0.5) * 55,
            vy: 30 + Math.random() * 55,
            size: 4.5,
            color: '#dc2626',
            life: 0.26,
            maxLife: 0.26,
          });
        }
        if (this.pSpeakerKnifeTick <= 0) {
          this.pSpeakerKnifeTick = 0.2;
          this.damageTarget(this.pSpeakerKnifeTargetKey, 3, 0, 0, '#dc2626'); // 3 / 0.2s = 15 DPS
        }
        if (this.pSpeakerKnifeTimer <= 0) {
          this.pSpeakerKnifeTargetKey = null;
        }
      }
    }

    if (this.pDashTimer > 0) {
      this.pDashTimer -= dt;
      this.px += this.pDashVx * dt;
      this.py += this.pDashVy * dt;
      this.afterimages.push({
        kind: 'hero',
        x: this.px,
        y: this.py,
        angle: this.pAngle,
        life: 0.18,
        maxLife: 0.18,
      });
      if (Math.random() < 0.75) {
        this.addParticle({
          x: this.px,
          y: this.py,
          vx: (Math.random() - 0.5) * 50,
          vy: (Math.random() - 0.5) * 50,
          size: 7,
          color: hero.accentHex,
          life: 0.24,
          maxLife: 0.24,
        });
      }
    } else {
      if (this.pExecSlashLungeTimer > 0) {
        this.pExecSlashLungeTimer = Math.max(0, this.pExecSlashLungeTimer - dt);
        this.px += this.pExecSlashLungeVx * dt;
        this.py += this.pExecSlashLungeVy * dt;
      }
      this.px += (mx * currentSpeed + this.pvx) * dt;
      this.py += (my * currentSpeed + this.pvy) * dt;
      if (mag > 0.1) {
        if (this.charId === 'executioner') {
          const prevStep = Math.floor(this.pWalkPhase / Math.PI);
          const strideRate = this.pExecAstroSpeedTimer > 0 ? 18.5 : 14.5;
          this.pWalkPhase += dt * strideRate * Math.min(1, mag);
          const nextStep = Math.floor(this.pWalkPhase / Math.PI);
          if (prevStep !== nextStep) {
            this.shockwaves.push({
              x: this.px,
              y: this.py + this.pRadius * 0.96,
              radius: 10,
              maxRadius: this.pExecAstroSpeedTimer > 0 ? 58 : 44,
              color: this.pExecAstroSpeedTimer > 0 ? 'rgba(239, 68, 68, 0.72)' : 'rgba(220, 38, 38, 0.45)',
              life: 0.22,
              maxLife: 0.22,
            });
            for (let s = 0; s < (this.pExecAstroSpeedTimer > 0 ? 6 : 4); s++) {
              this.addParticle({
                x: this.px + (Math.random() - 0.5) * 24,
                y: this.py + this.pRadius * 0.98,
                vx: -mx * (60 + Math.random() * 55) + (Math.random() - 0.5) * 45,
                vy: -my * (60 + Math.random() * 55) - 18 - Math.random() * 20,
                size: 4 + Math.random() * 2.5,
                color: Math.random() > 0.45 ? '#ef4444' : 'rgba(148, 163, 184, 0.65)',
                life: 0.28,
                maxLife: 0.28,
              });
            }
          }
        } else {
          this.pWalkPhase += dt * 13 * Math.min(1, mag);
          this.pFootstepTimer -= dt;
          if (this.pFootstepTimer <= 0) {
            this.pFootstepTimer = 0.22;
            this.addParticle({
              x: this.px + (Math.random() - 0.5) * 18,
              y: this.py + this.pRadius * 0.95,
              vx: -mx * 35 + (Math.random() - 0.5) * 20,
              vy: -my * 35 - 10,
              size: 4.5,
              color: 'rgba(148, 163, 184, 0.45)',
              life: 0.28,
              maxLife: 0.28,
            });
          }
        }
      }
    }

    const damp = Math.pow(0.002, dt);
    this.pvx *= damp;
    this.pvy *= damp;

    if (this.pFlameTimer > 0) {
      this.pFlameTimer -= dt;
      this.pFlameTick -= dt;
      const flameAngle = this.pAngle;
      const core = this.getPlayerCorePos();
      for (let i = 0; i < 5; i++) {
        const spread = (Math.random() - 0.5) * 0.46;
        const spd = 360 + Math.random() * 190;
        this.addParticle({
          x: core.x + (Math.random() - 0.5) * 5,
          y: core.y + (Math.random() - 0.5) * 5,
          vx: Math.cos(flameAngle + spread) * spd,
          vy: Math.sin(flameAngle + spread) * spd,
          size: 8 + Math.random() * 6,
          color: Math.random() > 0.35 ? this.pFlameColor : '#e0f2fe',
          life: 0.38,
          maxLife: 0.38,
        });
      }
      if (this.pFlameTick <= 0) {
        this.pFlameTick = 0.16;
        for (const t of this.getLivingTargets()) {
          const dx = t.x - core.x;
          const dy = t.y - core.y;
          const dist = Math.hypot(dx, dy);
          if (dist <= 275 + t.radius) {
            const ang = Math.atan2(dy, dx);
            const diff = Math.abs(Math.atan2(Math.sin(ang - flameAngle), Math.cos(ang - flameAngle)));
            if (diff <= 0.62) {
              this.damageTarget(t.key, this.pFlameDmg, Math.cos(ang) * 55, Math.sin(ang) * 55, this.pFlameColor);
            }
          }
        }
      }
    }

    const pad = this.pRadius + 24;
    this.px = Math.max(pad, Math.min(ARENA_W - pad, this.px));
    this.py = Math.max(pad, Math.min(ARENA_H - pad, this.py));
  }

  private updateBoss(dt: number) {
    if (this.isPvpMode) return;
    if (this.pSoundScreenTimer > 0) {
      const distToPlayer = Math.hypot(this.px - this.ex, this.py - this.ey);
      if (distToPlayer <= 400 + this.eRadius) {
        if (Math.random() < 0.35) {
          this.addParticle({
            x: this.ex + (Math.random() - 0.5) * this.eRadius * 1.5,
            y: this.ey + (Math.random() - 0.5) * this.eRadius * 1.5,
            vx: (Math.random() - 0.5) * 40,
            vy: (Math.random() - 0.5) * 40,
            size: 5,
            color: '#ffffff',
            life: 0.2,
            maxLife: 0.2,
          });
        }
        dt = 0;
      }
    }

    if (this.pTvmanCoreLaserTimer > 0 || this.pTvmanScreenFreezeMainTimer > 0) {
      if (Math.random() < 0.35) {
        this.addParticle({
          x: this.ex + (Math.random() - 0.5) * this.eRadius * 1.5,
          y: this.ey + (Math.random() - 0.5) * this.eRadius * 1.5,
          vx: (Math.random() - 0.5) * 35,
          vy: (Math.random() - 0.5) * 35,
          size: 5,
          color: this.pTvmanCoreLaserTimer > 0 ? '#a855f7' : this.pTvmanActiveScreenMode === 'red' ? '#ef4444' : '#ffffff',
          life: 0.2,
          maxLife: 0.2,
        });
      }
      dt = 0;
    }

    let bossSlowMult = this.pExecSlowMainTimer > 0 ? 0.4 : 1;
    if (this.pTvmanScreenSlowMainTimer > 0) {
      bossSlowMult = Math.min(bossSlowMult, 0.3);
    } else if (this.pTvmanFireMainTimer > 0) {
      bossSlowMult = Math.min(bossSlowMult, 0.9);
    }
    if (this.pSpeakerSoundBlastEnemySlowMain > 0) {
      bossSlowMult = Math.min(bossSlowMult, 0.25);
    }
    const boss = ENEMIES[this.enemyId];
    const bossMoveSpeed = boss.speed * bossSlowMult;
    const dx = this.px - this.ex;
    const dy = this.py - this.ey;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const angleToPlayer = Math.atan2(dy, dx);

    if (this.pExecSlowMainTimer > 0 && Math.random() < 0.28) {
      this.addParticle({
        x: this.ex + (Math.random() - 0.5) * this.eRadius * 1.4,
        y: this.ey + (Math.random() - 0.5) * this.eRadius * 1.2,
        vx: 0,
        vy: -24,
        size: 4,
        color: '#ef4444',
        life: 0.25,
        maxLife: 0.25,
      });
    }

    if (this.enemyId === 'gman4') {
      if (this.eDashTimer > 0) {
        this.eDashTimer -= dt;
        this.ex += this.eDashVx * bossSlowMult * dt;
        this.ey += this.eDashVy * bossSlowMult * dt;
        this.afterimages.push({
          kind: 'enemy',
          x: this.ex,
          y: this.ey,
          angle: this.eAngle,
          life: 0.18,
          maxLife: 0.18,
        });
        if (dist < this.pRadius + this.eRadius + 10) {
          this.damagePlayer(38, Math.cos(angleToPlayer) * 480, Math.sin(angleToPlayer) * 480);
          this.eDashTimer = 0;
        }
      } else if (this.eChargeWindup > 0) {
        this.eChargeWindup -= dt;
        if (this.eChargeWindup <= 0) {
          this.sfx.dash();
          this.eDashTimer = 0.44;
          this.eDashVx = Math.cos(this.eAngle) * 740;
          this.eDashVy = Math.sin(this.eAngle) * 740;
        }
      } else {
        this.eAngle = angleToPlayer;
        const moveScale = dist > 250 ? 1 : 0.35;
        this.ex += (Math.cos(angleToPlayer) * bossMoveSpeed * moveScale + this.evx) * dt;
        this.ey += (Math.sin(angleToPlayer) * bossMoveSpeed * moveScale + this.evy) * dt;

        this.eLaserCd -= dt;
        if (this.eLaserCd <= 0) {
          this.eLaserCd = 2.8;
          const lockAngle = angleToPlayer;
          const focusDist = Math.max(340, dist);
          const focusX = this.ex + Math.cos(lockAngle) * focusDist;
          const focusY = this.ey + Math.sin(lockAngle) * focusDist;
          const emitterCount = 7;

          for (let idx = 0; idx < emitterCount; idx++) {
            const emInit = getGman4EmitterWorldPositions(this.ex, this.ey, this.eRadius, this.getEnemySpriteOpts())[idx];
            const aimFromPod = Math.atan2(focusY - emInit.y, focusX - emInit.x);
            this.telegraphs.push({
              x1: emInit.x,
              y1: emInit.y,
              x2: emInit.x + Math.cos(aimFromPod) * 1050,
              y2: emInit.y + Math.sin(aimFromPod) * 1050,
              color: emInit.isCore ? '#fde047' : '#facc15',
              life: 0.48,
              maxLife: 0.48,
              getEndpoints: () => {
                const em = getGman4EmitterWorldPositions(this.ex, this.ey, this.eRadius, this.getEnemySpriteOpts())[idx];
                const curFocusX = this.ex + Math.cos(lockAngle) * focusDist;
                const curFocusY = this.ey + Math.sin(lockAngle) * focusDist;
                const a = Math.atan2(curFocusY - em.y, curFocusX - em.x);
                return {
                  x1: em.x,
                  y1: em.y,
                  x2: em.x + Math.cos(a) * 1050,
                  y2: em.y + Math.sin(a) * 1050,
                };
              },
              onFire: () => {
                this.eCastAnim = 1;
                if (idx === 0) {
                  this.sfx.laser(1.06);
                }
                const emFire = getGman4EmitterWorldPositions(this.ex, this.ey, this.eRadius, this.getEnemySpriteOpts())[idx];
                const fireAngle = Math.atan2(focusY - emFire.y, focusX - emFire.x);
                // 7 длительных ДПС-лазеров G-T 4.0: 6 пушек * 5.0 + ядро * 6.0 = ровно 36 суммарного урона
                this.spawnSustainedBeam({
                  fromPlayer: false,
                  emitterIndex: idx,
                  getOrigin: () =>
                    getGman4EmitterWorldPositions(this.ex, this.ey, this.eRadius, this.getEnemySpriteOpts())[idx],
                  angle: fireAngle,
                  length: 1080,
                  width: emFire.isCore ? 14 : 9.5,
                  color: emFire.isCore ? '#fde047' : '#facc15',
                  followOwnerAim: false,
                  trackRate: 0.9,
                  duration: 1.04,
                  ticks: 8,
                  damagePerTick: emFire.isCore ? 0.75 : 0.625,
                  knockbackPerTick: emFire.isCore ? 9 : 6,
                });
              },
            });
          }
        }

        this.eVolleyCd -= dt;
        if (this.eVolleyCd <= 0) {
          this.eVolleyCd = 2.1;
          this.eCastAnim = 1;
          this.sfx.orb();
          for (const spread of [-0.2, 0, 0.2]) {
            const a = angleToPlayer + spread;
            this.projectiles.push({
              fromPlayer: false,
              x: this.ex + Math.cos(a) * 40,
              y: this.ey + Math.sin(a) * 40,
              vx: Math.cos(a) * 510,
              vy: Math.sin(a) * 510,
              radius: 13,
              damage: 16,
              knockback: 140,
              color: '#fbbf24',
              coreColor: '#fef9c3',
              life: 2.6,
              kind: 'bolt',
            });
          }
        }

        this.eDashCd -= dt;
        if (this.eDashCd <= 0 && dist < 560) {
          this.eDashCd = 4.5;
          this.eChargeWindup = 0.62;
        }
      }
    } else if (this.enemyId === 'scientist') {
      this.eAngle = angleToPlayer;
      const desired = 310;
      const dir = dist > desired ? 1 : -0.45;
      this.ex += (Math.cos(angleToPlayer) * bossMoveSpeed * dir + this.evx) * dt;
      this.ey += (Math.sin(angleToPlayer) * bossMoveSpeed * dir + this.evy) * dt;

      this.eTeleportCd -= dt;
      if (this.eTeleportCd <= 0) {
        this.eTeleportCd = 6.2;
        this.sfx.teleport();
        this.spawnBurst(this.ex, this.ey, '#94a3b8', 26);
        const targetAng = Math.random() * Math.PI * 2;
        this.ex = Math.max(120, Math.min(ARENA_W - 120, this.px + Math.cos(targetAng) * 380));
        this.ey = Math.max(120, Math.min(ARENA_H - 120, this.py + Math.sin(targetAng) * 290));
        this.eTeleportAlpha = 0.2;
        this.spawnBurst(this.ex, this.ey, '#a3e635', 22);
      }

      // Acid from green acid claw
      this.eAcidCd -= dt;
      if (this.eAcidCd <= 0) {
        this.eAcidCd = 2.0;
        this.eCastAnim = 0.8;
        this.sfx.acid();
        const { acid } = getScientistEmitterWorldPositions(this.ex, this.ey, this.eRadius, this.getEnemySpriteOpts());
        const aimAcid = Math.atan2(this.py - acid.y, this.px - acid.x);
        for (const sp of [-0.14, 0.14]) {
          const a = aimAcid + sp;
          this.projectiles.push({
            fromPlayer: false,
            x: acid.x,
            y: acid.y,
            vx: Math.cos(a) * 460,
            vy: Math.sin(a) * 460,
            radius: 14,
            damage: 20,
            knockback: 90,
            color: '#84cc16',
            coreColor: '#ecfccb',
            life: 2.2,
            splashRadius: 65,
            kind: 'acid',
          });
        }
      }

      // Yellow laser from exact laser cannon
      this.eLaserCd -= dt;
      if (this.eLaserCd <= 0) {
        this.eLaserCd = 2.7;
        const { laser } = getScientistEmitterWorldPositions(this.ex, this.ey, this.eRadius, this.getEnemySpriteOpts());
        const aimLaser = Math.atan2(this.py - laser.y, this.px - laser.x);
        this.telegraphs.push({
          x1: laser.x,
          y1: laser.y,
          x2: laser.x + Math.cos(aimLaser) * 1020,
          y2: laser.y + Math.sin(aimLaser) * 1020,
          color: '#facc15',
          life: 0.45,
          maxLife: 0.45,
          getEndpoints: () => {
            const pos = getScientistEmitterWorldPositions(this.ex, this.ey, this.eRadius, this.getEnemySpriteOpts()).laser;
            return {
              x1: pos.x,
              y1: pos.y,
              x2: pos.x + Math.cos(aimLaser) * 1020,
              y2: pos.y + Math.sin(aimLaser) * 1020,
            };
          },
          onFire: () => {
            this.eCastAnim = 1;
            this.sfx.laser(1.22);
            const firePos = getScientistEmitterWorldPositions(this.ex, this.ey, this.eRadius, this.getEnemySpriteOpts()).laser;
            const fireAngle = Math.atan2(this.py - firePos.y, this.px - firePos.x);
            // Длительный ДПС-лазер из жёлтой пушки: 8 тиков по 3.25 = ровно 26 урона
            this.spawnSustainedBeam({
              fromPlayer: false,
              emitterIndex: 0,
              getOrigin: () =>
                getScientistEmitterWorldPositions(this.ex, this.ey, this.eRadius, this.getEnemySpriteOpts()).laser,
              angle: fireAngle,
              length: 1050,
              width: 17,
              color: '#facc15',
              followOwnerAim: false,
              trackRate: 0.95,
              duration: 1.2,
              ticks: 8,
              damagePerTick: 3.25,
              knockbackPerTick: 22.5,
            });
          },
        });
      }

      // Speaker knockback
      this.eSpeakerCd -= dt;
      if (this.eSpeakerCd <= 0 && dist < 260) {
        this.eSpeakerCd = 3.6;
        this.eCastAnim = 1;
        this.sfx.speakerWave();
        this.shockwaves.push({
          x: this.ex,
          y: this.ey,
          radius: 35,
          maxRadius: 270,
          color: '#38bdf8',
          life: 0.42,
          maxLife: 0.42,
        });
        this.damagePlayer(20, Math.cos(angleToPlayer) * 680, Math.sin(angleToPlayer) * 680);
      }

      // Saw blades up close
      this.eSawCd -= dt;
      if (this.eSawCd <= 0 && dist < this.pRadius + this.eRadius + 24) {
        this.eSawCd = 0.55;
        this.damagePlayer(18, Math.cos(angleToPlayer) * 200, Math.sin(angleToPlayer) * 200);
      }
    } else if (this.enemyId === 'skull') {
      // Skibidi Scull
      this.eVomitCd -= dt;
      if (this.eVomitWindup > 0) {
        this.eVomitWindup -= dt;
        this.eAngle = angleToPlayer;
        if (this.eVomitWindup <= 0) {
          this.sfx.acid();
          this.eVomitCd = 3.4;
          this.eVomitSprayTimer = 0.26;
          for (let i = 0; i < 24; i++) {
            const sp = (Math.random() - 0.5) * 1.05;
            const spd = 290 + Math.random() * 230;
            this.addParticle({
              x: this.ex + Math.cos(this.eAngle) * 16,
              y: this.ey - this.eRadius * 0.65 + Math.sin(this.eAngle) * 16,
              vx: Math.cos(this.eAngle + sp) * spd,
              vy: Math.sin(this.eAngle + sp) * spd,
              size: 8 + Math.random() * 6,
              color: Math.random() > 0.3 ? '#a3e635' : '#d9f99d',
              life: 0.42,
              maxLife: 0.42,
            });
          }
          if (dist <= 205 + this.pRadius) {
            const diff = Math.abs(
              Math.atan2(Math.sin(angleToPlayer - this.eAngle), Math.cos(angleToPlayer - this.eAngle))
            );
            if (diff <= 0.62) {
              this.damagePlayer(150, Math.cos(this.eAngle) * 420, Math.sin(this.eAngle) * 420);
            }
          }
        }
      } else {
        if (this.eVomitCd <= 0 && dist < 185) {
          this.eVomitWindup = 0.78;
          this.eAngle = angleToPlayer;
          this.spawnFloatingText(this.ex, this.ey - 64, 'КИСЛОТА!', '#bef264', true);
        } else {
          const diff = Math.atan2(
            Math.sin(angleToPlayer - this.eRamAngle),
            Math.cos(angleToPlayer - this.eRamAngle)
          );
          this.eRamAngle += diff * Math.min(1, dt * 2.3);
          this.eAngle = this.eRamAngle;
          this.ex += (Math.cos(this.eRamAngle) * this.eRamSpeed * bossSlowMult + this.evx) * dt;
          this.ey += (Math.sin(this.eRamAngle) * this.eRamSpeed * bossSlowMult + this.evy) * dt;

          const pad = this.eRadius + 24;
          if (this.ex <= pad || this.ex >= ARENA_W - pad) {
            this.eRamAngle = Math.PI - this.eRamAngle;
          }
          if (this.ey <= pad || this.ey >= ARENA_H - pad) {
            this.eRamAngle = -this.eRamAngle;
          }

          if (dist < this.pRadius + this.eRadius + 6 && this.eSawCd <= 0) {
            this.eSawCd = 0.7;
            this.damagePlayer(28, Math.cos(this.eRamAngle) * 400, Math.sin(this.eRamAngle) * 400);
          }
        }
      }
      this.eSawCd = Math.max(0, this.eSawCd - dt);
    } else if (this.enemyId === 'detainer') {
      // Astro Deteiner: ultra-fast pursuer, 40-dmg melee claw (1.5s CD), 5s 30-DPS laser (10s CD), catches 3 orbs & heals on lasers
      this.eAngle = angleToPlayer;
      this.eDetainerLaserCd -= dt;

      if (this.eDetainerLaserWindup > 0) {
        this.eDetainerLaserWindup -= dt;
        const speedScale = 0.5;
        this.ex += (Math.cos(angleToPlayer) * bossMoveSpeed * speedScale + this.evx) * dt;
        this.ey += (Math.sin(angleToPlayer) * bossMoveSpeed * speedScale + this.evy) * dt;
        if (this.eDetainerLaserWindup <= 0) {
          this.eDetainerLaserTimer = 5.0;
          this.eDetainerLaserTick = 0;
          this.eDetainerLaserCd = 10.0;
          this.eCastAnim = 1;
          this.sfx.laser(5.0);
        }
      } else if (this.eDetainerLaserTimer > 0) {
        this.eDetainerLaserTimer -= dt;
        this.eDetainerLaserTick -= dt;

        // Smoothly track player during the 5s laser sweep
        const angDiff = Math.atan2(
          Math.sin(angleToPlayer - this.eDetainerLaserAngle),
          Math.cos(angleToPlayer - this.eDetainerLaserAngle)
        );
        this.eDetainerLaserAngle += Math.sign(angDiff) * Math.min(Math.abs(angDiff), dt * 1.3);

        const speedScale = 0.48;
        this.ex += (Math.cos(angleToPlayer) * bossMoveSpeed * speedScale + this.evx) * dt;
        this.ey += (Math.sin(angleToPlayer) * bossMoveSpeed * speedScale + this.evy) * dt;

        if (this.eDetainerLaserTick <= 0) {
          this.eDetainerLaserTick = 0.2; // 6 dmg * 5 ticks/sec = exact 30 DPS
          const lx1 = this.ex + Math.cos(this.eDetainerLaserAngle) * 24;
          const ly1 = this.ey + Math.sin(this.eDetainerLaserAngle) * 24;
          const lx2 = this.ex + Math.cos(this.eDetainerLaserAngle) * 1050;
          const ly2 = this.ey + Math.sin(this.eDetainerLaserAngle) * 1050;
          if (this.segmentCircleHit(lx1, ly1, lx2, ly2, this.px, this.py, this.pRadius + 10)) {
            if (this.charId === 'tvman') {
              this.healTvmanFromLaser(5);
            } else {
              this.damagePlayer(6, 0, 0);
            }
          }
        }
      } else {
        const moveScale = dist > this.pRadius + this.eRadius + 16 ? 1 : 0.25;
        this.ex += (Math.cos(angleToPlayer) * bossMoveSpeed * moveScale + this.evx) * dt;
        this.ey += (Math.sin(angleToPlayer) * bossMoveSpeed * moveScale + this.evy) * dt;

        this.eDetainerTrailTimer -= dt;
        if (moveScale > 0.5 && this.eDetainerTrailTimer <= 0) {
          this.eDetainerTrailTimer = 0.11;
          this.afterimages.push({
            kind: 'enemy',
            x: this.ex,
            y: this.ey,
            angle: this.eAngle,
            life: 0.14,
            maxLife: 0.14,
          });
        }

        if (this.eDetainerLaserCd <= 0) {
          this.eDetainerLaserWindup = 0.55;
          this.eDetainerLaserAngle = angleToPlayer;
          this.spawnFloatingText(this.ex, this.ey - this.eRadius - 18, 'АСТРО ЛАЗЕР!', '#facc15', true);
        }
      }

      // Close-range 40-dmg claw strike (max once per 1.5s)
      if (this.eDetainerPunchCd <= 0 && dist <= this.pRadius + this.eRadius + 52) {
        this.eDetainerPunchCd = 1.5;
        this.eDetainerPunchAnim = 1.0;
        this.sfx.punch();
        this.slashes.push({
          x: this.ex + Math.cos(angleToPlayer) * 40,
          y: this.ey + Math.sin(angleToPlayer) * 40,
          angle: angleToPlayer,
          radius: 96,
          color: '#fb923c',
          isSmash: false,
          life: 0.2,
          maxLife: 0.2,
        });
        this.damagePlayer(40, Math.cos(angleToPlayer) * 440, Math.sin(angleToPlayer) * 440);
      }

      // Caught orbs: if no new orb received for 2 seconds, throw all held orbs back!
      if (this.eHeldOrbs.length > 0) {
        this.eOrbHoldTimer -= dt;
        if (this.eOrbHoldTimer <= 0) {
          this.eCastAnim = 1;
          this.sfx.orb();
          const count = this.eHeldOrbs.length;
          const claws = getDetainerClawWorldPositions(this.ex, this.ey, this.eRadius, this.getEnemySpriteOpts());
          for (let i = 0; i < count; i++) {
            const held = this.eHeldOrbs[i];
            const spread = (i - (count - 1) / 2) * 0.16;
            const throwAngle = angleToPlayer + spread;
            const origin = claws[held.slot] ?? claws[0];
            this.projectiles.push({
              fromPlayer: false,
              x: origin.x,
              y: origin.y,
              vx: Math.cos(throwAngle) * 640,
              vy: Math.sin(throwAngle) * 640,
              radius: Math.max(13, held.radius),
              damage: held.damage,
              knockback: 180,
              color: '#fb923c',
              coreColor: '#fef08a',
              life: 2.5,
              kind: 'orb',
            });
          }
          this.spawnFloatingText(this.ex, this.ey - this.eRadius - 18, 'ВОЗВРАТ ОРБОВ!', '#fb923c', true);
          this.eHeldOrbs = [];
        }
      }
    } else if (this.enemyId === 'astroufo') {
      if (this.eAstroPhase === 'cutscene') {
        this.eAstroCutsceneTimer += dt;
        const t = this.eAstroCutsceneTimer;

        if (t < 1.2) {
          // Fallen broken Astro UFO collapses to the ground
          this.eAstroFallProgress = Math.min(1, t / 0.9);
          if (Math.random() < 0.35) {
            this.addParticle({
              x: this.ex + (Math.random() - 0.5) * 38,
              y: this.ey + (Math.random() - 0.5) * 24,
              vx: (Math.random() - 0.5) * 70,
              vy: -30 - Math.random() * 50,
              size: 4.5,
              color: Math.random() > 0.4 ? '#ef4444' : '#94a3b8',
              life: 0.3,
              maxLife: 0.3,
            });
          }
        } else if (t < 3.0) {
          this.eAstroFallProgress = 1;
          if (!this.allyActive) {
            this.allyActive = true;
            this.sfx.teleport();
            this.spawnBurst(this.allyEx, this.allyEy, '#fb923c', 22);
          }
          const destX = Math.max(110, Math.min(ARENA_W - 110, this.ex + (this.ex > ARENA_W / 2 ? -96 : 96)));
          const destY = this.ey + 6;
          const lerpU = Math.min(1, (t - 1.2) / 1.5);
          this.allyEx += (destX - this.allyEx) * Math.min(1, dt * 4.5);
          this.allyEy += (destY - this.allyEy) * Math.min(1, dt * 4.5);
          this.allyAngle = Math.atan2(this.ey - this.allyEy, this.ex - this.allyEx);
          if (lerpU < 0.85 && Math.random() < 0.5) {
            this.afterimages.push({
              kind: 'ally',
              x: this.allyEx,
              y: this.allyEy,
              angle: this.allyAngle,
              life: 0.16,
              maxLife: 0.16,
            });
          }
        } else if (t < 4.7) {
          // Astro Deteiner reaches out claw & helps Broken Astro UFO stand back up!
          const liftU = Math.min(1, (t - 3.0) / 1.45);
          this.eAstroFallProgress = Math.max(0, 1 - liftU);
          this.allyAngle = Math.atan2(this.ey - this.allyEy, this.ex - this.allyEx);
          this.allyPunchAnim = 0.55;
          this.allyCastAnim = 0.7;
          if (Math.random() < 0.45) {
            this.addParticle({
              x: this.ex + (Math.random() - 0.5) * 32,
              y: this.ey + (Math.random() - 0.5) * 32,
              vx: (Math.random() - 0.5) * 40,
              vy: -55 - Math.random() * 45,
              size: 4.5,
              color: Math.random() > 0.5 ? '#fb923c' : '#ef4444',
              life: 0.3,
              maxLife: 0.3,
            });
          }
          if (t >= 4.5 && this.eHp < 150) {
            this.eHp = 150;
            this.eMaxHp = 150;
            this.sfx.shield();
          }
        } else {
          this.eAstroFallProgress = 0;
          this.eHp = 150;
          this.eMaxHp = 150;
          this.eAngle = angleToPlayer;
          this.allyAngle = Math.atan2(this.py - this.allyEy, this.px - this.allyEx);
        }

        if (t >= 5.2) {
          this.eAstroPhase = 'phase2';
          this.eAstroFallProgress = 0;
          this.eHp = 150;
          this.eMaxHp = 150;
          this.eDashCd = 2.2;
          this.eAstroComboCd = 5.5;
          this.eAstroRedLaserCd = 2.8;
          this.allyPunchCd = 1.0;
          this.allyLaserCd = 4.2;
          this.shockwaves.push({
            x: this.ex,
            y: this.ey,
            radius: 25,
            maxRadius: 230,
            color: '#ef4444',
            life: 0.42,
            maxLife: 0.42,
          });
          this.shockwaves.push({
            x: this.allyEx,
            y: this.allyEy,
            radius: 25,
            maxRadius: 230,
            color: '#fb923c',
            life: 0.42,
            maxLife: 0.42,
          });
          this.emitHud();
        }
        return;
      }

      if (this.eAstroPhase === 'phase1') {
        // Phase 1 Astro UFO (800 HP): Punch, 100-dmg Blaster Shot (5s CD), Half-Map Dash + 30 dmg (3s CD), Eye Lasers 25/s 3s (8s CD)
        this.eAngle = angleToPlayer;
        this.eAstroPunchCd = Math.max(0, this.eAstroPunchCd - dt);
        this.eAstroBlasterCd = Math.max(0, this.eAstroBlasterCd - dt);
        this.eAstroDashCd = Math.max(0, this.eAstroDashCd - dt);
        this.eAstroLaserCd = Math.max(0, this.eAstroLaserCd - dt);
        this.eAstroLaserTimer = Math.max(0, this.eAstroLaserTimer - dt);

        if (this.eDashTimer > 0) {
          this.eDashTimer -= dt;
          this.ex += this.eDashVx * bossSlowMult * dt;
          this.ey += this.eDashVy * bossSlowMult * dt;
          this.eAstroTrailTimer -= dt;
          if (this.eAstroTrailTimer <= 0) {
            this.eAstroTrailTimer = 0.045;
            this.afterimages.push({
              kind: 'enemy',
              x: this.ex,
              y: this.ey,
              angle: this.eAngle,
              life: 0.2,
              maxLife: 0.2,
            });
          }
          if (dist < this.pRadius + this.eRadius + 16) {
            this.damagePlayer(30, Math.cos(this.eAngle) * 440, Math.sin(this.eAngle) * 440, this.ex, this.ey);
            this.eDashTimer = 0;
          }
        } else {
          const moveScale = this.eAstroLaserTimer > 0 ? 0.42 : dist > 230 ? 1 : 0.35;
          this.ex += (Math.cos(angleToPlayer) * bossMoveSpeed * moveScale + this.evx) * dt;
          this.ey += (Math.sin(angleToPlayer) * bossMoveSpeed * moveScale + this.evy) * dt;

          // 1. Close-range melee punch
          if (this.eAstroPunchCd <= 0 && dist <= this.pRadius + this.eRadius + 50) {
            this.eAstroPunchCd = 1.5;
            this.eAstroPunchAnim = 1.0;
            this.sfx.punch();
            this.slashes.push({
              x: this.ex + Math.cos(angleToPlayer) * 40,
              y: this.ey + Math.sin(angleToPlayer) * 40,
              angle: angleToPlayer,
              radius: 96,
              color: '#ef4444',
              isSmash: false,
              life: 0.2,
              maxLife: 0.2,
            });
            this.damagePlayer(28, Math.cos(angleToPlayer) * 380, Math.sin(angleToPlayer) * 380, this.ex, this.ey);
          }

          // 2. Blaster Shot - 100 dmg (max once per 5s)
          if (this.eAstroBlasterCd <= 0) {
            this.eAstroBlasterCd = 5.0;
            this.eAstroBlasterAnim = 1.0;
            this.eCastAnim = 1.0;
            this.sfx.orb();
            const emitters = getAstroUfoEmitterWorldPositions(this.ex, this.ey, this.eRadius, this.getEnemySpriteOpts());
            const bAngle = Math.atan2(this.py - emitters.blaster.y, this.px - emitters.blaster.x);
            this.projectiles.push({
              fromPlayer: false,
              x: emitters.blaster.x + Math.cos(bAngle) * 12,
              y: emitters.blaster.y + Math.sin(bAngle) * 12,
              vx: Math.cos(bAngle) * 760,
              vy: Math.sin(bAngle) * 760,
              radius: 18,
              damage: 100,
              knockback: 360,
              color: '#ef4444',
              coreColor: '#fee2e2',
              life: 2.6,
              kind: 'orb',
            });
            this.spawnBurst(emitters.blaster.x, emitters.blaster.y, '#ef4444', 10);
          }

          // 3. Eye Lasers - 25/sec for 3s (max once per 8s)
          if (this.eAstroLaserCd <= 0) {
            this.eAstroLaserCd = 8.0;
            this.eAstroLaserTimer = 3.0;
            this.eCastAnim = 1.0;
            this.sfx.laser(3.0);
            const emitters = getAstroUfoEmitterWorldPositions(this.ex, this.ey, this.eRadius, this.getEnemySpriteOpts());
            const eyeAng = Math.atan2(this.py - emitters.eyes.y, this.px - emitters.eyes.x);
            this.spawnSustainedBeam({
              fromPlayer: false,
              emitterIndex: 0,
              getOrigin: () =>
                getAstroUfoEmitterWorldPositions(this.ex, this.ey, this.eRadius, this.getEnemySpriteOpts()).eyes,
              angle: eyeAng,
              length: 1080,
              width: 15,
              color: '#ef4444',
              followOwnerAim: false,
              trackRate: 1.25,
              duration: 3.0,
              ticks: 15,
              damagePerTick: 5, // 5 * 5 ticks/s = 25 DPS
              knockbackPerTick: 10,
            });
            this.spawnFloatingText(this.ex, this.ey - this.eRadius - 18, 'ЛАЗЕР ИЗ ГЛАЗ!', '#ef4444', true);
          }

          // 4. Half-Map Dash + 30 dmg (max once per 3s)
          if (this.eAstroDashCd <= 0 && dist > 150) {
            this.eAstroDashCd = 3.0;
            this.sfx.dash();
            this.eDashTimer = 0.55; // ~1045 px (half of 2100px map!)
            this.eDashVx = Math.cos(angleToPlayer) * 1900;
            this.eDashVy = Math.sin(angleToPlayer) * 1900;
            this.shockwaves.push({
              x: this.ex,
              y: this.ey,
              radius: 20,
              maxRadius: 150,
              color: '#ef4444',
              life: 0.3,
              maxLife: 0.3,
            });
          }
        }
      } else {
        // Phase 2: Broken Astro UFO (150 HP, no arms/blaster) + Astro Deteiner Ally (1200 HP)
        if (this.eHp > 0) {
          this.eAstroDashCd = Math.max(0, this.eAstroDashCd - dt);
          this.eAstroComboCd = Math.max(0, this.eAstroComboCd - dt);
          this.eAstroRedLaserCd = Math.max(0, this.eAstroRedLaserCd - dt);

          if (this.eAstroComboDashTimer > 0) {
            // Full-speed red-layered Dash Combo ram (40 dmg)
            this.eAstroComboDashTimer -= dt;
            const angDiff = Math.atan2(
              Math.sin(angleToPlayer - this.eAstroComboAngle),
              Math.cos(angleToPlayer - this.eAstroComboAngle)
            );
            this.eAstroComboAngle += Math.sign(angDiff) * Math.min(Math.abs(angDiff), dt * 2.8);
            this.eAngle = this.eAstroComboAngle;
            this.ex += Math.cos(this.eAstroComboAngle) * 1160 * bossSlowMult * dt;
            this.ey += Math.sin(this.eAstroComboAngle) * 1160 * bossSlowMult * dt;
            this.eAstroTrailTimer -= dt;
            if (this.eAstroTrailTimer <= 0) {
              this.eAstroTrailTimer = 0.04;
              this.afterimages.push({
                kind: 'enemy',
                x: this.ex,
                y: this.ey,
                angle: this.eAngle,
                life: 0.22,
                maxLife: 0.22,
                astroBroken: true,
                astroRedCombo: true,
              });
            }
            if (dist < this.pRadius + this.eRadius + 16) {
              this.damagePlayer(40, Math.cos(this.eAstroComboAngle) * 580, Math.sin(this.eAstroComboAngle) * 580, this.ex, this.ey);
              this.eAstroComboDashTimer = 0;
              this.screenShake = Math.min(16, this.screenShake + 8);
            }
          } else if (this.eAstroComboWindup > 0) {
            this.eAstroComboWindup -= dt;
            this.eAngle = angleToPlayer;
            this.eAstroComboAngle = angleToPlayer;
            if (this.eAstroComboWindup <= 0) {
              this.sfx.dash();
              this.eAstroComboDashTimer = 0.85;
              this.spawnFloatingText(this.ex, this.ey - this.eRadius - 20, 'ДЕШ КОМБО!', '#dc2626', true);
            }
          } else if (this.eDashTimer > 0) {
            // 1/4 Map Dash + 25 dmg
            this.eDashTimer -= dt;
            this.ex += this.eDashVx * bossSlowMult * dt;
            this.ey += this.eDashVy * bossSlowMult * dt;
            this.eAstroTrailTimer -= dt;
            if (this.eAstroTrailTimer <= 0) {
              this.eAstroTrailTimer = 0.045;
              this.afterimages.push({
                kind: 'enemy',
                x: this.ex,
                y: this.ey,
                angle: this.eAngle,
                life: 0.18,
                maxLife: 0.18,
                astroBroken: true,
              });
            }
            if (dist < this.pRadius + this.eRadius + 14) {
              this.damagePlayer(25, Math.cos(this.eAngle) * 420, Math.sin(this.eAngle) * 420, this.ex, this.ey);
              this.eDashTimer = 0;
            }
          } else {
            this.eAngle = angleToPlayer;
            const moveScale = this.eAstroRedLaserWindup > 0 ? 0.25 : dist > 190 ? 0.85 : 0.35;
            this.ex += (Math.cos(angleToPlayer) * 230 * bossSlowMult * moveScale + this.evx) * dt;
            this.ey += (Math.sin(angleToPlayer) * 230 * bossSlowMult * moveScale + this.evy) * dt;

            // 1. 1/4 Map Dash + 25 dmg (CD 4s)
            if (this.eAstroDashCd <= 0 && this.eAstroRedLaserWindup <= 0 && dist > 120) {
              this.eAstroDashCd = 4.0;
              this.sfx.dash();
              this.eDashTimer = 0.34; // ~527 px = 1/4 of 2100px map!
              this.eDashVx = Math.cos(angleToPlayer) * 1550;
              this.eDashVy = Math.sin(angleToPlayer) * 1550;
            }

            // 2. Red-layered Dash Combo + 40 dmg (CD 15s)
            if (this.eAstroComboCd <= 0 && this.eAstroRedLaserWindup <= 0 && this.eDashTimer <= 0) {
              this.eAstroComboCd = 15.0;
              this.eAstroComboWindup = 0.65;
              this.eAstroComboAngle = angleToPlayer;
              this.spawnFloatingText(this.ex, this.ey - this.eRadius - 18, 'КРАСНЫЙ ЗАРЯД!', '#ef4444', true);
            }

            // 3. Laser - 75 dmg with 1.7s red telegraph line (CD 7s)
            if (this.eAstroRedLaserCd <= 0 && this.eAstroRedLaserWindup <= 0) {
              this.eAstroRedLaserCd = 7.0;
              this.eAstroRedLaserWindup = 1.7;
              const eyesInit = getAstroUfoEmitterWorldPositions(this.ex, this.ey, this.eRadius, this.getEnemySpriteOpts()).eyes;
              const lockAng = Math.atan2(this.py - eyesInit.y, this.px - eyesInit.x);
              this.telegraphs.push({
                x1: eyesInit.x,
                y1: eyesInit.y,
                x2: eyesInit.x + Math.cos(lockAng) * 1150,
                y2: eyesInit.y + Math.sin(lockAng) * 1150,
                color: '#ef4444',
                life: 1.7,
                maxLife: 1.7,
                getEndpoints: () => {
                  const ePos = getAstroUfoEmitterWorldPositions(this.ex, this.ey, this.eRadius, this.getEnemySpriteOpts()).eyes;
                  return {
                    x1: ePos.x,
                    y1: ePos.y,
                    x2: ePos.x + Math.cos(lockAng) * 1150,
                    y2: ePos.y + Math.sin(lockAng) * 1150,
                  };
                },
                onFire: () => {
                  this.eAstroRedLaserWindup = 0;
                  if (this.eHp <= 0 || !this.running) return;
                  this.eCastAnim = 1.0;
                  this.sfx.laser(0.65);
                  this.spawnSustainedBeam({
                    fromPlayer: false,
                    emitterIndex: 0,
                    getOrigin: () =>
                      getAstroUfoEmitterWorldPositions(this.ex, this.ey, this.eRadius, this.getEnemySpriteOpts()).eyes,
                    angle: lockAng,
                    length: 1150,
                    width: 24,
                    color: '#ef4444',
                    followOwnerAim: false,
                    trackRate: 0,
                    duration: 0.28,
                    ticks: 1,
                    damagePerTick: 75,
                    knockbackPerTick: 420,
                  });
                },
              });
            }
          }
        }

        // Update Ally Astro Deteiner in Phase 2
        if (this.allyActive && this.allyHp > 0) {
          this.updateAllyDetainer(dt);
        }
      }
    }

    const damp = Math.pow(0.002, dt);
    this.evx *= damp;
    this.evy *= damp;
    const epad = this.eRadius + 24;
    this.ex = Math.max(epad, Math.min(ARENA_W - epad, this.ex));
    this.ey = Math.max(epad, Math.min(ARENA_H - epad, this.ey));
  }

  private updateAllyDetainer(dt: number) {
    if (this.pTvmanCoreLaserTimer > 0 || this.pTvmanScreenFreezeAllyTimer > 0) {
      if (Math.random() < 0.35) {
        this.addParticle({
          x: this.allyEx + (Math.random() - 0.5) * this.allyRadius * 1.5,
          y: this.allyEy + (Math.random() - 0.5) * this.allyRadius * 1.5,
          vx: (Math.random() - 0.5) * 35,
          vy: (Math.random() - 0.5) * 35,
          size: 5,
          color: this.pTvmanCoreLaserTimer > 0 ? '#a855f7' : this.pTvmanActiveScreenMode === 'red' ? '#ef4444' : '#ffffff',
          life: 0.2,
          maxLife: 0.2,
        });
      }
      dt = 0;
    }

    let allySlowMult = this.pExecSlowAllyTimer > 0 ? 0.4 : 1;
    if (this.pTvmanScreenSlowAllyTimer > 0) {
      allySlowMult = Math.min(allySlowMult, 0.3);
    } else if (this.pTvmanFireAllyTimer > 0) {
      allySlowMult = Math.min(allySlowMult, 0.9);
    }
    if (this.pSpeakerSoundBlastEnemySlowAlly > 0) {
      allySlowMult = Math.min(allySlowMult, 0.25);
    }
    const detSpeed = ENEMIES.detainer.speed * allySlowMult;
    const dx = this.px - this.allyEx;
    const dy = this.py - this.allyEy;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const angleToPlayer = Math.atan2(dy, dx);

    if (this.pExecSlowAllyTimer > 0 && Math.random() < 0.28) {
      this.addParticle({
        x: this.allyEx + (Math.random() - 0.5) * this.allyRadius * 1.4,
        y: this.allyEy + (Math.random() - 0.5) * this.allyRadius * 1.2,
        vx: 0,
        vy: -24,
        size: 4,
        color: '#ef4444',
        life: 0.25,
        maxLife: 0.25,
      });
    }

    this.allyAngle = angleToPlayer;
    this.allyLaserCd -= dt;

    if (this.allyLaserWindup > 0) {
      this.allyLaserWindup -= dt;
      this.allyEx += (Math.cos(angleToPlayer) * detSpeed * 0.5 + this.allyVx) * dt;
      this.allyEy += (Math.sin(angleToPlayer) * detSpeed * 0.5 + this.allyVy) * dt;
      if (this.allyLaserWindup <= 0) {
        this.allyLaserTimer = 5.0;
        this.allyLaserTick = 0;
        this.allyLaserCd = 10.0;
        this.allyCastAnim = 1;
        this.sfx.laser(5.0);
      }
    } else if (this.allyLaserTimer > 0) {
      this.allyLaserTimer -= dt;
      this.allyLaserTick -= dt;

      const angDiff = Math.atan2(
        Math.sin(angleToPlayer - this.allyLaserAngle),
        Math.cos(angleToPlayer - this.allyLaserAngle)
      );
      this.allyLaserAngle += Math.sign(angDiff) * Math.min(Math.abs(angDiff), dt * 1.3);

      this.allyEx += (Math.cos(angleToPlayer) * detSpeed * 0.48 + this.allyVx) * dt;
      this.allyEy += (Math.sin(angleToPlayer) * detSpeed * 0.48 + this.allyVy) * dt;

      if (this.allyLaserTick <= 0) {
        this.allyLaserTick = 0.2;
        const lx1 = this.allyEx + Math.cos(this.allyLaserAngle) * 24;
        const ly1 = this.allyEy + Math.sin(this.allyLaserAngle) * 24;
        const lx2 = this.allyEx + Math.cos(this.allyLaserAngle) * 1050;
        const ly2 = this.allyEy + Math.sin(this.allyLaserAngle) * 1050;
        if (this.segmentCircleHit(lx1, ly1, lx2, ly2, this.px, this.py, this.pRadius + 10)) {
          if (this.charId === 'tvman') {
            this.healTvmanFromLaser(5);
          } else {
            this.damagePlayer(6, 0, 0, this.allyEx, this.allyEy);
          }
        }
      }
    } else {
      const moveScale = dist > this.pRadius + this.allyRadius + 16 ? 1 : 0.25;
      this.allyEx += (Math.cos(angleToPlayer) * detSpeed * moveScale + this.allyVx) * dt;
      this.allyEy += (Math.sin(angleToPlayer) * detSpeed * moveScale + this.allyVy) * dt;

      this.allyTrailTimer -= dt;
      if (moveScale > 0.5 && this.allyTrailTimer <= 0) {
        this.allyTrailTimer = 0.11;
        this.afterimages.push({
          kind: 'ally',
          x: this.allyEx,
          y: this.allyEy,
          angle: this.allyAngle,
          life: 0.14,
          maxLife: 0.14,
        });
      }

      if (this.allyLaserCd <= 0) {
        this.allyLaserWindup = 0.55;
        this.allyLaserAngle = angleToPlayer;
        this.spawnFloatingText(this.allyEx, this.allyEy - this.allyRadius - 18, 'АСТРО ЛАЗЕР!', '#facc15', true);
      }
    }

    if (this.allyPunchCd <= 0 && dist <= this.pRadius + this.allyRadius + 52) {
      this.allyPunchCd = 1.5;
      this.allyPunchAnim = 1.0;
      this.sfx.punch();
      this.slashes.push({
        x: this.allyEx + Math.cos(angleToPlayer) * 40,
        y: this.allyEy + Math.sin(angleToPlayer) * 40,
        angle: angleToPlayer,
        radius: 96,
        color: '#fb923c',
        isSmash: false,
        life: 0.2,
        maxLife: 0.2,
      });
      this.damagePlayer(40, Math.cos(angleToPlayer) * 440, Math.sin(angleToPlayer) * 440, this.allyEx, this.allyEy);
    }

    if (this.allyHeldOrbs.length > 0) {
      this.allyOrbHoldTimer -= dt;
      if (this.allyOrbHoldTimer <= 0) {
        this.allyCastAnim = 1;
        this.sfx.orb();
        const count = this.allyHeldOrbs.length;
        const claws = getDetainerClawWorldPositions(this.allyEx, this.allyEy, this.allyRadius, this.getAllySpriteOpts());
        for (let i = 0; i < count; i++) {
          const held = this.allyHeldOrbs[i];
          const spread = (i - (count - 1) / 2) * 0.16;
          const throwAngle = angleToPlayer + spread;
          const origin = claws[held.slot] ?? claws[0];
          this.projectiles.push({
            fromPlayer: false,
            x: origin.x,
            y: origin.y,
            vx: Math.cos(throwAngle) * 640,
            vy: Math.sin(throwAngle) * 640,
            radius: Math.max(13, held.radius),
            damage: held.damage,
            knockback: 180,
            color: '#fb923c',
            coreColor: '#fef08a',
            life: 2.5,
            kind: 'orb',
          });
        }
        this.spawnFloatingText(this.allyEx, this.allyEy - this.allyRadius - 18, 'ВОЗВРАТ ОРБОВ!', '#fb923c', true);
        this.allyHeldOrbs = [];
      }
    }

    const damp = Math.pow(0.002, dt);
    this.allyVx *= damp;
    this.allyVy *= damp;
    const apad = this.allyRadius + 24;
    this.allyEx = Math.max(apad, Math.min(ARENA_W - apad, this.allyEx));
    this.allyEy = Math.max(apad, Math.min(ARENA_H - apad, this.allyEy));
  }

  private updateEffects(dt: number) {
    for (let i = this.telegraphs.length - 1; i >= 0; i--) {
      const t = this.telegraphs[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.telegraphs.splice(i, 1);
        t.onFire();
      }
    }

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      if (p.kind === 'scythe' && p.fromPlayer) {
        const targets = this.getLivingTargets();
        const lock =
          targets.find((t) => t.key === p.targetKey) ??
          targets[0];
        if (lock) {
          const desired = Math.atan2(lock.y - p.y, lock.x - p.x);
          const spd = Math.hypot(p.vx, p.vy) || 940;
          const cur = Math.atan2(p.vy, p.vx);
          const diff = Math.atan2(Math.sin(desired - cur), Math.cos(desired - cur));
          const nextAng = cur + Math.sign(diff) * Math.min(Math.abs(diff), dt * 5.2);
          p.vx = Math.cos(nextAng) * spd;
          p.vy = Math.sin(nextAng) * spd;
        }
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.kind === 'hammer' || p.kind === 'scythe') {
        p.spinAngle = (p.spinAngle ?? 0) + dt * 22;
      }

      if (p.life <= 0 || p.x < 0 || p.x > ARENA_W || p.y < 0 || p.y > ARENA_H) {
        if (p.kind === 'acid') {
          this.acidPools.push({ x: p.x, y: p.y, radius: 56, life: 3.0, tickTimer: 0.3 });
        }
        if (p.kind === 'hammer') {
          this.pTitanHammerThrownTimer = Math.min(this.pTitanHammerThrownTimer, 0.15);
        }
        if (p.kind === 'scythe' && this.pExecScytheFlightState === 'flying') {
          this.pExecScytheFlightState = 'held';
        }
        this.projectiles.splice(i, 1);
        continue;
      }

      if (p.fromPlayer) {
        let hitHandled = false;
        for (const target of this.getLivingTargets()) {
          if (
            p.kind === 'scythe' &&
            Math.hypot(p.x - target.x, p.y - target.y) <= p.radius + target.radius + 14
          ) {
            this.pExecScytheFlightState = 'spinning';
            this.pExecScytheSpinTarget = target.key;
            this.pExecScytheSpinTimer = 10.0;
            this.pExecScytheSpinTick = 0;
            this.pExecScytheSpinX = target.x;
            this.pExecScytheSpinY = target.y;
            this.sfx.hammerHit();
            this.spawnBurst(target.x, target.y, '#ef4444', 12);
            this.projectiles.splice(i, 1);
            hitHandled = true;
            break;
          }

          if (
            target.enemyId === 'detainer' &&
            p.kind === 'orb' &&
            Math.hypot(p.x - target.x, p.y - target.y) <= p.radius + target.radius + 18
          ) {
            const heldList = target.key === 'ally' ? this.allyHeldOrbs : this.eHeldOrbs;
            if (heldList.length < 3) {
              const used = new Set(heldList.map((o) => o.slot));
              const slot: 0 | 1 | 2 = !used.has(0) ? 0 : !used.has(1) ? 1 : 2;
              heldList.push({
                slot,
                color: p.color,
                coreColor: p.coreColor,
                damage: Math.max(20, p.damage),
                radius: p.radius,
              });
              if (target.key === 'ally') {
                this.allyOrbHoldTimer = 2.0;
                this.allyCastAnim = 0.85;
              } else {
                this.eOrbHoldTimer = 2.0;
                this.eCastAnim = 0.85;
              }
              this.sfx.shield();
              this.spawnBurst(target.x, target.y, p.color, 8);
              this.spawnFloatingText(
                target.x,
                target.y - target.radius - 14,
                `ЗАХВАТ (${heldList.length}/3)`,
                '#fb923c'
              );
              this.projectiles.splice(i, 1);
              hitHandled = true;
              break;
            }
          }

          if (p.kind !== 'scythe' && Math.hypot(p.x - target.x, p.y - target.y) <= p.radius + target.radius) {
            const ang = Math.atan2(p.vy, p.vx);
            this.damageTarget(
              target.key,
              p.damage,
              Math.cos(ang) * p.knockback,
              Math.sin(ang) * p.knockback,
              p.color
            );
            if (p.kind === 'hammer') {
              this.sfx.hammerHit();
              this.sfx.explosion(0.36);
              this.screenShake = Math.min(18, this.screenShake + 10);
              this.pTitanHammerThrownTimer = Math.min(this.pTitanHammerThrownTimer, 0.18);
            } else if (p.splashRadius || p.kind === 'orb') {
              this.sfx.explosion(p.splashRadius ? 0.3 : 0.24);
            }
            if (p.splashRadius) {
              this.shockwaves.push({
                x: p.x,
                y: p.y,
                radius: 14,
                maxRadius: p.splashRadius,
                color: p.color,
                life: 0.22,
                maxLife: 0.22,
              });
            }
            this.projectiles.splice(i, 1);
            hitHandled = true;
            break;
          }
        }
        if (hitHandled) continue;
      } else {
        if (Math.hypot(p.x - this.px, p.y - this.py) <= p.radius + this.pRadius) {
          const ang = Math.atan2(p.vy, p.vx);
          // Pass slightly back-projected source position so front shield detects incoming vector cleanly
          this.damagePlayer(
            p.damage,
            Math.cos(ang) * p.knockback,
            Math.sin(ang) * p.knockback,
            p.x - p.vx * 0.08,
            p.y - p.vy * 0.08
          );
          if (p.kind === 'orb') {
            this.sfx.explosion(0.26);
          }
          if (p.kind === 'acid') {
            this.acidPools.push({ x: p.x, y: p.y, radius: 58, life: 3.2, tickTimer: 0.45 });
          }
          this.projectiles.splice(i, 1);
        }
      }
    }

    for (let i = this.acidPools.length - 1; i >= 0; i--) {
      const pool = this.acidPools[i];
      pool.life -= dt;
      pool.tickTimer -= dt;
      if (pool.tickTimer <= 0) {
        pool.tickTimer = 0.5;
        if (Math.hypot(this.px - pool.x, this.py - pool.y) <= pool.radius + this.pRadius * 0.6) {
          this.damagePlayer(8, 0, 0, pool.x, pool.y);
        }
      }
      if (pool.life <= 0) {
        this.acidPools.splice(i, 1);
      }
    }

    let beamMainDmg = 0;
    let beamMainKbx = 0;
    let beamMainKby = 0;
    let beamMainColor = '#38bdf8';
    let beamAllyDmg = 0;
    let beamAllyKbx = 0;
    let beamAllyKby = 0;
    let beamAllyColor = '#38bdf8';
    let beamDetainerHealMain = 0;
    let beamDetainerHealAlly = 0;
    let beamTvmanHeal = 0;

    let beamPlayerDmg = 0;
    let beamPlayerKbx = 0;
    let beamPlayerKby = 0;
    let beamSrcX: number | undefined;
    let beamSrcY: number | undefined;

    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      if (b.fromPlayer && b.followOwnerAim) {
        b.angle = this.pAngle;
      } else if (!b.fromPlayer && b.trackRate > 0) {
        const targetAngle = Math.atan2(this.py - b.y1, this.px - b.x1);
        const diff = Math.atan2(Math.sin(targetAngle - b.angle), Math.cos(targetAngle - b.angle));
        b.angle += Math.sign(diff) * Math.min(Math.abs(diff), b.trackRate * dt);
      }

      this.computeBeamEndpoints(b);

      b.remainingTime -= dt;
      b.tickTimer -= dt;

      while (b.ticksRemaining > 0 && (b.tickTimer <= 0 || b.remainingTime <= 0)) {
        b.tickTimer += b.tickInterval;
        b.ticksRemaining--;
        if (b.hitting) {
          if (b.fromPlayer) {
            // Find which living target was hit at (b.x2, b.y2)
            let hitTarget: EnemyTarget | null = null;
            let bestDist = Infinity;
            for (const target of this.getLivingTargets()) {
              const d = Math.hypot(b.x2 - target.x, b.y2 - target.y);
              if (d < bestDist) {
                bestDist = d;
                hitTarget = target;
              }
            }
            if (hitTarget) {
              if (b.slowAmount && b.slowAmount > 0) {
                if (hitTarget.key === 'ally') this.pExecSlowAllyTimer = 0.45;
                else this.pExecSlowMainTimer = 0.45;
              }
              if (hitTarget.enemyId === 'detainer' && !b.uncatchableByDetainer) {
                const healAmt = Math.max(1, Math.round(b.damagePerTick * 0.85));
                if (hitTarget.key === 'ally') beamDetainerHealAlly += healAmt;
                else beamDetainerHealMain += healAmt;
              } else if (hitTarget.key === 'ally') {
                beamAllyDmg += b.damagePerTick;
                beamAllyKbx += Math.cos(b.angle) * b.knockbackPerTick;
                beamAllyKby += Math.sin(b.angle) * b.knockbackPerTick;
                beamAllyColor = b.color;
              } else {
                beamMainDmg += b.damagePerTick;
                beamMainKbx += Math.cos(b.angle) * b.knockbackPerTick;
                beamMainKby += Math.sin(b.angle) * b.knockbackPerTick;
                beamMainColor = b.color;
              }
            }
          } else if (this.charId === 'tvman') {
            beamTvmanHeal += Math.max(1, Math.round(b.damagePerTick * 0.85));
          } else {
            beamPlayerDmg += b.damagePerTick;
            beamPlayerKbx += Math.cos(b.angle) * b.knockbackPerTick;
            beamPlayerKby += Math.sin(b.angle) * b.knockbackPerTick;
            beamSrcX = b.x1;
            beamSrcY = b.y1;
          }
        }
      }

      if (b.infinite) {
        if (b.remainingTime <= 0.2) b.remainingTime = 1.0;
        if (b.ticksRemaining <= 0) b.ticksRemaining = 2;
      } else if (b.remainingTime <= 0 && b.ticksRemaining <= 0) {
        this.beams.splice(i, 1);
      }
    }

    if (beamDetainerHealMain > 0) {
      this.eHp = Math.min(this.eMaxHp, this.eHp + beamDetainerHealMain);
      this.eCastAnim = 1;
      this.sfx.shield();
      this.shockwaves.push({
        x: this.ex,
        y: this.ey,
        radius: 16,
        maxRadius: 78,
        color: '#4ade80',
        life: 0.2,
        maxLife: 0.2,
      });
      this.spawnBurst(this.ex, this.ey, '#4ade80', 8);
      this.spawnFloatingText(
        this.ex + (Math.random() - 0.5) * 28,
        this.ey - this.eRadius - 14,
        `+${beamDetainerHealMain} ХИЛ`,
        '#4ade80'
      );
    }

    if (beamDetainerHealAlly > 0) {
      this.allyHp = Math.min(this.allyMaxHp, this.allyHp + beamDetainerHealAlly);
      this.allyCastAnim = 1;
      this.sfx.shield();
      this.shockwaves.push({
        x: this.allyEx,
        y: this.allyEy,
        radius: 16,
        maxRadius: 78,
        color: '#4ade80',
        life: 0.2,
        maxLife: 0.2,
      });
      this.spawnBurst(this.allyEx, this.allyEy, '#4ade80', 8);
      this.spawnFloatingText(
        this.allyEx + (Math.random() - 0.5) * 28,
        this.allyEy - this.allyRadius - 14,
        `+${beamDetainerHealAlly} ХИЛ`,
        '#4ade80'
      );
    }

    if (beamTvmanHeal > 0) {
      this.healTvmanFromLaser(beamTvmanHeal);
    }

    if (beamMainDmg > 0) {
      this.damageTarget('main', beamMainDmg, beamMainKbx, beamMainKby, beamMainColor, true);
    }
    if (beamAllyDmg > 0) {
      this.damageTarget('ally', beamAllyDmg, beamAllyKbx, beamAllyKby, beamAllyColor);
    }

    if (beamPlayerDmg > 0) {
      this.damagePlayer(beamPlayerDmg, beamPlayerKbx, beamPlayerKby, beamSrcX, beamSrcY);
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.life -= dt;
      const prog = 1 - s.life / s.maxLife;
      s.radius = s.maxRadius * prog;
      if (s.life <= 0) this.shockwaves.splice(i, 1);
    }

    for (let i = this.slashes.length - 1; i >= 0; i--) {
      this.slashes[i].life -= dt;
      if (this.slashes[i].life <= 0) this.slashes.splice(i, 1);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.texts.length - 1; i >= 0; i--) {
      const ft = this.texts[i];
      ft.y += ft.vy * dt;
      ft.life -= dt;
      if (ft.life <= 0) this.texts.splice(i, 1);
    }

    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      const a = this.afterimages[i];
      a.life -= dt;
      if (a.life <= 0) this.afterimages.splice(i, 1);
    }
  }

  private getViewportTransform() {
    const w = this.canvas.width;
    const h = this.canvas.height;
    // Zoomed-in camera scale so heroes & bosses look huge and crisp on both desktop and mobile
    const targetMinDim = Math.min(w, h) < 520 ? 460 : 540;
    const scale = Math.min(w, h) / targetMinDim;

    const viewW = w / scale;
    const viewH = h / scale;

    let clampedCamX = this.camX;
    let clampedCamY = this.camY;

    if (viewW >= ARENA_W) {
      clampedCamX = ARENA_W / 2;
    } else {
      clampedCamX = Math.max(viewW / 2, Math.min(ARENA_W - viewW / 2, this.camX));
    }

    if (viewH >= ARENA_H) {
      clampedCamY = ARENA_H / 2;
    } else {
      clampedCamY = Math.max(viewH / 2, Math.min(ARENA_H - viewH / 2, this.camY));
    }

    const offsetX = w / 2 - clampedCamX * scale;
    const offsetY = h / 2 - clampedCamY * scale;

    return { scale, offsetX, offsetY, viewW, viewH, camX: clampedCamX, camY: clampedCamY };
  }

  private render() {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    ctx.fillStyle = '#020617';
    ctx.fillRect(0, 0, w, h);

    const { scale, offsetX, offsetY, viewW, viewH, camX, camY } = this.getViewportTransform();
    const shakeX = (Math.random() - 0.5) * this.screenShake * 1.5;
    const shakeY = (Math.random() - 0.5) * this.screenShake * 1.5;

    ctx.save();
    ctx.translate(offsetX + shakeX * scale, offsetY + shakeY * scale);
    ctx.scale(scale, scale);

    this.drawArenaFloor(ctx);

    // Acid pools
    for (const pool of this.acidPools) {
      const alpha = Math.min(1, pool.life / 1.0) * 0.45;
      ctx.fillStyle = `rgba(132, 204, 22, ${alpha})`;
      ctx.strokeStyle = `rgba(190, 242, 100, ${alpha * 1.4})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(pool.x, pool.y, pool.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // TV Man floor slam cracks
    if (this.pTvmanSlamCrackTimer > 0) {
      const alpha = Math.min(1, this.pTvmanSlamCrackTimer / 0.45);
      ctx.save();
      ctx.translate(this.pTvmanSlamCrackX, this.pTvmanSlamCrackY);
      ctx.globalAlpha = alpha * 0.8;
      ctx.strokeStyle = '#a855f7';
      ctx.lineWidth = 3.5;
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2 + 0.2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(ang) * 75, Math.sin(ang) * 48);
        ctx.lineTo(Math.cos(ang + 0.14) * 145, Math.sin(ang + 0.14) * 95);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(168, 85, 247, 0.22)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 120, 74, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // TV Man hypno screen aura field (red / orange / white)
    if (this.charId === 'tvman' && this.pTvmanScreenTimer > 0) {
      const mode = this.pTvmanActiveScreenMode;
      const modeCol = mode === 'red' ? '#ef4444' : mode === 'orange' ? '#f97316' : '#ffffff';
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 16);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = modeCol;
      ctx.globalAlpha = 0.08 + pulse * 0.05;
      ctx.beginPath();
      ctx.arc(this.px, this.py, 520, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = modeCol;
      ctx.globalAlpha = 0.45 + pulse * 0.25;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(this.px, this.py, 520, 0, Math.PI * 2);
      ctx.stroke();
      for (let ring = 1; ring <= 3; ring++) {
        const rr = ((this.time * 360 + ring * 170) % 520);
        ctx.globalAlpha = (1 - rr / 520) * 0.42;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(this.px, this.py, rr, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Telegraphs
    for (const t of this.telegraphs) {
      const ratio = 1 - t.life / t.maxLife;
      const pts = t.getEndpoints ? t.getEndpoints() : { x1: t.x1, y1: t.y1, x2: t.x2, y2: t.y2 };
      ctx.save();
      ctx.strokeStyle = t.color;
      ctx.globalAlpha = 0.25 + ratio * 0.65;
      ctx.lineWidth = 2.5 + ratio * 2.5;
      ctx.setLineDash([14, 9]);
      ctx.beginPath();
      ctx.moveTo(pts.x1, pts.y1);
      ctx.lineTo(pts.x2, pts.y2);
      ctx.stroke();
      ctx.restore();
    }

    // Shockwaves
    for (const s of this.shockwaves) {
      const alpha = Math.max(0, s.life / s.maxLife);
      ctx.save();
      ctx.strokeStyle = s.color;
      ctx.globalAlpha = alpha * 0.85;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Dash afterimages
    for (const img of this.afterimages) {
      const alpha = Math.max(0, img.life / img.maxLife) * 0.36;
      if (img.kind === 'hero') {
        drawHeroSprite(ctx, this.charId, img.x, img.y, this.pRadius, {
          angle: img.angle,
          time: this.time,
          isDashing: true,
          rtxActive: this.pRtxTimer > 0,
          titanBattleMode: this.charId === 'titan' && this.pTitanBattleMode,
          titanRushActive: this.charId === 'titan' && this.pTitanRushTimer > 0,
          execScytheThrown: this.charId === 'executioner' && this.pExecScytheFlightState !== 'held',
          execScytheBroken: this.charId === 'executioner' && this.pExecScytheBroken,
          execAstroSpeedActive: this.charId === 'executioner' && this.pExecAstroSpeedTimer > 0,
          tvmanSwordLost: this.charId === 'tvman' && this.pTvmanSwordLost,
          tvmanScreenMode: this.charId === 'tvman' ? this.pTvmanScreenMode : 'red',
          tvmanSpinActive: this.charId === 'tvman' && this.pTvmanSpinTimer > 0,
          alphaOverride: alpha,
        });
      } else if (img.kind === 'ally') {
        drawEnemySprite(ctx, 'detainer', img.x, img.y, this.allyRadius, {
          angle: img.angle,
          time: this.time,
          isDashing: true,
          alphaOverride: alpha,
        });
      } else if (this.isPvpMode) {
        drawHeroSprite(ctx, this.pvpOpponentCharId, img.x, img.y, this.eRadius, {
          angle: img.angle,
          time: this.time,
          isDashing: true,
          alphaOverride: alpha,
        });
      } else {
        drawEnemySprite(ctx, this.enemyId, img.x, img.y, this.eRadius, {
          angle: img.angle,
          time: this.time,
          isDashing: true,
          oldGt4Model: this.oldGt4Model,
          astroBroken: img.astroBroken,
          astroRedCombo: img.astroRedCombo,
          alphaOverride: alpha,
        });
      }
    }

    // Enemy Boss(es) or PvP Opponent Hero
    const enemyOpts = this.getEnemySpriteOpts();
    if (this.isPvpMode) {
      if (this.eHp > 0) {
        const oppHeroOpts = this.getOpponentHeroSpriteOpts();
        drawHeroSprite(
          ctx,
          this.pvpOpponentCharId,
          this.ex,
          this.ey,
          this.eRadius * this.oppScaleMultiplier,
          oppHeroOpts
        );
        // Overhead PvP Nameplate & HP bar
        const bw = 128;
        const bh = 8;
        const pct = Math.max(0, Math.min(1, this.eHp / Math.max(1, this.eMaxHp)));
        const barY = this.ey - this.eRadius * this.oppScaleMultiplier - 26;
        ctx.save();
        ctx.fillStyle = 'rgba(2, 6, 23, 0.84)';
        ctx.fillRect(this.ex - bw / 2 - 2, barY - 2, bw + 4, bh + 4);
        ctx.fillStyle = CHARACTERS[this.pvpOpponentCharId].accentHex;
        ctx.fillRect(this.ex - bw / 2, barY, bw * pct, bh);
        ctx.font = 'bold 12px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fef2f2';
        ctx.fillText(`${this.pvpOpponentName} (${Math.ceil(this.eHp)})`, this.ex, barY - 7);
        ctx.restore();
      }
    } else if (this.eHp > 0 || (this.enemyId === 'astroufo' && this.eAstroPhase === 'cutscene')) {
      drawEnemySprite(ctx, this.enemyId, this.ex, this.ey, this.eRadius, enemyOpts);
    }

    // Embedded knife from Upgrade Titan Speaker Man stuck in main enemy
    if (this.charId === 'speakerman' && this.pSpeakerKnifeTimer > 0 && this.pSpeakerKnifeTargetKey === 'main' && this.eHp > 0) {
      drawSpeakerKnifeEmbedded(ctx, this.ex, this.ey, this.eRadius, this.time);
    }

    // PvP Opponent Speaker Man infinite Core Laser beam visual
    if (this.isPvpMode && this.pvpOpponentCharId === 'speakerman' && this.oppSpeakerCoreLaserActive && this.eHp > 0) {
      const oppCore = getHeroCoreWorldPos('speakerman', this.ex, this.ey, this.eRadius * this.oppScaleMultiplier, this.getOpponentHeroSpriteOpts());
      const endX = oppCore.x + Math.cos(this.eAngle) * 1350;
      const endY = oppCore.y + Math.sin(this.eAngle) * 1350;
      const pulse = 28 * (1 + Math.sin(this.time * 44) * 0.14);
      ctx.save();
      ctx.lineCap = 'round';
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.28;
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = pulse * 2.4;
      ctx.beginPath();
      ctx.moveTo(oppCore.x, oppCore.y);
      ctx.lineTo(endX, endY);
      ctx.stroke();
      ctx.globalAlpha = 0.88;
      ctx.lineWidth = pulse * 1.1;
      ctx.beginPath();
      ctx.moveTo(oppCore.x, oppCore.y);
      ctx.lineTo(endX, endY);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = pulse * 0.4;
      ctx.beginPath();
      ctx.moveTo(oppCore.x, oppCore.y);
      ctx.lineTo(endX, endY);
      ctx.stroke();
      ctx.restore();
    }

    // Cutscene rescue tether beam when Astro Deteiner helps Broken Astro UFO stand up
    if (
      this.enemyId === 'astroufo' &&
      this.eAstroPhase === 'cutscene' &&
      this.allyActive &&
      this.eAstroCutsceneTimer >= 3.0 &&
      this.eAstroCutsceneTimer <= 4.7
    ) {
      const allyOpts = this.getAllySpriteOpts();
      const claws = getDetainerClawWorldPositions(this.allyEx, this.allyEy, this.allyRadius, allyOpts);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = '#fb923c';
      ctx.globalAlpha = 0.72;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(claws[1].x, claws[1].y);
      ctx.lineTo(this.ex, this.ey - 8);
      ctx.stroke();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
    }

    if (this.allyActive && (this.allyHp > 0 || this.eAstroPhase === 'cutscene')) {
      const allyOpts = this.getAllySpriteOpts();
      drawEnemySprite(ctx, 'detainer', this.allyEx, this.allyEy, this.allyRadius, allyOpts);
      if (this.charId === 'speakerman' && this.pSpeakerKnifeTimer > 0 && this.pSpeakerKnifeTargetKey === 'ally' && this.allyHp > 0) {
        drawSpeakerKnifeEmbedded(ctx, this.allyEx, this.allyEy, this.allyRadius, this.time);
      }

      if (this.allyLaserWindup > 0) {
        const ratio = 1 - this.allyLaserWindup / 0.55;
        const claws = getDetainerClawWorldPositions(this.allyEx, this.allyEy, this.allyRadius, allyOpts);
        const endX = this.allyEx + Math.cos(this.allyLaserAngle) * 1050;
        const endY = this.allyEy + Math.sin(this.allyLaserAngle) * 1050;
        ctx.save();
        ctx.strokeStyle = '#facc15';
        ctx.globalAlpha = 0.3 + ratio * 0.65;
        ctx.lineWidth = 2.8 + ratio * 2.5;
        ctx.setLineDash([14, 9]);
        for (const cIdx of [0, 1] as const) {
          const c = claws[cIdx];
          ctx.beginPath();
          ctx.moveTo(c.x, c.y);
          ctx.lineTo(endX, endY);
          ctx.stroke();
        }
        ctx.restore();
      }

      if (this.allyLaserTimer > 0) {
        const claws = getDetainerClawWorldPositions(this.allyEx, this.allyEy, this.allyRadius, allyOpts);
        const lx0 = this.allyEx + Math.cos(this.allyLaserAngle) * 24;
        const ly0 = this.allyEy + Math.sin(this.allyLaserAngle) * 24;
        const rawLx2 = this.allyEx + Math.cos(this.allyLaserAngle) * 1050;
        const rawLy2 = this.allyEy + Math.sin(this.allyLaserAngle) * 1050;
        const hitPt = this.segmentCircleHitPoint(lx0, ly0, rawLx2, rawLy2, this.px, this.py, this.pRadius + 10);
        const tvCore = hitPt && this.charId === 'tvman' ? this.getPlayerCorePos() : null;
        const pulse = 13 + Math.sin(this.time * 36) * 3;
        ctx.save();
        ctx.lineCap = 'round';
        ctx.globalCompositeOperation = 'lighter';
        for (const cIdx of [0, 1] as const) {
          const c = claws[cIdx];
          const endPtX = tvCore ? tvCore.x : hitPt ? hitPt.x : rawLx2;
          const endPtY = tvCore ? tvCore.y : hitPt ? hitPt.y : rawLy2;
          ctx.globalAlpha = 0.26;
          ctx.strokeStyle = '#fb923c';
          ctx.lineWidth = pulse * 2.2;
          ctx.beginPath();
          ctx.moveTo(c.x, c.y);
          ctx.lineTo(endPtX, endPtY);
          ctx.stroke();
          ctx.globalAlpha = 0.86;
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = pulse;
          ctx.beginPath();
          ctx.moveTo(c.x, c.y);
          ctx.lineTo(endPtX, endPtY);
          ctx.stroke();
          ctx.globalAlpha = 1;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = pulse * 0.38;
          ctx.beginPath();
          ctx.moveTo(c.x, c.y);
          ctx.lineTo(endPtX, endPtY);
          ctx.stroke();
        }
        if (tvCore) {
          ctx.globalAlpha = 0.82;
          ctx.fillStyle = '#4ade80';
          ctx.beginPath();
          ctx.arc(tvCore.x, tvCore.y, pulse * 1.25, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(tvCore.x, tvCore.y, pulse * 0.55, 0, Math.PI * 2);
          ctx.fill();
        } else if (hitPt) {
          ctx.globalAlpha = 0.78;
          ctx.fillStyle = '#facc15';
          ctx.beginPath();
          ctx.arc(hitPt.x, hitPt.y, pulse * 1.15, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(hitPt.x, hitPt.y, pulse * 0.55, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    // Individual world HP bars during Phase 2 duo fight
    if (this.enemyId === 'astroufo' && this.eAstroPhase === 'phase2') {
      const drawBossBar = (bx: number, by: number, br: number, label: string, hp: number, maxHp: number, color: string) => {
        const bw = 96;
        const bh = 8;
        const pct = Math.max(0, Math.min(1, hp / maxHp));
        ctx.save();
        ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
        ctx.fillRect(bx - bw / 2 - 2, by - br - 30, bw + 4, bh + 4);
        ctx.fillStyle = color;
        ctx.fillRect(bx - bw / 2, by - br - 28, bw * pct, bh);
        ctx.font = 'bold 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#f8fafc';
        ctx.fillText(`${label} ${Math.ceil(hp)}`, bx, by - br - 34);
        ctx.restore();
      };
      if (this.eHp > 0) {
        drawBossBar(this.ex, this.ey, this.eRadius, 'Сломанный UFO', this.eHp, this.eMaxHp, '#ef4444');
      }
      if (this.allyActive && this.allyHp > 0) {
        drawBossBar(this.allyEx, this.allyEy, this.allyRadius, 'Astro Deteiner', this.allyHp, this.allyMaxHp, '#fb923c');
      }
    }

    if (this.enemyId === 'detainer' && this.eDetainerLaserWindup > 0) {
      const ratio = 1 - this.eDetainerLaserWindup / 0.55;
      const claws = getDetainerClawWorldPositions(this.ex, this.ey, this.eRadius, enemyOpts);
      const endX = this.ex + Math.cos(this.eDetainerLaserAngle) * 1050;
      const endY = this.ey + Math.sin(this.eDetainerLaserAngle) * 1050;
      ctx.save();
      ctx.strokeStyle = '#facc15';
      ctx.globalAlpha = 0.3 + ratio * 0.65;
      ctx.lineWidth = 2.8 + ratio * 2.5;
      ctx.setLineDash([14, 9]);
      for (const cIdx of [0, 1] as const) {
        const c = claws[cIdx];
        ctx.beginPath();
        ctx.moveTo(c.x, c.y);
        ctx.lineTo(endX, endY);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (this.enemyId === 'detainer' && this.eDetainerLaserTimer > 0) {
      const claws = getDetainerClawWorldPositions(this.ex, this.ey, this.eRadius, enemyOpts);
      const lx0 = this.ex + Math.cos(this.eDetainerLaserAngle) * 24;
      const ly0 = this.ey + Math.sin(this.eDetainerLaserAngle) * 24;
      const rawLx2 = this.ex + Math.cos(this.eDetainerLaserAngle) * 1050;
      const rawLy2 = this.ey + Math.sin(this.eDetainerLaserAngle) * 1050;
      const hitPt = this.segmentCircleHitPoint(lx0, ly0, rawLx2, rawLy2, this.px, this.py, this.pRadius + 10);
      const tvCore = hitPt && this.charId === 'tvman' ? this.getPlayerCorePos() : null;
      const pulse = 13 + Math.sin(this.time * 36) * 3;

      ctx.save();
      ctx.lineCap = 'round';
      ctx.globalCompositeOperation = 'lighter';

      for (const cIdx of [0, 1] as const) {
        const c = claws[cIdx];
        const endPtX = tvCore ? tvCore.x : hitPt ? hitPt.x : rawLx2;
        const endPtY = tvCore ? tvCore.y : hitPt ? hitPt.y : rawLy2;

        ctx.globalAlpha = 0.26;
        ctx.strokeStyle = '#fb923c';
        ctx.lineWidth = pulse * 2.2;
        ctx.beginPath();
        ctx.moveTo(c.x, c.y);
        ctx.lineTo(endPtX, endPtY);
        ctx.stroke();

        ctx.globalAlpha = 0.86;
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = pulse;
        ctx.beginPath();
        ctx.moveTo(c.x, c.y);
        ctx.lineTo(endPtX, endPtY);
        ctx.stroke();

        ctx.globalAlpha = 1;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = pulse * 0.38;
        ctx.beginPath();
        ctx.moveTo(c.x, c.y);
        ctx.lineTo(endPtX, endPtY);
        ctx.stroke();
      }

      if (tvCore) {
        ctx.globalAlpha = 0.82;
        ctx.fillStyle = '#4ade80';
        ctx.beginPath();
        ctx.arc(tvCore.x, tvCore.y, pulse * 1.25, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = 1;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(tvCore.x, tvCore.y, pulse * 0.55, 0, Math.PI * 2);
        ctx.fill();
      } else if (hitPt) {
        ctx.globalAlpha = 0.78;
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(hitPt.x, hitPt.y, pulse * 1.15, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = 1;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(hitPt.x, hitPt.y, pulse * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    if (this.eVomitSprayTimer > 0) {
      this.drawFlameCone(
        ctx,
        this.ex + Math.cos(this.eAngle) * 14,
        this.ey - this.eRadius * 0.65 + Math.sin(this.eAngle) * 14,
        this.eAngle,
        210,
        0.58,
        '#84cc16',
        '#ecfccb',
        Math.min(1, this.eVomitSprayTimer / 0.14)
      );
    }

    // Player Hero
    drawHeroSprite(ctx, this.charId, this.px, this.py, this.pRadius, this.getPlayerSpriteOpts());

    // TV Man Hand Teleport portals + emerging sword-arm behind enemy
    if (this.charId === 'tvman' && this.pTvmanPortalTimer > 0) {
      const dir = Math.cos(this.pAngle) < 0 ? -1 : 1;
      const sourceX = this.px - dir * this.pRadius * 0.45;
      const sourceY = this.py - this.pRadius * 0.2;
      const prog = Math.max(0, Math.min(1, 1 - this.pTvmanPortalTimer / Math.max(0.1, this.pTvmanPortalMax)));
      drawTvmanTeleportPortalAndArm(ctx, {
        sourceX,
        sourceY,
        portalX: this.pTvmanPortalX,
        portalY: this.pTvmanPortalY,
        strikeAngle: this.pTvmanPortalAngle,
        progress: prog,
        swordLost: this.pTvmanSwordLost,
        time: this.time,
      });
    }

    // Spinning Thrown Scythe latched on top of enemy (10s duration)
    if (this.charId === 'executioner' && this.pExecScytheFlightState === 'spinning' && this.pExecScytheSpinTimer > 0) {
      drawScytheProjectile(ctx, this.pExecScytheSpinX, this.pExecScytheSpinY, 36, this.pExecScytheSpinAngle, this.time);
    }

    // Melee punch & smash kinetic slash arcs
    if (this.slashes.length > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (const sl of this.slashes) {
        const t = Math.max(0, sl.life / sl.maxLife);
        const expand = 1 + (1 - t) * (sl.style === 'scythe_crescent' ? 0.36 : 0.28);
        const r = sl.radius * expand;
        const arcSpan = sl.style === 'scythe_crescent' ? 2.15 : sl.isSmash ? 1.55 : 1.15;

        ctx.save();
        ctx.translate(sl.x, sl.y);
        ctx.rotate(sl.angle);

        if (sl.style === 'scythe_crescent') {
          // Outer blood-red reaper halo
          ctx.globalAlpha = t * 0.44;
          ctx.strokeStyle = '#991b1b';
          ctx.lineWidth = 34 * t;
          ctx.beginPath();
          ctx.arc(0, 0, r * 1.02, -arcSpan * 0.5, arcSpan * 0.5);
          ctx.stroke();

          // Primary blazing crimson crescent arc
          ctx.globalAlpha = t * 0.95;
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 15 * t;
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.98, -arcSpan * 0.47, arcSpan * 0.47);
          ctx.stroke();

          // Secondary inner trailing slash ribbon
          ctx.globalAlpha = t * 0.65;
          ctx.strokeStyle = '#f87171';
          ctx.lineWidth = 6 * t;
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.8, -arcSpan * 0.42, arcSpan * 0.42);
          ctx.stroke();

          // Razor white-hot leading edge
          ctx.globalAlpha = t;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 5 * t;
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.96, -arcSpan * 0.36, arcSpan * 0.36);
          ctx.stroke();

          // Sweeping kinetic cleave spikes
          ctx.globalAlpha = t * 0.82;
          ctx.strokeStyle = '#fecaca';
          ctx.lineWidth = 3;
          for (const rayAng of [-0.82, -0.45, 0, 0.45, 0.82]) {
            ctx.beginPath();
            ctx.moveTo(Math.cos(rayAng) * r * 0.62, Math.sin(rayAng) * r * 0.62);
            ctx.lineTo(Math.cos(rayAng) * r * 1.24, Math.sin(rayAng) * r * 1.24);
            ctx.stroke();
          }
        } else {
          ctx.globalAlpha = t * 0.38;
          ctx.strokeStyle = sl.color;
          ctx.lineWidth = (sl.isSmash ? 24 : 16) * t;
          ctx.beginPath();
          ctx.arc(0, 0, r, -arcSpan * 0.5, arcSpan * 0.5);
          ctx.stroke();

          ctx.globalAlpha = t * 0.9;
          ctx.lineWidth = (sl.isSmash ? 10 : 7) * t;
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.96, -arcSpan * 0.45, arcSpan * 0.45);
          ctx.stroke();

          ctx.globalAlpha = t;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = (sl.isSmash ? 4 : 2.5) * t;
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.94, -arcSpan * 0.35, arcSpan * 0.35);
          ctx.stroke();

          if (sl.isSmash) {
            ctx.globalAlpha = t * 0.75;
            ctx.strokeStyle = sl.color;
            ctx.lineWidth = 3.5;
            for (const rayAng of [-0.55, -0.2, 0.2, 0.55]) {
              ctx.beginPath();
              ctx.moveTo(Math.cos(rayAng) * r * 0.55, Math.sin(rayAng) * r * 0.55);
              ctx.lineTo(Math.cos(rayAng) * r * 1.15, Math.sin(rayAng) * r * 1.15);
              ctx.stroke();
            }
          }
        }

        ctx.restore();
      }
      ctx.restore();
    }

    // Beams (zero-shadowBlur 3-pass additive glow for silky 60fps)
    if (this.beams.length > 0) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.globalCompositeOperation = 'lighter';
      for (const b of this.beams) {
        const fadeIn = Math.min(1, (b.maxTime - b.remainingTime) / 0.08);
        const fadeOut = Math.min(1, Math.max(0, b.remainingTime) / 0.14);
        const alpha = Math.max(0.08, Math.min(fadeIn, fadeOut));
        const pulse = 1 + Math.sin(this.time * 44 + b.emitterIndex * 0.9) * 0.14;
        const baseW = b.width * pulse * (0.76 + alpha * 0.34);

        // Outer halo
        ctx.globalAlpha = alpha * 0.28;
        ctx.strokeStyle = b.color;
        ctx.lineWidth = baseW * 2.4;
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        ctx.lineTo(b.x2, b.y2);
        ctx.stroke();

        // Main laser beam
        ctx.globalAlpha = alpha * 0.88;
        ctx.lineWidth = baseW * 1.1;
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        ctx.lineTo(b.x2, b.y2);
        ctx.stroke();

        // Crisp white inner core
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = baseW * 0.4;
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        ctx.lineTo(b.x2, b.y2);
        ctx.stroke();

        // Impact flare on hit point
        if (b.hitting) {
          const hitColor =
            (b.fromPlayer && this.enemyId === 'detainer' && !b.uncatchableByDetainer) ||
            (!b.fromPlayer && this.charId === 'tvman')
              ? '#4ade80'
              : b.color;
          ctx.globalAlpha = alpha * 0.72;
          ctx.fillStyle = hitColor;
          ctx.beginPath();
          ctx.arc(b.x2, b.y2, baseW * 1.15, 0, Math.PI * 2);
          ctx.fill();

          ctx.globalAlpha = alpha;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(b.x2, b.y2, baseW * 0.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    const cullMinX = camX - viewW / 2 - 80;
    const cullMaxX = camX + viewW / 2 + 80;
    const cullMinY = camY - viewH / 2 - 80;
    const cullMaxY = camY + viewH / 2 + 80;

    // Projectiles (zero-shadowBlur fast concentric glow + spinning thrown hammer/scythe)
    if (this.projectiles.length > 0) {
      for (const p of this.projectiles) {
        if (p.x < cullMinX || p.x > cullMaxX || p.y < cullMinY || p.y > cullMaxY) continue;

        if (p.kind === 'hammer') {
          drawHammerProjectile(ctx, p.x, p.y, p.radius, p.spinAngle ?? this.time * 20, this.time);
          continue;
        }
        if (p.kind === 'scythe') {
          drawScytheProjectile(ctx, p.x, p.y, p.radius, p.spinAngle ?? this.time * 22, this.time);
          continue;
        }

        ctx.globalAlpha = 0.26;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * 1.7, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = 0.95;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = 1;
        ctx.fillStyle = p.coreColor;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * 0.48, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // Particles (culled + batched without per-particle save/restore)
    if (this.particles.length > 0) {
      for (const pt of this.particles) {
        if (pt.x < cullMinX || pt.x > cullMaxX || pt.y < cullMinY || pt.y > cullMaxY) continue;
        ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // Floating damage numbers
    for (const ft of this.texts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.font = ft.big
        ? '900 28px "JetBrains Mono", monospace'
        : '800 19px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 4.5;
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    ctx.restore();

    // Cinematic letterbox bars & captions during Astro UFO cutscene
    if (this.enemyId === 'astroufo' && this.eAstroPhase === 'cutscene') {
      const barH = Math.round(h * 0.13);
      ctx.save();
      ctx.fillStyle = '#020617';
      ctx.fillRect(0, 0, w, barH);
      ctx.fillRect(0, h - barH, w, barH);

      const t = this.eAstroCutsceneTimer;
      const caption =
        t < 1.3
          ? 'АСТРО УФО ПОВЕРЖЕН...'
          : t < 3.0
            ? 'АСТРО ДЕТЕЙНЕР ПРИБЫЛ НА ПОМОЩЬ!'
            : t < 4.7
              ? 'ДЕТЕЙНЕР ПОДНИМАЕТ СЛОМАННОГО АСТРО УФО...'
              : 'ВТОРАЯ ФАЗА: ДВОЙНОЙ БОЙ!';
      ctx.font = `900 ${Math.max(14, Math.round(w * 0.022))}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = t >= 4.7 ? '#facc15' : '#f87171';
      ctx.fillText(caption, w / 2, h - barH / 2);
      ctx.restore();
      return;
    }

    // Off-screen Boss Direction Indicator so player always sees where boss(es) are on the huge arena
    this.drawOffscreenBossIndicator(ctx, w, h, camX, camY, viewW, viewH);
  }

  private drawFlameCone(
    ctx: CanvasRenderingContext2D,
    originX: number,
    originY: number,
    angle: number,
    length: number,
    halfSpread: number,
    outerColor: string,
    innerColor: string,
    alpha: number
  ) {
    ctx.save();
    ctx.translate(originX, originY);
    ctx.rotate(angle);
    ctx.globalCompositeOperation = 'lighter';

    const wave1 = Math.sin(this.time * 34) * 14;
    const wave2 = Math.cos(this.time * 42) * 10;
    const tipX = length + wave1;
    const spreadY = Math.tan(halfSpread) * length;

    // Layer 1: Outer plasma cone rooted right at (0, 0) chest core
    ctx.globalAlpha = alpha * 0.34;
    ctx.fillStyle = outerColor;
    ctx.beginPath();
    ctx.moveTo(0, -5);
    ctx.quadraticCurveTo(length * 0.45, -spreadY * 0.55 + wave2, tipX, -spreadY * 0.78);
    ctx.quadraticCurveTo(length * 1.06, wave1 * 0.5, tipX, spreadY * 0.78);
    ctx.quadraticCurveTo(length * 0.45, spreadY * 0.55 - wave2, 0, 5);
    ctx.closePath();
    ctx.fill();

    // Layer 2: Mid bright energy stream
    ctx.globalAlpha = alpha * 0.58;
    ctx.fillStyle = innerColor;
    ctx.beginPath();
    ctx.moveTo(0, -3.5);
    ctx.quadraticCurveTo(length * 0.42, -spreadY * 0.32 - wave2 * 0.6, length * 0.86 + wave2, -spreadY * 0.42);
    ctx.lineTo(length * 0.94 + wave1 * 0.5, 0);
    ctx.lineTo(length * 0.86 + wave2, spreadY * 0.42);
    ctx.quadraticCurveTo(length * 0.42, spreadY * 0.32 + wave2 * 0.6, 0, 3.5);
    ctx.closePath();
    ctx.fill();

    // Layer 3: White-hot core spear directly from center (0, 0)
    ctx.globalAlpha = alpha * 0.9;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -2.5);
    ctx.lineTo(length * 0.58 + wave2 * 0.5, -spreadY * 0.14);
    ctx.lineTo(length * 0.68 + wave1 * 0.4, 0);
    ctx.lineTo(length * 0.58 + wave2 * 0.5, spreadY * 0.14);
    ctx.lineTo(0, 2.5);
    ctx.closePath();
    ctx.fill();

    // Core origin ignition orb right on the chest reactor
    ctx.globalAlpha = alpha * 0.95;
    ctx.fillStyle = outerColor;
    ctx.beginPath();
    ctx.arc(0, 0, 14 + Math.sin(this.time * 40) * 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawOffscreenBossIndicator(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    camX: number,
    camY: number,
    viewW: number,
    viewH: number
  ) {
    for (const target of this.getLivingTargets()) {
      const dx = target.x - camX;
      const dy = target.y - camY;
      const halfW = viewW / 2 - 40;
      const halfH = viewH / 2 - 40;

      if (Math.abs(dx) <= halfW && Math.abs(dy) <= halfH) {
        continue;
      }

      const ang = Math.atan2(dy, dx);
      const padX = Math.min(w * 0.4, w / 2 - 46);
      const padY = Math.min(h * 0.36, h / 2 - 64);

      const cos = Math.cos(ang);
      const sin = Math.sin(ang);
      const tX = cos !== 0 ? padX / Math.abs(cos) : Infinity;
      const tY = sin !== 0 ? padY / Math.abs(sin) : Infinity;
      const t = Math.min(tX, tY);

      const ix = w / 2 + cos * t;
      const iy = h / 2 + sin * t;
      const color = ENEMIES[target.enemyId].accentHex;

      ctx.save();
      ctx.translate(ix, iy);
      ctx.rotate(ang);
      ctx.fillStyle = color;
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.lineTo(-10, -11);
      ctx.lineTo(-5, 0);
      ctx.lineTo(-10, 11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  private buildFloorCache() {
    const off = document.createElement('canvas');
    off.width = ARENA_W;
    off.height = ARENA_H;
    const ctx = off.getContext('2d');
    if (!ctx) return;

    const drawOverlay = () => {
      // Subtle edge vignette so bright lasers & projectiles stand out clearly
      const vignette = ctx.createRadialGradient(
        ARENA_W / 2,
        ARENA_H / 2,
        ARENA_H * 0.34,
        ARENA_W / 2,
        ARENA_H / 2,
        ARENA_W * 0.68
      );
      vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
      vignette.addColorStop(1, 'rgba(0, 0, 0, 0.34)');
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, ARENA_W, ARENA_H);

      // Subtle arena collision wall border
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.28)';
      ctx.lineWidth = 4;
      ctx.strokeRect(14, 14, ARENA_W - 28, ARENA_H - 28);

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
      ctx.setLineDash([22, 18]);
      ctx.lineWidth = 2;
      ctx.strokeRect(26, 26, ARENA_W - 52, ARENA_H - 52);
      ctx.setLineDash([]);
    };

    // Immediate fallback matching the map palette before image loads
    ctx.fillStyle = '#3d3d3d';
    ctx.fillRect(0, 0, ARENA_W, ARENA_H);
    drawOverlay();
    this.floorCanvas = off;

    const mapImg = new Image();
    mapImg.onload = () => {
      const targetCtx = off.getContext('2d');
      if (!targetCtx || mapImg.naturalWidth <= 0 || mapImg.naturalHeight <= 0) return;

      const scale = Math.max(ARENA_W / mapImg.naturalWidth, ARENA_H / mapImg.naturalHeight);
      const drawW = mapImg.naturalWidth * scale;
      const drawH = mapImg.naturalHeight * scale;
      const dx = (ARENA_W - drawW) / 2;
      const dy = (ARENA_H - drawH) / 2;

      targetCtx.fillStyle = '#3d3d3d';
      targetCtx.fillRect(0, 0, ARENA_W, ARENA_H);
      targetCtx.imageSmoothingEnabled = true;
      targetCtx.imageSmoothingQuality = 'high';
      targetCtx.drawImage(mapImg, dx, dy, drawW, drawH);

      // Draw overlay after map image
      const vignette = targetCtx.createRadialGradient(
        ARENA_W / 2,
        ARENA_H / 2,
        ARENA_H * 0.34,
        ARENA_W / 2,
        ARENA_H / 2,
        ARENA_W * 0.68
      );
      vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
      vignette.addColorStop(1, 'rgba(0, 0, 0, 0.34)');
      targetCtx.fillStyle = vignette;
      targetCtx.fillRect(0, 0, ARENA_W, ARENA_H);

      targetCtx.strokeStyle = 'rgba(226, 232, 240, 0.28)';
      targetCtx.lineWidth = 4;
      targetCtx.strokeRect(14, 14, ARENA_W - 28, ARENA_H - 28);

      targetCtx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
      targetCtx.setLineDash([22, 18]);
      targetCtx.lineWidth = 2;
      targetCtx.strokeRect(26, 26, ARENA_W - 52, ARENA_H - 52);
      targetCtx.setLineDash([]);

      if (!this.running) {
        this.render();
      }
    };
    mapImg.src = './assets/aistudio/____________320_20261202155151_f8a7dcb6.png';
  }

  private drawArenaFloor(ctx: CanvasRenderingContext2D) {
    if (this.floorCanvas) {
      ctx.drawImage(this.floorCanvas, 0, 0);
    }
  }

  private emitHud() {
    const hero = CHARACTERS[this.charId];
    const boss = ENEMIES[this.enemyId];
    const activeSkills = this.getActiveSkillsForPlayer();
    const activeCooldowns =
      this.charId === 'titan'
        ? this.pTitanBattleMode
          ? this.titanBattleCooldowns
          : this.titanNormalCooldowns
        : this.cooldowns;

    const isPhase2 = !this.isPvpMode && this.enemyId === 'astroufo' && this.eAstroPhase === 'phase2';
    const oppHero = CHARACTERS[this.pvpOpponentCharId];
    const bossName = this.isPvpMode
      ? `${this.pvpOpponentName} (${oppHero.name})`
      : isPhase2
        ? 'Deteiner + Сломанный UFO'
        : boss.name;
    const bossHp = isPhase2 ? Math.ceil(this.eHp + this.allyHp) : Math.ceil(this.eHp);
    const bossMaxHp = isPhase2 ? 150 + this.allyMaxHp : this.eMaxHp;
    const bossColor = this.isPvpMode ? oppHero.accentHex : boss.accentHex;

    this.onHudUpdate({
      playerName: hero.name,
      playerHp: Math.ceil(this.pHp),
      playerMaxHp: this.pMaxHp,
      playerShield: Math.ceil(this.pShield),
      playerMaxShield: this.pMaxShield,
      playerColor: hero.accentHex,
      bossName,
      bossHp,
      bossMaxHp,
      bossColor,
      cooldowns: [...activeCooldowns],
      maxCooldowns: activeSkills.map((s) => s.cooldown),
      activeSkills,
      titanBattleMode: this.charId === 'titan' && this.pTitanBattleMode,
      tvmanScreenMode: this.charId === 'tvman' ? this.pTvmanScreenMode : undefined,
      tvmanSwordLost: this.charId === 'tvman' && this.pTvmanSwordLost,
      speakermanCoreLaserActive: this.charId === 'speakerman' && this.pSpeakerCoreLaserActive,
      speakermanJetpackActive: this.charId === 'speakerman' && this.pSpeakerJetpackTimer > 0,
      cutsceneActive: !this.isPvpMode && this.enemyId === 'astroufo' && this.eAstroPhase === 'cutscene',
      damageDealt: Math.round(this.damageDealt),
      elapsedSeconds: this.elapsedSeconds,
    });
  }
}
