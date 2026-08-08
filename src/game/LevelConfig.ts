import { CosmicEventType } from '../types';

export interface LevelConfig {
  level: number;
  name: string;
  subtitle: string;
  codename: string;
  themeColor: string; // CSS hex color string (e.g. '#00e1ff')
  bgHex: number; // Three.js background hex color
  fogHex: number; // Three.js fog hex color
  ambientLightHex: number;
  dirLightHex: number;
  starColorHex: number;
  cosmicEvent: CosmicEventType;
  hazardName: string;
  hazardDescription: string;
  scoreRequirement: number;
  asteroidFrequency: number; // Multiplier
  spawnIntervalMs: number;
  enemySpeedMultiplier: number;
  enemyRatios: {
    scout: number;
    fast: number;
    heavy: number;
    shielded: number;
  };
  scrapMultiplier: number;
  isBossLevel: boolean;
  bossType?: number; // 0: Void Titan, 1: Nebula Reaper, 2: Sovereign Titan
  bossName?: string;
  badgeIcon: string;
  star1Score: number;
  star2Score: number;
  star3Score: number;
}

const PRESET_LEVELS: LevelConfig[] = [
  {
    level: 1,
    name: 'ASTRAEA BELT',
    subtitle: 'Asteroid Swarm & Interceptor Patrol',
    codename: 'SEC-01: OUTER RIM',
    themeColor: '#00e1ff',
    bgHex: 0x050c1e,
    fogHex: 0x040d22,
    ambientLightHex: 0x223855,
    dirLightHex: 0x00e1ff,
    starColorHex: 0x66ccff,
    cosmicEvent: CosmicEventType.NONE,
    hazardName: 'Standard Asteroid Swarm',
    hazardDescription: 'Standard outer-rim sector. Dense asteroid debris field with basic scout interceptor patrols.',
    scoreRequirement: 1000,
    asteroidFrequency: 1.0,
    spawnIntervalMs: 1600,
    enemySpeedMultiplier: 1.0,
    enemyRatios: { scout: 0.8, fast: 0.2, heavy: 0.0, shielded: 0.0 },
    scrapMultiplier: 1.0,
    isBossLevel: false,
    badgeIcon: '🪐',
    star1Score: 600,
    star2Score: 1000,
    star3Score: 1800
  },
  {
    level: 2,
    name: 'NEBULA ABYSS',
    subtitle: 'Thick Cosmic Fog & Fast Stealth Assassins',
    codename: 'SEC-02: DENSE DUST CLOUD',
    themeColor: '#a855f7',
    bgHex: 0x120524,
    fogHex: 0x16072e,
    ambientLightHex: 0x3d1a66,
    dirLightHex: 0xc084fc,
    starColorHex: 0xe9d5ff,
    cosmicEvent: CosmicEventType.NEBULA_FOG,
    hazardName: 'Ionized Fog (-30% Vis)',
    hazardDescription: 'Ionized gas clouds dampen sensor range. Fast stealth assassins attack from high-density purple fog.',
    scoreRequirement: 2200,
    asteroidFrequency: 0.8,
    spawnIntervalMs: 1400,
    enemySpeedMultiplier: 1.1,
    enemyRatios: { scout: 0.3, fast: 0.6, heavy: 0.1, shielded: 0.0 },
    scrapMultiplier: 1.25,
    isBossLevel: false,
    badgeIcon: '🌌',
    star1Score: 1400,
    star2Score: 2200,
    star3Score: 3500
  },
  {
    level: 3,
    name: 'HELIOS FLARE',
    subtitle: 'Solar Supercharge & High-Heat Lasers',
    codename: 'SEC-03: SOLAR RADIATION SURGE',
    themeColor: '#f97316',
    bgHex: 0x241003,
    fogHex: 0x2e1404,
    ambientLightHex: 0x663300,
    dirLightHex: 0xfb923c,
    starColorHex: 0xffedd5,
    cosmicEvent: CosmicEventType.SOLAR_SUPERCHARGE,
    hazardName: 'Solar Flare Supercharge',
    hazardDescription: 'Extreme solar radiation intensity. Blaster capacitors fire supercharged plasma, but enemy fire rates spike!',
    scoreRequirement: 3600,
    asteroidFrequency: 0.5,
    spawnIntervalMs: 1250,
    enemySpeedMultiplier: 1.15,
    enemyRatios: { scout: 0.2, fast: 0.4, heavy: 0.4, shielded: 0.0 },
    scrapMultiplier: 1.5,
    isBossLevel: false,
    badgeIcon: '☀️',
    star1Score: 2500,
    star2Score: 3600,
    star3Score: 5200
  },
  {
    level: 4,
    name: 'CYGNUS MINEFIELD',
    subtitle: 'Gravity Drag & Accelerated Asteroid Storm',
    codename: 'SEC-04: GRAVITATIONAL RIFT',
    themeColor: '#10b981',
    bgHex: 0x032415,
    fogHex: 0x042e1b,
    ambientLightHex: 0x0a5c36,
    dirLightHex: 0x34d399,
    starColorHex: 0xd1fae5,
    cosmicEvent: CosmicEventType.ASTEROID_STORM,
    hazardName: 'Gravity Drag & Heavy Storm',
    hazardDescription: 'Gravitational distortion causes drift. Accelerated high-density asteroid clusters and shielded snipers incoming!',
    scoreRequirement: 5200,
    asteroidFrequency: 2.2,
    spawnIntervalMs: 1100,
    enemySpeedMultiplier: 1.2,
    enemyRatios: { scout: 0.2, fast: 0.3, heavy: 0.2, shielded: 0.3 },
    scrapMultiplier: 1.75,
    isBossLevel: false,
    badgeIcon: '☄️',
    star1Score: 3800,
    star2Score: 5200,
    star3Score: 7500
  },
  {
    level: 5,
    name: 'VOID TITAN LAIR',
    subtitle: 'BOSS RAID: Class IV Dreadnought',
    codename: 'SEC-05: OVERLORD DOMAIN',
    themeColor: '#ef4444',
    bgHex: 0x2b040a,
    fogHex: 0x36050d,
    ambientLightHex: 0x660a1a,
    dirLightHex: 0xf87171,
    starColorHex: 0xfecdd3,
    cosmicEvent: CosmicEventType.NONE,
    hazardName: 'BOSS RAID: Void Titan',
    hazardDescription: 'Flagship Void Titan sector. Heavy energy shield matrix and dual scatter cannon batteries!',
    scoreRequirement: 7000,
    asteroidFrequency: 0.2,
    spawnIntervalMs: 1000,
    enemySpeedMultiplier: 1.25,
    enemyRatios: { scout: 0.0, fast: 0.0, heavy: 0.0, shielded: 0.0 },
    scrapMultiplier: 2.0,
    isBossLevel: true,
    bossType: 0,
    bossName: 'VOID TITAN',
    badgeIcon: '👑',
    star1Score: 5500,
    star2Score: 7000,
    star3Score: 10000
  },
  {
    level: 6,
    name: 'QUANTUM SINGULARITY',
    subtitle: 'Black Hole Horizon & Stealth Interceptors',
    codename: 'SEC-06: WARP RIFT',
    themeColor: '#3b82f6',
    bgHex: 0x051336,
    fogHex: 0x071947,
    ambientLightHex: 0x1a3b8b,
    dirLightHex: 0x60a5fa,
    starColorHex: 0xdbeafe,
    cosmicEvent: CosmicEventType.HYPERSPACE_BOOST,
    hazardName: 'Black Hole Gravitational Pull',
    hazardDescription: 'Gravitational singularity warps ship momentum. Hyper-agile stealth cruisers attack in pairs.',
    scoreRequirement: 9000,
    asteroidFrequency: 1.0,
    spawnIntervalMs: 1000,
    enemySpeedMultiplier: 1.3,
    enemyRatios: { scout: 0.1, fast: 0.5, heavy: 0.2, shielded: 0.2 },
    scrapMultiplier: 2.2,
    isBossLevel: false,
    badgeIcon: '🌀',
    star1Score: 7200,
    star2Score: 9000,
    star3Score: 12500
  },
  {
    level: 7,
    name: 'ORION FLAK SECTOR',
    subtitle: 'Heavy Flak Cruisers & Ambush Squadrons',
    codename: 'SEC-07: HEAVY ARTILLERY ZONE',
    themeColor: '#eab308',
    bgHex: 0x292003,
    fogHex: 0x332804,
    ambientLightHex: 0x66520a,
    dirLightHex: 0xfacc15,
    starColorHex: 0xfef08a,
    cosmicEvent: CosmicEventType.AMBUSH_WAVE,
    hazardName: 'Flak Suppression Matrix',
    hazardDescription: 'Fortified defense perimeter. Heavy carrier cruisers lay down continuous flak suppression and sudden ambush waves.',
    scoreRequirement: 11200,
    asteroidFrequency: 0.6,
    spawnIntervalMs: 900,
    enemySpeedMultiplier: 1.35,
    enemyRatios: { scout: 0.1, fast: 0.2, heavy: 0.4, shielded: 0.3 },
    scrapMultiplier: 2.5,
    isBossLevel: false,
    badgeIcon: '💥',
    star1Score: 9200,
    star2Score: 11200,
    star3Score: 15500
  },
  {
    level: 8,
    name: 'SUPERNOVA CORE',
    subtitle: 'Scorching Thermal Plasma & Shield Bleed',
    codename: 'SEC-08: THERMONUCLEAR SURGE',
    themeColor: '#f43f5e',
    bgHex: 0x2b0512,
    fogHex: 0x360717,
    ambientLightHex: 0x700e2e,
    dirLightHex: 0xfb7185,
    starColorHex: 0xffe4e6,
    cosmicEvent: CosmicEventType.SOLAR_SUPERCHARGE,
    hazardName: 'Thermal Shield Bleed (+3x Scrap)',
    hazardDescription: 'Scorching stellar core heat degrades shield recharge times, but yields tripled scrap drops!',
    scoreRequirement: 13600,
    asteroidFrequency: 0.4,
    spawnIntervalMs: 850,
    enemySpeedMultiplier: 1.4,
    enemyRatios: { scout: 0.0, fast: 0.4, heavy: 0.3, shielded: 0.3 },
    scrapMultiplier: 3.0,
    isBossLevel: false,
    badgeIcon: '🔥',
    star1Score: 11500,
    star2Score: 13600,
    star3Score: 18500
  },
  {
    level: 9,
    name: 'CHRONOS RIFT',
    subtitle: 'Time Drag (-30% Speed) & Hunter Fleets',
    codename: 'SEC-09: TEMPORAL DISTORTION',
    themeColor: '#06b6d4',
    bgHex: 0x03222b,
    fogHex: 0x042c38,
    ambientLightHex: 0x0b576e,
    dirLightHex: 0x22d3ee,
    starColorHex: 0xcffafe,
    cosmicEvent: CosmicEventType.NEBULA_DRIFT,
    hazardName: 'Temporal Dilation Void',
    hazardDescription: 'Time dilation fields alter projectile velocity. Elite hunter squadrons spawn in aggressive formations.',
    scoreRequirement: 16200,
    asteroidFrequency: 1.2,
    spawnIntervalMs: 800,
    enemySpeedMultiplier: 1.45,
    enemyRatios: { scout: 0.0, fast: 0.4, heavy: 0.3, shielded: 0.3 },
    scrapMultiplier: 3.25,
    isBossLevel: false,
    badgeIcon: '⏳',
    star1Score: 13800,
    star2Score: 16200,
    star3Score: 22000
  },
  {
    level: 10,
    name: 'NEBULA REAPER DUNGEON',
    subtitle: 'BOSS RAID: Stealth Guardian Reaper',
    codename: 'SEC-10: GUARDIAN STRONGHOLD',
    themeColor: '#d946ef',
    bgHex: 0x2b032a,
    fogHex: 0x360435,
    ambientLightHex: 0x6e096c,
    dirLightHex: 0xe879f9,
    starColorHex: 0xfae8ff,
    cosmicEvent: CosmicEventType.NONE,
    hazardName: 'BOSS RAID: Nebula Reaper',
    hazardDescription: 'High-speed stealth Boss. Cloaks inside purple gas clouds to launch barrage after barrage of homing missiles!',
    scoreRequirement: 19000,
    asteroidFrequency: 0.2,
    spawnIntervalMs: 750,
    enemySpeedMultiplier: 1.5,
    enemyRatios: { scout: 0.0, fast: 0.0, heavy: 0.0, shielded: 0.0 },
    scrapMultiplier: 3.5,
    isBossLevel: true,
    bossType: 1,
    bossName: 'NEBULA REAPER',
    badgeIcon: '☠️',
    star1Score: 16000,
    star2Score: 19000,
    star3Score: 26000
  },
  {
    level: 11,
    name: 'COMET TAIL AVALANCHE',
    subtitle: 'Ice Debris Storm & Suicide Drones',
    codename: 'SEC-11: CRYOGENIC FIELD',
    themeColor: '#38bdf8',
    bgHex: 0x031d2b,
    fogHex: 0x042538,
    ambientLightHex: 0x0b4b6e,
    dirLightHex: 0x38bdf8,
    starColorHex: 0xe0f2fe,
    cosmicEvent: CosmicEventType.ASTEROID_STORM,
    hazardName: 'Cryogenic Ice Avalanche',
    hazardDescription: 'Comet fragment field. Massive ice asteroids crush hull armor; fast suicide drones approach from flanks.',
    scoreRequirement: 22000,
    asteroidFrequency: 2.8,
    spawnIntervalMs: 700,
    enemySpeedMultiplier: 1.55,
    enemyRatios: { scout: 0.0, fast: 0.5, heavy: 0.2, shielded: 0.3 },
    scrapMultiplier: 3.75,
    isBossLevel: false,
    badgeIcon: '🧊',
    star1Score: 18500,
    star2Score: 22000,
    star3Score: 30000
  },
  {
    level: 12,
    name: 'CYBER GRID VOID',
    subtitle: 'High-Voltage Laser Grid & Ambush Waves',
    codename: 'SEC-12: HIGH-VOLTAGE MATRIX',
    themeColor: '#84cc16',
    bgHex: 0x122403,
    fogHex: 0x172e04,
    ambientLightHex: 0x315c0a,
    dirLightHex: 0xa3e635,
    starColorHex: 0xecfccb,
    cosmicEvent: CosmicEventType.AMBUSH_WAVE,
    hazardName: 'Laser Grid Matrix Barriers',
    hazardDescription: 'Digital grid matrix sector. High-voltage energy barriers limit room for tactical dogfighting.',
    scoreRequirement: 25200,
    asteroidFrequency: 0.5,
    spawnIntervalMs: 650,
    enemySpeedMultiplier: 1.6,
    enemyRatios: { scout: 0.0, fast: 0.3, heavy: 0.3, shielded: 0.4 },
    scrapMultiplier: 4.0,
    isBossLevel: false,
    badgeIcon: '⚡',
    star1Score: 21500,
    star2Score: 25200,
    star3Score: 34000
  },
  {
    level: 13,
    name: 'COSMIC RAY BELT',
    subtitle: 'Gamma Ray Shield Bleed & 2x Powerups',
    codename: 'SEC-13: GAMMA RADIATION',
    themeColor: '#c084fc',
    bgHex: 0x1c032b,
    fogHex: 0x230438,
    ambientLightHex: 0x4a0b6e,
    dirLightHex: 0xd8b4fe,
    starColorHex: 0xf3e8ff,
    cosmicEvent: CosmicEventType.HYPERSPACE_BOOST,
    hazardName: 'Gamma Radiation Surge',
    hazardDescription: 'Intermittent gamma radiation spikes drain shields slowly, but tactical powerup drop rates are doubled!',
    scoreRequirement: 28600,
    asteroidFrequency: 0.8,
    spawnIntervalMs: 600,
    enemySpeedMultiplier: 1.65,
    enemyRatios: { scout: 0.0, fast: 0.3, heavy: 0.3, shielded: 0.4 },
    scrapMultiplier: 4.5,
    isBossLevel: false,
    badgeIcon: '⚛️',
    star1Score: 24500,
    star2Score: 28600,
    star3Score: 38000
  },
  {
    level: 14,
    name: 'DREAD CITADEL GATE',
    subtitle: 'Fortified Shielded Carrier Armadas',
    codename: 'SEC-14: ARMOR MATRIX',
    themeColor: '#f59e0b',
    bgHex: 0x2b1b03,
    fogHex: 0x362204,
    ambientLightHex: 0x6e470a,
    dirLightHex: 0xfbbf24,
    starColorHex: 0xfef3c7,
    cosmicEvent: CosmicEventType.AMBUSH_WAVE,
    hazardName: 'Fortified Defense Armada',
    hazardDescription: 'Outer defenses of the Sovereign Titan Fortress. Waves of heavy shielded battle cruisers blocking entry.',
    scoreRequirement: 32200,
    asteroidFrequency: 0.5,
    spawnIntervalMs: 550,
    enemySpeedMultiplier: 1.7,
    enemyRatios: { scout: 0.0, fast: 0.1, heavy: 0.4, shielded: 0.5 },
    scrapMultiplier: 5.0,
    isBossLevel: false,
    badgeIcon: '🛡️',
    star1Score: 28000,
    star2Score: 32200,
    star3Score: 43000
  },
  {
    level: 15,
    name: 'SOVEREIGN TITAN STRONGHOLD',
    subtitle: 'FINAL BOSS RAID: Sovereign Supernova',
    codename: 'SEC-15: APOCALYPTIC CORE',
    themeColor: '#dc2626',
    bgHex: 0x360202,
    fogHex: 0x470303,
    ambientLightHex: 0x8b0808,
    dirLightHex: 0xef4444,
    starColorHex: 0xfee2e2,
    cosmicEvent: CosmicEventType.NONE,
    hazardName: 'FINAL BOSS: Sovereign Titan',
    hazardDescription: 'Final Sector Fortress! Multi-phase Titan with planetary fusion reactor and orbital apocalyptic laser!',
    scoreRequirement: 36000,
    asteroidFrequency: 0.1,
    spawnIntervalMs: 500,
    enemySpeedMultiplier: 1.75,
    enemyRatios: { scout: 0.0, fast: 0.0, heavy: 0.0, shielded: 0.0 },
    scrapMultiplier: 6.0,
    isBossLevel: true,
    bossType: 2,
    bossName: 'STELLAR GOLIATH',
    badgeIcon: '🌟',
    star1Score: 30000,
    star2Score: 36000,
    star3Score: 50000
  }
];

const THEME_COLORS = ['#00e1ff', '#a855f7', '#f97316', '#10b981', '#ef4444', '#3b82f6', '#eab308', '#06b6d4', '#d946ef', '#84cc16'];
const BG_HEXES = [0x050c1e, 0x120524, 0x241003, 0x032415, 0x2b040a, 0x051336, 0x292003, 0x03222b, 0x2b032a, 0x122403];
const FOG_HEXES = [0x040d22, 0x16072e, 0x2e1404, 0x042e1b, 0x36050d, 0x071947, 0x332804, 0x042c38, 0x360435, 0x172e04];
const BADGE_ICONS = ['🪐', '🌌', '☀️', '☄️', '👑', '🌀', '💥', '🔥', '⏳', '☠️', '🧊', '⚡', '⚛️', '🛡️', '🌟'];

/**
 * Returns complete configuration for any Level 1..100+
 */
export function getLevelConfig(level: number): LevelConfig {
  const targetLevel = Math.max(1, Math.floor(level));
  const preset = PRESET_LEVELS.find(p => p.level === targetLevel);
  if (preset) return preset;

  // Procedurally generate level configs beyond level 15
  const isBossLevel = targetLevel % 5 === 0;
  const bossTypeIndex = Math.floor((targetLevel / 5) - 1) % 3;
  const bossNames = ['VOID TITAN', 'NEBULA REAPER', 'STELLAR GOLIATH'];

  const colorIndex = (targetLevel - 1) % THEME_COLORS.length;
  const themeColor = THEME_COLORS[colorIndex];
  const bgHex = BG_HEXES[colorIndex];
  const fogHex = FOG_HEXES[colorIndex];
  const icon = BADGE_ICONS[(targetLevel - 1) % BADGE_ICONS.length];

  const scoreRequirement = 36000 + Math.floor((targetLevel - 15) * 4500);
  const events = [
    CosmicEventType.ASTEROID_STORM,
    CosmicEventType.SOLAR_SUPERCHARGE,
    CosmicEventType.NEBULA_DRIFT,
    CosmicEventType.HYPERSPACE_BOOST,
    CosmicEventType.NEBULA_FOG,
    CosmicEventType.AMBUSH_WAVE
  ];
  const cosmicEvent = isBossLevel ? CosmicEventType.NONE : events[(targetLevel - 1) % events.length];

  return {
    level: targetLevel,
    name: isBossLevel ? `DEEP VOID TITAN ${targetLevel}` : `HYPER SECTOR ${targetLevel}`,
    subtitle: isBossLevel ? `BOSS RAID: Level ${targetLevel} Overlord` : `Deep Space Sector ${targetLevel} Hazardous Void`,
    codename: `SEC-${String(targetLevel).padStart(2, '0')}: DEEP SPACE`,
    themeColor,
    bgHex,
    fogHex,
    ambientLightHex: 0x333355,
    dirLightHex: 0xffffff,
    starColorHex: 0x88ccff,
    cosmicEvent,
    hazardName: isBossLevel ? `BOSS RAID: ${bossNames[bossTypeIndex]}` : `Deep Space Hazard Level ${targetLevel}`,
    hazardDescription: `Ultra-high difficulty deep space quadrant. Accelerated enemy formations and environmental anomaly active.`,
    scoreRequirement,
    asteroidFrequency: isBossLevel ? 0.2 : 1.5,
    spawnIntervalMs: Math.max(300, 1500 - targetLevel * 30),
    enemySpeedMultiplier: 1.0 + Math.pow(targetLevel, 0.4) * 0.15,
    enemyRatios: isBossLevel
      ? { scout: 0, fast: 0, heavy: 0, shielded: 0 }
      : { scout: 0.1, fast: 0.3, heavy: 0.3, shielded: 0.3 },
    scrapMultiplier: 1.0 + targetLevel * 0.3,
    isBossLevel,
    bossType: isBossLevel ? bossTypeIndex : undefined,
    bossName: isBossLevel ? bossNames[bossTypeIndex] : undefined,
    badgeIcon: isBossLevel ? '👑' : icon,
    star1Score: Math.floor(scoreRequirement * 0.8),
    star2Score: scoreRequirement,
    star3Score: Math.floor(scoreRequirement * 1.4)
  };
}

/**
 * Returns total list of primary roadmap levels for display on the Level Chart
 */
export function getAllRoadmapLevels(maxLevelToShow: number = 20): LevelConfig[] {
  const levels: LevelConfig[] = [];
  for (let i = 1; i <= Math.max(15, maxLevelToShow); i++) {
    levels.push(getLevelConfig(i));
  }
  return levels;
}
