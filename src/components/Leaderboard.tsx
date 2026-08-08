import React, { useState, useEffect } from 'react';
import { ScoreRecord } from '../types';
import { Trophy, Star, ShieldAlert, UserCheck } from 'lucide-react';

interface LeaderboardProps {
  currentScore?: number;
}

export default function Leaderboard({ currentScore }: LeaderboardProps) {
  const [scores, setScores] = useState<ScoreRecord[]>([]);
  const [callSign, setCallSign] = useState('PILOT');
  const [isEditingCallSign, setIsEditingCallSign] = useState(false);
  const [tempCallSign, setTempCallSign] = useState('');

  // Seed default classic sci-fi arcade pilot high scores if empty
  const getSeededScores = (): ScoreRecord[] => {
    return [
      { id: '1', name: 'SOLO', score: 25000, level: 12, date: '12/04/2026' },
      { id: '2', name: 'RIPLEY', score: 18500, level: 9, date: '05/18/2026' },
      { id: '3', name: 'MAVRK', score: 12000, level: 6, date: '03/11/2026' },
      { id: '4', name: 'SKYWLK', score: 8500, level: 4, date: '01/22/2026' },
      { id: '5', name: 'HAL900', score: 5000, level: 3, date: '01/10/2026' }
    ];
  };

  useEffect(() => {
    // Load CallSign
    const savedCallSign = localStorage.getItem('retro_shooter_player_name') || 'COMM';
    setCallSign(savedCallSign);
    setTempCallSign(savedCallSign);

    // Load Scores
    const scoresJSON = localStorage.getItem('retro_shooter_high_scores');
    if (scoresJSON) {
      setScores(JSON.parse(scoresJSON));
    } else {
      const defaultScores = getSeededScores();
      localStorage.setItem('retro_shooter_high_scores', JSON.stringify(defaultScores));
      setScores(defaultScores);
    }
  }, []);

  const handleSaveCallSign = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = tempCallSign.toUpperCase().trim().substring(0, 6) || 'PILOT';
    setCallSign(cleanName);
    localStorage.setItem('retro_shooter_player_name', cleanName);
    setIsEditingCallSign(false);
  };

  return (
    <div className="bg-slate-950/90 border border-emerald-500/30 rounded-lg p-5 shadow-[0_0_15px_rgba(16,185,129,0.1)] text-emerald-400 font-mono flex flex-col h-full">
      {/* Title */}
      <div className="flex items-center justify-between mb-4 pb-2 border-b border-emerald-500/20">
        <div className="flex items-center gap-2">
          <Trophy className="w-5 h-5 text-yellow-400 animate-pulse" />
          <h2 className="text-lg font-bold tracking-wider text-emerald-300">LEADERBOARD</h2>
        </div>
        <span className="text-[10px] bg-emerald-950 px-2 py-0.5 rounded text-emerald-300">LOCAL DATALINK</span>
      </div>

      {/* CALLSIGN CONFIGURATION */}
      <div className="bg-slate-900/50 p-3 rounded-md border border-emerald-500/10 mb-4 flex items-center justify-between">
        <div>
          <span className="text-xs text-emerald-500/70 block">PILOT CALLSIGN</span>
          {isEditingCallSign ? (
            <form onSubmit={handleSaveCallSign} className="flex gap-2 mt-1">
              <input
                type="text"
                value={tempCallSign}
                onChange={(e) => setTempCallSign(e.target.value)}
                maxLength={6}
                className="bg-slate-950 border border-emerald-400/50 rounded px-2 py-0.5 text-sm uppercase text-emerald-300 outline-none w-24 text-center focus:border-emerald-400 focus:shadow-[0_0_10px_rgba(52,211,153,0.3)]"
                autoFocus
              />
              <button
                type="submit"
                className="bg-emerald-900/60 text-emerald-300 text-xs px-2.5 py-1 rounded border border-emerald-400/30 hover:bg-emerald-800"
              >
                SAVE
              </button>
            </form>
          ) : (
            <span className="text-base font-bold text-emerald-200 tracking-widest">{callSign}</span>
          )}
        </div>
        {!isEditingCallSign && (
          <button
            onClick={() => setIsEditingCallSign(true)}
            className="text-xs bg-emerald-950/80 hover:bg-emerald-900/80 text-emerald-300 px-2.5 py-1.5 rounded border border-emerald-500/20 hover:border-emerald-400/40 transition-all flex items-center gap-1.5"
          >
            <UserCheck className="w-3.5 h-3.5" />
            RENAME
          </button>
        )}
      </div>

      {/* HIGHSCORE GRID LIST */}
      <div className="flex-1 overflow-y-auto space-y-2 max-h-[220px] pr-1 scrollbar-thin scrollbar-thumb-emerald-800">
        {scores.map((score, index) => {
          const isUserRecord = score.name === callSign;
          return (
            <div
              key={score.id}
              className={`flex items-center justify-between p-2 rounded-md transition-all text-xs border ${
                index === 0
                  ? 'bg-amber-950/20 border-amber-500/40 text-amber-200 shadow-[0_0_8px_rgba(245,158,11,0.05)]'
                  : isUserRecord
                  ? 'bg-emerald-900/20 border-emerald-400 text-emerald-200'
                  : 'bg-slate-900/30 border-emerald-500/10 hover:border-emerald-500/20'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <span className="w-4 text-emerald-500/60 font-bold text-center">
                  {index + 1}
                </span>
                <div>
                  <div className="flex items-center gap-1.5 font-bold">
                    <span>{score.name}</span>
                    {index === 0 && <Star className="w-3 h-3 text-amber-400 fill-amber-400" />}
                  </div>
                  <span className="text-[10px] text-emerald-500/50">{score.date}</span>
                </div>
              </div>

              <div className="text-right">
                <span className="font-bold tracking-wider text-sm block">
                  {score.score.toLocaleString()}
                </span>
                <span className="text-[10px] text-emerald-500/60">SECTOR {score.level}</span>
              </div>
            </div>
          );
        })}
      </div>

      {currentScore !== undefined && currentScore > 0 && (
        <div className="mt-4 pt-3 border-t border-emerald-500/20 flex justify-between items-center text-xs">
          <span className="text-emerald-500/70">CURRENT DEBRIS RUN</span>
          <span className="text-emerald-200 font-bold text-sm tracking-wider">{currentScore.toLocaleString()}</span>
        </div>
      )}
    </div>
  );
}
