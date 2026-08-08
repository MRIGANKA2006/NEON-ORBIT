import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  getLevelConfig,
  getAllRoadmapLevels,
  LevelConfig
} from '../game/LevelConfig';
import {
  Rocket,
  Shield,
  Zap,
  Target,
  Award,
  Lock,
  Unlock,
  CheckCircle2,
  ChevronRight,
  Flame,
  AlertTriangle,
  Sparkles,
  Info,
  X,
  Play,
  RotateCcw,
  Compass,
  Star,
  Layers,
  BarChart3,
  Globe2,
  Cpu
} from 'lucide-react';

interface LevelChartProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectLevelToPlay: (levelNumber: number) => void;
  highestUnlockedLevel?: number;
}

export default function LevelChart({
  isOpen,
  onClose,
  onSelectLevelToPlay,
  highestUnlockedLevel = 1
}: LevelChartProps) {
  const [selectedLevelNum, setSelectedLevelNum] = useState<number>(1);
  const [activeTab, setActiveTab] = useState<'all' | 'rim' | 'nebula' | 'titan' | 'deep'>('all');
  const [unlockedLevel, setUnlockedLevel] = useState<number>(highestUnlockedLevel);
  const [levelScores, setLevelScores] = useState<{ [level: number]: number }>({});

  // Load unlocked levels & level high scores from localStorage
  useEffect(() => {
    const savedUnlocked = localStorage.getItem('retro_shooter_unlocked_level');
    if (savedUnlocked) {
      const parsed = parseInt(savedUnlocked, 10);
      if (!isNaN(parsed)) {
        setUnlockedLevel(Math.max(highestUnlockedLevel, parsed));
      }
    } else {
      setUnlockedLevel(highestUnlockedLevel);
    }

    const savedScores = localStorage.getItem('retro_shooter_level_high_scores');
    if (savedScores) {
      try {
        setLevelScores(JSON.parse(savedScores));
      } catch (e) {
        console.warn('Failed parsing level scores', e);
      }
    }
  }, [highestUnlockedLevel, isOpen]);

  if (!isOpen) return null;

  const allLevels = getAllRoadmapLevels(20);

  // Filter levels based on active tab
  const filteredLevels = allLevels.filter(lvl => {
    if (activeTab === 'rim') return lvl.level >= 1 && lvl.level <= 5;
    if (activeTab === 'nebula') return lvl.level >= 6 && lvl.level <= 10;
    if (activeTab === 'titan') return lvl.level >= 11 && lvl.level <= 15;
    if (activeTab === 'deep') return lvl.level >= 16;
    return true;
  });

  const selectedConfig: LevelConfig = getLevelConfig(selectedLevelNum);
  const isUnlocked = selectedLevelNum <= unlockedLevel;
  const currentHighScore = levelScores[selectedLevelNum] || 0;

  // Calculate Star Rating for selected level
  let starCount = 0;
  if (currentHighScore >= selectedConfig.star1Score) starCount = 1;
  if (currentHighScore >= selectedConfig.star2Score) starCount = 2;
  if (currentHighScore >= selectedConfig.star3Score) starCount = 3;

  // Calculate total stars earned across all levels
  let totalStarsEarned = 0;
  allLevels.forEach(lvl => {
    const score = levelScores[lvl.level] || 0;
    if (score >= lvl.star1Score) totalStarsEarned++;
    if (score >= lvl.star2Score) totalStarsEarned++;
    if (score >= lvl.star3Score) totalStarsEarned++;
  });

  const maxStars = allLevels.length * 3;
  const masteryPercentage = Math.round((totalStarsEarned / maxStars) * 100);

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/85 backdrop-blur-md"
      >
        <motion.div
          initial={{ scale: 0.92, opacity: 0, y: 15 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.92, opacity: 0, y: 15 }}
          transition={{ type: "spring", stiffness: 300, damping: 28 }}
          className="relative w-full max-w-6xl max-h-[92vh] flex flex-col bg-slate-950/95 border border-cyan-500/40 rounded-2xl shadow-[0_0_50px_rgba(0,225,255,0.2)] overflow-hidden text-slate-100"
        >
          {/* TOP BAR HEADER */}
          <div className="flex items-center justify-between px-4 sm:px-6 py-4 bg-slate-900/90 border-b border-cyan-500/30">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-cyan-950/80 border border-cyan-400/50 rounded-xl shadow-[0_0_15px_rgba(0,225,255,0.3)]">
                <BarChart3 className="w-6 h-6 text-cyan-400" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-xl sm:text-2xl font-black tracking-widest text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-teal-300 to-indigo-300">
                    SECTOR LEVEL ROADMAP
                  </h2>
                  <span className="px-2 py-0.5 text-[10px] font-bold text-cyan-300 bg-cyan-950/80 border border-cyan-500/40 rounded-full">
                    DIFFERENTIATED SECTOR MAP
                  </span>
                </div>
                <p className="text-xs text-slate-400">
                  Explore distinct hazards, unique cosmic environments, enemy compositions & boss encounters across every sector level.
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-white bg-slate-800/60 hover:bg-slate-800 border border-slate-700/60 rounded-xl transition-all"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* STATS OVERVIEW HEADER STRIP */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-4 px-4 sm:px-6 py-3 bg-slate-900/50 border-b border-slate-800 text-xs">
            <div className="flex items-center gap-2.5 p-2 bg-slate-950/60 border border-slate-800/80 rounded-lg">
              <Compass className="w-4 h-4 text-cyan-400" />
              <div>
                <span className="text-[10px] text-slate-400 block uppercase font-mono">SECTORS UNLOCKED</span>
                <span className="font-bold text-cyan-300 text-sm">SECTOR {unlockedLevel} / {allLevels.length}</span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 p-2 bg-slate-950/60 border border-slate-800/80 rounded-lg">
              <Star className="w-4 h-4 text-amber-400 fill-amber-400/20" />
              <div>
                <span className="text-[10px] text-slate-400 block uppercase font-mono">TOTAL SECTOR STARS</span>
                <span className="font-bold text-amber-400 text-sm">{totalStarsEarned} / {maxStars} ⭐</span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 p-2 bg-slate-950/60 border border-slate-800/80 rounded-lg">
              <Award className="w-4 h-4 text-purple-400" />
              <div>
                <span className="text-[10px] text-slate-400 block uppercase font-mono">SECTOR MASTERY</span>
                <span className="font-bold text-purple-300 text-sm">{masteryPercentage}% COMPLETE</span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 p-2 bg-slate-950/60 border border-slate-800/80 rounded-lg">
              <Sparkles className="w-4 h-4 text-emerald-400" />
              <div>
                <span className="text-[10px] text-slate-400 block uppercase font-mono">ENVIRONMENT VARIETY</span>
                <span className="font-bold text-emerald-300 text-sm">100% DISTINCT SECTORS</span>
              </div>
            </div>
          </div>

          {/* CONTENT AREA: ROADMAP GRID & SECTOR DETAILS PANEL */}
          <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4 p-4 sm:p-6 overflow-hidden">
            
            {/* LEFT COLUMN: FILTER TABS & LEVEL NODES ROADMAP (7 Cols) */}
            <div className="lg:col-span-7 flex flex-col min-h-0 bg-slate-900/40 border border-slate-800/80 rounded-xl p-3 sm:p-4 overflow-hidden">
              
              {/* FILTER TABS */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-2 border-b border-slate-800/80 text-xs font-semibold mb-3 scrollbar-thin scrollbar-thumb-slate-800">
                <button
                  onClick={() => setActiveTab('all')}
                  className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-all ${
                    activeTab === 'all'
                      ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/50 shadow-[0_0_10px_rgba(0,225,255,0.2)]'
                      : 'bg-slate-800/40 text-slate-400 hover:text-slate-200 hover:bg-slate-800/80'
                  }`}
                >
                  ALL SECTORS ({allLevels.length})
                </button>
                <button
                  onClick={() => setActiveTab('rim')}
                  className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-all ${
                    activeTab === 'rim'
                      ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/50 shadow-[0_0_10px_rgba(0,225,255,0.2)]'
                      : 'bg-slate-800/40 text-slate-400 hover:text-slate-200 hover:bg-slate-800/80'
                  }`}
                >
                  OUTER RIM (1-5)
                </button>
                <button
                  onClick={() => setActiveTab('nebula')}
                  className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-all ${
                    activeTab === 'nebula'
                      ? 'bg-purple-500/20 text-purple-300 border border-purple-500/50 shadow-[0_0_10px_rgba(168,85,247,0.2)]'
                      : 'bg-slate-800/40 text-slate-400 hover:text-slate-200 hover:bg-slate-800/80'
                  }`}
                >
                  NEBULA ABYSS (6-10)
                </button>
                <button
                  onClick={() => setActiveTab('titan')}
                  className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-all ${
                    activeTab === 'titan'
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/50 shadow-[0_0_10px_rgba(245,158,11,0.2)]'
                      : 'bg-slate-800/40 text-slate-400 hover:text-slate-200 hover:bg-slate-800/80'
                  }`}
                >
                  TITAN DOMAIN (11-15)
                </button>
              </div>

              {/* ROADMAP GRID LIST OF LEVEL NODES */}
              <div className="flex-1 overflow-y-auto pr-1 space-y-2.5 scrollbar-thin scrollbar-thumb-slate-800">
                {filteredLevels.map((lvl) => {
                  const unlocked = lvl.level <= unlockedLevel;
                  const isSelected = lvl.level === selectedLevelNum;
                  const lvlScore = levelScores[lvl.level] || 0;
                  
                  let stars = 0;
                  if (lvlScore >= lvl.star1Score) stars = 1;
                  if (lvlScore >= lvl.star2Score) stars = 2;
                  if (lvlScore >= lvl.star3Score) stars = 3;

                  return (
                    <motion.div
                      key={lvl.level}
                      whileHover={{ scale: 1.01 }}
                      whileTap={{ scale: 0.99 }}
                      onClick={() => setSelectedLevelNum(lvl.level)}
                      className={`relative flex items-center justify-between p-3 rounded-xl border cursor-pointer transition-all ${
                        isSelected
                          ? 'bg-slate-900 border-cyan-400/80 shadow-[0_0_20px_rgba(0,225,255,0.25)]'
                          : unlocked
                          ? 'bg-slate-950/80 border-slate-800/90 hover:border-slate-700 hover:bg-slate-900/60'
                          : 'bg-slate-950/40 border-slate-900 opacity-60'
                      }`}
                    >
                      {/* LEFT: LEVEL NUMBER BADGE & ICON */}
                      <div className="flex items-center gap-3">
                        <div
                          className="relative flex items-center justify-center w-11 h-11 rounded-xl font-mono font-black text-sm border shadow-inner"
                          style={{
                            backgroundColor: unlocked ? `${lvl.themeColor}20` : '#0f172a',
                            borderColor: isSelected ? lvl.themeColor : unlocked ? `${lvl.themeColor}60` : '#334155',
                            color: unlocked ? lvl.themeColor : '#64748b'
                          }}
                        >
                          {lvl.level}
                          {lvl.isBossLevel && (
                            <span className="absolute -top-1.5 -right-1.5 text-xs bg-red-950 border border-red-500 rounded-full px-1">
                              👑
                            </span>
                          )}
                        </div>

                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold text-slate-300">
                              SECTOR {String(lvl.level).padStart(2, '0')}
                            </span>
                            <span className="text-base">{lvl.badgeIcon}</span>
                            {lvl.isBossLevel && (
                              <span className="px-1.5 py-0.2 text-[9px] font-bold text-red-400 bg-red-950/80 border border-red-500/50 rounded">
                                BOSS
                              </span>
                            )}
                          </div>
                          <h3 className="text-sm font-black text-slate-100 tracking-wide">
                            {lvl.name}
                          </h3>
                          <div className="flex items-center gap-2 text-[11px] text-slate-400">
                            <span className="truncate max-w-[180px] sm:max-w-[240px] text-slate-400">
                              {lvl.hazardName}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* RIGHT: STARS & STATUS */}
                      <div className="flex flex-col items-end gap-1">
                        {unlocked ? (
                          <>
                            <div className="flex items-center gap-0.5 text-xs">
                              <Star className={`w-3.5 h-3.5 ${stars >= 1 ? 'text-amber-400 fill-amber-400' : 'text-slate-700'}`} />
                              <Star className={`w-3.5 h-3.5 ${stars >= 2 ? 'text-amber-400 fill-amber-400' : 'text-slate-700'}`} />
                              <Star className={`w-3.5 h-3.5 ${stars >= 3 ? 'text-amber-400 fill-amber-400' : 'text-slate-700'}`} />
                            </div>
                            <span className="text-[10px] font-mono text-cyan-400/90 font-bold">
                              {lvlScore > 0 ? `${lvlScore.toLocaleString()} PTS` : 'NOT PLAYED'}
                            </span>
                          </>
                        ) : (
                          <div className="flex items-center gap-1 text-[11px] font-bold text-slate-500 bg-slate-900/80 border border-slate-800 px-2 py-1 rounded-md">
                            <Lock className="w-3 h-3" />
                            <span>LOCKED</span>
                          </div>
                        )}
                      </div>

                      {/* SELECTED HIGHLIGHT ACCENT BAR */}
                      {isSelected && (
                        <div
                          className="absolute left-0 top-0 bottom-0 w-1.5 rounded-l-xl"
                          style={{ backgroundColor: lvl.themeColor }}
                        />
                      )}
                    </motion.div>
                  );
                })}
              </div>
            </div>

            {/* RIGHT COLUMN: SECTOR INTELLIGENCE & DEPLOYMENT PANEL (5 Cols) */}
            <div className="lg:col-span-5 flex flex-col min-h-0 bg-slate-900/60 border border-cyan-500/30 rounded-xl p-4 overflow-y-auto scrollbar-thin scrollbar-thumb-slate-800">
              
              {/* SECTOR PREVIEW CARD WITH DYNAMIC ENVIRONMENT PALETTE */}
              <div
                className="relative p-4 rounded-xl border mb-4 overflow-hidden shadow-lg transition-all"
                style={{
                  background: `linear-gradient(135deg, ${selectedConfig.themeColor}15 0%, #030712 100%)`,
                  borderColor: `${selectedConfig.themeColor}50`
                }}
              >
                <div className="relative z-10 flex items-start justify-between">
                  <div>
                    <span className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-widest block">
                      {selectedConfig.codename}
                    </span>
                    <h2 className="text-xl font-black tracking-wide text-white flex items-center gap-2">
                      <span>{selectedConfig.badgeIcon}</span>
                      <span>{selectedConfig.name}</span>
                    </h2>
                    <p className="text-xs text-slate-300 font-medium mt-0.5">
                      {selectedConfig.subtitle}
                    </p>
                  </div>

                  <div className="text-right font-mono">
                    <span className="text-[9px] text-slate-400 block uppercase">SECTOR LEVEL</span>
                    <span
                      className="text-2xl font-black"
                      style={{ color: selectedConfig.themeColor }}
                    >
                      {String(selectedConfig.level).padStart(2, '0')}
                    </span>
                  </div>
                </div>

                {/* STAR RATING BANNER */}
                <div className="relative z-10 flex items-center justify-between mt-4 pt-3 border-t border-white/10 text-xs">
                  <span className="text-slate-400">Sector Rating</span>
                  <div className="flex items-center gap-1">
                    <Star className={`w-4 h-4 ${starCount >= 1 ? 'text-amber-400 fill-amber-400' : 'text-slate-700'}`} />
                    <Star className={`w-4 h-4 ${starCount >= 2 ? 'text-amber-400 fill-amber-400' : 'text-slate-700'}`} />
                    <Star className={`w-4 h-4 ${starCount >= 3 ? 'text-amber-400 fill-amber-400' : 'text-slate-700'}`} />
                    <span className="font-bold text-amber-300 ml-1">({starCount}/3)</span>
                  </div>
                </div>
              </div>

              {/* HAZARD & COSMIC ENVIRONMENT DETAILS */}
              <div className="space-y-3 mb-4">
                <div className="p-3 bg-slate-950/80 border border-slate-800 rounded-xl">
                  <div className="flex items-center gap-2 mb-1 text-amber-400 text-xs font-bold uppercase tracking-wider">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Environmental Anomaly</span>
                  </div>
                  <div className="text-sm font-bold text-slate-200">
                    {selectedConfig.hazardName}
                  </div>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                    {selectedConfig.hazardDescription}
                  </p>
                </div>

                {/* ENEMY COMPOSITION BREAKDOWN */}
                <div className="p-3 bg-slate-950/80 border border-slate-800 rounded-xl text-xs space-y-2">
                  <span className="text-[10px] font-mono text-cyan-400/90 font-bold uppercase tracking-wider block">
                    SECTOR INTEL & FORCES COMPOSITION
                  </span>

                  {selectedConfig.isBossLevel ? (
                    <div className="flex items-center justify-between p-2 bg-red-950/50 border border-red-500/40 rounded-lg text-red-300 font-bold">
                      <span className="flex items-center gap-1.5">
                        <Flame className="w-4 h-4 text-red-400" />
                        <span>SUPREME BOSS ENCOUNTER</span>
                      </span>
                      <span className="font-mono text-xs">{selectedConfig.bossName}</span>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2 text-slate-300">
                      <div className="flex justify-between p-1.5 bg-slate-900/60 rounded border border-slate-800">
                        <span className="text-slate-400">Scouts</span>
                        <span className="font-mono font-bold text-cyan-400">{Math.round(selectedConfig.enemyRatios.scout * 100)}%</span>
                      </div>
                      <div className="flex justify-between p-1.5 bg-slate-900/60 rounded border border-slate-800">
                        <span className="text-slate-400">Interceptors</span>
                        <span className="font-mono font-bold text-purple-400">{Math.round(selectedConfig.enemyRatios.fast * 100)}%</span>
                      </div>
                      <div className="flex justify-between p-1.5 bg-slate-900/60 rounded border border-slate-800">
                        <span className="text-slate-400">Heavy Cruisers</span>
                        <span className="font-mono font-bold text-orange-400">{Math.round(selectedConfig.enemyRatios.heavy * 100)}%</span>
                      </div>
                      <div className="flex justify-between p-1.5 bg-slate-900/60 rounded border border-slate-800">
                        <span className="text-slate-400">Shielded Snipers</span>
                        <span className="font-mono font-bold text-emerald-400">{Math.round(selectedConfig.enemyRatios.shielded * 100)}%</span>
                      </div>
                    </div>
                  )}
                </div>

                {/* TARGET SCORES & REWARDS */}
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2.5 bg-slate-950/80 border border-slate-800 rounded-xl">
                    <span className="text-[10px] text-slate-400 block font-mono">SECTOR CLEAR SCORE</span>
                    <span className="font-bold text-cyan-300 text-sm font-mono">
                      {selectedConfig.scoreRequirement.toLocaleString()} PTS
                    </span>
                  </div>

                  <div className="p-2.5 bg-slate-950/80 border border-slate-800 rounded-xl">
                    <span className="text-[10px] text-slate-400 block font-mono">SCRAP DROP BONUS</span>
                    <span className="font-bold text-amber-400 text-sm font-mono">
                      +{Math.round((selectedConfig.scrapMultiplier - 1) * 100)}% BONUS
                    </span>
                  </div>
                </div>
              </div>

              {/* ACTION BUTTON: DEPLOY TO SECTOR */}
              <div className="mt-auto pt-2">
                {isUnlocked ? (
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => {
                      onSelectLevelToPlay(selectedConfig.level);
                      onClose();
                    }}
                    className="w-full py-3.5 px-4 bg-gradient-to-r from-cyan-500 via-teal-400 to-indigo-500 hover:from-cyan-400 hover:to-indigo-400 text-slate-950 font-black text-sm tracking-wider uppercase rounded-xl shadow-[0_0_25px_rgba(0,225,255,0.4)] flex items-center justify-center gap-2 transition-all cursor-pointer"
                  >
                    <Rocket className="w-4 h-4 fill-slate-950" />
                    <span>DEPLOY TO SECTOR {selectedConfig.level}</span>
                  </motion.button>
                ) : (
                  <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl text-center">
                    <div className="flex items-center justify-center gap-2 text-slate-400 text-xs font-bold mb-1">
                      <Lock className="w-4 h-4 text-slate-500" />
                      <span>SECTOR LOCKED</span>
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Clear Sector {selectedConfig.level - 1} in campaign mode to unlock this sector!
                    </p>
                  </div>
                )}
              </div>

            </div>

          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
