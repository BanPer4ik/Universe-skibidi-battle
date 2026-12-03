export type CharacterId = 'videotaper' | 'brute' | 'titan' | 'pcman' | 'executioner' | 'tvman';
export type EnemyId = 'gman4' | 'scientist' | 'skull' | 'detainer' | 'astroufo';
export type GamePhase = 'MENU' | 'PLAYING' | 'VICTORY' | 'DEFEAT';

export interface SkillDef {
  id: string;
  slot: number;
  name: string;
  shortLabel: string;
  keyHint: string;
  icon: string;
  cooldown: number; // seconds
  color: string;
}

export interface CharacterDef {
  id: CharacterId;
  name: string;
  maxHp: number;
  maxShield: number;
  speed: number;
  radius: number;
  accentHex: string;
  accentTailwind: string;
  cardBorderActive: string;
  buttonBg: string;
  summaryLines: { icon: string; text: string }[];
  skills: SkillDef[];
}

export interface EnemyDef {
  id: EnemyId;
  name: string;
  maxHp: number;
  speed: number;
  radius: number;
  accentHex: string;
  cardBorderActive: string;
  description: string;
}

export interface HudSnapshot {
  playerName: string;
  playerHp: number;
  playerMaxHp: number;
  playerShield: number;
  playerMaxShield: number;
  playerColor: string;
  bossName: string;
  bossHp: number;
  bossMaxHp: number;
  bossColor: string;
  cooldowns: number[];
  maxCooldowns: number[];
  activeSkills?: SkillDef[];
  titanBattleMode?: boolean;
  tvmanScreenMode?: 'red' | 'orange' | 'white';
  tvmanSwordLost?: boolean;
  cutsceneActive?: boolean;
  damageDealt: number;
  elapsedSeconds: number;
}

export interface BattleResult {
  outcome: 'VICTORY' | 'DEFEAT';
  charId: CharacterId;
  enemyId: EnemyId;
  damageDealt: number;
  elapsedSeconds: number;
  remainingHp: number;
}
