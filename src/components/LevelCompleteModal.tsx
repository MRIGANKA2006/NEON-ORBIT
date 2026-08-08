import React from 'react';
import { motion } from 'motion/react';
import { LevelClearSummary } from '../types';
import {
  Trophy,
  Star,
  ChevronRight,
  RotateCcw,
  Compass,
  Coins,
  ShieldCheck,
  Zap,
  Target,
  Sparkles,
  ArrowRight
} from 'lucide-react';

interface LevelCompleteModalProps {
  isOpen: boolean;
  summary?: LevelClearSummary;
  onNextLevel: () => void;
  onReplayLevel: () => void;
  onOpenRoadmap: () => void;
  onReturnToHangar: () => void;
}

export default function LevelCompleteModal({
  isOpen,
  summary,
  onNextLevel,
  onReplayLevel,
  onOpenRoadmap,
  onReturnToHangar
}: LevelCompleteModalProps) {
  if (!isOpen || !summary) return null;

  const starsEarned = summary.starsEarned || 1;
  const themeColor = summary.themeColor || '#00e1ff';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md overflow-y-auto font-mono">
      <motion.div
        initial={{ scale: 0.85, opacity: 0, y: 20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.85, opacity: 0, y: 20 }}
        transition={{ type: 'spring', damping: 22, stiffness: 280 }}
        className="relative w-full max-w-xl bg-slate-900/95 border-2 rounded-2xl p-6 sm:p-8 shadow-[0_0_50px_rgba(0,0,0,0.8)] overflow-hidden"
        style={{ borderColor: themeColor }}
      >
        {/* Background glow effects */}
        <div
          className="absolute -top-24 -left-24 w-72 h-72 rounded-full opacity-20 blur-3xl pointer-events-none"
          style={{ backgroundColor: themeColor }}
        />
        <div
          className="absolute -bottom-24 -right-24 w-72 h-72 rounded-full opacity-20 blur-3xl pointer-events-none"
          style={{ backgroundColor: themeColor }}
        />

        {/* Top Header Badge */}
        <div className="text-center relative z-10 mb-6">
          <motion.div
            initial={{ scale: 0, rotate: -180 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 200, delay: 0.1 }}
            className="inline-flex items-center justify-center w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-slate-950/80 border-2 shadow-[0_0_25px_rgba(0,0,0,0.5)] mb-3 text-3xl sm:text-4xl"
            style={{ borderColor: themeColor }}
          >
            {summary.badgeIcon || '🪐'}
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
          >
            <div className="flex items-center justify-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 text-[10px] sm:text-xs font-black uppercase tracking-widest text-emerald-400 bg-emerald-950/80 border border-emerald-500/40 rounded-full flex items-center gap-1 shadow-[0_0_10px_rgba(16,185,129,0.2)]">
                <ShieldCheck className="w-3.5 h-3.5" />
                SECTOR {summary.level} CLEARED
              </span>
            </div>

            <h2 className="text-2xl sm:text-3xl font-black text-white tracking-wider uppercase drop-shadow-[0_2px_10px_rgba(0,0,0,0.8)]">
              {summary.sectorName}
            </h2>
            <p className="text-xs text-slate-400 tracking-widest uppercase mt-0.5">
              {summary.sectorCodename}
            </p>
          </motion.div>
        </div>

        {/* Stars Earned Section */}
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.3 }}
          className="bg-slate-950/80 border border-slate-800 rounded-xl p-4 sm:p-5 mb-6 text-center relative z-10 shadow-inner"
        >
          <div className="text-[10px] text-slate-400 uppercase tracking-widest font-bold mb-2">
            SECTOR MASTERY RATING
          </div>

          <div className="flex justify-center items-center gap-3 mb-3">
            {[1, 2, 3].map((starIndex) => {
              const isEarned = starIndex <= starsEarned;
              return (
                <motion.div
                  key={starIndex}
                  initial={{ scale: 0, rotate: -30 }}
                  animate={{ scale: isEarned ? 1 : 0.8, rotate: 0 }}
                  transition={{ delay: 0.35 + starIndex * 0.15, type: 'spring' }}
                  className="relative"
                >
                  <Star
                    className={`w-10 h-10 sm:w-12 sm:h-12 ${
                      isEarned
                        ? 'text-yellow-400 fill-yellow-400 drop-shadow-[0_0_15px_rgba(250,204,21,0.8)]'
                        : 'text-slate-700 fill-slate-900/60'
                    }`}
                  />
                  {isEarned && (
                    <Sparkles className="w-4 h-4 text-yellow-200 absolute -top-1 -right-1 animate-pulse" />
                  )}
                </motion.div>
              );
            })}
          </div>

          {/* Star Threshold Info */}
          <div className="grid grid-cols-3 gap-2 text-[9px] sm:text-[10px] text-slate-400 border-t border-slate-800/80 pt-2.5">
            <div className={starsEarned >= 1 ? 'text-yellow-300 font-bold' : ''}>
              ⭐ {summary.star1Score.toLocaleString()} PTS
            </div>
            <div className={starsEarned >= 2 ? 'text-yellow-300 font-bold' : ''}>
              ⭐⭐ {summary.star2Score.toLocaleString()} PTS
            </div>
            <div className={starsEarned >= 3 ? 'text-yellow-300 font-bold' : ''}>
              ⭐⭐⭐ {summary.star3Score.toLocaleString()} PTS
            </div>
          </div>
        </motion.div>

        {/* Stats Grid */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="grid grid-cols-2 gap-3 mb-6 relative z-10"
        >
          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3 flex flex-col items-start">
            <span className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold flex items-center gap-1">
              <Trophy className="w-3.5 h-3.5 text-yellow-400" />
              FINAL SECTOR SCORE
            </span>
            <span className="text-lg sm:text-xl font-black text-white mt-0.5">
              {summary.score.toLocaleString()} <span className="text-xs text-yellow-400 font-bold">PTS</span>
            </span>
          </div>

          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3 flex flex-col items-start">
            <span className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold flex items-center gap-1">
              <Coins className="w-3.5 h-3.5 text-yellow-400" />
              SCRAP SALVAGED
            </span>
            <span className="text-lg sm:text-xl font-black text-yellow-300 mt-0.5">
              +{summary.scrapEarned} <span className="text-xs font-bold text-yellow-400">CREDITS</span>
            </span>
          </div>
        </motion.div>

        {/* Next Unlocked Notice */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.6 }}
          className="bg-indigo-950/60 border border-indigo-500/40 rounded-xl p-3 mb-6 flex items-center gap-3 relative z-10"
        >
          <div className="p-2 bg-indigo-900/80 rounded-lg shrink-0 border border-indigo-400/50">
            <Sparkles className="w-5 h-5 text-indigo-300" />
          </div>
          <div className="flex flex-col text-left">
            <span className="text-[10px] text-indigo-300 font-bold uppercase tracking-wider">
              NEXT DESTINATION UNLOCKED
            </span>
            <span className="text-xs font-extrabold text-white">
              SECTOR {summary.nextLevel}: {summary.nextSectorName}
            </span>
          </div>
        </motion.div>

        {/* Primary Action Buttons */}
        <div className="flex flex-col gap-2.5 relative z-10">
          <button
            onClick={onNextLevel}
            className="w-full py-3.5 px-6 rounded-xl font-black text-sm uppercase tracking-widest text-slate-950 flex items-center justify-center gap-2 shadow-[0_0_25px_rgba(0,225,255,0.4)] hover:shadow-[0_0_35px_rgba(0,225,255,0.7)] transition-all cursor-pointer hover:scale-[1.02] active:scale-[0.98]"
            style={{ backgroundColor: themeColor }}
          >
            <span>PROCEED TO SECTOR {summary.nextLevel}</span>
            <ArrowRight className="w-5 h-5" />
          </button>

          <div className="grid grid-cols-3 gap-2">
            <button
              onClick={onReplayLevel}
              className="py-2.5 px-3 bg-slate-950/80 hover:bg-slate-800 border border-slate-700/80 hover:border-slate-500 rounded-xl text-xs font-bold text-slate-200 flex items-center justify-center gap-1.5 transition-all cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-cyan-400" />
              <span>REPLAY</span>
            </button>

            <button
              onClick={onOpenRoadmap}
              className="py-2.5 px-3 bg-indigo-950/70 hover:bg-indigo-900/80 border border-indigo-500/50 hover:border-indigo-400 rounded-xl text-xs font-bold text-indigo-200 flex items-center justify-center gap-1.5 transition-all cursor-pointer"
            >
              <Compass className="w-3.5 h-3.5 text-indigo-400" />
              <span>ROADMAP</span>
            </button>

            <button
              onClick={onReturnToHangar}
              className="py-2.5 px-3 bg-slate-950/80 hover:bg-slate-800 border border-slate-700/80 hover:border-slate-500 rounded-xl text-xs font-bold text-slate-300 flex items-center justify-center gap-1.5 transition-all cursor-pointer"
            >
              <span>HANGAR</span>
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
