export enum GameState {
  START = 'START',
  PLAYING = 'PLAYING',
  PAUSED = 'PAUSED',
  GAMEOVER = 'GAMEOVER',
  LEVEL_CLEAR = 'LEVEL_CLEAR'
}

export enum CosmicEventType {
  NONE = 'NONE',
  ASTEROID_STORM = 'ASTEROID_STORM',
  SOLAR_SUPERCHARGE = 'SOLAR_SUPERCHARGE',
  NEBULA_DRIFT = 'NEBULA_DRIFT',
  HYPERSPACE_BOOST = 'HYPERSPACE_BOOST',
  NEBULA_FOG = 'NEBULA_FOG',
  AMBUSH_WAVE = 'AMBUSH_WAVE'
}

export interface LevelClearSummary {
  level: number;
  sectorName: string;
  sectorCodename: string;
  badgeIcon: string;
  themeColor: string;
  score: number;
  starsEarned: number;
  star1Score: number;
  star2Score: number;
  star3Score: number;
  scrapEarned: number;
  nextLevel: number;
  nextSectorName: string;
}

export interface PlayerStats {
  score: number;
  lives: number;
  maxLives: number;
  level: number;
  multiplier: number;
  combo: number;
  comboTimer: number;
  shields: number;
  maxShields: number;
  weaponLevel: number;
  activePowerUps: { [key: string]: number }; // PowerUp type -> duration left in ms
  scoreForNextLevel: number;
  bossActive: boolean;
  bossHealthPercent: number;
  bossIntroActive: boolean;
  cosmicEvent: CosmicEventType;
  bossName?: string;
  scrap?: number;
  perfectStreak?: number;
  perfectMultiplier?: number;
  empCooldown?: number;
  droneActive?: boolean;
  bossRaidTimeLeft?: number;
  sectorName?: string;
  sectorCodename?: string;
  sectorThemeColor?: string;
  hazardName?: string;
  badgeIcon?: string;
  levelClearSummary?: LevelClearSummary;
}

export enum PowerUpType {
  SHIELD_REGEN = 'SHIELD_REGEN',
  TRIPLE_SHOT = 'TRIPLE_SHOT',
  SLOW_MO = 'SLOW_MO',
  WEAPON_BOOST = 'WEAPON_BOOST',
  SCORE_MULTIPLIER = 'SCORE_MULTIPLIER',
  LASER_CANNONS = 'LASER_CANNONS',
  HOMING_ROCKETS = 'HOMING_ROCKETS',
  PLASMA_BEAMS = 'PLASMA_BEAMS',
  OVERDRIVE = 'OVERDRIVE'
}

export interface ScoreRecord {
  id: string;
  name: string;
  score: number;
  level: number;
  date: string;
}

export interface ChatMessage {
  id: string;
  sender: 'player' | 'copilot';
  text: string;
  timestamp: string;
}

export interface GameSettings {
  soundEnabled: boolean;
  musicEnabled: boolean;
  mouseControl: boolean;
  difficulty: 'easy' | 'normal' | 'hard';
}

