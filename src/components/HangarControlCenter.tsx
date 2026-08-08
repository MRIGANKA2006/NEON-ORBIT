import React, { useState, useEffect } from 'react';
import ShipPreview from './ShipPreview';
import { 
  Wrench, Shield, Zap, Award, Sparkles, Flame, Rocket, 
  Lock, Unlock, Clock, Target, Compass, Gift, Palette, 
  CheckCircle2, ListChecks, Coins, ChevronRight, Play, RefreshCw, Trophy, X
} from 'lucide-react';

interface HangarControlCenterProps {
  onStartGame: () => void;
  onStartLevel?: (level: number) => void;
  onClose?: () => void;
  selectedShipIndex: number;
  setSelectedShipIndex: (index: number) => void;
  onOpenLevelChart?: () => void;
}

// Visual choices
export const HULL_COLORS = [
  { name: 'Neon Cyan', hex: '#00e1ff', colorHex: 0x00e1ff },
  { name: 'Plasma Orange', hex: '#ff8800', colorHex: 0xff8800 },
  { name: 'Quantum Purple', hex: '#aa00ff', colorHex: 0xaa00ff },
  { name: 'Toxic Lime', hex: '#10b981', colorHex: 0x10b981 },
  { name: 'Crimson Fury', hex: '#ef4444', colorHex: 0xef4444 },
  { name: 'Solid Gold', hex: '#f59e0b', colorHex: 0xf59e0b },
];

export const ENGINE_GLOWS = [
  { name: 'Hyper Blue', color: 'bg-cyan-500 shadow-cyan-500/50', value: 'cyan' },
  { name: 'Core Orange', color: 'bg-amber-500 shadow-amber-500/50', value: 'orange' },
  { name: 'Vortex Pink', color: 'bg-pink-500 shadow-pink-500/50', value: 'magenta' },
  { name: 'Acid Green', color: 'bg-emerald-500 shadow-emerald-500/50', value: 'green' },
  { name: 'Aether Purple', color: 'bg-purple-500 shadow-purple-500/50', value: 'purple' },
];

export const WING_STYLES = [
  { id: 'swept', name: 'Swept-Back Wings', desc: 'Sleek aerodynamic foils for peak speed.', cost: 0, effect: 'Standard Handling' },
  { id: 'straight', name: 'Razor-Straight Wings', desc: 'Excellent horizontal stability during drift.', cost: 150, effect: '+33% Movement Speed' },
  { id: 'crystals', name: 'Crystal Edge Blades', desc: 'Constructed from rare glowing quartz.', cost: 300, effect: '+100% Laser Blast Damage' },
  { id: 'heavy', name: 'Delta Heavy Panels', desc: 'Plating designed to deflect orbital particles.', cost: 250, effect: '+30% Damage Reduction' },
];

export const WEAPON_PODS = [
  { id: 'none', name: 'Standard Sockets', desc: 'Dual wingtip blasters.', cost: 0, effect: 'Standard Combat Cannons' },
  { id: 'dual', name: 'Twin Laser Pods', desc: 'Adds dedicated weapon housings to wing edges.', cost: 200, effect: 'Fires 2 Extra lasers' },
  { id: 'heavy', name: 'Rocket Launcher Rails', desc: 'Mounts launching mini heat-seeking rockets.', cost: 400, effect: 'Fires Homing Rockets (Every 1.5s)' },
  { id: 'plasma', name: 'Projector Rings', desc: 'Spherical rings generating plasma shield pulses.', cost: 350, effect: 'Fires Plasma Field Pulse (Every 3.5s)' },
];

export const COCKPIT_STYLES = [
  { id: 'faceted', name: 'Faceted Diamond Glass', desc: 'Prismatic crystal canopy structure.', cost: 0, effect: 'Standard Scanning' },
  { id: 'bubble', name: 'Panoramic Bubble Canopy', desc: 'Seamless view for maximum debris periphery.', cost: 150, effect: 'Magnetic Salvage Pull (Pulls Powerups)' },
  { id: 'tactical', name: 'Visor Shielded Frame', desc: 'Heavy armor shroud with narrow camera lens.', cost: 250, effect: '+10% Permanent Combat Score' },
  { id: 'armored', name: 'Titanium Shell Hatch', desc: 'Fully sealed heavy armored escape hatch.', cost: 300, effect: '+50 Max Shields & +1 Extra Life' },
];

export default function HangarControlCenter({ 
  onStartGame, 
  onStartLevel,
  onClose,
  selectedShipIndex, 
  setSelectedShipIndex,
  onOpenLevelChart
}: HangarControlCenterProps) {
  const [activeTab, setActiveTab] = useState<'garage' | 'tech' | 'missions' | 'achievements'>('garage');
  
  // Game persistent state
  const [scrap, setScrap] = useState<number>(500);
  const [techTree, setTechTree] = useState({
    weaponLevel: 1,
    shieldLevel: 1,
    engineLevel: 1,
    empUnlocked: false,
    droneUnlocked: false
  });
  
  const [customization, setCustomization] = useState({
    primaryColor: '#00e1ff',
    engineGlow: 'cyan',
    wingsStyle: 'swept',
    weaponPods: 'none',
    cockpitStyle: 'faceted'
  });

  const [unlockedEquips, setUnlockedEquips] = useState<{
    wings: string[];
    pods: string[];
    cockpits: string[];
    glows: string[];
  }>({
    wings: ['swept'],
    pods: ['none'],
    cockpits: ['faceted'],
    glows: ['cyan'],
  });

  const [pendingUnlock, setPendingUnlock] = useState<{ category: string, id: string } | null>(null);

  const [dailyMissions, setDailyMissions] = useState([
    { id: 'm1', label: 'Sector Cadet', desc: 'Eliminate 30 enemy ships or space debris', target: 30, current: 0, reward: 150, completed: false, claimed: false, sectorTarget: 1 },
    { id: 'm2', label: 'Perfect Reflexes', desc: 'Achieve a x5 score multiplier in active combat', target: 5, current: 1, reward: 200, completed: false, claimed: false, sectorTarget: 2 },
    { id: 'm3', label: 'Elite Exterminator', desc: 'Defeat any Sector Boss or Dreadnought', target: 1, current: 0, reward: 250, completed: false, claimed: false, sectorTarget: 5 },
    { id: 'm4', label: 'Scrap Salvager', desc: 'Salvage 250 Scrap Credits in active space battles', target: 250, current: 0, reward: 300, completed: false, claimed: false, sectorTarget: 3 },
    { id: 'm5', label: 'EMP Disruptor', desc: 'Deploy 2 EMP Shockwaves to neutralize enemy fire', target: 2, current: 0, reward: 200, completed: false, claimed: false, sectorTarget: 4 },
  ]);

  const [loginStreak, setLoginStreak] = useState<number>(1);
  const [lastClaimedDate, setLastClaimedDate] = useState<string>('');
  const [hasClaimedToday, setHasClaimedToday] = useState<boolean>(false);

  const [achievements, setAchievements] = useState([
    { id: 'ach1', label: 'Sovereign Slayer', desc: 'Defeat the level 5 Void Titan boss', unlocked: false, badge: '👑' },
    { id: 'ach2', label: 'Unyielding Shield', desc: 'Reach Sector 4 without losing a single life', unlocked: false, badge: '🛡️' },
    { id: 'ach3', label: 'Perfect Aim', desc: 'Achieve a x10 combo streak in active combat', unlocked: false, badge: '🎯' },
    { id: 'ach4', label: 'Scrap Collector', desc: 'Accumulate more than 1,000 scrap credits', unlocked: false, badge: '💰' },
    { id: 'ach5', label: 'Fighter Veteran', desc: 'Purchase any Level 5 upgrade from the Tech Tree', unlocked: false, badge: '⭐' },
    { id: 'ach6', label: 'No Rocket Specialist', desc: 'Defeat the final boss without firing homing rockets', unlocked: false, badge: '🚀' },
  ]);

  const EMAIL = 'mrigankaroy2006@gmail.com';

  const saveToServer = (updates: any) => {
    fetch('/api/profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: EMAIL, ...updates })
    }).catch(err => console.warn('Failed to sync profile updates to database:', err));
  };

  // Load state from database and sync with localStorage
  useEffect(() => {
    // 1. Instant fallback load from localStorage
    const storedScrap = localStorage.getItem('retro_shooter_scrap');
    if (storedScrap) setScrap(parseInt(storedScrap));

    const storedTech = localStorage.getItem('retro_shooter_tech_tree');
    if (storedTech) setTechTree(JSON.parse(storedTech));

    const storedCustom = localStorage.getItem('retro_shooter_customization');
    if (storedCustom) setCustomization(JSON.parse(storedCustom));

    const storedAchievements = localStorage.getItem('retro_shooter_achievements_v2');
    if (storedAchievements) setAchievements(JSON.parse(storedAchievements));

    const storedUnlocked = localStorage.getItem('retro_shooter_unlocked_equips');
    if (storedUnlocked) {
      try { setUnlockedEquips(JSON.parse(storedUnlocked)); } catch (e) {}
    }

    // Daily Missions
    const storedMissions = localStorage.getItem('retro_shooter_daily_missions');
    const lastLoadDate = localStorage.getItem('retro_shooter_mission_date');
    const todayStr = new Date().toDateString();
    
    if (storedMissions && lastLoadDate === todayStr) {
      try { setDailyMissions(JSON.parse(storedMissions)); } catch (e) {}
    } else {
      const resetMissions = [
        { id: 'm1', label: 'Sector Cadet', desc: 'Eliminate 30 enemy ships or space debris', target: 30, current: 0, reward: 150, completed: false, claimed: false, sectorTarget: 1 },
        { id: 'm2', label: 'Perfect Reflexes', desc: 'Achieve a x5 score multiplier in active combat', target: 5, current: 1, reward: 200, completed: false, claimed: false, sectorTarget: 2 },
        { id: 'm3', label: 'Elite Exterminator', desc: 'Defeat any Sector Boss or Dreadnought', target: 1, current: 0, reward: 250, completed: false, claimed: false, sectorTarget: 5 },
        { id: 'm4', label: 'Scrap Salvager', desc: 'Salvage 250 Scrap Credits in active space battles', target: 250, current: 0, reward: 300, completed: false, claimed: false, sectorTarget: 3 },
        { id: 'm5', label: 'EMP Disruptor', desc: 'Deploy 2 EMP Shockwaves to neutralize enemy fire', target: 2, current: 0, reward: 200, completed: false, claimed: false, sectorTarget: 4 },
      ];
      setDailyMissions(resetMissions);
      localStorage.setItem('retro_shooter_daily_missions', JSON.stringify(resetMissions));
      localStorage.setItem('retro_shooter_mission_date', todayStr);
    }

    // Login rewards
    const storedStreak = localStorage.getItem('retro_shooter_login_streak');
    const storedClaimedDate = localStorage.getItem('retro_shooter_login_date');
    
    if (storedStreak) setLoginStreak(parseInt(storedStreak));
    if (storedClaimedDate) {
      setLastClaimedDate(storedClaimedDate);
      setHasClaimedToday(storedClaimedDate === todayStr);
    }

    // 2. Load latest official profile values from backend database
    const fetchProfile = async () => {
      try {
        const res = await fetch(`/api/profile?email=${encodeURIComponent(EMAIL)}`);
        if (res.ok) {
          const profile = await res.json();
          if (profile) {
            setScrap(profile.scrap);
            setTechTree(profile.techTree);
            setCustomization(profile.customization);
            if (profile.achievements && profile.achievements.length > 0) {
              setAchievements(profile.achievements);
              localStorage.setItem('retro_shooter_achievements_v2', JSON.stringify(profile.achievements));
            }
            
            localStorage.setItem('retro_shooter_scrap', String(profile.scrap));
            localStorage.setItem('retro_shooter_tech_tree', JSON.stringify(profile.techTree));
            localStorage.setItem('retro_shooter_customization', JSON.stringify(profile.customization));
            
            // Re-trigger visual rebuild
            window.dispatchEvent(new Event('rebuild-player-ship'));
          }
        }
      } catch (err) {
        console.warn('Failed to fetch profile from server database:', err);
      }
    };
    fetchProfile();
  }, []);

  // Save updates helper
  const saveScrap = (newScrap: number) => {
    setScrap(newScrap);
    localStorage.setItem('retro_shooter_scrap', String(newScrap));
    saveToServer({ scrap: newScrap });
  };

  const saveTech = (updatedTech: typeof techTree) => {
    setTechTree(updatedTech);
    localStorage.setItem('retro_shooter_tech_tree', JSON.stringify(updatedTech));
    window.dispatchEvent(new Event('rebuild-player-ship'));
    checkAchievements(scrap, updatedTech);
    saveToServer({ techTree: updatedTech });
  };

  const saveCustom = (updatedCustom: typeof customization) => {
    setCustomization(updatedCustom);
    localStorage.setItem('retro_shooter_customization', JSON.stringify(updatedCustom));
    window.dispatchEvent(new Event('rebuild-player-ship'));
    saveToServer({ customization: updatedCustom });
  };

  const handleSelectEquip = (category: 'wings' | 'pods' | 'cockpits' | 'glows', id: string, cost: number) => {
    const categoryList = unlockedEquips[category] || [];
    const isUnlocked = categoryList.includes(id) || cost === 0;

    if (isUnlocked) {
      // Equip directly
      let updatedCustom = { ...customization };
      if (category === 'wings') updatedCustom.wingsStyle = id;
      if (category === 'pods') updatedCustom.weaponPods = id;
      if (category === 'cockpits') updatedCustom.cockpitStyle = id;
      if (category === 'glows') updatedCustom.engineGlow = id;
      saveCustom(updatedCustom);
      setPendingUnlock(null);
    } else {
      // Locked item
      if (pendingUnlock?.category === category && pendingUnlock?.id === id) {
        // Double-click purchase confirmed!
        if (scrap >= cost) {
          const nextScrap = scrap - cost;
          saveScrap(nextScrap);
          
          const nextUnlocked = {
            ...unlockedEquips,
            [category]: [...categoryList, id]
          };
          setUnlockedEquips(nextUnlocked);
          localStorage.setItem('retro_shooter_unlocked_equips', JSON.stringify(nextUnlocked));
          
          let updatedCustom = { ...customization };
          if (category === 'wings') updatedCustom.wingsStyle = id;
          if (category === 'pods') updatedCustom.weaponPods = id;
          if (category === 'cockpits') updatedCustom.cockpitStyle = id;
          if (category === 'glows') updatedCustom.engineGlow = id;
          saveCustom(updatedCustom);
          setPendingUnlock(null);
        }
      } else {
        // Set as pending confirmation
        if (scrap >= cost) {
          setPendingUnlock({ category, id });
        } else {
          // Show error briefly / not enough credits
          setPendingUnlock({ category, id: id + '_error' });
          setTimeout(() => {
            setPendingUnlock(null);
          }, 2000);
        }
      }
    }
  };

  const checkAchievements = (currentScrap: number, currentTech: typeof techTree) => {
    let changed = false;
    const updated = achievements.map(ach => {
      if (ach.id === 'ach4' && !ach.unlocked && currentScrap >= 1000) {
        ach.unlocked = true;
        changed = true;
      }
      if (ach.id === 'ach5' && !ach.unlocked && (currentTech.weaponLevel >= 5 || currentTech.shieldLevel >= 5 || currentTech.engineLevel >= 5)) {
        ach.unlocked = true;
        changed = true;
      }
      return ach;
    });

    if (changed) {
      setAchievements(updated);
      localStorage.setItem('retro_shooter_achievements_v2', JSON.stringify(updated));
    }
  };

  // Daily Claim Action
  const handleClaimLogin = () => {
    if (hasClaimedToday) return;

    const todayStr = new Date().toDateString();
    let nextStreak = loginStreak;
    
    // Check if the last claim was yesterday to maintain streak
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = yesterday.toDateString();

    if (lastClaimedDate === yesterdayStr) {
      nextStreak = loginStreak === 7 ? 1 : loginStreak + 1;
    } else if (lastClaimedDate !== todayStr) {
      // reset streak if they missed a day
      nextStreak = 1;
    }

    // Day payout formula (Day 1 = 100, Day 7 = 1000)
    const rewards = [100, 200, 350, 500, 700, 850, 1500];
    const payout = rewards[nextStreak - 1];

    saveScrap(scrap + payout);
    setLoginStreak(nextStreak);
    setLastClaimedDate(todayStr);
    setHasClaimedToday(true);

    localStorage.setItem('retro_shooter_login_streak', String(nextStreak));
    localStorage.setItem('retro_shooter_login_date', todayStr);
  };

  // Claim Daily Mission Reward
  const handleClaimMission = (id: string, reward: number) => {
    const updated = dailyMissions.map(m => {
      if (m.id === id) {
        return { ...m, claimed: true };
      }
      return m;
    });
    setDailyMissions(updated);
    localStorage.setItem('retro_shooter_daily_missions', JSON.stringify(updated));
    saveScrap(scrap + reward);
  };

  // Upgrade tech item
  const handleUpgrade = (type: 'weapon' | 'shield' | 'engine' | 'emp' | 'drone') => {
    const costs = {
      1: 150,
      2: 300,
      3: 500,
      4: 800,
      5: 1200
    };

    if (type === 'weapon') {
      const current = techTree.weaponLevel;
      if (current >= 5) return;
      const cost = costs[current as keyof typeof costs] || 500;
      if (scrap < cost) return;
      saveScrap(scrap - cost);
      saveTech({ ...techTree, weaponLevel: current + 1 });
    } else if (type === 'shield') {
      const current = techTree.shieldLevel;
      if (current >= 5) return;
      const cost = costs[current as keyof typeof costs] || 500;
      if (scrap < cost) return;
      saveScrap(scrap - cost);
      saveTech({ ...techTree, shieldLevel: current + 1 });
    } else if (type === 'engine') {
      const current = techTree.engineLevel;
      if (current >= 5) return;
      const cost = costs[current as keyof typeof costs] || 500;
      if (scrap < cost) return;
      saveScrap(scrap - cost);
      saveTech({ ...techTree, engineLevel: current + 1 });
    } else if (type === 'emp') {
      if (techTree.empUnlocked) return;
      const cost = 400;
      if (scrap < cost) return;
      saveScrap(scrap - cost);
      saveTech({ ...techTree, empUnlocked: true });
    } else if (type === 'drone') {
      if (techTree.droneUnlocked) return;
      const cost = 600;
      if (scrap < cost) return;
      saveScrap(scrap - cost);
      saveTech({ ...techTree, droneUnlocked: true });
    }
  };

  return (
    <div className="flex flex-col h-full text-left font-mono text-cyan-300">
      
      {/* COIN AND SCORE HUD HEADER */}
      <div className="flex items-center justify-between border-b border-cyan-500/25 pb-3 mb-4">
        <div className="flex items-center gap-3">
          <Palette className="w-5 h-5 text-cyan-400 animate-pulse shrink-0" />
          <div>
            <h2 className="text-[10px] tracking-[0.25em] text-cyan-400 font-bold uppercase leading-none">HANGAR CONTROL BAY</h2>
            <p className="text-[9px] text-slate-400 mt-0.5">Prepare and calibrate flight subgrids</p>
          </div>
        </div>
        
        <div className="flex items-center gap-2 sm:gap-3">
          {/* SECTOR ROADMAP BUTTON */}
          {onOpenLevelChart && (
            <button
              onClick={onOpenLevelChart}
              className="flex items-center gap-1.5 bg-indigo-950/80 hover:bg-indigo-900 border border-indigo-500/50 hover:border-indigo-400 px-3 py-1.5 rounded-md shadow-[0_0_12px_rgba(99,102,241,0.2)] text-indigo-200 transition-all cursor-pointer text-xs font-bold font-mono"
            >
              <span>🗺️</span>
              <span className="hidden sm:inline">SECTOR ROADMAP</span>
            </button>
          )}

          {/* Scrap Credits Count */}
          <div className="flex items-center gap-2 bg-slate-950 border border-cyan-500/30 px-3 py-1.5 rounded-md shadow-[0_0_10px_rgba(6,182,212,0.15)] relative group">
            <Coins className="w-4 h-4 text-yellow-400 shrink-0" />
            <div className="flex flex-col align-start">
              <span className="text-[8px] uppercase text-slate-400 leading-none">SCRAP CREDITS</span>
              <span className="text-sm font-extrabold text-yellow-300 tracking-wider">
                {scrap.toLocaleString()} <span className="text-[9px] font-normal text-slate-400">CR</span>
              </span>
            </div>
          </div>

          {onClose && (
            <button
              onClick={onClose}
              className="p-1.5 rounded border border-cyan-500/30 hover:border-cyan-400 text-cyan-400 hover:text-cyan-200 bg-slate-950 hover:bg-cyan-950/40 transition-all cursor-pointer font-bold flex items-center justify-center shadow-[0_0_10px_rgba(6,182,212,0.15)] active:scale-95"
              title="Close Hangar"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* TABS NAVIGATION PANEL */}
      <div className="flex border-b border-slate-800 gap-1.5 mb-4 overflow-x-auto pb-1 scrollbar-none">
        {[
          { id: 'garage', label: 'Garage Customizer', icon: Palette },
          { id: 'tech', label: 'Skill Upgrade Tree', icon: Rocket },
          { id: 'missions', label: 'Daily Logins & Targets', icon: Gift },
          { id: 'achievements', label: 'Medal Badges', icon: Trophy },
        ].map(tab => {
          const Icon = tab.icon;
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-3 py-1.5 text-[10px] tracking-widest font-black uppercase rounded flex items-center gap-1.5 shrink-0 transition-all cursor-pointer ${
                isSelected 
                  ? 'bg-cyan-950/50 border border-cyan-400 text-cyan-200 shadow-[0_0_8px_rgba(6,182,212,0.2)]'
                  : 'border border-slate-800 hover:border-slate-700 text-slate-400'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{tab.label.split(' ')[0]}</span>
            </button>
          );
        })}
      </div>

      {/* TWO COLUMN GRID FOR TAB CONTENTS & LIVE 3D SHIP PREVIEW */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 flex-1 min-h-0 items-stretch">
        
        {/* LEFT COLUMN: 3D MODEL PREVIEW */}
        <div className="lg:col-span-5 flex flex-col justify-stretch">
          <div className="text-[10px] text-cyan-400 font-extrabold uppercase tracking-widest mb-1.5 flex items-center gap-1.5">
            <Compass className="w-3.5 h-3.5 text-cyan-400 animate-spin" style={{ animationDuration: '6s' }} />
            <span>Fighter Telemetry Diagnostics</span>
          </div>
          <ShipPreview 
            customization={customization} 
            techTree={techTree}
            showRotateControls={true}
            className="flex-1 min-h-[180px] sm:min-h-[220px] border border-cyan-500/20 bg-[#04040a]/65 rounded-xl shadow-[0_0_20px_rgba(6,182,212,0.1)]"
          />
        </div>

        {/* RIGHT COLUMN: TAB CONTENTS CONTAINER */}
        <div className="lg:col-span-7 overflow-y-auto max-h-[310px] lg:max-h-[380px] sm:max-h-[340px] pr-1 scrollbar-thin scrollbar-thumb-cyan-900/30">
        
        {/* 1. VISUAL GARAGE TAB */}
        {activeTab === 'garage' && (
          <div className="space-y-4">
            
            {/* Primary Ship Model Color */}
            <div className="space-y-1.5">
              <label className="text-[10px] text-cyan-400 uppercase tracking-widest font-extrabold flex items-center gap-1.5">
                <Palette className="w-3.5 h-3.5" />
                Primary Alloy Shell Plating:
              </label>
              <div className="grid grid-cols-6 gap-2">
                {HULL_COLORS.map(color => {
                  const isSelected = customization.primaryColor === color.hex;
                  return (
                    <button
                      key={color.name}
                      onClick={() => {
                        const next = { ...customization, primaryColor: color.hex };
                        saveCustom(next);
                        // Update active ship index if applicable
                        if (color.name === 'Neon Cyan') setSelectedShipIndex(0);
                        if (color.name === 'Plasma Orange') setSelectedShipIndex(1);
                        if (color.name === 'Quantum Purple') setSelectedShipIndex(2);
                      }}
                      className={`h-7 rounded border transition-all cursor-pointer relative flex items-center justify-center ${
                        isSelected ? 'border-white scale-105 shadow-[0_0_10px_rgba(255,255,255,0.4)]' : 'border-slate-800 hover:border-slate-600'
                      }`}
                      style={{ backgroundColor: color.hex }}
                      title={color.name}
                    >
                      {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-slate-950" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Engine Thrust Glow */}
            <div className="space-y-1.5 pt-1">
              <label className="text-[10px] text-cyan-400 uppercase tracking-widest font-extrabold flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5" />
                Hyper-Drive Engine Exhaust Core Glow:
              </label>
              <div className="grid grid-cols-5 gap-2">
                {ENGINE_GLOWS.map(glow => {
                  const isSelected = customization.engineGlow === glow.value;
                  return (
                    <button
                      key={glow.name}
                      onClick={() => saveCustom({ ...customization, engineGlow: glow.value })}
                      className={`py-1 rounded border text-[8px] tracking-widest font-black uppercase transition-all cursor-pointer flex flex-col items-center justify-center gap-1 min-h-[40px] ${
                        isSelected 
                          ? 'border-cyan-400 bg-cyan-950/20 text-cyan-200' 
                          : 'border-slate-800 bg-slate-950/40 text-slate-400'
                      }`}
                    >
                      <div className={`w-3.5 h-1.5 rounded-sm ${glow.color} ${isSelected ? 'animate-pulse' : ''}`} />
                      <span className="scale-90">{glow.name.split(' ')[0]}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Wings / Pods / Cockpit Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              {/* Wing Style */}
              <div className="space-y-1.5">
                <span className="text-[9px] uppercase tracking-wider text-cyan-400/80 font-bold block">— Aero Wings Frame —</span>
                <div className="flex flex-col gap-2">
                  {WING_STYLES.map(wing => {
                    const isUnlocked = unlockedEquips.wings?.includes(wing.id) || wing.cost === 0;
                    const isEquipped = customization.wingsStyle === wing.id;
                    const isPending = pendingUnlock?.category === 'wings' && pendingUnlock?.id === wing.id;
                    const isError = pendingUnlock?.category === 'wings' && pendingUnlock?.id === wing.id + '_error';

                    let btnText = '';
                    let btnStyle = '';

                    if (isEquipped) {
                      btnText = 'EQUIPPED';
                      btnStyle = 'border-cyan-400 bg-cyan-950/40 text-cyan-200';
                    } else if (isUnlocked) {
                      btnText = 'EQUIP';
                      btnStyle = 'border-slate-700 bg-slate-900/30 text-slate-300 hover:border-cyan-500 hover:text-cyan-200';
                    } else if (isError) {
                      btnText = 'LOCKED: NEED SCRAP';
                      btnStyle = 'border-red-900 bg-red-950/20 text-red-400';
                    } else if (isPending) {
                      btnText = `BUY (${wing.cost} CR)?`;
                      btnStyle = 'border-amber-500 bg-amber-950/40 text-amber-200 animate-pulse';
                    } else {
                      btnText = `LOCKED (${wing.cost} CR)`;
                      btnStyle = 'border-slate-900 bg-slate-950/10 text-slate-600 hover:border-slate-800 hover:text-slate-400';
                    }

                    return (
                      <button
                        key={wing.id}
                        onClick={() => handleSelectEquip('wings', wing.id, wing.cost)}
                        className={`p-2 rounded border text-left transition-all cursor-pointer relative group ${btnStyle}`}
                      >
                        <div className="flex justify-between items-start">
                          <span className="font-extrabold text-[10px] block leading-snug">{wing.name}</span>
                          <span className="text-[7.5px] uppercase tracking-wider px-1 py-0.5 rounded font-mono bg-slate-950/80">
                            {btnText}
                          </span>
                        </div>
                        <p className="text-[7.5px] text-slate-400/90 leading-normal mt-0.5">{wing.desc}</p>
                        <div className="text-[7.5px] font-semibold text-cyan-400/90 flex items-center gap-1 mt-1 font-mono">
                          <Sparkles className="w-2.5 h-2.5 text-cyan-400" />
                          <span>{wing.effect}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Weapon Pods */}
              <div className="space-y-1.5">
                <span className="text-[9px] uppercase tracking-wider text-cyan-400/80 font-bold block">— Weapon Pod Mounts —</span>
                <div className="flex flex-col gap-2">
                  {WEAPON_PODS.map(pod => {
                    const isUnlocked = unlockedEquips.pods?.includes(pod.id) || pod.cost === 0;
                    const isEquipped = customization.weaponPods === pod.id;
                    const isPending = pendingUnlock?.category === 'pods' && pendingUnlock?.id === pod.id;
                    const isError = pendingUnlock?.category === 'pods' && pendingUnlock?.id === pod.id + '_error';

                    let btnText = '';
                    let btnStyle = '';

                    if (isEquipped) {
                      btnText = 'EQUIPPED';
                      btnStyle = 'border-cyan-400 bg-cyan-950/40 text-cyan-200';
                    } else if (isUnlocked) {
                      btnText = 'EQUIP';
                      btnStyle = 'border-slate-700 bg-slate-900/30 text-slate-300 hover:border-cyan-500 hover:text-cyan-200';
                    } else if (isError) {
                      btnText = 'LOCKED: NEED SCRAP';
                      btnStyle = 'border-red-900 bg-red-950/20 text-red-400';
                    } else if (isPending) {
                      btnText = `BUY (${pod.cost} CR)?`;
                      btnStyle = 'border-amber-500 bg-amber-950/40 text-amber-200 animate-pulse';
                    } else {
                      btnText = `LOCKED (${pod.cost} CR)`;
                      btnStyle = 'border-slate-900 bg-slate-950/10 text-slate-600 hover:border-slate-800 hover:text-slate-400';
                    }

                    return (
                      <button
                        key={pod.id}
                        onClick={() => handleSelectEquip('pods', pod.id, pod.cost)}
                        className={`p-2 rounded border text-left transition-all cursor-pointer relative group ${btnStyle}`}
                      >
                        <div className="flex justify-between items-start">
                          <span className="font-extrabold text-[10px] block leading-snug">{pod.name}</span>
                          <span className="text-[7.5px] uppercase tracking-wider px-1 py-0.5 rounded font-mono bg-slate-950/80">
                            {btnText}
                          </span>
                        </div>
                        <p className="text-[7.5px] text-slate-400/90 leading-normal mt-0.5">{pod.desc}</p>
                        <div className="text-[7.5px] font-semibold text-cyan-400/90 flex items-center gap-1 mt-1 font-mono">
                          <Sparkles className="w-2.5 h-2.5 text-cyan-400" />
                          <span>{pod.effect}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Cockpit Shell */}
              <div className="space-y-1.5">
                <span className="text-[9px] uppercase tracking-wider text-cyan-400/80 font-bold block">— Cockpit Canopy Style —</span>
                <div className="flex flex-col gap-2">
                  {COCKPIT_STYLES.map(cockpit => {
                    const isUnlocked = unlockedEquips.cockpits?.includes(cockpit.id) || cockpit.cost === 0;
                    const isEquipped = customization.cockpitStyle === cockpit.id;
                    const isPending = pendingUnlock?.category === 'cockpits' && pendingUnlock?.id === cockpit.id;
                    const isError = pendingUnlock?.category === 'cockpits' && pendingUnlock?.id === cockpit.id + '_error';

                    let btnText = '';
                    let btnStyle = '';

                    if (isEquipped) {
                      btnText = 'EQUIPPED';
                      btnStyle = 'border-cyan-400 bg-cyan-950/40 text-cyan-200';
                    } else if (isUnlocked) {
                      btnText = 'EQUIP';
                      btnStyle = 'border-slate-700 bg-slate-900/30 text-slate-300 hover:border-cyan-500 hover:text-cyan-200';
                    } else if (isError) {
                      btnText = 'LOCKED: NEED SCRAP';
                      btnStyle = 'border-red-900 bg-red-950/20 text-red-400';
                    } else if (isPending) {
                      btnText = `BUY (${cockpit.cost} CR)?`;
                      btnStyle = 'border-amber-500 bg-amber-950/40 text-amber-200 animate-pulse';
                    } else {
                      btnText = `LOCKED (${cockpit.cost} CR)`;
                      btnStyle = 'border-slate-900 bg-slate-950/10 text-slate-600 hover:border-slate-800 hover:text-slate-400';
                    }

                    return (
                      <button
                        key={cockpit.id}
                        onClick={() => handleSelectEquip('cockpits', cockpit.id, cockpit.cost)}
                        className={`p-2 rounded border text-left transition-all cursor-pointer relative group ${btnStyle}`}
                      >
                        <div className="flex justify-between items-start">
                          <span className="font-extrabold text-[10px] block leading-snug">{cockpit.name}</span>
                          <span className="text-[7.5px] uppercase tracking-wider px-1 py-0.5 rounded font-mono bg-slate-950/80">
                            {btnText}
                          </span>
                        </div>
                        <p className="text-[7.5px] text-slate-400/90 leading-normal mt-0.5">{cockpit.desc}</p>
                        <div className="text-[7.5px] font-semibold text-cyan-400/90 flex items-center gap-1 mt-1 font-mono">
                          <Sparkles className="w-2.5 h-2.5 text-cyan-400" />
                          <span>{cockpit.effect}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <p className="text-[9px] text-slate-500 italic mt-2 text-center">
              *Visual changes are built dynamically into your 3D fighter mesh in real-time.
            </p>
          </div>
        )}

        {/* 2. TECH UPGRADE TREE TAB */}
        {activeTab === 'tech' && (
          <div className="space-y-4">
            
            {/* Tech Matrix Upgrades */}
            <div className="space-y-3">
              
              {/* Laser Weapon Level */}
              <div className="flex items-center justify-between p-2.5 bg-slate-950 border border-slate-800 rounded-lg">
                <div className="flex items-center gap-2.5">
                  <div className="p-1.5 bg-rose-950/50 border border-rose-500/20 rounded">
                    <Rocket className="w-4 h-4 text-rose-400 animate-pulse" />
                  </div>
                  <div>
                    <span className="text-[10px] font-extrabold text-white uppercase block leading-none">Blaster Cap Cannon Array</span>
                    <span className="text-[9px] text-slate-400 mt-0.5 block">MK-{techTree.weaponLevel} Lasers • {techTree.weaponLevel === 5 ? 'MAX LEVEL' : `Next Level fires wider spreads`}</span>
                  </div>
                </div>
                
                {techTree.weaponLevel < 5 ? (
                  <button
                    onClick={() => handleUpgrade('weapon')}
                    disabled={scrap < (techTree.weaponLevel * 150 + 150)}
                    className="px-3 py-1 bg-cyan-950 hover:bg-cyan-900 text-cyan-300 hover:text-white border border-cyan-400/30 text-[9px] tracking-wider font-extrabold rounded disabled:opacity-30 disabled:pointer-events-none cursor-pointer transition-all uppercase flex items-center gap-1.5 min-h-[30px]"
                  >
                    <span>Upgrade</span>
                    <span className="text-yellow-400 font-bold">{(techTree.weaponLevel * 150 + 150)} Scrap</span>
                  </button>
                ) : (
                  <span className="px-2 py-0.5 bg-rose-950/30 border border-rose-500/20 text-rose-400 rounded text-[9px] font-bold">MAXED OUT</span>
                )}
              </div>

              {/* Shield Sub-Grid */}
              <div className="flex items-center justify-between p-2.5 bg-slate-950 border border-slate-800 rounded-lg">
                <div className="flex items-center gap-2.5">
                  <div className="p-1.5 bg-emerald-950/50 border border-emerald-500/20 rounded">
                    <Shield className="w-4 h-4 text-emerald-400 animate-pulse" />
                  </div>
                  <div>
                    <span className="text-[10px] font-extrabold text-white uppercase block leading-none">Hyper-Integrity Shield Matrix</span>
                    <span className="text-[9px] text-slate-400 mt-0.5 block">{100 + (techTree.shieldLevel - 1) * 20} Max Shield Capacity • {techTree.shieldLevel === 5 ? 'MAX LEVEL' : 'Boosts maximum deflection charge'}</span>
                  </div>
                </div>
                
                {techTree.shieldLevel < 5 ? (
                  <button
                    onClick={() => handleUpgrade('shield')}
                    disabled={scrap < (techTree.shieldLevel * 150 + 150)}
                    className="px-3 py-1 bg-cyan-950 hover:bg-cyan-900 text-cyan-300 hover:text-white border border-cyan-400/30 text-[9px] tracking-wider font-extrabold rounded disabled:opacity-30 disabled:pointer-events-none cursor-pointer transition-all uppercase flex items-center gap-1.5 min-h-[30px]"
                  >
                    <span>Upgrade</span>
                    <span className="text-yellow-400 font-bold">{(techTree.shieldLevel * 150 + 150)} Scrap</span>
                  </button>
                ) : (
                  <span className="px-2 py-0.5 bg-emerald-950/30 border border-emerald-500/20 text-emerald-400 rounded text-[9px] font-bold">MAXED OUT</span>
                )}
              </div>

              {/* Engine Thrusters */}
              <div className="flex items-center justify-between p-2.5 bg-slate-950 border border-slate-800 rounded-lg">
                <div className="flex items-center gap-2.5">
                  <div className="p-1.5 bg-amber-950/50 border border-amber-500/20 rounded">
                    <Zap className="w-4 h-4 text-amber-400 animate-pulse" />
                  </div>
                  <div>
                    <span className="text-[10px] font-extrabold text-white uppercase block leading-none">Thermal Fusion Thruster Core</span>
                    <span className="text-[9px] text-slate-400 mt-0.5 block">+{Math.round((techTree.engineLevel - 1) * 15)}% Speed Multiplier • {techTree.engineLevel === 5 ? 'MAX LEVEL' : 'Enhances lateral & vertical movement stick response'}</span>
                  </div>
                </div>
                
                {techTree.engineLevel < 5 ? (
                  <button
                    onClick={() => handleUpgrade('engine')}
                    disabled={scrap < (techTree.engineLevel * 150 + 150)}
                    className="px-3 py-1 bg-cyan-950 hover:bg-cyan-900 text-cyan-300 hover:text-white border border-cyan-400/30 text-[9px] tracking-wider font-extrabold rounded disabled:opacity-30 disabled:pointer-events-none cursor-pointer transition-all uppercase flex items-center gap-1.5 min-h-[30px]"
                  >
                    <span>Upgrade</span>
                    <span className="text-yellow-400 font-bold">{(techTree.engineLevel * 150 + 150)} Scrap</span>
                  </button>
                ) : (
                  <span className="px-2 py-0.5 bg-amber-950/30 border border-amber-500/20 text-amber-400 rounded text-[9px] font-bold">MAXED OUT</span>
                )}
              </div>

              {/* SPECIAL SKILLS */}
              <span className="text-[10px] text-cyan-400 font-extrabold uppercase tracking-widest pt-2 block">— Special Auxiliary Support Systems —</span>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* EMP Shockwave */}
                <div className="p-2.5 bg-slate-950 border border-slate-800 rounded-lg space-y-2">
                  <span className="text-[10px] font-extrabold text-white uppercase block leading-none">EMP Shockwave System</span>
                  <p className="text-[9px] text-slate-400 leading-tight min-h-[30px]">
                    Press <span className="text-white font-black bg-cyan-950 px-1 border border-cyan-500/20">E Key</span> in-game to fire a massive electromagnetic shockwave clearing all active enemy lasers!
                  </p>
                  
                  {techTree.empUnlocked ? (
                    <div className="text-[9px] font-bold text-cyan-400 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400" /> SYSTEM ARMED & READY
                    </div>
                  ) : (
                    <button
                      onClick={() => handleUpgrade('emp')}
                      disabled={scrap < 400}
                      className="w-full text-center py-1.5 bg-cyan-950/80 hover:bg-cyan-900 border border-cyan-500/30 rounded text-[9px] font-bold text-cyan-300 hover:text-white disabled:opacity-30 disabled:pointer-events-none cursor-pointer uppercase transition-all flex items-center justify-center gap-1.5"
                    >
                      <Unlock className="w-3 h-3 text-cyan-400" /> Unlock for 400 Scrap
                    </button>
                  )}
                </div>

                {/* Sentinel Gun Drone */}
                <div className="p-2.5 bg-slate-950 border border-slate-800 rounded-lg space-y-2">
                  <span className="text-[10px] font-extrabold text-white uppercase block leading-none">Quantum Companion Drone</span>
                  <p className="text-[9px] text-slate-400 leading-tight min-h-[30px]">
                    Deploys a permanent tactical companion probe that flies beside you, auto-firing sub-lasers!
                  </p>
                  
                  {techTree.droneUnlocked ? (
                    <div className="text-[9px] font-bold text-cyan-400 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400" /> DRONE DEPLOYED & SYNCED
                    </div>
                  ) : (
                    <button
                      onClick={() => handleUpgrade('drone')}
                      disabled={scrap < 600}
                      className="w-full text-center py-1.5 bg-cyan-950/80 hover:bg-cyan-900 border border-cyan-500/30 rounded text-[9px] font-bold text-cyan-300 hover:text-white disabled:opacity-30 disabled:pointer-events-none cursor-pointer uppercase transition-all flex items-center justify-center gap-1.5"
                    >
                      <Unlock className="w-3 h-3 text-cyan-400" /> Unlock for 600 Scrap
                    </button>
                  )}
                </div>
              </div>

            </div>
          </div>
        )}

        {/* 3. DAILY MISSIONS & LOGIN REWARDS */}
        {activeTab === 'missions' && (
          <div className="space-y-4">
            
            {/* Daily Login Reward Sheet */}
            <div className="bg-slate-950 border border-cyan-500/20 p-3 rounded-lg shadow-[0_0_12px_rgba(6,182,212,0.1)] space-y-2.5">
              <div className="flex justify-between items-center">
                <div className="flex items-center gap-1.5">
                  <Gift className="w-4 h-4 text-cyan-400 animate-bounce" />
                  <span className="text-[10px] uppercase font-extrabold tracking-widest text-white leading-none">Daily Login Protocol Link</span>
                </div>
                {hasClaimedToday ? (
                  <span className="text-[9px] text-emerald-400 font-bold bg-emerald-950/60 border border-emerald-500/25 px-2 py-0.5 rounded animate-pulse">CLAIMED TODAY</span>
                ) : (
                  <button
                    onClick={handleClaimLogin}
                    className="px-2.5 py-1 bg-yellow-400 hover:bg-yellow-300 text-slate-950 text-[9px] font-black uppercase rounded tracking-wide cursor-pointer active:scale-95 transition-all"
                  >
                    CLAIM REWARD
                  </button>
                )}
              </div>
              
              {/* Daily calendar progress */}
              <div className="grid grid-cols-7 gap-1.5">
                {[
                  { day: 1, reward: 100 },
                  { day: 2, reward: 200 },
                  { day: 3, reward: 350 },
                  { day: 4, reward: 500 },
                  { day: 5, reward: 700 },
                  { day: 6, reward: 850 },
                  { day: 7, reward: 1500 },
                ].map(item => {
                  const isCurrent = loginStreak === item.day;
                  const isPast = item.day < loginStreak;
                  const canClaim = isCurrent && !hasClaimedToday;
                  
                  return (
                    <div 
                      key={item.day}
                      className={`flex flex-col items-center justify-center p-1.5 rounded border text-center transition-all ${
                        isCurrent 
                          ? canClaim 
                            ? 'border-yellow-400 bg-yellow-950/20 scale-105 shadow-[0_0_8px_rgba(234,179,8,0.25)] animate-pulse'
                            : 'border-cyan-400 bg-cyan-950/20 text-white'
                          : isPast 
                            ? 'border-emerald-500/20 bg-emerald-950/10 text-emerald-500/70' 
                            : 'border-slate-900 bg-slate-950 text-slate-600'
                      }`}
                    >
                      <span className="text-[8px] font-bold uppercase tracking-wider">Day {item.day}</span>
                      <Coins className={`w-3 h-3 my-1 ${isCurrent ? 'text-yellow-400' : isPast ? 'text-emerald-500' : 'text-slate-700'}`} />
                      <span className="text-[8px] font-black tracking-tight">{item.reward}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Daily Active Missions */}
            <div className="space-y-2">
              <span className="text-[10px] text-cyan-400 font-extrabold uppercase tracking-widest block">— Active Daily Mission Targets —</span>
              
              <div className="space-y-2">
                {dailyMissions.map(m => {
                  const percent = Math.min(100, Math.round((m.current / m.target) * 100));
                  const isCompleted = m.current >= m.target;
                  
                  return (
                    <div key={m.id} className="p-2.5 bg-slate-950 border border-slate-800 rounded-lg space-y-2">
                      <div className="flex justify-between items-start text-[9px] gap-2">
                        <div className="flex flex-col text-left flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-extrabold text-white uppercase tracking-wider">{m.label}</span>
                            <span className="px-1.5 py-0.2 bg-cyan-950/80 border border-cyan-500/30 text-cyan-300 text-[8px] font-bold rounded">
                              SECTOR {m.sectorTarget || 1}
                            </span>
                          </div>
                          <span className="text-[8px] text-slate-400 mt-0.5">{m.desc}</span>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <div className="text-right">
                            <span className="text-[8px] text-slate-400 uppercase block">REWARD</span>
                            <span className="text-xs font-black text-yellow-300">+{m.reward} CR</span>
                          </div>

                          {m.claimed ? (
                            <span className="px-2.5 py-1 bg-slate-900 border border-slate-800 text-slate-500 text-[8px] font-bold rounded uppercase">
                              CLAIMED
                            </span>
                          ) : isCompleted ? (
                            <button
                              onClick={() => handleClaimMission(m.id, m.reward)}
                              className="px-3 py-1 bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-[9px] font-black rounded cursor-pointer transition-all active:scale-95 shadow-[0_0_10px_rgba(16,185,129,0.3)] uppercase"
                            >
                              CLAIM {m.reward} CR
                            </button>
                          ) : (
                            <button
                              onClick={() => {
                                if (onStartLevel) {
                                  onStartLevel(m.sectorTarget || 1);
                                } else {
                                  onStartGame();
                                }
                              }}
                              className="px-2.5 py-1 bg-cyan-950/80 hover:bg-cyan-900 border border-cyan-500/40 text-cyan-300 hover:text-white text-[8px] font-bold rounded cursor-pointer transition-all active:scale-95 flex items-center gap-1 uppercase"
                            >
                              <Play className="w-3 h-3 text-cyan-400 fill-cyan-400" />
                              <span>DEBARK (SEC {m.sectorTarget || 1})</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Progress Bar & Numeric Indicator */}
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 bg-slate-900 rounded-full overflow-hidden p-[0.5px] border border-slate-800">
                          <div 
                            className="h-full bg-cyan-400 rounded-full transition-all duration-500 shadow-[0_0_6px_#22d3ee]" 
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                        <span className="text-[8px] font-bold text-cyan-300 font-mono shrink-0">{m.current} / {m.target}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

          </div>
        )}

        {/* 5. ACHIEVEMENTS & BADGES TAB */}
        {activeTab === 'achievements' && (
          <div className="space-y-3">
            <span className="text-[10px] text-cyan-400 font-extrabold uppercase tracking-widest block">— Pilot Medals & Achievement Logs —</span>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {achievements.map(ach => (
                <div 
                  key={ach.id}
                  className={`p-2.5 rounded-lg border flex items-center gap-3 transition-all ${
                    ach.unlocked 
                      ? 'border-yellow-500/40 bg-yellow-950/10 shadow-[0_0_10px_rgba(234,179,8,0.08)]' 
                      : 'border-slate-900 bg-slate-950/40 opacity-40'
                  }`}
                >
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center text-xl shrink-0 border select-none ${
                    ach.unlocked 
                      ? 'border-yellow-400 bg-yellow-950/30 shadow-[0_0_8px_rgba(234,179,8,0.25)] animate-pulse' 
                      : 'border-slate-800 bg-slate-900 text-slate-700'
                  }`}>
                    {ach.badge}
                  </div>
                  
                  <div className="space-y-0.5 text-left min-w-0">
                    <span className="text-[10px] font-extrabold text-white uppercase truncate block">
                      {ach.label}
                    </span>
                    <p className="text-[9px] text-slate-400 leading-normal">
                      {ach.desc}
                    </p>
                    <span className={`text-[7px] font-bold block uppercase tracking-wider ${ach.unlocked ? 'text-yellow-400' : 'text-slate-600'}`}>
                      {ach.unlocked ? '🏆 MEDAL ACQUIRED' : '• ENCRYPTED FILE'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        </div>
      </div>
    </div>
  );
}
