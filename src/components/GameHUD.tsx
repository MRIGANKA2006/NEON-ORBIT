import React from 'react';
import { PlayerStats, PowerUpType, CosmicEventType } from '../types';
import { Heart, Rocket, Shield, Zap, Sparkles, Volume2, VolumeX, Eye, Maximize, Minimize, AlertTriangle } from 'lucide-react';

interface GameHUDProps {
  stats: PlayerStats;
  highScore: number;
  soundEnabled: boolean;
  musicEnabled: boolean;
  mouseControl: boolean;
  isFullscreen: boolean;
  onToggleSound: () => void;
  onToggleMusic: () => void;
  onToggleControl: () => void;
  onToggleFullscreen: () => void;
  onPause: () => void;
  isPaused: boolean;
  onOpenLevelChart?: () => void;
}

export default function GameHUD({
  stats,
  highScore,
  soundEnabled,
  musicEnabled,
  mouseControl,
  isFullscreen,
  onToggleSound,
  onToggleMusic,
  onToggleControl,
  onToggleFullscreen,
  onPause,
  isPaused,
  onOpenLevelChart
}: GameHUDProps) {
  // Translate PowerUp keys to nice human titles and colors
  const getPowerUpDetails = (type: string) => {
    switch (type) {
      case PowerUpType.SHIELD_REGEN:
        return { label: 'Shield Rep', color: 'bg-emerald-500 shadow-emerald-500/50' };
      case PowerUpType.TRIPLE_SHOT:
        return { label: 'Triple Shot', color: 'bg-cyan-400 shadow-cyan-400/50' };
      case PowerUpType.SLOW_MO:
        return { label: 'Slow-Motion', color: 'bg-blue-600 shadow-blue-500/50' };
      case PowerUpType.WEAPON_BOOST:
        return { label: 'Rapid Fire', color: 'bg-fuchsia-500 shadow-fuchsia-500/50' };
      case PowerUpType.SCORE_MULTIPLIER:
        return { label: 'Double Score', color: 'bg-yellow-400 shadow-yellow-400/50' };
      case PowerUpType.LASER_CANNONS:
        return { label: 'Laser Cannon', color: 'bg-red-500 shadow-red-500/50' };
      case PowerUpType.HOMING_ROCKETS:
        return { label: 'Homing Rockets', color: 'bg-orange-500 shadow-orange-500/50' };
      case PowerUpType.PLASMA_BEAMS:
        return { label: 'Plasma Beam', color: 'bg-cyan-300 shadow-cyan-300/50' };
      case PowerUpType.OVERDRIVE:
        return { label: 'Overdrive', color: 'bg-pink-500 shadow-pink-500/50 animate-pulse' };
      default:
        return { label: 'Power-Up', color: 'bg-purple-500 shadow-purple-500/50' };
    }
  };

  // Convert shield value (0-100) to 5 segments
  const shieldPercent = stats.shields;
  const blockCount = 5;
  const filledBlocks = Math.round((shieldPercent / 100) * blockCount);

  // Calculate level progress
  const isBossLevel = stats.level % 5 === 0;
  const nextLevelTarget = stats.scoreForNextLevel;
  const pointsRequiredForCurrentLevel = 1500 * stats.level;
  const levelStartScore = nextLevelTarget - pointsRequiredForCurrentLevel;
  const currentProgressPoints = Math.max(0, stats.score - levelStartScore);
  const progressPercent = Math.min(100, Math.round((currentProgressPoints / pointsRequiredForCurrentLevel) * 100));

  return (
    <div className="absolute inset-0 pointer-events-none select-none font-mono flex flex-col justify-between p-4 z-10">
      
      {/* TOP HEADER HUD CORNERS */}
      <div className="flex justify-between items-start w-full gap-4">
        
        {/* Left Corner: Scores, Level Details, and Weapon Systems */}
        <div className="flex flex-col gap-1 md:gap-1.5 bg-slate-950/85 border border-cyan-500/20 p-1.5 md:p-2.5 rounded-lg pointer-events-auto shadow-[0_0_12px_rgba(6,182,212,0.15)] text-left min-w-[100px] sm:min-w-[140px] md:min-w-[160px]">
          <div>
            <span className="text-[7px] md:text-[8px] uppercase opacity-60 text-cyan-400 font-bold block leading-none mb-1">Score</span>
            <span className="text-sm sm:text-xl md:text-2xl font-bold tracking-tight text-cyan-300 block leading-none">
              {String(stats.score).padStart(7, '0')}
            </span>
          </div>
          <div className="text-[7px] md:text-[9px] opacity-60 text-slate-400">
            HI: {Math.max(highScore, stats.score).toLocaleString()}
          </div>
          <div className="flex justify-between items-center gap-1 md:gap-2 border-t border-slate-800/60 pt-1 md:pt-1.5 mt-0.5">
            <div className="flex items-center gap-1 truncate max-w-[120px]">
              <span className="text-[10px]">{stats.badgeIcon || '🪐'}</span>
              <span
                className="text-[8px] md:text-[9px] font-bold truncate tracking-tight"
                style={{ color: stats.sectorThemeColor || '#00e1ff' }}
              >
                {stats.sectorName || `SEC-${String(stats.level).padStart(2, '0')}`}
              </span>
            </div>
            <span className="px-1 md:px-1.5 py-0.5 bg-cyan-950/60 border border-cyan-500/10 rounded text-[7px] md:text-[8px] font-black text-white italic shrink-0">
              X{stats.multiplier}
            </span>
          </div>
          <div className="text-[7px] md:text-[8px] text-pink-500 border-t border-slate-800/60 pt-1 md:pt-1.5 flex items-center gap-1 font-bold">
            <Rocket className="w-2 md:w-2.5 h-2 md:h-2.5 text-pink-500 animate-pulse shrink-0" />
            <span className="truncate">MK-{stats.weaponLevel} LASERS</span>
          </div>
          {stats.perfectStreak !== undefined && stats.perfectStreak > 0 && (
            <div className="text-[7px] md:text-[8px] text-emerald-400 border-t border-slate-800/60 pt-1 md:pt-1.5 flex items-center gap-1 font-bold">
              <Sparkles className="w-2 md:w-2.5 h-2 md:h-2.5 text-emerald-400 animate-pulse shrink-0" />
              <span className="truncate">PERFECT X{stats.perfectMultiplier} ({stats.perfectStreak})</span>
            </div>
          )}
          {stats.empCooldown !== undefined && stats.empCooldown !== null && (
            <button
              onClick={() => {
                window.dispatchEvent(new Event('trigger-emp'));
              }}
              className={`text-[7px] md:text-[8px] border-t border-slate-800/60 pt-1 md:pt-1.5 flex items-center gap-1 font-bold w-full text-left transition-colors cursor-pointer ${
                stats.empCooldown > 0 
                  ? 'text-slate-500 hover:text-slate-400' 
                  : 'text-yellow-400 hover:text-yellow-300'
              }`}
            >
              <Zap className={`w-2 md:w-2.5 h-2 md:h-2.5 shrink-0 ${stats.empCooldown > 0 ? 'text-slate-500' : 'text-yellow-400 animate-pulse'}`} />
              <span className={stats.empCooldown > 0 ? 'text-slate-500' : 'text-yellow-400 animate-pulse truncate'}>
                {stats.empCooldown > 0 ? `EMP LCK (${Math.ceil(stats.empCooldown / 1000)}s)` : 'EMP READY [E/CLICK]'}
              </span>
            </button>
          )}
        </div>

        {/* Center Section: Progress or Boss HP Bar */}
        <div className="flex-1 max-w-[180px] md:max-w-xs mx-auto w-full flex flex-col justify-center pointer-events-auto gap-2">
          {stats.bossRaidTimeLeft !== undefined && stats.bossRaidTimeLeft > 0 && (
            <div className="w-full text-center bg-rose-950/90 border border-rose-500/60 p-1 rounded-md shadow-[0_0_10px_rgba(239,68,68,0.3)] animate-pulse">
              <div className="text-[8px] md:text-[9px] font-black tracking-widest text-rose-300 flex items-center justify-center gap-1">
                <AlertTriangle className="w-2.5 h-2.5 text-rose-400 shrink-0 animate-bounce" />
                <span>RAID TIME: {stats.bossRaidTimeLeft}S</span>
              </div>
            </div>
          )}
          {stats.bossActive ? (
            <div className="w-full space-y-1 text-center bg-slate-950/80 border border-rose-500/40 p-2 rounded-lg shadow-[0_0_8px_rgba(244,63,94,0.15)] animate-pulse">
              <div className="flex justify-center items-center gap-1.5 text-[8px] font-black tracking-wider text-rose-500">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-ping" />
                <span>BOSS COMBAT SIGNAL ENCRYPTED</span>
              </div>
            </div>
          ) : isBossLevel ? (
            <div className="w-full space-y-1 text-center bg-slate-950/80 border border-rose-500/20 p-2 rounded-lg">
              <div className="flex justify-between items-center text-[8px] font-black tracking-wider text-rose-400">
                <span className="animate-pulse">CRITICAL SCAN</span>
                <span>0%</span>
              </div>
              <div className="w-full h-1.5 bg-slate-950/80 border border-rose-500/30 rounded overflow-hidden p-[1px]">
                <div
                  className="h-full bg-rose-500/20 rounded"
                  style={{ width: `0%` }}
                />
              </div>
            </div>
          ) : (
            <div className="w-full space-y-1 bg-slate-950/85 border border-cyan-500/20 p-2 rounded-lg shadow-[0_0_12px_rgba(6,182,212,0.15)]">
              <div className="flex justify-between items-center text-[8px] font-bold text-cyan-400 tracking-wider">
                <span>PROGRESS</span>
                <span>{progressPercent}%</span>
              </div>
              <div className="w-full h-1.5 bg-cyan-950/30 border border-cyan-500/25 rounded-full overflow-hidden p-[1px]">
                <div
                  className="h-full bg-gradient-to-r from-cyan-500 to-cyan-300 rounded-full shadow-[0_0_6px_rgba(34,211,238,0.4)] transition-all duration-500"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Right Corner: Shield Integrity, Lives/Hearts, Sound, Control, and Pause Button */}
        <div className="flex flex-col gap-1 md:gap-1.5 bg-slate-950/85 border border-cyan-500/20 p-1.5 md:p-2.5 rounded-lg pointer-events-auto shadow-[0_0_12px_rgba(6,182,212,0.15)] items-end min-w-[110px] sm:min-w-[150px] md:min-w-[170px]">
          {/* Shield Integrity */}
          <div className="flex flex-col items-end gap-1">
            <span className="text-[7px] md:text-[9px] font-bold uppercase tracking-wide text-cyan-300/90 leading-none">
              Shield: {stats.shields}%
            </span>
            <div className="flex gap-0.5">
              {Array.from({ length: blockCount }).map((_, idx) => {
                const isFilled = idx < filledBlocks;
                return (
                  <div
                    key={idx}
                    className={`w-3 md:w-4 h-1 md:h-1.5 transition-all duration-300 rounded-[1px] ${
                      isFilled
                        ? 'bg-cyan-400 shadow-[0_0_4px_#22d3ee]'
                        : 'bg-slate-900 border border-slate-800'
                    }`}
                  />
                );
              })}
            </div>
          </div>

          {/* Lives / Hull */}
          <div className="flex items-center gap-1 border-t border-slate-800/60 pt-1 md:pt-1.5 w-full justify-between">
            <span className="text-[7px] md:text-[8px] text-slate-500 uppercase">HULLS</span>
            <div className="flex items-center gap-0.5 md:gap-1">
              {Array.from({ length: stats.maxLives }).map((_, idx) => (
                <Heart
                  key={idx}
                  className={`w-2.5 h-2.5 md:w-3 md:h-3 transition-all ${
                    idx < stats.lives
                      ? 'text-rose-500 fill-rose-500 animate-pulse drop-shadow-[0_0_3px_rgba(244,63,94,0.4)]'
                      : 'text-slate-800'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Pause Button */}
          <button
            onClick={onPause}
            className="w-full mt-2 px-2 md:px-3 py-1.5 md:py-1 border border-white/20 bg-white/5 hover:bg-white/10 text-[8px] md:text-[9px] uppercase tracking-[0.15em] font-black text-white rounded transition-all cursor-pointer active:scale-95 touch-manipulation min-h-[30px] md:min-h-0 flex items-center justify-center"
          >
            {isPaused ? 'RESUME' : 'PAUSE'}
          </button>
        </div>

      </div>

      {/* COSMIC EVENT ANOMALY WARNING BANNER */}
      {stats.cosmicEvent !== CosmicEventType.NONE && !stats.bossActive && (
        <div className="absolute top-24 left-1/2 -translate-x-1/2 bg-slate-950/95 border border-amber-500/50 px-4 py-2 rounded-lg shadow-[0_0_15px_rgba(245,158,11,0.25)] flex items-center gap-2.5 pointer-events-auto max-w-[90%] sm:max-w-md animate-pulse z-20">
          <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
          <div className="flex flex-col text-left">
            <span className="text-[7px] tracking-[0.2em] font-black text-amber-400 uppercase">
              • COSMIC ANOMALY IN EFFECT •
            </span>
            <span className="text-[9px] sm:text-[10px] font-black text-white tracking-wider leading-tight">
              {stats.cosmicEvent === CosmicEventType.ASTEROID_STORM && "SECTOR ASTEROID STORM: DOUBLE MULTIPLIER BUILD!"}
              {stats.cosmicEvent === CosmicEventType.SOLAR_SUPERCHARGE && "SOLAR PLASMA EMISSION: DOUBLE FIRE SPEED!"}
              {stats.cosmicEvent === CosmicEventType.NEBULA_DRIFT && "QUANTUM NEBULA SLIP: CHRONAL DILATION ACTIVE!"}
              {stats.cosmicEvent === CosmicEventType.HYPERSPACE_BOOST && "HYPERSPACE SLINGSHOT: YIELD GAINS TRIPLED (3.0X)!"}
            </span>
          </div>
        </div>
      )}

      {/* LARGE BOSS HEALTH BAR AT THE TOP (WIDESCREEN ARCADE STYLE) */}
      {stats.bossActive && (
        <div className="absolute top-24 left-1/2 -translate-x-1/2 w-[90%] max-w-md sm:max-w-xl md:max-w-2xl bg-slate-950/95 border-2 border-red-500/40 p-3 sm:p-3.5 rounded-lg shadow-[0_0_25px_rgba(239,68,68,0.35)] pointer-events-auto flex flex-col gap-1.5 z-20">
          <div className="flex justify-between items-end">
            <div className="flex flex-col text-left">
              <span className="text-[7px] sm:text-[9px] uppercase tracking-[0.3em] font-black text-rose-500 animate-pulse">
                • SECTOR OVERLORD ENGAGED •
              </span>
              <span className="text-xs sm:text-base font-black tracking-widest text-white italic drop-shadow-[0_0_5px_rgba(239,68,68,0.5)]">
                {stats.bossName || 'VOID TITAN: "CONSUMER OF STARS"'}
              </span>
            </div>
            <div className="flex flex-col items-end text-right">
              <span className="text-[7px] sm:text-[9px] uppercase tracking-[0.2em] text-slate-400">
                Integrity Phase {stats.bossHealthPercent > 75 ? 'I' : stats.bossHealthPercent > 50 ? 'II' : stats.bossHealthPercent > 25 ? 'III' : 'IV'}
              </span>
              <span className="text-xs sm:text-sm font-black text-rose-400 font-mono">
                {Math.round(stats.bossHealthPercent)}% HP
              </span>
            </div>
          </div>
          
          {/* Large custom health progress container */}
          <div className="w-full h-3 sm:h-4 bg-slate-950 border border-rose-500/50 rounded overflow-hidden p-[2px] relative">
            {/* Horizontal Grid Tick Marks on Health Bar to make it look highly tactical and detailed */}
            <div className="absolute inset-0 flex justify-between pointer-events-none z-10 px-1">
              {Array.from({ length: 12 }).map((_, idx) => (
                <div key={idx} className="w-[1px] h-full bg-black/40" />
              ))}
            </div>

            <div
              className="h-full bg-gradient-to-r from-red-700 via-rose-500 to-amber-400 rounded-sm shadow-[0_0_12px_rgba(239,68,68,0.85)] transition-all duration-100 ease-out"
              style={{ width: `${Math.max(0, Math.min(100, stats.bossHealthPercent))}%` }}
            />
          </div>

          <div className="flex justify-between text-[7px] sm:text-[8px] font-bold text-slate-500 tracking-wider">
            <span>ARMOR REINFORCED</span>
            <span>SHIELDS CRITICAL</span>
          </div>
        </div>
      )}

      {/* MID/BOTTOM SECTION - ACTIVE POWER-UP TOASTS FLOATING */}
      <div className="flex flex-col justify-end pb-4 w-full">
        <div className="flex flex-wrap gap-2 justify-center w-full pointer-events-auto">
          {Object.entries(stats.activePowerUps).map(([type, duration]) => {
            if (duration <= 0) return null;
            const details = getPowerUpDetails(type);
            return (
              <div
                key={type}
                className="flex items-center gap-2 bg-slate-950/90 px-3 py-1.5 rounded border border-cyan-500/30 shadow-[0_0_10px_rgba(34,211,238,0.15)] shrink-0"
              >
                <span className="text-[9px] text-cyan-300 uppercase font-bold tracking-wider leading-none">
                  {details.label}
                </span>
                <div className="w-12 h-1 bg-slate-900 rounded-full overflow-hidden">
                  <div
                    className={`h-full ${details.color}`}
                    style={{ width: `${Math.max(0, Math.min(100, (duration / 10000) * 100))}%` }}
                  ></div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

    </div>
  );
}
