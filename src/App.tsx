import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { GameEngine } from './game/GameEngine';
import { GameState, PlayerStats, GameSettings, CosmicEventType } from './types';
import { gameAudio } from './audio';
import GameHUD from './components/GameHUD';
import ThreatCodex from './components/ThreatCodex';
import HangarControlCenter from './components/HangarControlCenter';
import ShipPreview from './components/ShipPreview';
import LevelChart from './components/LevelChart';
import LevelCompleteModal from './components/LevelCompleteModal';
import {
  Gamepad2,
  Play,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Info,
  HelpCircle,
  MousePointerClick,
  Rocket,
  Maximize,
  Minimize,
  Volume2,
  VolumeX,
  Wrench,
  ChevronRight,
  Settings,
  BarChart3,
  Compass,
  MapPin
} from 'lucide-react';

const SHIPS = [
  {
    id: 'interceptor',
    name: 'NEON INTERCEPTOR',
    colorHex: 0x00e1ff,
    tailColor: 'text-cyan-400 bg-cyan-950/40 border-cyan-400/50',
    accentColor: '#00e1ff',
    desc: 'Standard issue dogfighter. Features dual-channel hypercharged blasters.'
  },
  {
    id: 'valkyrie',
    name: 'VALKYRIE STRIKER',
    colorHex: 0xff8800,
    tailColor: 'text-orange-400 bg-orange-950/40 border-orange-400/50',
    accentColor: '#ff8800',
    desc: 'Heavy alloy cruiser. Hardened armor plates with triple spread arrays.'
  },
  {
    id: 'specter',
    name: 'CYBER SPECTER',
    colorHex: 0xaa00ff,
    tailColor: 'text-purple-400 bg-purple-950/40 border-purple-400/50',
    accentColor: '#aa00ff',
    desc: 'Experimental warp fighter. Equipped with rapid tachyon pulse drivers.'
  }
];

export default function App() {
  const gameContainerRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<GameEngine | null>(null);

  // Game UI State
  const [gameState, setGameState] = useState<GameState>(GameState.START);
  const [stats, setStats] = useState<PlayerStats>({
    score: 0,
    lives: 5,
    maxLives: 5,
    level: 1,
    multiplier: 1,
    combo: 0,
    comboTimer: 0,
    shields: 100,
    maxShields: 100,
    weaponLevel: 1,
    activePowerUps: {},
    scoreForNextLevel: 1500,
    bossActive: false,
    bossHealthPercent: 0,
    bossIntroActive: false,
    cosmicEvent: CosmicEventType.NONE
  });

  const [highScore, setHighScore] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [musicEnabled, setMusicEnabled] = useState(true);
  const [mouseControl, setMouseControl] = useState(true);
  const [selectedShipIndex, setSelectedShipIndex] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showCodex, setShowCodex] = useState(false);
  const [showHangar, setShowHangar] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showLevelChart, setShowLevelChart] = useState(false);

  // Sync fullscreen change events (like pressing Esc)
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, []);

  const handleToggleFullscreen = () => {
    const container = gameContainerRef.current?.parentElement;
    if (!container) return;

    if (!document.fullscreenElement) {
      container.requestFullscreen?.().catch((err) => {
        console.warn("Fullscreen request blocked or failed, using in-window fallback", err);
      });
      setIsFullscreen(true);
    } else {
      document.exitFullscreen?.().catch((err) => {
        console.warn("Error exiting fullscreen", err);
      });
      setIsFullscreen(false);
    }
  };

  // Load initial settings and high score from localStorage
  useEffect(() => {
    const storedHighScore = localStorage.getItem('retro_shooter_high_scores');
    if (storedHighScore) {
      try {
        const scores = JSON.parse(storedHighScore);
        if (scores.length > 0) {
          setHighScore(scores[0].score);
        }
      } catch (e) {
        console.warn('Failed parsing high scores', e);
      }
    }

    const savedSound = localStorage.getItem('retro_shooter_sound');
    if (savedSound !== null) setSoundEnabled(savedSound === 'true');

    const savedMusic = localStorage.getItem('retro_shooter_music');
    if (savedMusic !== null) setMusicEnabled(savedMusic === 'true');

    const savedControl = localStorage.getItem('retro_shooter_control');
    if (savedControl !== null) setMouseControl(savedControl === 'true');

    // Load custom ship color to initialize correct default selectedShipIndex
    const savedCustom = localStorage.getItem('retro_shooter_customization');
    if (savedCustom) {
      try {
        const parsed = JSON.parse(savedCustom);
        if (parsed.primaryColor) {
          if (parsed.primaryColor === '#00e1ff') setSelectedShipIndex(0);
          else if (parsed.primaryColor === '#ff8800') setSelectedShipIndex(1);
          else if (parsed.primaryColor === '#aa00ff') setSelectedShipIndex(2);
        }
      } catch (e) {}
    }
  }, []);

  // Listen for control mode override from the engine (e.g. touch detection on mobile)
  useEffect(() => {
    const handleControlOverride = (e: Event) => {
      const customEvent = e as CustomEvent;
      if (customEvent.detail && typeof customEvent.detail.mouseControl === 'boolean') {
        setMouseControl(customEvent.detail.mouseControl);
      }
    };
    window.addEventListener('toggle_control_mode', handleControlOverride);
    return () => {
      window.removeEventListener('toggle_control_mode', handleControlOverride);
    };
  }, []);

  // Initialize and mount Three.js Game Engine
  const initEngine = () => {
    if (engineRef.current) return engineRef.current;
    if (!gameContainerRef.current) return null;

    const gameSettings: GameSettings = {
      soundEnabled,
      musicEnabled,
      mouseControl,
      difficulty: 'normal'
    };

    try {
      // Instantiate 3D Engine
      const engine = new GameEngine(
        gameContainerRef.current,
        gameSettings,
        (updatedStats) => setStats(updatedStats),
        (updatedState) => setGameState(updatedState),
        () => {}
      );

      engineRef.current = engine;

      // Apply custom primary color if saved, otherwise default to selected ship color
      const savedCustom = localStorage.getItem('retro_shooter_customization');
      if (savedCustom) {
        try {
          const parsed = JSON.parse(savedCustom);
          if (parsed.primaryColor) {
            const hex = parseInt(parsed.primaryColor.replace('#', '0x'));
            engine.setPlayerShipColor(hex);
          } else {
            engine.setPlayerShipColor(SHIPS[selectedShipIndex].colorHex);
          }
        } catch (e) {
          engine.setPlayerShipColor(SHIPS[selectedShipIndex].colorHex);
        }
      } else {
        engine.setPlayerShipColor(SHIPS[selectedShipIndex].colorHex);
      }

      // Sync Audio Engine values
      gameAudio.updateSettings(soundEnabled, musicEnabled);

      return engine;
    } catch (err) {
      console.error("Failed to initialize game engine", err);
      return null;
    }
  };

  useEffect(() => {
    initEngine();

    // Clean up on unmount
    return () => {
      if (engineRef.current) {
        engineRef.current.destroy();
        engineRef.current = null;
      }
    };
  }, []);

  // Sync settings when toggled in the React UI
  useEffect(() => {
    localStorage.setItem('retro_shooter_sound', String(soundEnabled));
    localStorage.setItem('retro_shooter_music', String(musicEnabled));
    localStorage.setItem('retro_shooter_control', String(mouseControl));

    if (engineRef.current) {
      // Re-trigger internal controls sync
      (engineRef.current as any).settings.mouseControl = mouseControl;
    }

    gameAudio.updateSettings(soundEnabled, musicEnabled);
  }, [soundEnabled, musicEnabled, mouseControl]);

  // --- INTERACTIVE HUD HANDLERS ---

  const handleStartGame = () => {
    let engine = engineRef.current;
    if (!engine) {
      engine = initEngine();
    }
    if (engine) {
      engine.startGame();
    } else {
      console.error("Cannot launch game - Engine is not initialized.");
    }
  };

  const handleStartLevel = (levelNumber: number) => {
    let engine = engineRef.current;
    if (!engine) {
      engine = initEngine();
    }
    if (engine) {
      engine.startAtLevel(levelNumber);
      setGameState(GameState.PLAYING);
    } else {
      console.error("Cannot launch level - Engine is not initialized.");
    }
  };

  const handlePauseToggle = () => {
    const engine = engineRef.current || initEngine();
    if (engine) {
      engine.pauseGame();
    }
  };

  const handleRestartGame = () => {
    const engine = engineRef.current || initEngine();
    if (engine) {
      engine.restartGame();
    }
  };

  const handleQuitGame = () => {
    if (engineRef.current) {
      engineRef.current.quitGame();
    } else {
      setGameState(GameState.START);
    }
  };

  const toggleSound = () => setSoundEnabled(!soundEnabled);
  const toggleMusic = () => setMusicEnabled(!musicEnabled);
  const toggleControl = () => setMouseControl(!mouseControl);

  return (
    <div className="min-h-screen bg-[#06060c] bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-slate-950 via-[#06060f] to-[#010103] text-slate-100 flex flex-col antialiased select-none font-sans overflow-x-hidden">
      
      {/* SCANLINES & GLOWING SCREEN CONTAINER FRAME */}
      <div className={isFullscreen ? "w-full flex-1 flex flex-col p-0 m-0 items-stretch justify-center h-full" : "w-full max-w-5xl mx-auto flex-1 flex flex-col items-stretch justify-center h-full transition-all duration-300 p-4 md:p-6"}>
        
        {/* MAIN GAME CONTAINER: 3D GAME STAGE & HUD */}
        <div 
          className={`flex-1 flex flex-col relative bg-[#050505] overflow-hidden crt-screen ${
            isFullscreen 
              ? "fixed inset-0 w-full h-full max-w-none max-h-none z-50 rounded-none border-none m-0" 
              : "border-2 border-cyan-500/20 rounded-xl shadow-[0_0_25px_rgba(6,182,212,0.1)] min-h-[420px] md:min-h-[580px] lg:min-h-[640px] transition-all duration-300"
          }`}
        >
          
          {/* Side Telemetry Labels (Immersive UI Style) */}
          {!isFullscreen && (
            <>
              <div className="absolute left-3 top-1/2 -translate-y-1/2 [writing-mode:vertical-rl] rotate-180 text-[9px] opacity-25 uppercase tracking-[0.5em] font-mono text-cyan-400 pointer-events-none z-10 hidden md:block">
                Deep Space Surveillance • Sector 07-Gamma
              </div>
              <div className="absolute right-3 top-1/2 -translate-y-1/2 [writing-mode:vertical-rl] text-[9px] opacity-25 uppercase tracking-[0.5em] font-mono text-cyan-400 pointer-events-none z-10 hidden md:block">
                Manual Overdrive • Neural Link Established
              </div>
            </>
          )}

          {/* ALWAYS ACCESSIBLE FULLSCREEN FLOATING TOGGLE BUTTON (unless playing, where it's in HUD) */}
          {gameState !== GameState.PLAYING && (
            <button
              onClick={handleToggleFullscreen}
              className="absolute top-4 right-4 z-40 bg-slate-950/80 border border-cyan-500/30 p-2 rounded-lg pointer-events-auto text-cyan-400 hover:text-cyan-200 hover:bg-cyan-950/40 hover:border-cyan-400 transition-all cursor-pointer shadow-[0_0_10px_rgba(6,182,212,0.15)] active:scale-95 flex items-center gap-1 text-[10px] uppercase tracking-wider font-mono font-bold"
            >
              {isFullscreen ? <Minimize className="w-3.5 h-3.5" /> : <Maximize className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{isFullscreen ? "Windowed" : "Fullscreen"}</span>
            </button>
          )}

          {/* THREE.JS CANVAS HOST */}
          <div ref={gameContainerRef} className="absolute inset-0 w-full h-full z-0 cursor-crosshair" />

          {/* INTERACTIVE THREAT CODEX DATABASE SCREEN */}
          <AnimatePresence>
            {showCodex && (
              <ThreatCodex isOpen={showCodex} onClose={() => setShowCodex(false)} />
            )}
          </AnimatePresence>

          {/* SECTOR LEVEL ROADMAP OVERLAY MODAL */}
          <LevelChart
            isOpen={showLevelChart}
            onClose={() => setShowLevelChart(false)}
            onSelectLevelToPlay={(levelNumber) => {
              setShowLevelChart(false);
              let engine = engineRef.current;
              if (!engine) {
                engine = initEngine();
              }
              if (engine) {
                engine.startAtLevel(levelNumber);
                setGameState(GameState.PLAYING);
              }
            }}
            highestUnlockedLevel={Math.max(1, stats.level)}
          />

          {/* LEVEL COMPLETE VICTORY OVERLAY MODAL */}
          <LevelCompleteModal
            isOpen={gameState === GameState.LEVEL_CLEAR}
            summary={stats.levelClearSummary}
            onNextLevel={() => {
              if (engineRef.current) {
                engineRef.current.proceedToNextLevel();
              }
            }}
            onReplayLevel={() => {
              if (engineRef.current) {
                engineRef.current.startAtLevel(stats.level);
              }
            }}
            onOpenRoadmap={() => {
              setShowLevelChart(true);
            }}
            onReturnToHangar={() => {
              if (engineRef.current) {
                engineRef.current.quitGame();
              }
              setGameState(GameState.START);
              setShowHangar(true);
            }}
          />

          {/* IMMERSIVE HANGAR CONTROL BAY OVERLAY MODAL */}
          <AnimatePresence>
            {showHangar && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 bg-[#06060f]/95 backdrop-blur-md z-40 flex flex-col p-4 md:p-6 overflow-y-auto"
              >
                <div className="w-full max-w-3xl mx-auto bg-slate-950/80 border border-cyan-500/30 rounded-xl p-5 md:p-6 shadow-[0_0_35px_rgba(6,182,212,0.15)] relative my-auto">
                  
                  {/* Decorative corner lines */}
                  <div className="absolute top-0 left-0 w-3 h-3 border-t-2 border-l-2 border-cyan-400"></div>
                  <div className="absolute top-0 right-0 w-3 h-3 border-t-2 border-r-2 border-cyan-400"></div>
                  <div className="absolute bottom-0 left-0 w-3 h-3 border-b-2 border-l-2 border-cyan-400"></div>
                  <div className="absolute bottom-0 right-0 w-3 h-3 border-b-2 border-r-2 border-cyan-400"></div>

                  <HangarControlCenter
                    onClose={() => setShowHangar(false)}
                    onStartGame={() => {
                      setShowHangar(false);
                      handleStartGame();
                    }}
                    onStartLevel={(lvl) => {
                      setShowHangar(false);
                      handleStartLevel(lvl);
                    }}
                    selectedShipIndex={selectedShipIndex}
                    setSelectedShipIndex={setSelectedShipIndex}
                    onOpenLevelChart={() => {
                      setShowHangar(false);
                      setShowLevelChart(true);
                    }}
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* CINEMATIC CUTSCENE / BOSS INTRO OVERLAY */}
          <AnimatePresence>
            {gameState === GameState.PLAYING && stats.bossIntroActive && (
              <motion.div
                key="boss-intro-overlay"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 z-20 pointer-events-none select-none flex flex-col justify-between"
              >
                {/* Flashing Red Alert Ambient Glow */}
                <div className="absolute inset-0 bg-red-950/20 border-2 border-red-500/35 animate-pulse pointer-events-none z-0" />
                
                {/* Tactical Grid Scanline Overlay */}
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_transparent_40%,_rgba(239,68,68,0.18))] pointer-events-none z-0" />

                {/* Top Cinematic Letterbox Bar */}
                <motion.div
                  initial={{ translateY: -120 }}
                  animate={{ translateY: 0 }}
                  exit={{ translateY: -120 }}
                  transition={{ type: 'spring', damping: 22 }}
                  className="w-full bg-black/95 h-[12%] border-b border-red-500/30 flex items-center justify-center relative z-10"
                >
                  <div className="text-[9px] sm:text-[10px] tracking-[0.4em] text-red-500 font-bold font-mono uppercase animate-pulse">
                    • DETECTING HIGH MASS ANOMALY • WARP COILS ENGAGED •
                  </div>
                </motion.div>

                {/* Center Threat Warning Display */}
                <div className="my-auto mx-auto flex flex-col items-center justify-center z-10 text-center max-w-lg p-6 bg-black/85 border border-red-500/40 rounded-xl shadow-[0_0_50px_rgba(239,68,68,0.45)] backdrop-blur-md">
                  <div className="flex items-center gap-3 mb-3">
                    <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-ping shrink-0" />
                    <span className="text-red-500 font-extrabold tracking-[0.25em] text-xs sm:text-sm font-mono animate-pulse uppercase">
                      CRITICAL SYSTEM WARNING
                    </span>
                    <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-ping shrink-0" />
                  </div>

                  <h2 className="text-3xl sm:text-5xl font-black italic tracking-tighter text-red-500 uppercase mb-3 animate-bounce drop-shadow-[0_0_15px_rgba(239,68,68,0.95)]">
                    THREAT DETECTED
                  </h2>

                  <div className="w-full h-[2px] bg-gradient-to-r from-transparent via-red-500 to-transparent mb-4 relative overflow-hidden">
                    <div className="absolute inset-0 bg-white/50 w-1/3 animate-ping" />
                  </div>

                  <div className="text-[10px] sm:text-xs tracking-[0.2em] font-mono text-slate-300 mb-2 uppercase leading-relaxed font-bold">
                    Class IV Sovereign Dreadnought Warping In
                  </div>
                  
                  <div className="text-[11px] sm:text-sm font-black tracking-[0.15em] font-mono text-red-400 uppercase italic">
                    VOID TITAN: "CONSUMER OF STARS"
                  </div>
                </div>

                {/* Bottom Cinematic Letterbox Bar */}
                <motion.div
                  initial={{ translateY: 120 }}
                  animate={{ translateY: 0 }}
                  exit={{ translateY: 120 }}
                  transition={{ type: 'spring', damping: 22 }}
                  className="w-full bg-black/95 h-[12%] border-t border-red-500/30 flex items-center justify-center relative z-10"
                >
                  <div className="text-[9px] sm:text-[10px] tracking-[0.4em] text-red-500 font-bold font-mono uppercase animate-pulse">
                    • TACTICAL SHIELDS RECALIBRATING • CORE SYSTEM ONLINE •
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* DYNAMIC HUD STATS LAYER OVERLAY */}
          {gameState === GameState.PLAYING && (
            <GameHUD
              stats={stats}
              highScore={highScore}
              soundEnabled={soundEnabled}
              musicEnabled={musicEnabled}
              mouseControl={mouseControl}
              isFullscreen={isFullscreen}
              onToggleSound={toggleSound}
              onToggleMusic={toggleMusic}
              onToggleControl={toggleControl}
              onToggleFullscreen={handleToggleFullscreen}
              onPause={handlePauseToggle}
              isPaused={false}
              onOpenLevelChart={() => setShowLevelChart(true)}
            />
          )}

          {/* GAME SCREENS TRANSITIONS (AnimatePresence) */}
          <AnimatePresence mode="wait">
            
            {/* 1. MAIN MENU / LAUNCHPAD SCREEN */}
            {gameState === GameState.START && (
              <motion.div
                key="start-screen"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 bg-slate-950/90 backdrop-blur-md flex flex-col justify-between p-6 md:p-8 z-30 overflow-hidden select-none"
              >
                {/* 3D Perspective Scrolling Grid (Immersive UI Style) */}
                <div className="absolute inset-0 perspective-grid opacity-35 pointer-events-none z-0">
                  <div className="absolute inset-0 grid-lines scrolling-grid"></div>
                </div>

                {/* Content Container positioned above the background grid */}
                <div className="relative z-10 flex flex-col justify-between h-full w-full">
                  {/* Header title */}
                  <div className="text-center mt-2">
                    <div className="flex justify-center items-center gap-2 mb-1">
                      <span className="h-0.5 w-8 bg-cyan-400"></span>
                      <span className="text-[10px] text-cyan-400 tracking-[0.25em] uppercase font-bold font-display">SYSTEM ARCADE LINK</span>
                      <span className="h-0.5 w-8 bg-cyan-400"></span>
                    </div>
                    <h1 className="text-4xl md:text-6xl font-black font-display italic tracking-tighter text-white uppercase glow-text mb-1">
                      NEON ORBIT
                    </h1>
                    <p className="text-[11px] text-cyan-400 tracking-[0.35em] font-light uppercase opacity-90 font-mono">
                      Tactical 3D Space Flight Intercept
                    </p>
                  </div>

                  {/* Main Content: Selected Ship Status Card & Hangar Trigger Button */}
                  <div className="my-auto max-w-xl mx-auto w-full z-10 flex flex-col gap-4">
                    
                    {/* LIVE 3D STARFIGHTER TELEMETRY PREVIEW */}
                    <div className="relative group rounded-xl overflow-hidden border border-cyan-500/20 bg-[#020205]/60 p-1 shadow-[0_0_20px_rgba(6,182,212,0.12)]">
                      <ShipPreview 
                        key={`${showHangar}-${selectedShipIndex}`}
                        showRotateControls={true}
                        className="w-full h-44 sm:h-52 bg-transparent border-none"
                      />
                    </div>
                    


                    {/* HANGAR BAY LAUNCHER TRIGGER BUTTON */}
                    <button
                      onClick={() => setShowHangar(true)}
                      className="group relative w-full bg-cyan-950/50 hover:bg-cyan-900/60 border-2 border-cyan-400/50 hover:border-cyan-400 p-4 rounded-xl shadow-[0_0_15px_rgba(6,182,212,0.15)] hover:shadow-[0_0_25px_rgba(6,182,212,0.3)] transition-all cursor-pointer text-center font-mono flex items-center justify-center gap-3 overflow-hidden"
                    >
                      {/* Pulsing overlay inside the button */}
                      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-cyan-400/10 to-transparent -translate-x-full group-hover:animate-shimmer" style={{ animationDuration: '2s' }} />
                      
                      <Wrench className="w-5 h-5 text-cyan-400 group-hover:rotate-45 transition-transform duration-300" />
                      <div className="flex flex-col items-start text-left">
                        <span className="text-xs font-black tracking-[0.15em] text-cyan-200 uppercase">ENTER HANGAR CONTROL BAY</span>
                        <span className="text-[9px] text-cyan-400/80 uppercase tracking-wider font-semibold">Customize Fighter, Upgrade Tech Tree & Missions</span>
                      </div>
                      <ChevronRight className="w-5 h-5 text-cyan-400/80 ml-auto group-hover:translate-x-1 transition-transform" />
                    </button>

                    {/* SECTOR LEVEL ROADMAP TRIGGER BUTTON */}
                    <button
                      onClick={() => setShowLevelChart(true)}
                      className="group relative w-full bg-indigo-950/60 hover:bg-indigo-900/80 border-2 border-indigo-400/60 hover:border-indigo-400 p-3.5 rounded-xl shadow-[0_0_18px_rgba(99,102,241,0.2)] hover:shadow-[0_0_28px_rgba(99,102,241,0.4)] transition-all cursor-pointer text-center font-mono flex items-center justify-center gap-3 overflow-hidden"
                    >
                      <div className="p-1.5 bg-indigo-900/80 rounded-lg border border-indigo-400/50 shrink-0">
                        <BarChart3 className="w-5 h-5 text-indigo-300 group-hover:scale-110 transition-transform duration-300" />
                      </div>
                      <div className="flex flex-col items-start text-left">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-black tracking-[0.15em] text-indigo-200 uppercase">SECTOR LEVEL ROADMAP</span>
                          <span className="px-1.5 py-0.5 text-[8px] font-bold text-indigo-300 bg-indigo-950/90 border border-indigo-400/40 rounded-full">
                            DIFFERENTIATED SECTORS
                          </span>
                        </div>
                        <span className="text-[9px] text-indigo-300/80 uppercase tracking-wider font-semibold">
                          Explore 1, 2, 3... Unique Level Charts & Launch
                        </span>
                      </div>
                      <ChevronRight className="w-5 h-5 text-indigo-400/80 ml-auto group-hover:translate-x-1 transition-transform" />
                    </button>

                    {/* Flight Control Mode Options & General Settings Collapsible Panel */}
                    <div className="border border-cyan-500/20 bg-slate-950/80 rounded-xl overflow-hidden transition-all duration-300">
                      <button
                        onClick={() => setShowSettings(!showSettings)}
                        className="w-full flex items-center justify-between p-3 text-cyan-300 font-bold font-mono text-[10px] tracking-wider uppercase hover:bg-cyan-950/30 transition-all cursor-pointer"
                        title="Toggle system and sound configuration options"
                      >
                        <div className="flex items-center gap-2">
                          <Settings className={`w-3.5 h-3.5 text-cyan-400 ${showSettings ? 'animate-spin' : ''}`} style={{ animationDuration: '6s' }} />
                          <span>SYSTEM CONFIGURATION / OPTIONS</span>
                        </div>
                        <span className="text-cyan-400 font-bold text-[8px]">{showSettings ? '▲ CLOSE' : '▼ OPEN'}</span>
                      </button>

                      {showSettings && (
                        <div className="p-3 border-t border-cyan-500/15 space-y-3.5 bg-[#020205]/45">
                          {/* Sound FX Toggle */}
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[10px] font-mono">
                            <span className="text-slate-400 uppercase tracking-wider font-bold">SOUND MATRIX:</span>
                            <div className="flex gap-2">
                              <button
                                onClick={toggleSound}
                                className={`px-3 py-1 rounded border tracking-wider transition-all cursor-pointer text-[9px] font-bold flex items-center gap-1 ${
                                  soundEnabled
                                    ? 'border-cyan-400 bg-cyan-950/40 text-cyan-200 shadow-[0_0_8px_rgba(6,182,212,0.2)]'
                                    : 'border-slate-800 text-slate-400 hover:border-slate-750 hover:text-slate-300'
                                }`}
                              >
                                {soundEnabled ? <Volume2 className="w-2.5 h-2.5 text-cyan-400" /> : <VolumeX className="w-2.5 h-2.5 text-slate-500" />}
                                <span>SOUND: {soundEnabled ? 'ACTIVE' : 'MUTED'}</span>
                              </button>


                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Footer Controls & LAUNCH */}
                  <div className="mt-2 flex flex-col gap-3 max-w-md mx-auto w-full font-mono text-center">
                    <div className="flex justify-center text-[10px] text-slate-400 p-2 border border-cyan-500/10 rounded bg-slate-950/60">
                      <div className="flex items-center gap-1.5 justify-center">
                        <Gamepad2 className="w-3.5 h-3.5 text-cyan-400" />
                        <span>CLICK/SPACE to FIRE</span>
                      </div>
                    </div>


                  </div>
                </div>
              </motion.div>
            )}

            {/* 2. GAME OVER OVERLAY SCREEN */}
            {gameState === GameState.GAMEOVER && (
              <motion.div
                key="gameover-screen"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 bg-black/90 backdrop-blur-md flex flex-col justify-center items-center p-6 z-30"
              >
                <div className="max-w-md w-full text-center space-y-6 font-mono border border-red-500/30 p-6 rounded-lg bg-slate-950/50 shadow-[0_0_20px_rgba(239,68,68,0.1)]">
                  <div className="space-y-1">
                    <ShieldAlert className="w-12 h-12 text-red-500 mx-auto animate-bounce" />
                    <h2 className="text-3xl font-display font-extrabold text-transparent bg-clip-text bg-gradient-to-b from-red-400 to-red-600 tracking-wider">
                      PILOT TERMINATED
                    </h2>
                    <p className="text-[10px] text-red-500/60 uppercase tracking-widest">Starship Hull Rupture Confirmed</p>
                  </div>

                  {/* Final Mission report */}
                  <div className="bg-slate-900/50 p-4 rounded border border-red-500/10 space-y-2">
                    <div className="flex justify-between items-center border-b border-red-500/10 pb-2">
                      <span className="text-slate-400 text-xs uppercase">FINAL SCORE</span>
                      <span className="text-xl font-black text-red-300 tracking-wider">
                        {stats.score.toLocaleString()}
                      </span>
                    </div>
                    <div className="flex justify-between items-center text-xs text-slate-400">
                      <span>LEVELS Warp Cleared:</span>
                      <span className="text-red-300 font-bold">Sector {stats.level}</span>
                    </div>
                    {stats.score >= highScore && stats.score > 0 && (
                      <div className="text-[10px] text-yellow-400 font-bold uppercase tracking-widest animate-pulse mt-1">
                        🏆 NEW RECORD SECTOR ACCOMPLISHED!
                      </div>
                    )}
                  </div>

                  {/* Action buttons */}
                  <div className="space-y-3">
                    <button
                      onClick={handleRestartGame}
                      className="w-full bg-red-950/40 border-2 border-red-500/60 hover:bg-red-900/60 text-red-200 py-3 rounded-lg font-display font-extrabold text-sm tracking-widest shadow-[0_0_15px_rgba(239,68,68,0.2)] hover:border-red-400 cursor-pointer active:scale-98 transition-all flex items-center justify-center gap-2"
                    >
                      <RotateCcw className="w-4 h-4" />
                      RE-ENTER ATMOSPHERE
                    </button>
                    
                    <button
                      onClick={handleQuitGame}
                      className="w-full bg-slate-900 hover:bg-slate-850 text-slate-300 border border-slate-800 text-xs py-2 rounded tracking-wider cursor-pointer"
                    >
                      RETURN TO SHIP HANGAR
                    </button>
                  </div>
                </div>
              </motion.div>
            )}

            {/* 3. SUSPENDED PAUSE OVERLAY SCREEN */}
            {gameState === GameState.PAUSED && (
              <motion.div
                key="paused-screen"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 bg-black/85 backdrop-blur-sm flex flex-col justify-center items-center z-30"
              >
                <div className="bg-slate-950/80 border border-cyan-500/30 rounded-lg p-6 max-w-sm w-full text-center space-y-4 font-mono shadow-[0_0_20px_rgba(6,182,212,0.1)]">
                  <h3 className="text-xl font-bold tracking-wider text-cyan-300">
                    PAUSED
                  </h3>
                  
                  {/* Compact Quick Settings panel inside Pause menu */}
                  <div className="bg-slate-900/40 p-3 rounded-lg border border-cyan-500/10 text-left text-xs space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400 font-bold uppercase tracking-wider text-[10px]">SOUND FX:</span>
                      <button
                        onClick={toggleSound}
                        className={`px-3 py-1 rounded border text-[10px] tracking-wider font-bold transition-all cursor-pointer flex items-center gap-1 ${
                          soundEnabled
                            ? 'border-cyan-400 bg-cyan-950/40 text-cyan-200 shadow-[0_0_8px_rgba(34,211,238,0.2)]'
                            : 'border-slate-800 text-slate-500 hover:border-slate-700'
                        }`}
                      >
                        {soundEnabled ? <Volume2 className="w-3 h-3" /> : <VolumeX className="w-3 h-3" />}
                        {soundEnabled ? 'ON' : 'OFF'}
                      </button>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-slate-400 font-bold uppercase tracking-wider text-[10px]">MUSIC:</span>
                      <button
                        onClick={toggleMusic}
                        className={`px-3 py-1 rounded border text-[10px] tracking-wider font-bold transition-all cursor-pointer ${
                          musicEnabled
                            ? 'border-pink-500 bg-pink-950/40 text-pink-200 shadow-[0_0_8px_rgba(236,72,153,0.2)]'
                            : 'border-slate-800 text-slate-500 hover:border-slate-700'
                        }`}
                      >
                        {musicEnabled ? 'ON' : 'OFF'}
                      </button>
                    </div>

                    <div className="flex flex-col gap-1 border-t border-slate-800/60 pt-2 mt-1">
                      <span className="text-slate-400 font-bold uppercase tracking-wider text-[10px] mb-1 block">FLIGHT CONTROL:</span>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          onClick={() => setMouseControl(true)}
                          className={`py-1 rounded border text-[9px] tracking-wider text-center font-bold transition-all cursor-pointer ${
                            mouseControl
                              ? 'border-cyan-400 bg-cyan-950/40 text-cyan-200'
                              : 'border-slate-800 text-slate-500 hover:border-slate-750'
                          }`}
                        >
                          MOUSE / TOUCH
                        </button>
                        <button
                          onClick={() => setMouseControl(false)}
                          className={`py-1 rounded border text-[9px] tracking-wider text-center font-bold transition-all cursor-pointer ${
                            !mouseControl
                              ? 'border-cyan-400 bg-cyan-950/40 text-cyan-200'
                              : 'border-slate-800 text-slate-500 hover:border-slate-750'
                          }`}
                        >
                          WASD / KEYS
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3 pt-2">
                    <button
                      onClick={handlePauseToggle}
                      className="w-full bg-cyan-950 border border-cyan-400/40 hover:bg-cyan-900 text-cyan-300 py-2.5 rounded-md text-xs tracking-widest font-bold cursor-pointer transition-all"
                    >
                      RESUME
                    </button>

                    <button
                      onClick={handleRestartGame}
                      className="w-full bg-slate-900/60 border border-cyan-500/20 hover:bg-cyan-950/40 hover:border-cyan-500/40 text-cyan-200 py-2.5 rounded-md text-xs tracking-widest font-bold cursor-pointer transition-all"
                    >
                      RESTART
                    </button>

                    <button
                      onClick={handleQuitGame}
                      className="w-full bg-slate-900/60 border border-red-500/20 hover:bg-red-950/20 hover:border-red-500/40 text-red-300 py-2.5 rounded-md text-xs tracking-widest font-bold cursor-pointer transition-all"
                    >
                      QUIT
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
