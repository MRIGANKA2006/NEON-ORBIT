import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Shield,
  Zap,
  Activity,
  Crosshair,
  Skull,
  Radio,
  Sparkles,
  Layers,
  Sword,
  Compass
} from 'lucide-react';
// @ts-ignore
import codexImage from '../assets/images/enemy_ships_codex_1783839469175.jpg';

interface ThreatCodexProps {
  isOpen: boolean;
  onClose: () => void;
}

interface ShipTier {
  tier: string;
  name: string;
  class: string;
  role: string;
  speed: number; // 1-100
  armor: number; // 1-100
  firepower: number; // 1-100
  threatLevel: 'MINIMAL' | 'MEDIUM' | 'SEVERE' | 'CRITICAL' | 'EXTINCTION';
  threatColor: string;
  colorVariants: string[];
  abilities: string[];
  description: string;
  telemetryCode: string;
}

const FLEET_TIERS: ShipTier[] = [
  {
    tier: 'TIER 1',
    name: 'ALIEN SCOUT',
    class: 'Swift Blade V-1',
    role: 'Reconnaissance & Swarm Harassment',
    speed: 95,
    armor: 20,
    firepower: 25,
    threatLevel: 'MINIMAL',
    threatColor: 'text-emerald-400 border-emerald-500/30 bg-emerald-950/20',
    colorVariants: ['Toxic Green', 'Neon Blue', 'Bright Purple'],
    abilities: ['Hyper-agile thrusters', 'Short-burst light plasma pulsers', 'Sensor distortion field'],
    description: 'Extremely fast and highly maneuverable light vessels that hunt in dense formations. While single ships pose minimal risk, their hive-mind navigation coordinates overwhelming flanking fire.',
    telemetryCode: 'TLM-01 // RECON_UNIT_HIVE_0x08'
  },
  {
    tier: 'TIER 2',
    name: 'CYBER INTERCEPTOR',
    class: 'Tachyon Spectre',
    role: 'Anti-Vessel Strike Dogfighter',
    speed: 80,
    armor: 45,
    firepower: 50,
    threatLevel: 'MEDIUM',
    threatColor: 'text-cyan-400 border-cyan-500/30 bg-cyan-950/20',
    colorVariants: ['Searing Orange', 'Cyber Cyan', 'Infrared Pink'],
    abilities: ['Tachyon slipstream dash', 'Dual synchrony energy spikes', 'Aegis minor shield'],
    description: 'Engineered specifically to out-turn and isolate intercepting forces. Harnesses cosmic energy cores to execute rapid teleportation micro-jumps, catching pilots off guard.',
    telemetryCode: 'TLM-02 // TACHYON_SLIPSTREAM_0x1A'
  },
  {
    tier: 'TIER 3',
    name: 'ARMORED GUNSHIP',
    class: 'Obsidian Dread-Cruiser',
    role: 'Heavy Artillery Support',
    speed: 40,
    armor: 85,
    firepower: 80,
    threatLevel: 'SEVERE',
    threatColor: 'text-amber-500 border-amber-500/30 bg-amber-950/20',
    colorVariants: ['Obsidian Black', 'Rust Amber', 'Cobalt Blue'],
    abilities: ['Heavy spread energy arrays', 'Self-repair hull nanites', 'Proximity mine deployment'],
    description: 'A slow-moving mountain of reinforced armor and energy emitters. Equipped with devastating spread firing matrices that lock down entire space sectors, forcing defensive play.',
    telemetryCode: 'TLM-03 // HEAVY_MATRIX_FIRE_0x4F'
  },
  {
    tier: 'TIER 4',
    name: 'COSMIC ELITE',
    class: 'Singularity Precursor',
    role: 'High Threat Tactical Command',
    speed: 65,
    armor: 70,
    firepower: 90,
    threatLevel: 'CRITICAL',
    threatColor: 'text-pink-500 border-pink-500/30 bg-pink-950/20',
    colorVariants: ['Deep Violet', 'Tritium Green', 'Prismatic Cyan'],
    abilities: ['Gravity anchor field', 'Slow-Mo wave generator', 'Triple charged laser beams'],
    description: 'High-ranking biomechanical vessels possessing advanced tactical cores. They can warp gravity to slow down localized spacetime and emit high-intensity beams capable of melting shields.',
    telemetryCode: 'TLM-04 // SINGULARITY_ANCHOR_0x9C'
  },
  {
    tier: 'TIER 5',
    name: 'SUPPORT CORE',
    class: 'Aether Shield Ring',
    role: 'Protective Sentinel Shield Link',
    speed: 55,
    armor: 90,
    firepower: 10,
    threatLevel: 'CRITICAL',
    threatColor: 'text-purple-400 border-purple-500/30 bg-purple-950/20',
    colorVariants: ['Pulsing Violet', 'Solar Amber'],
    abilities: ['Invulnerability barrier links', 'Emp core disruptor pulse', 'Kinetic support rings'],
    description: 'Special operations hubs carrying kinetic support rings and rotating defensive barriers. While nearly harmless alone, they generate impervious protective shields around high-value targets.',
    telemetryCode: 'TLM-05 // BARRIER_GEN_SENTINEL_0xE2'
  }
];

const BOSS_PHASES = [
  {
    phase: 'PHASE 1',
    title: 'AWAKENING',
    desc: 'The dreadnought powers up its primary matrix, releasing synchronized circular spread shots while coordinating fleet reinforcements and energy protection shields.',
    threat: 'DREADNOUGHT RISING',
    color: 'text-cyan-400'
  },
  {
    phase: 'PHASE 2',
    title: 'REALITY FRACTURE',
    desc: 'Unleashes temporal rifts and localized gravitational anomalies. Deploys gravity well traps that drag the player ship toward heavy fire while executing sudden teleport strikes.',
    threat: 'SPACE-TIME DISTORTION',
    color: 'text-amber-500'
  },
  {
    phase: 'PHASE 3',
    title: 'VOID ERUPTION',
    desc: 'Reaches unstable power states. Fires rapid-sequence heavy plasma bullet-hell spirals paired with homing void cores that explode into dangerous scatter shrapnel.',
    threat: 'BULLET HELL CASCADE',
    color: 'text-orange-500'
  },
  {
    phase: 'PHASE 4',
    title: 'DIMENSION COLLAPSE',
    desc: 'Fires high-intensity thermal lasers across the combat grid. Prompts continuous screen vibration and spatial disturbances, threatening to obliterate ship hull integrity.',
    threat: 'TACTICAL ANNIHILATION',
    color: 'text-pink-500'
  },
  {
    phase: 'PHASE 5',
    title: 'FINAL JUDGMENT',
    desc: 'Maximum overdrive state. Continuous chaotic firing, overlapping patterns of all prior phases, and desperate defensive maneuvers. Absolute limits of pilot evasion.',
    threat: 'EXTINCTION EVENT',
    color: 'text-red-500'
  }
];

export default function ThreatCodex({ isOpen, onClose }: ThreatCodexProps) {
  const [activeTab, setActiveTab] = useState<'FLEET' | 'BOSS' | 'ART'>('FLEET');
  const [selectedTierIdx, setSelectedTierIdx] = useState<number>(0);
  const [selectedPhaseIdx, setSelectedPhaseIdx] = useState<number>(0);

  if (!isOpen) return null;

  const currentTier = FLEET_TIERS[selectedTierIdx];
  const currentPhase = BOSS_PHASES[selectedPhaseIdx];

  return (
    <div className="fixed inset-0 z-50 bg-black/95 backdrop-blur-xl flex items-center justify-center p-4 md:p-6 overflow-hidden">
      {/* GLOWING AMBIENT BACKGROUND */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_transparent_30%,_rgba(6,182,212,0.1))] pointer-events-none z-0" />
      <div className="absolute inset-0 bg-repeat bg-[size:16px_16px] [background-image:linear-gradient(to_right,rgba(6,182,212,0.02)_1px,transparent_1px),linear-gradient(to_bottom,rgba(6,182,212,0.02)_1px,transparent_1px)] pointer-events-none z-0" />

      {/* CODEX CARD FRAME */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="w-full max-w-5xl h-full max-h-[85vh] bg-[#020204] border-2 border-cyan-500/30 rounded-xl overflow-hidden flex flex-col shadow-[0_0_50px_rgba(6,182,212,0.15)] relative z-10 font-mono text-slate-200"
      >
        {/* TOP GLOWING STATUS BAR */}
        <div className="h-1 bg-gradient-to-r from-transparent via-cyan-400 to-transparent" />

        {/* HEADER PANEL */}
        <div className="px-6 py-4 border-b border-cyan-500/20 bg-slate-950/80 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Radio className="w-5 h-5 text-cyan-400 animate-pulse shrink-0" />
            <div>
              <div className="text-[10px] text-cyan-400 uppercase tracking-[0.25em] font-bold">TACTICAL MILITARY COGNITION</div>
              <h2 className="text-lg md:text-xl font-black italic tracking-tight text-white uppercase flex items-center gap-2">
                SOVEREIGN INTELLIGENCE DATABASE
              </h2>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg border border-slate-800 hover:border-red-500/50 hover:bg-red-950/20 text-slate-400 hover:text-red-400 transition-all cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* CATEGORY NAV TABS */}
        <div className="flex border-b border-cyan-500/10 bg-slate-950/40 p-1 gap-1">
          <button
            onClick={() => setActiveTab('FLEET')}
            className={`flex-1 py-2.5 text-xs font-bold tracking-widest uppercase transition-all flex items-center justify-center gap-2 cursor-pointer ${
              activeTab === 'FLEET'
                ? 'bg-cyan-950/40 text-cyan-300 border-b-2 border-cyan-400'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/30'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Alien Fleet Tiers
          </button>
          <button
            onClick={() => setActiveTab('BOSS')}
            className={`flex-1 py-2.5 text-xs font-bold tracking-widest uppercase transition-all flex items-center justify-center gap-2 cursor-pointer ${
              activeTab === 'BOSS'
                ? 'bg-red-950/20 text-red-400 border-b-2 border-red-500'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/30'
            }`}
          >
            <Skull className="w-3.5 h-3.5 animate-pulse" />
            The Void Devourer
          </button>
          <button
            onClick={() => setActiveTab('ART')}
            className={`flex-1 py-2.5 text-xs font-bold tracking-widest uppercase transition-all flex items-center justify-center gap-2 cursor-pointer ${
              activeTab === 'ART'
                ? 'bg-purple-950/30 text-purple-300 border-b-2 border-purple-400'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/30'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            Sovereign Art Concept
          </button>
        </div>

        {/* MAIN BODY PANEL */}
        <div className="flex-1 overflow-y-auto p-4 md:p-6 min-h-0 bg-[#030307]">
          
          {/* TAB 1: FLEET TIERS */}
          {activeTab === 'FLEET' && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 h-full items-start">
              
              {/* Fleet Left Selector */}
              <div className="md:col-span-4 space-y-2">
                <div className="text-[10px] text-slate-500 tracking-wider uppercase mb-1 font-bold">Select Bio-vessel class:</div>
                <div className="space-y-1.5">
                  {FLEET_TIERS.map((tier, idx) => (
                    <button
                      key={tier.tier}
                      onClick={() => setSelectedTierIdx(idx)}
                      className={`w-full p-2.5 rounded-lg border text-left transition-all cursor-pointer flex justify-between items-center ${
                        selectedTierIdx === idx
                          ? 'bg-cyan-950/40 border-cyan-500/40 text-cyan-200'
                          : 'border-slate-800/60 bg-slate-950/20 text-slate-400 hover:border-slate-700 hover:bg-slate-900/20'
                      }`}
                    >
                      <div className="flex flex-col">
                        <span className="text-[9px] text-cyan-400/80 font-bold">{tier.tier}</span>
                        <span className="text-[11px] font-black uppercase tracking-wider">{tier.name}</span>
                      </div>
                      <span className={`text-[9px] px-1.5 py-0.5 rounded border ${tier.threatLevel === 'MINIMAL' ? 'border-emerald-500/30 text-emerald-400' : tier.threatLevel === 'MEDIUM' ? 'border-cyan-500/30 text-cyan-400' : 'border-red-500/30 text-red-400'}`}>
                        {tier.threatLevel}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Fleet Detail Panel */}
              <div className="md:col-span-8 bg-slate-950/50 rounded-xl border border-cyan-500/10 p-5 space-y-4">
                <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3 border-b border-cyan-500/10 pb-3">
                  <div>
                    <span className="text-[10px] text-cyan-400 font-bold">{currentTier.tier} • {currentTier.class}</span>
                    <h3 className="text-lg font-black tracking-tight uppercase text-white">{currentTier.name}</h3>
                  </div>
                  <div className={`px-3 py-1 rounded border ${currentTier.threatColor} text-center font-bold text-[10px] uppercase tracking-widest`}>
                    THREAT PROFILE: {currentTier.threatLevel}
                  </div>
                </div>

                <div className="space-y-3">
                  <div>
                    <span className="text-[9px] text-slate-500 uppercase tracking-widest block font-bold">TACTICAL MISSION ROLE</span>
                    <p className="text-xs text-slate-300 font-semibold">{currentTier.role}</p>
                  </div>

                  {/* Telemetry Metrics */}
                  <div className="space-y-2">
                    <span className="text-[9px] text-slate-500 uppercase tracking-widest block font-bold">TELEMETRY MATRIX SPECIFICATIONS</span>
                    
                    {/* Speed Bar */}
                    <div className="space-y-0.5">
                      <div className="flex justify-between text-[10px]">
                        <span className="text-slate-400 font-bold uppercase flex items-center gap-1">
                          <Compass className="w-3 h-3 text-cyan-400 shrink-0" /> SPEED INTERCEPT RATIO
                        </span>
                        <span className="text-cyan-400 font-bold">{currentTier.speed}%</span>
                      </div>
                      <div className="h-1.5 w-full bg-slate-900 rounded-full overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${currentTier.speed}%` }}
                          transition={{ duration: 0.5 }}
                          className="h-full bg-cyan-400 shadow-[0_0_8px_#22d3ee]"
                        />
                      </div>
                    </div>

                    {/* Armor Bar */}
                    <div className="space-y-0.5">
                      <div className="flex justify-between text-[10px]">
                        <span className="text-slate-400 font-bold uppercase flex items-center gap-1">
                          <Shield className="w-3 h-3 text-emerald-400 shrink-0" /> REINFORCED HULL PLATES
                        </span>
                        <span className="text-emerald-400 font-bold">{currentTier.armor}%</span>
                      </div>
                      <div className="h-1.5 w-full bg-slate-900 rounded-full overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${currentTier.armor}%` }}
                          transition={{ duration: 0.5 }}
                          className="h-full bg-emerald-400 shadow-[0_0_8px_#34d399]"
                        />
                      </div>
                    </div>

                    {/* Firepower Bar */}
                    <div className="space-y-0.5">
                      <div className="flex justify-between text-[10px]">
                        <span className="text-slate-400 font-bold uppercase flex items-center gap-1">
                          <Zap className="w-3 h-3 text-pink-400 shrink-0" /> DESTRUCTIVE CORONA INTENSITY
                        </span>
                        <span className="text-pink-400 font-bold">{currentTier.firepower}%</span>
                      </div>
                      <div className="h-1.5 w-full bg-slate-900 rounded-full overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${currentTier.firepower}%` }}
                          transition={{ duration: 0.5 }}
                          className="h-full bg-pink-400 shadow-[0_0_8px_#f472b6]"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Ship Bio lore */}
                  <div>
                    <span className="text-[9px] text-slate-500 uppercase tracking-widest block font-bold">MILITARY INTELLIGENCE LOG</span>
                    <p className="text-[11px] text-slate-400 leading-relaxed font-semibold">
                      {currentTier.description}
                    </p>
                  </div>

                  {/* Abilities */}
                  <div>
                    <span className="text-[9px] text-slate-500 uppercase tracking-widest block font-bold">PRIMARY SIGNATURE EMISSIONS</span>
                    <div className="flex flex-wrap gap-1.5 mt-1">
                      {currentTier.abilities.map((ability) => (
                        <span
                          key={ability}
                          className="text-[9px] px-2 py-0.5 rounded border border-slate-800 bg-slate-900/60 text-slate-300"
                        >
                          {ability}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Wireframe Metadata footer */}
                  <div className="border-t border-slate-900 pt-2 flex justify-between items-center text-[9px] text-slate-600 font-mono">
                    <span>{currentTier.telemetryCode}</span>
                    <span>COSMIC SECTOR CODE: 0x9F3B</span>
                  </div>
                </div>
              </div>

            </div>
          )}

          {/* TAB 2: VOID DEVOURER (BOSS) */}
          {activeTab === 'BOSS' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-full items-start">
              
              {/* Left Column: Boss General Stats */}
              <div className="lg:col-span-5 bg-slate-950/50 rounded-xl border border-red-500/20 p-5 space-y-4">
                <div className="text-center border-b border-red-500/20 pb-3">
                  <span className="text-[10px] text-red-500 font-bold tracking-[0.2em] animate-pulse uppercase">LEVEL COGNITIVE WARP TARGET</span>
                  <h3 className="text-xl font-black text-white uppercase italic tracking-tighter mt-0.5">VOID DEVOURER</h3>
                  <p className="text-[10px] text-red-400/80 font-bold uppercase tracking-widest mt-1">CLASS IV SOVEREIGN DREADNOUGHT</p>
                </div>

                {/* Threat Stats Summary */}
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2 border border-slate-800 rounded bg-slate-900/10">
                    <span className="text-slate-500 text-[9px] block">THREAT LEVEL</span>
                    <span className="text-red-500 font-black animate-pulse uppercase tracking-wider">EXTINCTION</span>
                  </div>
                  <div className="p-2 border border-slate-800 rounded bg-slate-900/10">
                    <span className="text-slate-500 text-[9px] block">PHYSICAL SIZE</span>
                    <span className="text-white font-black uppercase">EXTREME</span>
                  </div>
                  <div className="p-2 border border-slate-800 rounded bg-slate-900/10">
                    <span className="text-slate-500 text-[9px] block">SHIELD HARMONICS</span>
                    <span className="text-cyan-400 font-black uppercase">WARP FIELD</span>
                  </div>
                  <div className="p-2 border border-slate-800 rounded bg-slate-900/10">
                    <span className="text-slate-500 text-[9px] block">ENERGY HALO</span>
                    <span className="text-purple-400 font-black uppercase">PRESENT</span>
                  </div>
                </div>

                {/* Lore Quote */}
                <div className="p-3 border-l-2 border-red-500 bg-red-950/10 rounded-r text-xs text-red-400/90 italic font-medium">
                  "I am the end of stars. I am the silence between spheres."
                </div>

                {/* Overview abilities */}
                <div className="space-y-2">
                  <span className="text-[9px] text-slate-500 uppercase tracking-widest block font-bold">TACTICAL INTEL MATRIX</span>
                  <ul className="text-[11px] text-slate-300 space-y-1 font-semibold">
                    <li className="flex items-center gap-1.5">• Multi-layered projectile storm emitters</li>
                    <li className="flex items-center gap-1.5">• High-amplitude screenshake explosions</li>
                    <li className="flex items-center gap-1.5">• Invulnerability shield links to drones</li>
                    <li className="flex items-center gap-1.5">• Enrages and accelerates at low health</li>
                  </ul>
                </div>
              </div>

              {/* Right Column: Interactive Boss Phase Progression */}
              <div className="lg:col-span-7 bg-slate-950/30 border border-slate-800 rounded-xl p-5 space-y-4">
                <div>
                  <span className="text-[10px] text-red-400 font-bold tracking-wider uppercase block">EVOLUTION CHRONOLOGY</span>
                  <h4 className="text-sm font-black text-white uppercase">MULTI-PHASE COMBAT PROTOCOLS</h4>
                </div>

                {/* Interactive phase buttons */}
                <div className="grid grid-cols-5 gap-1.5">
                  {BOSS_PHASES.map((bPhase, idx) => (
                    <button
                      key={bPhase.phase}
                      onClick={() => setSelectedPhaseIdx(idx)}
                      className={`py-2 rounded border text-center transition-all cursor-pointer flex flex-col justify-center items-center ${
                        selectedPhaseIdx === idx
                          ? 'border-red-500/50 bg-red-950/20 text-red-400 shadow-[0_0_8px_rgba(239,68,68,0.15)]'
                          : 'border-slate-800 bg-slate-950/40 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                      }`}
                    >
                      <span className="text-[8px] font-bold">{bPhase.phase}</span>
                      <span className="text-[9px] font-black">{idx + 1}</span>
                    </button>
                  ))}
                </div>

                {/* Selected Phase Detail card */}
                <motion.div
                  key={selectedPhaseIdx}
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-slate-950/80 p-4 rounded-lg border border-red-500/10 space-y-3"
                >
                  <div className="flex justify-between items-center border-b border-slate-900 pb-2">
                    <div>
                      <span className="text-[9px] text-slate-500 font-bold block">{currentPhase.phase} STATUS TRIGGER</span>
                      <h5 className="text-sm font-black text-white uppercase tracking-tight">{currentPhase.title}</h5>
                    </div>
                    <span className={`text-[9px] font-bold px-2 py-0.5 rounded border border-red-500/20 bg-red-950/10 ${currentPhase.color}`}>
                      {currentPhase.threat}
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-300 leading-relaxed font-semibold">
                    {currentPhase.desc}
                  </p>

                  {/* Warning alarm prompt */}
                  <div className="flex items-center gap-2 text-red-500 text-[10px] font-bold bg-red-950/10 p-2 border border-red-500/10 rounded">
                    <Activity className="w-3.5 h-3.5 animate-ping shrink-0" />
                    <span>LOUDER ALARMO WARNING PREPARES SYSTEMS PRIOR TO ENGAGEMENT</span>
                  </div>
                </motion.div>
              </div>

            </div>
          )}

          {/* TAB 3: ART CONCEPT */}
          {activeTab === 'ART' && (
            <div className="flex flex-col items-center justify-center space-y-4 text-center">
              <div>
                <span className="text-[10px] text-purple-400 font-bold tracking-[0.2em] uppercase">Sovereign Fleet Schema</span>
                <h3 className="text-lg font-black text-white uppercase italic tracking-tight">CONCEPT DESIGN INFOGRAPHIC</h3>
                <p className="text-xs text-slate-400 max-w-xl mx-auto mt-1">
                  High-fidelity rendering showing physical scale layouts, color configurations, and multi-phase structural blueprints of the alien combat forces.
                </p>
              </div>

              {/* IMAGE ASSET HOST */}
              <div className="relative border border-purple-500/30 rounded-xl overflow-hidden shadow-[0_0_30px_rgba(168,85,247,0.15)] max-w-2xl w-full">
                <img
                  src={codexImage}
                  alt="Sovereign Alien Fleet Concept Art Infographic Sheet"
                  className="w-full h-auto object-cover select-none pointer-events-none"
                  referrerPolicy="no-referrer"
                />
                
                {/* Tactical Cybernetic Scanner Line Effect */}
                <div className="absolute inset-x-0 top-0 h-0.5 bg-purple-500/60 shadow-[0_0_10px_#a855f7] pointer-events-none animate-[scan_6s_linear_infinite]" />
              </div>
            </div>
          )}

        </div>

        {/* BOTTOM METRICS STATUS BAR */}
        <div className="px-6 py-3 border-t border-cyan-500/10 bg-slate-950/80 flex flex-col sm:flex-row justify-between items-center gap-2 text-[9px] text-slate-500">
          <span className="font-mono tracking-wider">ALLIED COMBAT INTEL COMMAND • VERSION 07.824</span>
          <span className="text-cyan-400/70 font-semibold uppercase tracking-[0.1em]">
            Warning: Approaching cosmic coordinates present imminent hostility.
          </span>
        </div>
      </motion.div>
    </div>
  );
}
