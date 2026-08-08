import * as THREE from 'three';
import { GameState, PlayerStats, PowerUpType, GameSettings, CosmicEventType, LevelClearSummary } from '../types';
import { getLevelConfig } from './LevelConfig';
import { gameAudio } from '../audio';

export class GameEngine {
  // Three.js Core
  private container: HTMLDivElement;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private clock!: THREE.Clock;
  private animationFrameId: number | null = null;
  private resizeObserver!: ResizeObserver;

  // Game Settings & Callbacks
  private settings: GameSettings;
  private onStatsUpdate: (stats: PlayerStats) => void;
  private onGameStateChange: (state: GameState) => void;
  private onIncomingComm: (text: string, sender: 'player' | 'copilot') => void;

  // Game State Variables
  private gameState: GameState = GameState.START;
  private score = 0;
  private lives = 5;
  private maxLives = 5;
  private level = 1;
  private multiplier = 1;
  private combo = 0;
  private comboTimer = 0;
  private shields = 100;
  private maxShields = 100;
  private weaponLevel = 1;

  // Equipment stats and types
  private wingsStyle = 'swept';
  private weaponPods = 'none';
  private cockpitStyle = 'faceted';
  private shieldLevel = 1;
  private engineLevel = 1;
  private playerRockets: { mesh: THREE.Mesh; target: any; speed: number; damage: number; lifespan: number }[] = [];
  private lastRocketFireTime = 0;
  private lastPlasmaPulseTime = 0;
  private plasmaWaves: { mesh: THREE.Mesh; scale: number; maxScale: number }[] = [];
  private firedHomingRocketThisGame = false;

  private activePowerUps: { [key: string]: number } = {}; // duration remaining in ms
  private bossIntroActive = false;
  private bossIntroTimer = 0; // remaining time in seconds
  private cosmicEvent: CosmicEventType = CosmicEventType.NONE;
  private cameraShakeIntensity = 0;
  private bossSpawnedForCurrentLevel = false;
  private empCooldown = 0; // ms remaining
  private maxEmpCooldown = 15000; // 15 seconds
  private empWaves: { mesh: THREE.Mesh; scale: number; maxScale: number }[] = [];
  private perfectStreak = 0;
  private perfectMultiplier = 1;
  private droneActive = false;
  private empUnlocked = false;
  private droneMesh?: THREE.Group;
  private bossRaidMode = false;
  private bossRaidTimeLeft = 0; // seconds remaining
  private bossRaidTimerInterval: any = null;
  private scrap = 0;

  // Final Boss Defeat Cinematic States
  private bossDefeatCinematicActive = false;
  private bossDefeatCinematicTimer = 0;
  private bossDefeatEnemyGroup: THREE.Group | null = null;
  private bossDefeatPosition: THREE.Vector3 | null = null;

  // Game Spawning & Difficulty Controls
  private lastSpawnTime = 0;
  private lastEnemyFireTime = 0;
  private spawnInterval = 1600; // ms between spawns
  private difficultyMultiplier = 1.0;
  private timeElapsed = 0;
  private scoreForNextLevel = 1500;
  private lastLevelClearSummary?: LevelClearSummary;

  // 3D Objects in Scene
  private playerGroup!: THREE.Group;
  private shieldBubble!: THREE.Mesh;
  private starsPoints!: THREE.Points;
  private starGeometry!: THREE.BufferGeometry;
  private starPositions: number[] = [];
  private dirLight!: THREE.DirectionalLight;

  // Lists of active entities
  private lasers: { mesh: THREE.Mesh; dir: THREE.Vector3; isPlayer: boolean; damage: number; speed?: number; isBoss?: boolean }[] = [];
  private asteroids: { mesh: THREE.Mesh; radius: number; health: number; maxHealth: number; speed: number; rotSpeed: THREE.Vector3 }[] = [];
  private enemies: {
    mesh: THREE.Group;
    type: 'normal' | 'fast' | 'heavy' | 'boss';
    health: number;
    maxHealth: number;
    speed: number;
    phase: number;
    fireCooldown: number;
    shieldMesh?: THREE.Mesh;
    name?: string;
    isElite?: boolean;
    eliteType?: 'shielded' | 'kamikaze' | 'sniper' | 'carrier';
    shieldHealth?: number;
    maxShieldHealth?: number;
    bossType?: number;
    lastHitTime?: number;
    isDying?: boolean;
  }[] = [];
  private powerUps: { mesh: THREE.Mesh; type: PowerUpType; speed: number }[] = [];
  private particles: { mesh: THREE.Points; velocities: number[]; lifespan: number; maxLifespan: number; colorType: string }[] = [];

  // Controls State
  private keys: { [key: string]: boolean } = {};
  private mousePos = new THREE.Vector2();
  private isPointerDown = false;
  private lastFireTime = 0;
  private fireCooldown = 220; // ms between player shots

  // Material Cache (for sharing and glow effects)
  private neonMaterials: { [key: string]: THREE.Material } = {};

  constructor(
    container: HTMLDivElement,
    settings: GameSettings,
    onStatsUpdate: (stats: PlayerStats) => void,
    onGameStateChange: (state: GameState) => void,
    onIncomingComm: (text: string, sender: 'player' | 'copilot') => void
  ) {
    this.container = container;
    this.settings = settings;
    this.onStatsUpdate = onStatsUpdate;
    this.onGameStateChange = onGameStateChange;
    this.onIncomingComm = onIncomingComm;

    // Load state from localStorage on init and register custom visual equipments
    this.loadEquipmentAndTech();

    this.initThree();
    this.createStarfield();
    this.createPlayerShip();
    this.setupInputListeners();
    
    if (this.droneActive) {
      this.createDroneMesh();
    }

    this.triggerHUDUpdate();

    // Start rendering immediately for the main menu background
    this.clock = new THREE.Clock();
    this.animate();

    this.sendCopilotTransmission("Welcome back, Commander. Core flight systems online. Awaiting engine launch sequence.", 'copilot');
  }

  private loadEquipmentAndTech() {
    const storedScrap = localStorage.getItem('retro_shooter_scrap');
    this.scrap = storedScrap ? parseInt(storedScrap) : 500;

    const storedTech = localStorage.getItem('retro_shooter_tech_tree');
    if (storedTech) {
      try {
        const tech = JSON.parse(storedTech);
        this.droneActive = tech.droneUnlocked;
        this.empUnlocked = tech.empUnlocked || false;
        this.weaponLevel = tech.weaponLevel || 1;
        this.shieldLevel = tech.shieldLevel || 1;
        this.engineLevel = tech.engineLevel || 1;
      } catch (e) {
        this.droneActive = false;
        this.empUnlocked = false;
        this.weaponLevel = 1;
        this.shieldLevel = 1;
        this.engineLevel = 1;
      }
    } else {
      this.droneActive = false;
      this.empUnlocked = false;
      this.weaponLevel = 1;
      this.shieldLevel = 1;
      this.engineLevel = 1;
    }

    const savedCustom = localStorage.getItem('retro_shooter_customization');
    if (savedCustom) {
      try {
        const parsed = JSON.parse(savedCustom);
        this.wingsStyle = parsed.wingsStyle || 'swept';
        this.weaponPods = parsed.weaponPods || 'none';
        this.cockpitStyle = parsed.cockpitStyle || 'faceted';
      } catch (e) {
        this.wingsStyle = 'swept';
        this.weaponPods = 'none';
        this.cockpitStyle = 'faceted';
      }
    } else {
      this.wingsStyle = 'swept';
      this.weaponPods = 'none';
      this.cockpitStyle = 'faceted';
    }

    this.maxShields = 100 + (this.shieldLevel - 1) * 20 + (this.cockpitStyle === 'armored' ? 50 : 0);
    this.shields = Math.min(this.maxShields, this.shields);
  }

  private initThree() {
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;

    // Create Scene
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x0a0a16, 0.015);

    // Create Camera
    this.camera = new THREE.PerspectiveCamera(65, width / height, 0.1, 1000);
    // Position camera behind and slightly above the action
    this.camera.position.set(0, 14, 25);
    this.camera.lookAt(0, 1, -8);

    // Create Renderer with antialiasing and preserveDrawingBuffer for retro effects
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    this.renderer.setSize(width, height);
    this.renderer.setClearColor(0x0a0a16, 1.0);
    this.renderer.shadowMap.enabled = true;
    
    // Clear out container first
    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);

    // Ambient Lighting (Soft neon blue glow)
    const ambientLight = new THREE.AmbientLight(0x0d0d25, 1.5);
    this.scene.add(ambientLight);

    // Directional Light from above to give depth
    this.dirLight = new THREE.DirectionalLight(0xff00ff, 1.2);
    this.dirLight.position.set(0, 20, 10);
    this.scene.add(this.dirLight);

    // Neon materials cache
    this.neonMaterials = {
      player: new THREE.MeshStandardMaterial({
        color: 0x00e1ff,
        emissive: 0x0088ff,
        emissiveIntensity: 1.2,
        roughness: 0.1,
        metalness: 0.8
      }),
      playerThruster: new THREE.MeshBasicMaterial({
        color: 0xff4400
      }),
      laserPlayer: new THREE.MeshBasicMaterial({
        color: 0x00ffff
      }),
      laserEnemy: new THREE.MeshBasicMaterial({
        color: 0xff0055
      }),
      shield: new THREE.MeshBasicMaterial({
        color: 0x00ffff,
        transparent: true,
        opacity: 0.25,
        wireframe: true
      }),
      asteroid: new THREE.MeshStandardMaterial({
        color: 0x564d47, // realistic warm gray space-rock granite tone
        roughness: 0.95,
        metalness: 0.15,
        flatShading: true // beautiful facets to catch light, simulating craters
      }),
      enemyNormal: new THREE.MeshStandardMaterial({
        color: 0xff0055,
        emissive: 0xff0022,
        emissiveIntensity: 1.0
      }),
      enemyFast: new THREE.MeshStandardMaterial({
        color: 0xff8800,
        emissive: 0xff5500,
        emissiveIntensity: 1.2
      }),
      enemyHeavy: new THREE.MeshStandardMaterial({
        color: 0xaa00ff,
        emissive: 0x6600aa,
        emissiveIntensity: 1.0
      }),
      boss: new THREE.MeshStandardMaterial({
        color: 0xff0000,
        emissive: 0x880000,
        emissiveIntensity: 1.5,
        metalness: 0.9,
        roughness: 0.1
      }),
      bossShield: new THREE.MeshBasicMaterial({
        color: 0xff00ff,
        transparent: true,
        opacity: 0.2,
        wireframe: true
      })
    };

    // Resize Handler using both window resize and ResizeObserver for 100% full-screen accuracy
    window.addEventListener('resize', this.handleResize);
    this.resizeObserver = new ResizeObserver(() => {
      window.requestAnimationFrame(() => {
        this.handleResize();
      });
    });
    this.resizeObserver.observe(this.container);

    // Dynamic Hangar visual live customizer listener
    window.addEventListener('rebuild-player-ship', () => {
      this.loadEquipmentAndTech();
      if (this.playerGroup) {
        const posX = this.playerGroup.position.x;
        const posY = this.playerGroup.position.y;
        const posZ = this.playerGroup.position.z;
        this.scene.remove(this.playerGroup);
        this.createPlayerShip();
        if (this.playerGroup) {
          this.playerGroup.position.set(posX, posY, posZ);
        }
      }
    });

    window.addEventListener('trigger-emp', () => {
      this.triggerEMP();
    });
  }

  private handleResize = () => {
    if (!this.container || !this.renderer || !this.camera) return;
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private createStarfield() {
    const starCount = 600;
    this.starGeometry = new THREE.BufferGeometry();
    this.starPositions = [];

    for (let i = 0; i < starCount; i++) {
      // Scatter stars in a box extending from Z=10 to Z=-300
      const x = THREE.MathUtils.randFloatSpread(100);
      const y = THREE.MathUtils.randFloat(-10, 40);
      const z = THREE.MathUtils.randFloat(-300, 10);
      this.starPositions.push(x, y, z);
    }

    this.starGeometry.setAttribute('position', new THREE.Float32BufferAttribute(this.starPositions, 3));

    // Custom Canvas round particle shader/texture for nice glowing stars
    const size = 16;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createRadialGradient(size/2, size/2, 0, size/2, size/2, size/2);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.3, 'rgba(0, 240, 255, 0.8)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    const starTexture = new THREE.CanvasTexture(canvas);
    const starMaterial = new THREE.PointsMaterial({
      size: 1.2,
      map: starTexture,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    this.starsPoints = new THREE.Points(this.starGeometry, starMaterial);
    this.scene.add(this.starsPoints);
  }

  private createPlayerShip() {
    this.playerGroup = new THREE.Group();

    this.loadEquipmentAndTech();

    // Read dynamic customization options from localStorage
    let primaryColorHex = 0xdaefff; // Sleek titanium silver
    let engineGlowColorHex = 0x00ffff; // Hyper Blue
    let engineGlowColorAltHex = 0xcc00ff; // Vortex Pink
    const wingsStyle = this.wingsStyle;
    const weaponPods = this.weaponPods;
    const cockpitStyle = this.cockpitStyle;

    const savedCustom = localStorage.getItem('retro_shooter_customization');
    if (savedCustom) {
      try {
        const parsed = JSON.parse(savedCustom);
        if (parsed.primaryColor) {
          primaryColorHex = parseInt(parsed.primaryColor.replace('#', '0x'));
        }
        if (parsed.engineGlow) {
          const glowMap: { [key: string]: { main: number, alt: number } } = {
            cyan: { main: 0x00ffff, alt: 0xcc00ff },
            orange: { main: 0xff5500, alt: 0xffaa00 },
            magenta: { main: 0xff00ff, alt: 0xff0088 },
            green: { main: 0x00ff88, alt: 0x10b981 },
            purple: { main: 0xaa00ff, alt: 0x6d28d9 }
          };
          const colors = glowMap[parsed.engineGlow] || glowMap.cyan;
          engineGlowColorHex = colors.main;
          engineGlowColorAltHex = colors.alt;
        }
      } catch (e) {
        console.error('Error loading customization options:', e);
      }
    }

    // 1. High-fidelity Realistic Materials
    const playerHullSilver = new THREE.MeshStandardMaterial({
      color: primaryColorHex, // Sleek Titanium Silver plating
      roughness: 0.18,
      metalness: 0.90
    });
    this.neonMaterials.player = playerHullSilver;

    const hullDarkSecondary = new THREE.MeshStandardMaterial({
      color: 0x1a1e22, // Dark gunmetal carbon fiber composites
      roughness: 0.45,
      metalness: 0.85
    });

    const engineNozzleMetal = new THREE.MeshStandardMaterial({
      color: 0x3a3532, // Dark burnt steel alloy
      roughness: 0.5,
      metalness: 0.9
    });

    const neonMagenta = new THREE.MeshStandardMaterial({
      color: engineGlowColorAltHex,
      emissive: engineGlowColorAltHex,
      emissiveIntensity: 2.5,
      roughness: 0.1,
      metalness: 0.1
    });

    const neonCyan = new THREE.MeshStandardMaterial({
      color: engineGlowColorHex,
      emissive: engineGlowColorHex,
      emissiveIntensity: 2.5,
      roughness: 0.1,
      metalness: 0.1
    });

    const orangeVentGlow = new THREE.MeshStandardMaterial({
      color: engineGlowColorHex,
      emissive: engineGlowColorHex,
      emissiveIntensity: 3.0,
      roughness: 0.2,
      metalness: 0.1
    });

    const cockpitGlass = new THREE.MeshStandardMaterial({
      color: 0x0f2a4a,
      emissive: 0x001133,
      transparent: true,
      opacity: 0.65,
      roughness: 0.05,
      metalness: 0.95
    });

    const thrusterBlue = new THREE.MeshBasicMaterial({
      color: engineGlowColorHex,
      transparent: true,
      opacity: 0.85
    });

    const thrusterPurple = new THREE.MeshBasicMaterial({
      color: engineGlowColorAltHex,
      transparent: true,
      opacity: 0.85
    });

    const pilotSeatMat = new THREE.MeshStandardMaterial({
      color: 0x121212,
      roughness: 0.8,
      metalness: 0.1
    });

    const navigationRed = new THREE.MeshStandardMaterial({
      color: 0xff0033,
      emissive: 0xff0000,
      emissiveIntensity: 3.0
    });

    const navigationGreen = new THREE.MeshStandardMaterial({
      color: 0x33ff00,
      emissive: 0x00ff00,
      emissiveIntensity: 3.0
    });

    // 2. Cockpit Interior (Pilot Seat and Glowing Dashboard Console)
    const cockpitSeatBack = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.35, 0.1), pilotSeatMat);
    cockpitSeatBack.position.set(0, 0.22, 0.0);
    this.playerGroup.add(cockpitSeatBack);

    const cockpitSeatBase = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.08, 0.2), pilotSeatMat);
    cockpitSeatBase.position.set(0, 0.06, -0.06);
    this.playerGroup.add(cockpitSeatBase);

    const cockpitConsole = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.1), neonCyan);
    cockpitConsole.position.set(0, 0.16, -0.32);
    cockpitConsole.rotation.x = -0.3;
    this.playerGroup.add(cockpitConsole);

    // 3. Central Fuselage
    // Main Cabin Base
    const cabinGeom = new THREE.BoxGeometry(0.85, 0.55, 2.4);
    const cabin = new THREE.Mesh(cabinGeom, playerHullSilver);
    cabin.position.set(0, 0, 0.3);
    this.playerGroup.add(cabin);

    // Aerodynamic sharp nose cone
    const noseGeom = new THREE.ConeGeometry(0.42, 1.8, 6);
    noseGeom.rotateX(-Math.PI / 2);
    const nose = new THREE.Mesh(noseGeom, playerHullSilver);
    nose.position.set(0, -0.02, -1.2);
    this.playerGroup.add(nose);

    // Dorsal spine ridge
    const spineGeom = new THREE.BoxGeometry(0.18, 0.25, 1.6);
    const spine = new THREE.Mesh(spineGeom, hullDarkSecondary);
    spine.position.set(0, 0.35, 0.5);
    this.playerGroup.add(spine);

    // Left Engine Intake
    const leftIntakeOuter = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.35, 0.8), hullDarkSecondary);
    leftIntakeOuter.position.set(-0.52, 0.05, -0.5);
    leftIntakeOuter.rotation.y = -0.15;
    this.playerGroup.add(leftIntakeOuter);

    const leftIntakeGlow = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.28, 0.6), orangeVentGlow);
    leftIntakeGlow.position.set(-0.64, 0.05, -0.52);
    leftIntakeGlow.rotation.y = -0.15;
    this.playerGroup.add(leftIntakeGlow);

    // Right Engine Intake
    const rightIntakeOuter = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.35, 0.8), hullDarkSecondary);
    rightIntakeOuter.position.set(0.52, 0.05, -0.5);
    rightIntakeOuter.rotation.y = 0.15;
    this.playerGroup.add(rightIntakeOuter);

    const rightIntakeGlow = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.28, 0.6), orangeVentGlow);
    rightIntakeGlow.position.set(0.64, 0.05, -0.52);
    rightIntakeGlow.rotation.y = 0.15;
    this.playerGroup.add(rightIntakeGlow);

    // 4. Cockpit Canopy (Faceted glass and neon support frames)
    if (cockpitStyle === 'bubble') {
      const canopyGlassGeom = new THREE.SphereGeometry(0.32, 24, 24);
      const canopyGlass = new THREE.Mesh(canopyGlassGeom, cockpitGlass);
      canopyGlass.scale.set(1.0, 1.2, 2.2);
      canopyGlass.position.set(0, 0.32, -0.15);
      this.playerGroup.add(canopyGlass);

      const canopyRingGeom = new THREE.TorusGeometry(0.33, 0.03, 8, 24);
      const canopyRing = new THREE.Mesh(canopyRingGeom, neonMagenta);
      canopyRing.scale.set(1.0, 1.2, 1.5);
      canopyRing.position.set(0, 0.32, -0.15);
      this.playerGroup.add(canopyRing);
    } else if (cockpitStyle === 'tactical') {
      const canopyGlassGeom = new THREE.BoxGeometry(0.35, 0.28, 1.1);
      const canopyGlass = new THREE.Mesh(canopyGlassGeom, hullDarkSecondary);
      canopyGlass.position.set(0, 0.32, -0.15);
      this.playerGroup.add(canopyGlass);

      // Glowing visor strip
      const visorGeom = new THREE.BoxGeometry(0.36, 0.06, 0.1);
      const visor = new THREE.Mesh(visorGeom, neonCyan);
      visor.position.set(0, 0.32, -0.65);
      this.playerGroup.add(visor);
    } else if (cockpitStyle === 'armored') {
      const canopyGlassGeom = new THREE.ConeGeometry(0.32, 1.2, 4);
      canopyGlassGeom.rotateX(-Math.PI / 2);
      const canopyGlass = new THREE.Mesh(canopyGlassGeom, playerHullSilver);
      canopyGlass.position.set(0, 0.32, -0.15);
      canopyGlass.scale.set(1.0, 0.55, 1.0);
      this.playerGroup.add(canopyGlass);
    } else { // 'faceted' default
      const canopyGlassGeom = new THREE.SphereGeometry(0.32, 10, 8); // crystal facets
      const canopyGlass = new THREE.Mesh(canopyGlassGeom, cockpitGlass);
      canopyGlass.scale.set(1.0, 1.0, 2.2);
      canopyGlass.position.set(0, 0.32, -0.15);
      this.playerGroup.add(canopyGlass);

      const canopyRingGeom = new THREE.TorusGeometry(0.33, 0.03, 8, 16);
      const canopyRing = new THREE.Mesh(canopyRingGeom, neonMagenta);
      canopyRing.scale.set(1.0, 1.0, 1.5);
      canopyRing.position.set(0, 0.32, -0.15);
      this.playerGroup.add(canopyRing);
    }

    // Nose accent lights
    const noseStripGeom = new THREE.BoxGeometry(0.08, 0.04, 1.0);
    const noseStrip = new THREE.Mesh(noseStripGeom, neonMagenta);
    noseStrip.position.set(0, 0.15, -1.1);
    this.playerGroup.add(noseStrip);

    // 5. Wings Style Selector
    if (wingsStyle === 'straight') {
      // Straight wings extending perpendicular
      const leftWingGeom = new THREE.BoxGeometry(2.3, 0.07, 1.0);
      const leftWing = new THREE.Mesh(leftWingGeom, playerHullSilver);
      leftWing.position.set(-1.45, -0.05, 0.2);
      this.playerGroup.add(leftWing);

      const rightWingGeom = new THREE.BoxGeometry(2.3, 0.07, 1.0);
      const rightWing = new THREE.Mesh(rightWingGeom, playerHullSilver);
      rightWing.position.set(1.45, -0.05, 0.2);
      this.playerGroup.add(rightWing);

      // Winglets
      const leftWinglet = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.4, 0.8), hullDarkSecondary);
      leftWinglet.position.set(-2.6, 0.1, 0.2);
      this.playerGroup.add(leftWinglet);

      const rightWinglet = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.4, 0.8), hullDarkSecondary);
      rightWinglet.position.set(2.6, 0.1, 0.2);
      this.playerGroup.add(rightWinglet);
    } else if (wingsStyle === 'crystals') {
      // Crystalline Spikes
      const crystalMat = new THREE.MeshStandardMaterial({
        color: engineGlowColorHex,
        emissive: engineGlowColorHex,
        emissiveIntensity: 3.5,
        wireframe: true
      });
      for (let s = 0; s < 2; s++) {
        const offsetZ = s * 0.4;
        const leftSpike = new THREE.Mesh(new THREE.ConeGeometry(0.15, 2.0, 4), crystalMat);
        leftSpike.rotation.z = Math.PI / 2.3;
        leftSpike.position.set(-1.6, -0.05, 0.4 + offsetZ);
        this.playerGroup.add(leftSpike);

        const rightSpike = new THREE.Mesh(new THREE.ConeGeometry(0.15, 2.0, 4), crystalMat);
        rightSpike.rotation.z = -Math.PI / 2.3;
        rightSpike.position.set(1.6, -0.05, 0.4 + offsetZ);
        this.playerGroup.add(rightSpike);
      }
    } else if (wingsStyle === 'heavy') {
      // Thick composite wings
      const leftWingGeom = new THREE.BoxGeometry(2.1, 0.18, 1.4);
      const leftWing = new THREE.Mesh(leftWingGeom, hullDarkSecondary);
      leftWing.rotation.y = 0.2;
      leftWing.position.set(-1.25, -0.05, 0.5);
      this.playerGroup.add(leftWing);

      const rightWingGeom = new THREE.BoxGeometry(2.1, 0.18, 1.4);
      const rightWing = new THREE.Mesh(rightWingGeom, hullDarkSecondary);
      rightWing.rotation.y = -0.2;
      rightWing.position.set(1.25, -0.05, 0.5);
      this.playerGroup.add(rightWing);
    } else { // 'swept' default
      const leftWingGeom = new THREE.BoxGeometry(2.2, 0.07, 1.3);
      const leftWing = new THREE.Mesh(leftWingGeom, playerHullSilver);
      leftWing.rotation.y = 0.35; // sweep back
      leftWing.position.set(-1.25, -0.05, 0.6);
      this.playerGroup.add(leftWing);

      const leftWingSlat = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.05, 0.3), hullDarkSecondary);
      leftWingSlat.rotation.y = 0.35;
      leftWingSlat.position.set(-1.3, -0.05, 1.25);
      this.playerGroup.add(leftWingSlat);

      const rightWingGeom = new THREE.BoxGeometry(2.2, 0.07, 1.3);
      const rightWing = new THREE.Mesh(rightWingGeom, playerHullSilver);
      rightWing.rotation.y = -0.35; // sweep back
      rightWing.position.set(1.25, -0.05, 0.6);
      this.playerGroup.add(rightWing);

      const rightWingSlat = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.05, 0.3), hullDarkSecondary);
      rightWingSlat.rotation.y = -0.35;
      rightWingSlat.position.set(1.3, -0.05, 1.25);
      this.playerGroup.add(rightWingSlat);

      const leftWingletGeom = new THREE.BoxGeometry(1.1, 0.05, 0.8);
      const leftWinglet = new THREE.Mesh(leftWingletGeom, playerHullSilver);
      leftWinglet.rotation.y = 0.55;
      leftWinglet.rotation.z = -0.15; // angled up
      leftWinglet.position.set(-2.4, 0.05, 1.0);
      this.playerGroup.add(leftWinglet);

      const rightWingletGeom = new THREE.BoxGeometry(1.1, 0.05, 0.8);
      const rightWinglet = new THREE.Mesh(rightWingletGeom, playerHullSilver);
      rightWinglet.rotation.y = -0.55;
      rightWinglet.rotation.z = 0.15; // angled up
      rightWinglet.position.set(2.4, 0.05, 1.0);
      this.playerGroup.add(rightWinglet);
    }

    // Cyber Neon Accent Stripes (Cyan)
    const leftNeonStripGeom = new THREE.BoxGeometry(2.0, 0.08, 0.08);
    const leftNeonStrip = new THREE.Mesh(leftNeonStripGeom, neonCyan);
    leftNeonStrip.rotation.y = 0.35;
    leftNeonStrip.position.set(-1.25, -0.01, 0.2);
    this.playerGroup.add(leftNeonStrip);

    const rightNeonStripGeom = new THREE.BoxGeometry(2.0, 0.08, 0.08);
    const rightNeonStrip = new THREE.Mesh(rightNeonStripGeom, neonCyan);
    rightNeonStrip.rotation.y = -0.35;
    rightNeonStrip.position.set(1.25, -0.01, 0.2);
    this.playerGroup.add(rightNeonStrip);

    // Real-world Navigation Lights (Left = Red, Right = Green)
    const leftTipLightGeom = new THREE.SphereGeometry(0.12, 8, 8);
    const leftTipLight = new THREE.Mesh(leftTipLightGeom, navigationRed);
    leftTipLight.position.set(-2.9, 0.15, 1.2);
    this.playerGroup.add(leftTipLight);

    const rightTipLightGeom = new THREE.SphereGeometry(0.12, 8, 8);
    const rightTipLight = new THREE.Mesh(rightTipLightGeom, navigationGreen);
    rightTipLight.position.set(2.9, 0.15, 1.2);
    this.playerGroup.add(rightTipLight);

    // 6. Vertical Stabilizers / Tail Fins
    const leftFinGeom = new THREE.BoxGeometry(0.07, 1.0, 0.8);
    const leftFin = new THREE.Mesh(leftFinGeom, playerHullSilver);
    leftFin.rotation.z = 0.22;  // tilt out
    leftFin.rotation.y = 0.15;  // sweep back
    leftFin.position.set(-0.55, 0.5, 1.1);
    this.playerGroup.add(leftFin);

    const rightFinGeom = new THREE.BoxGeometry(0.07, 1.0, 0.8);
    const rightFin = new THREE.Mesh(rightFinGeom, playerHullSilver);
    rightFin.rotation.z = -0.22; // tilt out
    rightFin.rotation.y = -0.15; // sweep back
    rightFin.position.set(0.55, 0.5, 1.1);
    this.playerGroup.add(rightFin);

    // Magenta glowing edges on fin tips
    const leftFinTipGeom = new THREE.BoxGeometry(0.09, 0.15, 0.8);
    const leftFinTip = new THREE.Mesh(leftFinTipGeom, neonMagenta);
    leftFinTip.rotation.z = 0.22;
    leftFinTip.position.set(-0.66, 1.0, 1.25);
    this.playerGroup.add(leftFinTip);

    const rightFinTipGeom = new THREE.BoxGeometry(0.09, 0.15, 0.8);
    const rightFinTip = new THREE.Mesh(rightFinTipGeom, neonMagenta);
    rightFinTip.rotation.z = -0.22;
    rightFinTip.position.set(0.66, 1.0, 1.25);
    this.playerGroup.add(rightFinTip);

    // 7. Tactical Autocannons (High-Detail Double Barrel Gatlings)
    const leftBlasterBase = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.16, 0.5), hullDarkSecondary);
    leftBlasterBase.position.set(-1.25, -0.05, 0.2);
    this.playerGroup.add(leftBlasterBase);

    const rightBlasterBase = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.16, 0.5), hullDarkSecondary);
    rightBlasterBase.position.set(1.25, -0.05, 0.2);
    this.playerGroup.add(rightBlasterBase);

    // Outer twin barrels
    const barrelGeom1 = new THREE.CylinderGeometry(0.04, 0.04, 1.1, 4);
    barrelGeom1.rotateX(-Math.PI / 2);
    const barrelGeom2 = new THREE.CylinderGeometry(0.04, 0.04, 1.1, 4);
    barrelGeom2.rotateX(-Math.PI / 2);

    const leftBlaster1 = new THREE.Mesh(barrelGeom1, neonCyan);
    leftBlaster1.position.set(-1.31, -0.05, -0.3);
    const leftBlaster2 = new THREE.Mesh(barrelGeom2, neonCyan);
    leftBlaster2.position.set(-1.19, -0.05, -0.3);

    const rightBlaster1 = new THREE.Mesh(barrelGeom1, neonCyan);
    rightBlaster1.position.set(1.19, -0.05, -0.3);
    const rightBlaster2 = new THREE.Mesh(barrelGeom2, neonCyan);
    rightBlaster2.position.set(1.31, -0.05, -0.3);

    this.playerGroup.add(leftBlaster1);
    this.playerGroup.add(leftBlaster2);
    this.playerGroup.add(rightBlaster1);
    this.playerGroup.add(rightBlaster2);

    // Heat sink rings
    const heatsinkGeom = new THREE.TorusGeometry(0.06, 0.02, 6, 8);
    heatsinkGeom.rotateY(Math.PI / 2);
    const leftHeatsink = new THREE.Mesh(heatsinkGeom, hullDarkSecondary);
    leftHeatsink.position.set(-1.25, -0.05, -0.15);
    this.playerGroup.add(leftHeatsink);

    const rightHeatsink = new THREE.Mesh(heatsinkGeom, hullDarkSecondary);
    rightHeatsink.position.set(1.25, -0.05, -0.15);
    this.playerGroup.add(rightHeatsink);

    // Weapon pods visual addon
    if (weaponPods === 'dual') {
      const leftPod = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.6, 6), hullDarkSecondary);
      leftPod.rotation.x = Math.PI / 2;
      leftPod.position.set(-2.0, 0.02, 0.6);
      this.playerGroup.add(leftPod);

      const rightPod = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.6, 6), hullDarkSecondary);
      rightPod.rotation.x = Math.PI / 2;
      rightPod.position.set(2.0, 0.02, 0.6);
      this.playerGroup.add(rightPod);
    } else if (weaponPods === 'heavy') {
      const leftPodMesh = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.25, 0.7), playerHullSilver);
      leftPodMesh.position.set(-2.0, 0.02, 0.6);
      this.playerGroup.add(leftPodMesh);

      const rightPodMesh = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.25, 0.7), playerHullSilver);
      rightPodMesh.position.set(2.0, 0.02, 0.6);
      this.playerGroup.add(rightPodMesh);
    } else if (weaponPods === 'plasma') {
      const torusGeom = new THREE.TorusGeometry(0.2, 0.04, 6, 12);
      torusGeom.rotateY(Math.PI / 2);
      const leftTorus = new THREE.Mesh(torusGeom, neonMagenta);
      leftTorus.position.set(-2.0, 0.02, 0.6);
      this.playerGroup.add(leftTorus);

      const rightTorus = new THREE.Mesh(torusGeom, neonMagenta);
      rightTorus.position.set(2.0, 0.02, 0.6);
      this.playerGroup.add(rightTorus);
    }

    // 8. Dual Main Thruster Engines & Combustion Chambers
    // Combustion Chambers (Heavy pods)
    const leftPodGeom = new THREE.CylinderGeometry(0.22, 0.26, 0.8, 8);
    leftPodGeom.rotateX(-Math.PI / 2);
    const leftPod = new THREE.Mesh(leftPodGeom, hullDarkSecondary);
    leftPod.position.set(-0.35, -0.05, 1.25);
    this.playerGroup.add(leftPod);

    const rightPodGeom = new THREE.CylinderGeometry(0.22, 0.26, 0.8, 8);
    rightPodGeom.rotateX(-Math.PI / 2);
    const rightPod = new THREE.Mesh(rightPodGeom, hullDarkSecondary);
    rightPod.position.set(0.35, -0.05, 1.25);
    this.playerGroup.add(rightPod);

    // Mechanical Exhaust Nozzle Rings
    const nozzleGeom = new THREE.CylinderGeometry(0.18, 0.22, 0.2, 8, 1, true);
    nozzleGeom.rotateX(-Math.PI / 2);
    const leftNozzle = new THREE.Mesh(nozzleGeom, engineNozzleMetal);
    leftNozzle.position.set(-0.35, -0.05, 1.65);
    this.playerGroup.add(leftNozzle);

    const rightNozzle = new THREE.Mesh(nozzleGeom, engineNozzleMetal);
    rightNozzle.position.set(0.35, -0.05, 1.65);
    this.playerGroup.add(rightNozzle);

    // Flame cones (inner & outer, nested)
    const leftInnerFlameGeom = new THREE.ConeGeometry(0.1, 1.5, 6);
    leftInnerFlameGeom.rotateX(Math.PI / 2);
    const leftInnerFlame = new THREE.Mesh(leftInnerFlameGeom, thrusterBlue);
    leftInnerFlame.name = 'thruster_left_inner';
    leftInnerFlame.position.set(-0.35, -0.05, 2.1);
    this.playerGroup.add(leftInnerFlame);

    const leftOuterFlameGeom = new THREE.ConeGeometry(0.18, 2.0, 6);
    leftOuterFlameGeom.rotateX(Math.PI / 2);
    const leftOuterFlame = new THREE.Mesh(leftOuterFlameGeom, thrusterPurple);
    leftOuterFlame.name = 'thruster_left_outer';
    leftOuterFlame.position.set(-0.35, -0.05, 2.45);
    this.playerGroup.add(leftOuterFlame);

    const rightInnerFlameGeom = new THREE.ConeGeometry(0.1, 1.5, 6);
    rightInnerFlameGeom.rotateX(Math.PI / 2);
    const rightInnerFlame = new THREE.Mesh(rightInnerFlameGeom, thrusterBlue);
    rightInnerFlame.name = 'thruster_right_inner';
    rightInnerFlame.position.set(0.35, -0.05, 2.1);
    this.playerGroup.add(rightInnerFlame);

    const rightOuterFlameGeom = new THREE.ConeGeometry(0.18, 2.0, 6);
    rightOuterFlameGeom.rotateX(Math.PI / 2);
    const rightOuterFlame = new THREE.Mesh(rightOuterFlameGeom, thrusterPurple);
    rightOuterFlame.name = 'thruster_right_outer';
    rightOuterFlame.position.set(0.35, -0.05, 2.45);
    this.playerGroup.add(rightOuterFlame);

    // 9. Shield Bubble (Semi-transparent wireframe sphere)
    const shieldGeom = new THREE.SphereGeometry(3.0, 12, 12);
    this.shieldBubble = new THREE.Mesh(shieldGeom, this.neonMaterials.shield);
    this.shieldBubble.visible = false;
    this.playerGroup.add(this.shieldBubble);

    // 10. Highly visible local lights on the player ship to make it pop spectacularly!
    const shipCoreLight = new THREE.PointLight(0x00ffff, 5.0, 15);
    shipCoreLight.position.set(0, 1.5, 0);
    this.playerGroup.add(shipCoreLight);

    const shipThrusterLight = new THREE.PointLight(0xcc00ff, 4.0, 10);
    shipThrusterLight.position.set(0, -0.2, 2.0);
    this.playerGroup.add(shipThrusterLight);

    // Position ship initially
    this.playerGroup.position.set(0, 0, 5);
    this.scene.add(this.playerGroup);
  }

  private setupInputListeners() {
    // Keyboard listeners
    window.addEventListener('keydown', (e) => {
      this.keys[e.key.toLowerCase()] = true;

      // EMP trigger on pressing E
      if (e.key.toLowerCase() === 'e') {
        this.triggerEMP();
      }

      // Spacebar starts game or shoots
      if (e.key === ' ' || e.key === 'Spacebar') {
        e.preventDefault();
        if (this.gameState === GameState.START) {
          this.startGame();
        } else if (this.gameState === GameState.GAMEOVER) {
          this.restartGame();
        }
      }
      
      // Cheat code helper for level jump (purely for retro fun)
      if (e.key.toLowerCase() === 'l' && this.keys['control']) {
        this.levelUp();
      }

      // Cheat code helper to summon the final boss instantly
      if (e.key.toLowerCase() === 'b' && this.keys['control']) {
        this.score = this.scoreForNextLevel;
        this.sendCopilotTransmission("TACTICAL DISPATCH: Cheat activated. Summoning Sovereign Overlord Dreadnought!", "copilot");
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys[e.key.toLowerCase()] = false;
    });

    // Touch/Mouse Drag movement handler
    const handlePointerMove = (clientX: number, clientY: number) => {
      const rect = this.renderer.domElement.getBoundingClientRect();
      // Normalize mouse coordinates: -1 to +1
      this.mousePos.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      this.mousePos.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    window.addEventListener('mousemove', (e) => {
      handlePointerMove(e.clientX, e.clientY);
    });

    this.container.addEventListener('touchstart', (e) => {
      this.isPointerDown = true;
      
      // Auto-enable pointer/mouse control on touch input so mobile players can fly instantly!
      if (!this.settings.mouseControl) {
        this.settings.mouseControl = true;
        window.dispatchEvent(new CustomEvent('toggle_control_mode', { detail: { mouseControl: true } }));
      }

      if (e.touches.length > 0) {
        handlePointerMove(e.touches[0].clientX, e.touches[0].clientY);
      }
      if (this.gameState === GameState.START) {
        this.startGame();
      }
    }, { passive: true });

    this.container.addEventListener('touchmove', (e) => {
      if (e.touches.length > 0) {
        handlePointerMove(e.touches[0].clientX, e.touches[0].clientY);
      }
    }, { passive: true });

    this.container.addEventListener('touchend', () => {
      this.isPointerDown = false;
    });

    // Handle mouse click shooting / game start
    this.container.addEventListener('mousedown', () => {
      this.isPointerDown = true;
      if (this.gameState === GameState.START) {
        this.startGame();
      }
    });

    this.container.addEventListener('mouseup', () => {
      this.isPointerDown = false;
    });
  }

  private triggerHUDUpdate() {
    const boss = this.enemies.find(e => e.type === 'boss' && !e.isDying);
    const bossActive = !!boss;
    let bossHealthPercent = 0;
    if (boss) {
      const currentHP = Math.max(0, boss.health) + Math.max(0, boss.shieldHealth || 0);
      const maxHP = boss.maxHealth + (boss.maxShieldHealth || 0);
      bossHealthPercent = maxHP > 0 ? Math.max(0, Math.min(100, (currentHP / maxHP) * 100)) : 0;
    }

    const lvlCfg = getLevelConfig(this.level);

    this.onStatsUpdate({
      score: this.score,
      lives: this.lives,
      maxLives: this.maxLives,
      level: this.level,
      multiplier: this.multiplier,
      combo: this.combo,
      comboTimer: this.comboTimer,
      shields: this.shields,
      maxShields: this.maxShields,
      weaponLevel: this.weaponLevel,
      activePowerUps: { ...this.activePowerUps },
      scoreForNextLevel: this.scoreForNextLevel,
      bossActive,
      bossHealthPercent,
      bossIntroActive: this.bossIntroActive || this.bossDefeatCinematicActive,
      cosmicEvent: this.cosmicEvent,
      bossName: boss?.name,
      scrap: this.scrap,
      perfectStreak: this.perfectStreak,
      perfectMultiplier: this.perfectMultiplier,
      empCooldown: this.empCooldown,
      droneActive: this.droneActive,
      bossRaidTimeLeft: this.bossRaidMode ? this.bossRaidTimeLeft : undefined,
      sectorName: lvlCfg.name,
      sectorCodename: lvlCfg.codename,
      sectorThemeColor: lvlCfg.themeColor,
      hazardName: lvlCfg.hazardName,
      badgeIcon: lvlCfg.badgeIcon,
      levelClearSummary: this.lastLevelClearSummary
    });
  }

  private sendCopilotTransmission(text: string, sender: 'player' | 'copilot' = 'copilot') {
    this.onIncomingComm(text, sender);
  }

  private applyLevelConfig(levelNum: number) {
    const config = getLevelConfig(levelNum);
    this.level = config.level;

    // Apply scene background & fog color
    if (this.scene) {
      this.scene.background = new THREE.Color(config.bgHex);
      if (this.scene.fog) {
        (this.scene.fog as THREE.FogExp2).color.setHex(config.fogHex);
      }
    }
    if (this.renderer) {
      this.renderer.setClearColor(config.bgHex, 1.0);
    }

    // Apply lighting
    if (this.dirLight) {
      this.dirLight.color.setHex(config.dirLightHex);
    }

    this.cosmicEvent = config.cosmicEvent;
    this.spawnInterval = config.spawnIntervalMs;
    this.difficultyMultiplier = config.enemySpeedMultiplier;

    // Save highest unlocked level in localStorage
    const savedUnlocked = localStorage.getItem('retro_shooter_unlocked_level');
    const currentUnlocked = savedUnlocked ? parseInt(savedUnlocked, 10) : 1;
    if (levelNum > currentUnlocked) {
      localStorage.setItem('retro_shooter_unlocked_level', String(levelNum));
    }

    this.sendCopilotTransmission(`SECTOR WARP COMPLETE! Reached ${config.name} (${config.codename}). SECTOR HAZARD: ${config.hazardName}`, 'copilot');
  }

  public startAtLevel(levelNum: number) {
    this.level = levelNum;
    if (this.gameState === GameState.START || this.gameState === GameState.GAMEOVER) {
      this.startGame();
    } else {
      this.clearAllActiveEntities();
      this.applyLevelConfig(levelNum);
      const config = getLevelConfig(levelNum);
      this.scoreForNextLevel = this.score + config.scoreRequirement;
      this.triggerHUDUpdate();
    }
  }

  // --- GAME LIFE CYCLE METHODS ---

  public startGame() {
    if (this.gameState !== GameState.START) return;
    this.gameState = GameState.PLAYING;
    this.onGameStateChange(GameState.PLAYING);
    
    // Reset initial stats
    this.score = 0;
    this.lives = 5;
    this.shields = 100;
    if (!this.level || this.level < 1) this.level = 1;
    this.multiplier = 1;
    this.combo = 0;
    this.comboTimer = 0;
    this.weaponLevel = 1;
    this.activePowerUps = {};
    this.timeElapsed = 0;
    this.bossSpawnedForCurrentLevel = false;

    // Apply distinct level config
    this.applyLevelConfig(this.level);
    const config = getLevelConfig(this.level);
    this.scoreForNextLevel = this.score + config.scoreRequirement;

    // Clear any existing debris/lasers
    this.clearAllActiveEntities();

    // Reset player position
    this.playerGroup.position.set(0, 0, 5);
    this.playerGroup.rotation.set(0, 0, 0);

    // Dynamic Boss Raid Mode initializer
    const activeBossRaidName = (window as any)._activeBossRaidName;
    if (activeBossRaidName) {
      this.bossRaidMode = true;
      let raidTimeLimit = 90;
      let raidLevel = 5;

      if (activeBossRaidName === "VOID TITAN") {
        raidTimeLimit = 90;
        raidLevel = 5;
      } else if (activeBossRaidName === "NEBULA REAPER") {
        raidTimeLimit = 75;
        raidLevel = 10;
      } else if (activeBossRaidName === "STELLAR GOLIATH") {
        raidTimeLimit = 60;
        raidLevel = 15;
      }

      this.level = raidLevel;
      this.bossRaidTimeLeft = raidTimeLimit;
      this.scoreForNextLevel = 0; // Spawn boss immediately
      this.bossSpawnedForCurrentLevel = true;

      if (this.bossRaidTimerInterval) {
        clearInterval(this.bossRaidTimerInterval);
      }
      this.bossRaidTimerInterval = setInterval(() => {
        if (this.gameState === GameState.PLAYING && !this.bossIntroActive) {
          this.bossRaidTimeLeft--;
          this.triggerHUDUpdate();
          if (this.bossRaidTimeLeft <= 0) {
            clearInterval(this.bossRaidTimerInterval);
            this.bossRaidTimerInterval = null;
            this.gameOver();
            this.sendCopilotTransmission("RAID CRITICAL WARNING: Extraction timeframe expired! Dreadnought escaped!", "copilot");
          }
        }
      }, 1000);

      this.spawnBossShip();
    } else {
      this.bossRaidMode = false;
      if (this.bossRaidTimerInterval) {
        clearInterval(this.bossRaidTimerInterval);
        this.bossRaidTimerInterval = null;
      }
    }

    // Refresh tech tree settings in case they upgraded in the hangar
    const storedScrap = localStorage.getItem('retro_shooter_scrap');
    this.scrap = storedScrap ? parseInt(storedScrap) : 500;

    const storedTech = localStorage.getItem('retro_shooter_tech_tree');
    if (storedTech) {
      try {
        const tech = JSON.parse(storedTech);
        this.droneActive = tech.droneUnlocked;
        this.empUnlocked = tech.empUnlocked || false;
      } catch (e) {
        this.droneActive = false;
        this.empUnlocked = false;
      }
    } else {
      this.droneActive = false;
      this.empUnlocked = false;
    }

    if (this.droneActive) {
      this.createDroneMesh();
    } else if (this.droneMesh) {
      this.scene.remove(this.droneMesh);
      this.droneMesh = undefined;
    }

    gameAudio.resume();
    gameAudio.startMusic();
    
    this.updateLevelTheme();
    this.triggerHUDUpdate();
  }

  public restartGame() {
    this.gameState = GameState.START;
    this.startGame();
  }

  public quitGame() {
    this.gameState = GameState.START;
    this.onGameStateChange(GameState.START);
    this.clearAllActiveEntities();
    this.playerGroup.position.set(0, 0, 5);
    this.playerGroup.rotation.set(0, 0, 0);
    gameAudio.stopMusic();

    if (this.bossRaidTimerInterval) {
      clearInterval(this.bossRaidTimerInterval);
      this.bossRaidTimerInterval = null;
    }

    this.triggerHUDUpdate();
  }

  public stop() {
    this.quitGame();
  }

  public pauseGame() {
    if (this.gameState === GameState.PLAYING) {
      this.gameState = GameState.PAUSED;
      this.onGameStateChange(GameState.PAUSED);
      gameAudio.stopMusic();
    } else if (this.gameState === GameState.PAUSED) {
      this.gameState = GameState.PLAYING;
      this.onGameStateChange(GameState.PLAYING);
      gameAudio.startMusic();
    }
  }

  private gameOver() {
    this.gameState = GameState.GAMEOVER;
    this.onGameStateChange(GameState.GAMEOVER);
    gameAudio.stopMusic();
    gameAudio.playGameOver();

    if (this.bossRaidTimerInterval) {
      clearInterval(this.bossRaidTimerInterval);
      this.bossRaidTimerInterval = null;
    }

    // Trigger full explosion of player ship
    this.triggerExplosion(this.playerGroup.position, 'large', 0x00ffff);
    
    // Save to HighScore immediately
    this.saveHighScore();

    this.sendCopilotTransmission(`Ejection pod failed. Comms cut. Critical ship rupture. Final score registered: ${this.score}. Level reached: ${this.level}. Game Over.`, 'copilot');
    this.triggerHUDUpdate();
  }

  private clearAllActiveEntities() {
    // Remove lasers from scene
    this.lasers.forEach(laser => this.scene.remove(laser.mesh));
    this.lasers = [];

    // Remove asteroids from scene
    this.asteroids.forEach(ast => this.scene.remove(ast.mesh));
    this.asteroids = [];

    // Remove enemies from scene
    this.enemies.forEach(enemy => this.scene.remove(enemy.mesh));
    this.enemies = [];

    // Remove powerups from scene
    this.powerUps.forEach(p => this.scene.remove(p.mesh));
    this.powerUps = [];

    // Remove particles
    this.particles.forEach(p => this.scene.remove(p.mesh));
    this.particles = [];
  }

  private saveHighScore() {
    const scoresJSON = localStorage.getItem('retro_shooter_high_scores') || '[]';
    const scores = JSON.parse(scoresJSON);
    const newRecord = {
      id: Math.random().toString(36).substr(2, 9),
      name: localStorage.getItem('retro_shooter_player_name') || 'COMM',
      score: this.score,
      level: this.level,
      date: new Date().toLocaleDateString()
    };
    scores.push(newRecord);
    scores.sort((a: any, b: any) => b.score - a.score);
    // Keep top 10
    localStorage.setItem('retro_shooter_high_scores', JSON.stringify(scores.slice(0, 10)));

    // Save level-specific high score for level chart stars
    const levelScoresJSON = localStorage.getItem('retro_shooter_level_high_scores') || '{}';
    try {
      const levelScores = JSON.parse(levelScoresJSON);
      if (!levelScores[this.level] || this.score > levelScores[this.level]) {
        levelScores[this.level] = this.score;
        localStorage.setItem('retro_shooter_level_high_scores', JSON.stringify(levelScores));
      }
    } catch (e) {
      console.warn('Failed saving level score', e);
    }
  }

  public triggerLevelComplete() {
    this.gameState = GameState.LEVEL_CLEAR;

    const completedLevel = this.level;
    const nextLevel = completedLevel + 1;

    // Save level unlock state
    const storedUnlocked = localStorage.getItem('retro_shooter_unlocked_level');
    const currentUnlocked = storedUnlocked ? parseInt(storedUnlocked, 10) : 1;
    if (nextLevel > currentUnlocked) {
      localStorage.setItem('retro_shooter_unlocked_level', String(nextLevel));
    }

    // Save level high score
    const levelScoresJSON = localStorage.getItem('retro_shooter_level_high_scores') || '{}';
    try {
      const levelScores = JSON.parse(levelScoresJSON);
      if (!levelScores[completedLevel] || this.score > levelScores[completedLevel]) {
        levelScores[completedLevel] = this.score;
        localStorage.setItem('retro_shooter_level_high_scores', JSON.stringify(levelScores));
      }
    } catch (e) {
      console.warn('Failed saving level score', e);
    }

    // Award scrap bonus
    const scrapBonus = 150 + completedLevel * 25;
    this.scrap += scrapBonus;
    localStorage.setItem('retro_shooter_scrap', String(this.scrap));

    // Play victory audio
    gameAudio.playLevelUp();

    // Calculate stars
    const config = getLevelConfig(completedLevel);
    const nextConfig = getLevelConfig(nextLevel);

    let starsEarned = 1;
    if (this.score >= config.star3Score) {
      starsEarned = 3;
    } else if (this.score >= config.star2Score) {
      starsEarned = 2;
    }

    this.lastLevelClearSummary = {
      level: completedLevel,
      sectorName: config.name,
      sectorCodename: config.codename,
      badgeIcon: config.badgeIcon,
      themeColor: config.themeColor,
      score: this.score,
      starsEarned,
      star1Score: config.star1Score,
      star2Score: config.star2Score,
      star3Score: config.star3Score,
      scrapEarned: scrapBonus,
      nextLevel,
      nextSectorName: nextConfig ? nextConfig.name : `SECTOR ${nextLevel}`
    };

    // Clean active debris & project entities
    this.clearAllActiveEntities();
    this.bossSpawnedForCurrentLevel = false;

    this.sendCopilotTransmission(`[SECTOR CLEARED] ${config.name} (${config.codename}) 100% neutralized! ${starsEarned} Star rating secured. Sector ${nextLevel} unlocked!`, 'copilot');

    if (this.onGameStateChange) {
      this.onGameStateChange(GameState.LEVEL_CLEAR);
    }
    this.triggerHUDUpdate();
  }

  public proceedToNextLevel() {
    this.level++;
    this.applyLevelConfig(this.level);
    const config = getLevelConfig(this.level);
    this.scoreForNextLevel = this.score + config.scoreRequirement;
    this.bossSpawnedForCurrentLevel = false;

    this.clearAllActiveEntities();
    this.shields = Math.min(this.maxShields, this.shields + 60);

    if (this.level % 5 === 0) {
      this.cosmicEvent = CosmicEventType.NONE;
    } else {
      const roll = Math.random();
      if (roll < 0.45) {
        const events = [
          CosmicEventType.ASTEROID_STORM,
          CosmicEventType.SOLAR_SUPERCHARGE,
          CosmicEventType.NEBULA_DRIFT,
          CosmicEventType.HYPERSPACE_BOOST
        ];
        this.cosmicEvent = events[Math.floor(Math.random() * events.length)];
      } else {
        this.cosmicEvent = CosmicEventType.NONE;
      }
    }

    this.gameState = GameState.PLAYING;
    this.sendCopilotTransmission(`[HYPERSPACE WARP] Entered Sector ${this.level}: ${config.name}. Systems online!`, 'copilot');

    if (this.onGameStateChange) {
      this.onGameStateChange(GameState.PLAYING);
    }
    this.triggerHUDUpdate();
  }

  private levelUp() {
    this.triggerLevelComplete();
  }

  private updateLevelTheme() {
    const ZONES = [
      {
        name: "Cobalt Nebula Outpost",
        fogColor: 0x0a0a24,
        lightColor: 0x00dfff,
        starColor: 0xffffff,
        transmission: "Scanners detect light hostile patrol ships and low-density asteroid fields."
      },
      {
        name: "Solar Flare Grid",
        fogColor: 0x240808,
        lightColor: 0xff5500,
        starColor: 0xffaa66,
        transmission: "Warning: Intense solar winds detected! High-speed Interceptors active."
      },
      {
        name: "Toxic Acid Swarm",
        fogColor: 0x061e0b,
        lightColor: 0x39ff14,
        starColor: 0xaaffaa,
        transmission: "Dense corrosive dust detected! High-durability Bomber ships active."
      },
      {
        name: "Void Rift Anomaly",
        fogColor: 0x11021e,
        lightColor: 0xbd00ff,
        starColor: 0xeeaaff,
        transmission: "High-density void gravity fields active. Space debris speed accelerated!"
      },
      {
        name: "Dreadnought Hive Core",
        fogColor: 0x181804,
        lightColor: 0xffaa00,
        starColor: 0xffeebb,
        transmission: "COMMAND CARRIER SECTOR! Incoming sector overlord Dreadnought detected. Destroy the Boss!"
      },
      {
        name: "Electric Pulsar Field",
        fogColor: 0x021124,
        lightColor: 0x00ffff,
        starColor: 0x88ffff,
        transmission: "High-frequency pulsar radiation detected. Enemy energy absorption systems fully active."
      },
      {
        name: "Amber Core Vanguard",
        fogColor: 0x1f0d02,
        lightColor: 0xff6600,
        starColor: 0xffddaa,
        transmission: "Approaching heavily armed border defense grid. Armored hostile support ships inbound."
      },
      {
        name: "Cygnus Horizon Rift",
        fogColor: 0x0b0214,
        lightColor: 0x9900ff,
        starColor: 0xdd88ff,
        transmission: "Singularity field distortions detected! Extreme temporal drift affecting propulsion metrics."
      },
      {
        name: "Emerald Void Sentry",
        fogColor: 0x021a14,
        lightColor: 0x00ff88,
        starColor: 0xaaffdd,
        transmission: "Ancient defensive monolith systems active. High-precision hostile swarms deployed."
      },
      {
        name: "Ragnarok Endgame",
        fogColor: 0x240000,
        lightColor: 0xff0000,
        starColor: 0xff8888,
        transmission: "WARNING: Outer boundary defense terminal reached! Core battleship fleets jumping in."
      }
    ];

    // Map level 1..200 to 10 beautiful zones (each zone is 20 levels)
    const zoneIndex = Math.min(ZONES.length - 1, Math.floor((this.level - 1) / 20));
    const currentZone = ZONES[zoneIndex];
    
    // Sub-sector tag within the current zone
    const isBossLevel = this.level % 5 === 0;
    const suffix = isBossLevel ? " [BOSS ENCOUNTER]" : ` - SUB-SECTOR ${this.level}`;
    const levelName = `${currentZone.name}${suffix}`;
    
    const fogColor = currentZone.fogColor;
    const lightColor = currentZone.lightColor;
    const lightIntensity = isBossLevel ? 2.2 : 1.5;
    const transmission = isBossLevel 
      ? `DANGER: Dreadnought Carrier class battleship signature detected! Core defense grid overridden.` 
      : currentZone.transmission;

    // Update fog
    if (this.scene && this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.setHex(fogColor);
    }
    
    // Update renderer clear color
    if (this.renderer) {
      this.renderer.setClearColor(fogColor, 1.0);
    }

    // Update directional light
    if (this.dirLight) {
      this.dirLight.color.setHex(lightColor);
      this.dirLight.intensity = lightIntensity;
    }

    // Change star colors depending on zone!
    if (this.starsPoints) {
      const mat = this.starsPoints.material as THREE.PointsMaterial;
      mat.color.setHex(currentZone.starColor);
    }

    this.sendCopilotTransmission(`[WARP SUCCESSFUL] ${levelName.toUpperCase()}. ${transmission}`, 'copilot');
  }

  // --- ENTITY SPAWN ENGINE ---

  private spawnEntity(time: number) {
    if (this.gameState !== GameState.PLAYING) return;

    const rand = Math.random();

    // Check if boss is currently alive
    const hasActiveBoss = this.enemies.some(e => e.type === 'boss');

    if (hasActiveBoss) {
      // During active boss fight, only spawn occasional asteroid debris (15% chance)
      if (time - this.lastSpawnTime >= this.spawnInterval * 2.0) {
        this.lastSpawnTime = time;
        if (rand < 0.15) {
          this.spawnAsteroid();
        }
      }
      return;
    }

    // Trigger boss spawn if we reached the required score for the current level
    if (this.score >= this.scoreForNextLevel) {
      if (!this.bossSpawnedForCurrentLevel) {
        this.bossSpawnedForCurrentLevel = true;
        this.spawnBossShip();
      }
      return;
    }

    // Normal spawning flow
    // Apply slow-mo power up or nebula drift effect
    const isSlowMo = this.activePowerUps[PowerUpType.SLOW_MO] > 0 || this.cosmicEvent === CosmicEventType.NEBULA_DRIFT;
    let adjustedSpawnInterval = isSlowMo ? this.spawnInterval * 2.0 : this.spawnInterval;

    // During an asteroid storm, debris frequency is heavily accelerated
    if (this.cosmicEvent === CosmicEventType.ASTEROID_STORM) {
      adjustedSpawnInterval = adjustedSpawnInterval / 2.5;
    }

    if (time - this.lastSpawnTime < adjustedSpawnInterval) return;
    this.lastSpawnTime = time;

    // Spawn distribution during severe Asteroid Storm
    if (this.cosmicEvent === CosmicEventType.ASTEROID_STORM) {
      if (rand < 0.85) {
        this.spawnAsteroid();
      } else {
        this.spawnEnemyShip();
      }
      return;
    }

    if (rand < 0.4) {
      this.spawnAsteroid();
    } else if (rand < 0.75) {
      this.spawnEnemyShip();
    } else {
      // Small chance of ambient space debris or minor asteroid
      this.spawnAsteroid();
    }
  }

  private spawnAsteroid() {
    // Randomized polyhedron to look like a realistic space rock
    const radius = THREE.MathUtils.randFloat(1.2, 3.2);
    const geometry = new THREE.IcosahedronGeometry(radius, 1);
    
    // Distort vertices slightly to make asteroid jagged/irregular
    const posAttr = geometry.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vy = posAttr.getY(i);
      const vz = posAttr.getZ(i);

      const offset = 1 + (Math.random() - 0.5) * 0.25;
      posAttr.setXYZ(i, vx * offset, vy * offset, vz * offset);
    }
    geometry.computeVertexNormals();

    const asteroid = new THREE.Mesh(geometry, this.neonMaterials.asteroid);
    
    // Spawn at far boundary (-75 Z) and random X (-24 to 24)
    asteroid.position.set(
      THREE.MathUtils.randFloat(-24, 24),
      THREE.MathUtils.randFloat(0, 4),
      -75
    );

    const speed = THREE.MathUtils.randFloat(12, 22) * this.difficultyMultiplier;
    const rotSpeed = new THREE.Vector3(
      THREE.MathUtils.randFloat(-1.5, 1.5),
      THREE.MathUtils.randFloat(-1.5, 1.5),
      THREE.MathUtils.randFloat(-1.5, 1.5)
    );

    // Bigger asteroids have more health
    const health = Math.ceil(radius * 1.5);

    this.asteroids.push({
      mesh: asteroid,
      radius,
      health,
      maxHealth: health,
      speed,
      rotSpeed
    });

    this.scene.add(asteroid);
  }

  private spawnEnemyShip() {
    const enemyGroup = new THREE.Group();
    let type: 'normal' | 'fast' | 'heavy' = 'normal';
    let health = 1;
    let speed = 15;
    let color = 0xff0055;

    const rand = Math.random();
    const config = getLevelConfig(this.level);

    const scoutWeight = config.enemyRatios.scout;
    const fastWeight = scoutWeight + config.enemyRatios.fast;

    if (rand < scoutWeight) {
      type = 'normal';
      health = Math.floor(2 + this.level * 0.08);
      speed = Math.min(36, (12 + Math.min(10, this.level * 0.08)) * this.difficultyMultiplier);
      color = 0xff0055;
    } else if (rand < fastWeight) {
      type = 'fast';
      health = Math.floor(1 + this.level * 0.04);
      speed = Math.min(46, (22 + Math.min(12, this.level * 0.1)) * this.difficultyMultiplier);
      color = 0xff8800;
    } else {
      type = 'heavy';
      health = Math.floor(5 + this.level * 0.18);
      speed = Math.min(28, (8 + Math.min(8, this.level * 0.06)) * this.difficultyMultiplier);
      color = 0xaa00ff;
    }

    // Build the 3D meshes based on type
    const obsidianArmor = new THREE.MeshStandardMaterial({
      color: 0x06080c, // Dark polished black space carbon/alloy
      roughness: 0.15,
      metalness: 0.95
    });

    const crimsonGlow = new THREE.MeshStandardMaterial({
      color: 0xff0033,
      emissive: 0xff0022,
      emissiveIntensity: 4.0,
      roughness: 0.2
    });

    const violetGlow = new THREE.MeshStandardMaterial({
      color: 0x9d00ff,
      emissive: 0x8200e6,
      emissiveIntensity: 4.0,
      roughness: 0.2
    });

    const blueGlow = new THREE.MeshStandardMaterial({
      color: 0x00d9ff,
      emissive: 0x0099ff,
      emissiveIntensity: 4.0,
      roughness: 0.2
    });

    const greenGlow = new THREE.MeshStandardMaterial({
      color: 0x00ff88,
      emissive: 0x00cc55,
      emissiveIntensity: 4.0,
      roughness: 0.2
    });

    const amberGlow = new THREE.MeshStandardMaterial({
      color: 0xff7700,
      emissive: 0xdd4400,
      emissiveIntensity: 4.0,
      roughness: 0.2
    });

    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x0c121d,
      roughness: 0.05,
      metalness: 0.95,
      transparent: true,
      opacity: 0.75
    });

    if (type === 'normal') {
      const isLevel1or2 = this.level <= 2;
      
      if (isLevel1or2) {
        // ==========================================
        // TIER 1 - SCOUT (Compact fork-shaped ship)
        // ==========================================
        const scoutColor = this.level === 1 ? crimsonGlow : blueGlow;

        // Central capsule pod
        const corePod = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.3, 1.1), obsidianArmor);
        corePod.position.set(0, 0, -0.1);
        enemyGroup.add(corePod);

        // Cockpit canopy dome
        const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), glassMat);
        canopy.scale.set(1, 0.7, 1.4);
        canopy.position.set(0, 0.12, 0.1);
        enemyGroup.add(canopy);

        // Twin forward-pointing blade forks (signature scout look)
        const forkGeom = new THREE.BoxGeometry(0.06, 0.06, 0.9);
        const forkL = new THREE.Mesh(forkGeom, scoutColor);
        forkL.position.set(-0.2, -0.05, 0.55);
        const forkR = new THREE.Mesh(forkGeom, scoutColor);
        forkR.position.set(0.2, -0.05, 0.55);
        enemyGroup.add(forkL);
        enemyGroup.add(forkR);

        // Swept back compact wing slats
        const wingGeom = new THREE.BoxGeometry(0.7, 0.03, 0.2);
        const leftWing = new THREE.Mesh(wingGeom, obsidianArmor);
        leftWing.rotation.y = -0.6; // swept back
        leftWing.position.set(-0.45, -0.02, 0.0);
        
        const rightWing = new THREE.Mesh(wingGeom, obsidianArmor);
        rightWing.rotation.y = 0.6;
        rightWing.position.set(0.45, -0.02, 0.0);
        enemyGroup.add(leftWing);
        enemyGroup.add(rightWing);

        // Single glowing thruster exhaust flame
        const engine = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.08, 0.2, 5), obsidianArmor);
        engine.rotateX(Math.PI / 2);
        engine.position.set(0, 0, -0.65);
        enemyGroup.add(engine);

        const flame = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.65, 5), scoutColor);
        flame.rotateX(-Math.PI / 2);
        flame.position.set(0, 0, -1.0);
        enemyGroup.add(flame);

      } else {
        // ==========================================
        // TIER 2 - INTERCEPTOR (Agile multi-wing)
        // ==========================================
        // Sharp long needle nose
        const noseCone = new THREE.Mesh(new THREE.ConeGeometry(0.1, 1.2, 4), obsidianArmor);
        noseCone.rotateX(Math.PI / 2);
        noseCone.position.set(0, 0, 0.7);
        enemyGroup.add(noseCone);

        // Main fuselage
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.25, 1.2), obsidianArmor);
        body.position.set(0, 0, -0.15);
        enemyGroup.add(body);

        const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), glassMat);
        canopy.scale.set(1.0, 0.6, 1.5);
        canopy.position.set(0, 0.12, 0.1);
        enemyGroup.add(canopy);

        // Swept wings fanning out
        const wing1 = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.03, 0.3), violetGlow);
        wing1.rotation.y = -0.45; // swept back
        wing1.rotation.z = 0.12;   // angled up slightly
        wing1.position.set(-0.65, 0.06, -0.1);
        enemyGroup.add(wing1);

        const wing1R = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.03, 0.3), violetGlow);
        wing1R.rotation.y = 0.45;
        wing1R.rotation.z = -0.12;
        wing1R.position.set(0.65, 0.06, -0.1);
        enemyGroup.add(wing1R);

        // Secondary lower stabilizers
        const stabL = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.02, 0.25), obsidianArmor);
        stabL.rotation.y = -0.2;
        stabL.position.set(-0.5, -0.08, -0.45);
        enemyGroup.add(stabL);

        const stabR = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.02, 0.25), obsidianArmor);
        stabR.rotation.y = 0.2;
        stabR.position.set(0.5, -0.08, -0.45);
        enemyGroup.add(stabR);

        // Dual engine nozzles and amber flares
        const engineL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.2, 4), obsidianArmor);
        engineL.rotateX(Math.PI / 2);
        engineL.position.set(-0.12, -0.02, -0.75);
        const engineR = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.2, 4), obsidianArmor);
        engineR.rotateX(Math.PI / 2);
        engineR.position.set(0.12, -0.02, -0.75);
        enemyGroup.add(engineL);
        enemyGroup.add(engineR);

        const flameL = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.6, 4), violetGlow);
        flameL.rotateX(-Math.PI / 2);
        flameL.position.set(-0.12, -0.02, -1.1);
        const flameR = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.6, 4), violetGlow);
        flameR.rotateX(-Math.PI / 2);
        flameR.position.set(0.12, -0.02, -1.1);
        enemyGroup.add(flameL);
        enemyGroup.add(flameR);
      }

    } else if (type === 'fast') {
      const isLevel3orLess = this.level <= 3;

      if (isLevel3orLess) {
        // ==========================================
        // TIER 2 - INTERCEPTOR (Amber-themed agility)
        // ==========================================
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.22, 1.25), obsidianArmor);
        enemyGroup.add(body);

        const needle = new THREE.Mesh(new THREE.ConeGeometry(0.09, 1.3, 4), obsidianArmor);
        needle.rotateX(Math.PI / 2);
        needle.position.set(0, 0, 0.8);
        enemyGroup.add(needle);

        // Glowing wing panels
        const wingL = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.03, 0.26), amberGlow);
        wingL.rotation.y = -0.55;
        wingL.rotation.z = 0.2;
        wingL.position.set(-0.6, 0.08, -0.1);
        enemyGroup.add(wingL);

        const wingR = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.03, 0.26), amberGlow);
        wingR.rotation.y = 0.55;
        wingR.rotation.z = -0.2;
        wingR.position.set(0.6, 0.08, -0.1);
        enemyGroup.add(wingR);

        // Double flame trails
        const flameL = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.65, 4), amberGlow);
        flameL.rotateX(-Math.PI / 2);
        flameL.position.set(-0.12, 0, -0.95);
        const flameR = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.65, 4), amberGlow);
        flameR.rotateX(-Math.PI / 2);
        flameR.position.set(0.12, 0, -0.95);
        enemyGroup.add(flameL);
        enemyGroup.add(flameR);

      } else {
        // ==========================================
        // TIER 4 - ELITE (Starburst Spiky wings)
        // ==========================================
        // Long central needle spine
        const needle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.1, 1.8, 5), obsidianArmor);
        needle.rotateX(Math.PI / 2);
        needle.position.set(0, 0, 0.5);
        enemyGroup.add(needle);

        // Core capsule
        const core = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.35, 1.2), obsidianArmor);
        core.position.set(0, 0, -0.2);
        enemyGroup.add(core);

        const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), glassMat);
        canopy.scale.set(1.0, 0.8, 1.5);
        canopy.position.set(0, 0.14, -0.05);
        enemyGroup.add(canopy);

        // Spiky, starburst crystal wing plates radiating outwards (overlapping crystal fins)
        const wingCount = 3;
        for (let j = 0; j < wingCount; j++) {
          const progress = j / (wingCount - 1);
          const sweep = -0.2 - progress * 0.5; // swept back progressively
          const angleZ = 0.1 + progress * 0.4;  // angled up progressively

          // Left starburst spikes
          const leftSpike = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.04, 0.18), crimsonGlow);
          leftSpike.rotation.y = sweep;
          leftSpike.rotation.z = angleZ;
          leftSpike.position.set(-0.8 - j * 0.15, j * 0.08, -0.15 + j * 0.1);
          enemyGroup.add(leftSpike);

          // Right starburst spikes
          const rightSpike = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.04, 0.18), crimsonGlow);
          rightSpike.rotation.y = -sweep;
          rightSpike.rotation.z = -angleZ;
          rightSpike.position.set(0.8 + j * 0.15, j * 0.08, -0.15 + j * 0.1);
          enemyGroup.add(rightSpike);
        }

        // Heavy dual cannons on the flanks
        const cannonL = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.7, 4), obsidianArmor);
        cannonL.rotateX(Math.PI / 2);
        cannonL.position.set(-0.25, -0.08, 0.3);
        const cannonR = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.7, 4), obsidianArmor);
        cannonR.rotateX(Math.PI / 2);
        cannonR.position.set(0.25, -0.08, 0.3);
        enemyGroup.add(cannonL);
        enemyGroup.add(cannonR);

        // Triple high-energy exhausts (hyper pink-red)
        const exhaustL = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.8, 5), crimsonGlow);
        exhaustL.rotateX(-Math.PI / 2);
        exhaustL.position.set(-0.16, -0.02, -1.1);
        
        const exhaustR = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.8, 5), crimsonGlow);
        exhaustR.rotateX(-Math.PI / 2);
        exhaustR.position.set(0.16, -0.02, -1.1);

        const exhaustC = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.9, 5), crimsonGlow);
        exhaustC.rotateX(-Math.PI / 2);
        exhaustC.position.set(0, -0.02, -1.2);

        enemyGroup.add(exhaustL);
        enemyGroup.add(exhaustR);
        enemyGroup.add(exhaustC);
      }

    } else {
      const isLevel4orLess = this.level <= 4;

      if (isLevel4orLess) {
        // ==========================================
        // TIER 3 - GUNSHIP (Double-hull heavy chassis)
        // ==========================================
        // Broad, parallel twin hulls
        const leftHull = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 1.6, 6), obsidianArmor);
        leftHull.rotateX(Math.PI / 2);
        leftHull.position.set(-0.45, 0, -0.1);
        
        const rightHull = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 1.6, 6), obsidianArmor);
        rightHull.rotateX(Math.PI / 2);
        rightHull.position.set(0.45, 0, -0.1);

        enemyGroup.add(leftHull);
        enemyGroup.add(rightHull);

        // Central structural connection bridge
        const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.2, 0.9), obsidianArmor);
        bridge.position.set(0, 0, -0.15);
        enemyGroup.add(bridge);

        // Green-cyan glowing power cells in the middle bridge
        const powerCell = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.12, 0.5), greenGlow);
        powerCell.position.set(0, 0.12, -0.15);
        enemyGroup.add(powerCell);

        // Heavy twin cannon barrels extending forward from each hull
        const barrelL = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.8, 6), obsidianArmor);
        barrelL.rotateX(Math.PI / 2);
        barrelL.position.set(-0.45, 0, 0.9);
        
        const barrelR = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.8, 6), obsidianArmor);
        barrelR.rotateX(Math.PI / 2);
        barrelR.position.set(0.45, 0, 0.9);

        enemyGroup.add(barrelL);
        enemyGroup.add(barrelR);

        // Front glowing emitter tips
        const tipL = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.18, 6), greenGlow);
        tipL.rotateX(Math.PI / 2);
        tipL.position.set(-0.45, 0, 1.35);

        const tipR = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.18, 6), greenGlow);
        tipR.rotateX(Math.PI / 2);
        tipR.position.set(0.45, 0, 1.35);

        enemyGroup.add(tipL);
        enemyGroup.add(tipR);

        // Outer heavy armor protective panels
        const panelL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.45, 1.1), obsidianArmor);
        panelL.position.set(-0.85, 0, -0.1);
        const panelR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.45, 1.1), obsidianArmor);
        panelR.position.set(0.85, 0, -0.1);

        enemyGroup.add(panelL);
        enemyGroup.add(panelR);

        // Triple exhaust engines with heavy green jet streams
        const flameC = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.9, 5), greenGlow);
        flameC.rotateX(-Math.PI / 2);
        flameC.position.set(0, 0, -1.1);

        const flameL = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.9, 5), greenGlow);
        flameL.rotateX(-Math.PI / 2);
        flameL.position.set(-0.45, 0, -1.0);

        const flameR = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.9, 5), greenGlow);
        flameR.rotateX(-Math.PI / 2);
        flameR.position.set(0.45, 0, -1.0);

        enemyGroup.add(flameC);
        enemyGroup.add(flameL);
        enemyGroup.add(flameR);

      } else {
        // ==========================================
        // TIER 5 - SUPPORT/SPECIAL (Rotating Gateway)
        // ==========================================
        // Central hovering diamond core (Support beacon)
        const diamondCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), greenGlow);
        diamondCore.name = 'support_core';
        enemyGroup.add(diamondCore);

        // Outer detached floating ring frame
        const torusRing = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.08, 8, 24), obsidianArmor);
        torusRing.name = 'support_ring';
        enemyGroup.add(torusRing);

        // Add 4 floating stabilizer nodes on the ring
        for (let s = 0; s < 4; s++) {
          const angle = (s / 4) * Math.PI * 2;
          const node = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.3), obsidianArmor);
          node.position.set(Math.cos(angle) * 1.25, Math.sin(angle) * 1.25, 0);
          
          const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), greenGlow);
          beacon.position.set(Math.cos(angle) * 1.25, Math.sin(angle) * 1.25, 0.18);
          
          enemyGroup.add(node);
          enemyGroup.add(beacon);
        }

        // Floating particle cloud inside ring (simulated by small glowing rods)
        const rod1 = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.4), greenGlow);
        rod1.rotation.z = Math.PI / 4;
        rod1.position.set(0, 0, 0);
        enemyGroup.add(rod1);
      }
    }

    // Spawn far back at Z = -75 for majestic entrance depth!
    enemyGroup.position.set(
      THREE.MathUtils.randFloat(-24, 24),
      THREE.MathUtils.randFloat(0, 3),
      -75
    );

    // Procedural Elite Enemy variant selection and visual styling
    let isElite = false;
    let eliteType: 'shielded' | 'kamikaze' | 'sniper' | 'carrier' | undefined = undefined;
    let shieldMesh: THREE.Mesh | undefined = undefined;
    let shieldHealth = 0;
    let maxShieldHealth = 0;
    let name: string | undefined = undefined;

    // 25% chance to spawn an Elite on Level 3+ or in Boss Raid mode
    if ((this.level >= 3 || this.bossRaidMode) && Math.random() < 0.25) {
      isElite = true;
      const typesList: ('shielded' | 'kamikaze' | 'sniper' | 'carrier')[] = ['shielded', 'kamikaze', 'sniper', 'carrier'];
      eliteType = typesList[Math.floor(Math.random() * typesList.length)];

      if (eliteType === 'shielded') {
        name = "Shielded Defender";
        shieldHealth = 4;
        maxShieldHealth = 4;
        // Wrap with custom cyan wireframe shield sphere
        const shGeom = new THREE.SphereGeometry(1.6, 10, 10);
        const shMat = new THREE.MeshBasicMaterial({
          color: 0x00ffff,
          transparent: true,
          opacity: 0.3,
          wireframe: true
        });
        shieldMesh = new THREE.Mesh(shGeom, shMat);
        enemyGroup.add(shieldMesh);
      } else if (eliteType === 'kamikaze') {
        name = "Kamikaze Drone";
        speed *= 1.7;
        health = Math.ceil(health * 0.7);
        enemyGroup.scale.set(0.75, 0.75, 0.75);
        // Orange danger flashing core
        const hazardLight = new THREE.Mesh(
          new THREE.SphereGeometry(0.3, 6, 6),
          new THREE.MeshBasicMaterial({ color: 0xff7700 })
        );
        hazardLight.position.set(0, 0, 0);
        enemyGroup.add(hazardLight);
      } else if (eliteType === 'sniper') {
        name = "Sniper Infiltrator";
        speed *= 0.65;
        health = Math.ceil(health * 1.1);
        // Extra-long composite barrel extension
        const barrelGeom = new THREE.CylinderGeometry(0.06, 0.06, 2.0, 6);
        barrelGeom.rotateX(Math.PI / 2);
        const sniperBarrel = new THREE.Mesh(
          barrelGeom,
          new THREE.MeshStandardMaterial({ color: 0x111111, metalness: 0.9, roughness: 0.2 })
        );
        sniperBarrel.position.set(0, 0, 1.2);
        enemyGroup.add(sniperBarrel);

        // Ruby-red lens optic emitter
        const lens = new THREE.Mesh(
          new THREE.SphereGeometry(0.12, 6, 6),
          new THREE.MeshBasicMaterial({ color: 0xff0000 })
        );
        lens.position.set(0, 0.1, 2.1);
        enemyGroup.add(lens);
      } else if (eliteType === 'carrier') {
        name = "Elite Carrier";
        health *= 2.8;
        speed *= 0.5;
        enemyGroup.scale.set(1.5, 1.5, 1.5);
        // Deep Obsidian heavy alloy repaint
        enemyGroup.traverse(child => {
          if (child instanceof THREE.Mesh) {
            child.material = new THREE.MeshStandardMaterial({
              color: 0x222233,
              metalness: 0.95,
              roughness: 0.4
            });
          }
        });
      }
    }

    this.enemies.push({
      mesh: enemyGroup,
      type,
      health,
      maxHealth: health,
      speed,
      phase: Math.random() * 100, // randomized starting offset for movement curves
      fireCooldown: type === 'heavy' ? 1500 : 0,
      isElite,
      eliteType,
      shieldMesh,
      shieldHealth,
      maxShieldHealth,
      name
    });

    this.scene.add(enemyGroup);
  }

  private spawnCarrierInterceptor(pos: THREE.Vector3) {
    const interceptorGroup = new THREE.Group();
    
    // Sleek small delta wing geometry
    const geom = new THREE.ConeGeometry(0.35, 1.1, 4);
    geom.rotateX(Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x00ffaa,
      metalness: 0.8,
      roughness: 0.2,
      emissive: 0x004422,
      emissiveIntensity: 1.0
    });
    const mesh = new THREE.Mesh(geom, mat);
    interceptorGroup.add(mesh);
    
    // Tiny thruster flare
    const engineGeom = new THREE.ConeGeometry(0.18, 0.4, 4);
    engineGeom.rotateX(-Math.PI / 2);
    const engineMat = new THREE.MeshBasicMaterial({ color: 0x00ffff });
    const engine = new THREE.Mesh(engineGeom, engineMat);
    engine.position.set(0, 0, -0.6);
    interceptorGroup.add(engine);

    interceptorGroup.position.copy(pos);
    // Add small random offsets
    interceptorGroup.position.x += THREE.MathUtils.randFloat(-4.0, 4.0);
    interceptorGroup.position.z += 2.0; // spawn slightly in front of the carrier

    const health = 3;
    const speed = 25;

    this.enemies.push({
      mesh: interceptorGroup,
      type: 'fast',
      health,
      maxHealth: health,
      speed,
      phase: Math.random() * 100,
      fireCooldown: 1000
    });

    this.scene.add(interceptorGroup);
    
    // Spawn flash effect
    const spawnFlash = new THREE.PointLight(0x00ffaa, 10.0, 15);
    spawnFlash.position.copy(interceptorGroup.position);
    this.scene.add(spawnFlash);
    setTimeout(() => { this.scene.remove(spawnFlash); }, 150);
  }

  private spawnBossShip() {
    const bossGroup = new THREE.Group();
    const bossIndex = Math.max(0, (Math.floor(this.level / 5) - 1) % 3);

    // Determine name based on standard game level or active Boss Raid selection
    let bossName = "";
    if ((window as any)._activeBossRaidName) {
      bossName = (window as any)._activeBossRaidName;
    } else {
      if (bossIndex === 0) bossName = "VOID TITAN";
      else if (bossIndex === 1) bossName = "NEBULA REAPER";
      else bossName = "STELLAR GOLIATH";
    }

    // Attach bright, colorful internal glow lights tailored to the boss theme
    const centerLightColor = bossIndex === 0 ? 0x00ffaa : bossIndex === 1 ? 0xff00bb : 0xff2200;
    const sideLightColor = bossIndex === 0 ? 0x00e5ff : bossIndex === 1 ? 0x9d00ff : 0xffbb00;

    const bossCenterLight = new THREE.PointLight(centerLightColor, 28.0, 75);
    bossCenterLight.position.set(0, 2, 0);
    bossGroup.add(bossCenterLight);

    const bossSideLightL = new THREE.PointLight(sideLightColor, 18.0, 50);
    bossSideLightL.position.set(-6, 1, -1);
    bossGroup.add(bossSideLightL);

    const bossSideLightR = new THREE.PointLight(sideLightColor, 18.0, 50);
    bossSideLightR.position.set(6, 1, -1);
    bossGroup.add(bossSideLightR);
    
    // Define stunning themed materials
    const emeraldMat = new THREE.MeshStandardMaterial({
      color: 0x00ff88,
      roughness: 0.15,
      metalness: 0.9,
      emissive: 0x003311,
      emissiveIntensity: 1.8
    });
    const neonTealMat = new THREE.MeshStandardMaterial({
      color: 0x00e5ff,
      roughness: 0.1,
      metalness: 0.3,
      emissive: 0x007799,
      emissiveIntensity: 2.2
    });
    const violetMat = new THREE.MeshStandardMaterial({
      color: 0xaa00ff,
      roughness: 0.15,
      metalness: 0.95,
      emissive: 0x330066,
      emissiveIntensity: 2.2
    });
    const magentaMat = new THREE.MeshStandardMaterial({
      color: 0xff00bb,
      roughness: 0.1,
      metalness: 0.2,
      emissive: 0xaa0066,
      emissiveIntensity: 3.2
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xffcc00,
      roughness: 0.2,
      metalness: 0.95,
      emissive: 0x664400,
      emissiveIntensity: 1.8
    });
    const darkObsidianMat = new THREE.MeshStandardMaterial({
      color: 0x141419,
      roughness: 0.25,
      metalness: 0.98,
      emissive: 0x110000,
      emissiveIntensity: 1.0
    });
    const crimsonCoreMat = new THREE.MeshStandardMaterial({
      color: 0xff2200,
      roughness: 0.05,
      metalness: 0.1,
      emissive: 0xff0000,
      emissiveIntensity: 4.8
    });

    const engineFlameTeal = new THREE.MeshBasicMaterial({ color: 0x00ffcc, transparent: true, opacity: 0.85 });
    const engineFlamePurple = new THREE.MeshBasicMaterial({ color: 0xdd00ff, transparent: true, opacity: 0.85 });
    const engineFlameRed = new THREE.MeshBasicMaterial({ color: 0xff3300, transparent: true, opacity: 0.85 });

    let bossShield: THREE.Mesh;

    if (bossIndex === 0) {
      // ==========================================
      // BOSS 1: VOID TITAN (Defensive Carrier-type)
      // ==========================================
      // 1. Broad flat flight deck
      const deck = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.1, 7.5), emeraldMat);
      deck.position.set(0, 0, 0);
      bossGroup.add(deck);

      // 2. Heavy dual launch bays
      const hangarL = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.9, 9.2), darkObsidianMat);
      hangarL.position.set(-4.2, -0.1, 0.4);
      bossGroup.add(hangarL);

      const hangarR = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.9, 9.2), darkObsidianMat);
      hangarR.position.set(4.2, -0.1, 0.4);
      bossGroup.add(hangarR);

      // Glowing deck runways
      const stripL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.95, 9.0), neonTealMat);
      stripL.position.set(-4.2, 0.05, 0.4);
      bossGroup.add(stripL);

      const stripR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.95, 9.0), neonTealMat);
      stripR.position.set(4.2, 0.05, 0.4);
      bossGroup.add(stripR);

      // 3. Central bridge tower
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.2, 1.8), emeraldMat);
      bridge.position.set(0, 1.5, -2.4);
      bossGroup.add(bridge);

      // Rotating Radar Dish tower
      const radarGroup = new THREE.Group();
      radarGroup.name = 'boss_radar';
      radarGroup.position.set(0, 2.8, -2.4);
      
      const radarDish = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.08, 0.25, 12), neonTealMat);
      radarDish.rotateX(Math.PI / 3);
      radarGroup.add(radarDish);
      
      const radarAntenna = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.0, 6), darkObsidianMat);
      radarAntenna.position.set(0, 0.5, 0);
      radarGroup.add(radarAntenna);
      
      bossGroup.add(radarGroup);

      // 4. Shield nodes (pulsating generators on the carrier)
      const nodesCount = 4;
      const nodeX = [-2.6, 2.6, -2.6, 2.6];
      const nodeZ = [2.8, 2.8, -2.8, -2.8];
      for (let n = 0; n < nodesCount; n++) {
        const node = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 12), neonTealMat);
        node.name = `boss_shield_node_${n}`;
        node.position.set(nodeX[n], 0.55, nodeZ[n]);
        bossGroup.add(node);
      }

      // 5. Heavy engines with teal plasma
      for (let e = -1; e <= 1; e += 2) {
        const engine = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.38, 1.1, 8), darkObsidianMat);
        engine.rotateX(Math.PI / 2);
        engine.position.set(e * 1.6, -0.15, -4.2);
        bossGroup.add(engine);

        const flame = new THREE.Mesh(new THREE.ConeGeometry(0.4, 2.6, 8), engineFlameTeal);
        flame.rotateX(-Math.PI / 2);
        flame.position.set(e * 1.6, -0.15, -6.0);
        bossGroup.add(flame);
      }

      // 6. Shield bubble
      const shieldGeom = new THREE.SphereGeometry(7.0, 16, 16);
      bossShield = new THREE.Mesh(shieldGeom, this.neonMaterials.bossShield);
      bossGroup.add(bossShield);

    } else if (bossIndex === 1) {
      // ==========================================
      // BOSS 2: NEBULA REAPER (Fast Aggressive Attacker)
      // ==========================================
      // 1. Pointy cone fuselage
      const fuselage = new THREE.Mesh(new THREE.ConeGeometry(1.1, 8.5, 4), violetMat);
      fuselage.rotateX(Math.PI / 2);
      fuselage.position.set(0, 0, 1.2);
      bossGroup.add(fuselage);

      // Glowing neon core "sensor eye"
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.65, 12, 12), magentaMat);
      eye.name = 'boss_core';
      eye.position.set(0, 0.55, 2.5);
      bossGroup.add(eye);

      // 2. Sharp forward-swept needle wings
      const wingL = new THREE.Group();
      wingL.name = 'boss_wing_l';
      wingL.position.set(-0.8, 0, -0.8);
      
      const mainBladeL = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.12, 1.6), violetMat);
      mainBladeL.position.set(-2.0, 0, 1.0);
      mainBladeL.rotation.y = -0.32; // aggressive forward-sweep
      wingL.add(mainBladeL);

      const glowEdgeL = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.15, 0.12), magentaMat);
      glowEdgeL.position.set(-2.0, 0.01, 1.8);
      glowEdgeL.rotation.y = -0.32;
      wingL.add(glowEdgeL);
      bossGroup.add(wingL);

      const wingR = new THREE.Group();
      wingR.name = 'boss_wing_r';
      wingR.position.set(0.8, 0, -0.8);

      const mainBladeR = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.12, 1.6), violetMat);
      mainBladeR.position.set(2.0, 0, 1.0);
      mainBladeR.rotation.y = 0.32; // aggressive forward-sweep
      wingR.add(mainBladeR);

      const glowEdgeR = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.15, 0.12), magentaMat);
      glowEdgeR.position.set(2.0, 0.01, 1.8);
      glowEdgeR.rotation.y = 0.32;
      wingR.add(glowEdgeR);
      bossGroup.add(wingR);

      // Wingtip glowing needles
      const leftTip = new THREE.Mesh(new THREE.ConeGeometry(0.25, 1.5, 4), magentaMat);
      leftTip.position.set(-5.0, 0.08, 1.6);
      leftTip.rotateX(Math.PI / 2);
      bossGroup.add(leftTip);

      const rightTip = new THREE.Mesh(new THREE.ConeGeometry(0.25, 1.5, 4), magentaMat);
      rightTip.position.set(5.0, 0.08, 1.6);
      rightTip.rotateX(Math.PI / 2);
      bossGroup.add(rightTip);

      // 3. Multi-nozzle thrust config
      const enginesCount = 4;
      const engX = [-0.5, 0.5, -1.1, 1.1];
      const engY = [-0.08, -0.08, -0.15, -0.15];
      const engSize = [0.38, 0.38, 0.28, 0.28];
      for (let e = 0; e < enginesCount; e++) {
        const engine = new THREE.Mesh(new THREE.CylinderGeometry(engSize[e], engSize[e] * 0.8, 0.95, 6), darkObsidianMat);
        engine.rotateX(Math.PI / 2);
        engine.position.set(engX[e], engY[e], -2.8);
        bossGroup.add(engine);

        const flame = new THREE.Mesh(new THREE.ConeGeometry(engSize[e], 2.1, 6), engineFlamePurple);
        flame.rotateX(-Math.PI / 2);
        flame.position.set(engX[e], engY[e], -4.2);
        bossGroup.add(flame);
      }

      // 4. Aggressive agile shield
      const shieldGeom = new THREE.SphereGeometry(5.6, 16, 16);
      bossShield = new THREE.Mesh(shieldGeom, this.neonMaterials.bossShield);
      bossGroup.add(bossShield);

    } else {
      // ==========================================
      // BOSS 3: STELLAR GOLIATH (Massive Final Titan)
      // ==========================================
      // 1. Heavy central reactor spine
      const spine = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 7.5, 8), darkObsidianMat);
      spine.rotateX(Math.PI / 2);
      spine.position.set(0, 0, 0);
      bossGroup.add(spine);

      // Radiant Nuclear Plasma Core Reactor (getObjectByName('boss_core') so we can scale/pulse it!)
      const core = new THREE.Mesh(new THREE.SphereGeometry(2.0, 16, 16), crimsonCoreMat);
      core.name = 'boss_core';
      core.position.set(0, 0.15, 0);
      bossGroup.add(core);

      // 2. Twin spinning outer ring halos (spinning orbital defense matrices)
      const halo1 = new THREE.Mesh(new THREE.TorusGeometry(3.5, 0.15, 6, 32), goldMat);
      halo1.name = 'boss_halo_1';
      halo1.rotation.x = Math.PI / 2;
      bossGroup.add(halo1);

      const halo2 = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.08, 6, 32), crimsonCoreMat);
      halo2.name = 'boss_halo_2';
      halo2.rotation.y = Math.PI / 2;
      bossGroup.add(halo2);

      // 3. Multi-layered heavy sliding armor wings
      const wingL1 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.75, 4.2), darkObsidianMat);
      wingL1.name = 'boss_wing1_l';
      wingL1.position.set(-2.7, 0, -0.8);
      bossGroup.add(wingL1);

      const wingR1 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.75, 4.2), darkObsidianMat);
      wingR1.name = 'boss_wing1_r';
      wingR1.position.set(2.7, 0, -0.8);
      bossGroup.add(wingR1);

      const wingL2 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.55, 3.2), goldMat);
      wingL2.name = 'boss_wing2_l';
      wingL2.position.set(-3.8, 0, -1.2);
      bossGroup.add(wingL2);

      const wingR2 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.55, 3.2), goldMat);
      wingR2.name = 'boss_wing2_r';
      wingR2.position.set(3.8, 0, -1.2);
      bossGroup.add(wingR2);

      // 4. Heavy Modular Blaster Turrets (left & right wings)
      const turretL = new THREE.Group();
      turretL.name = 'boss_turret_l';
      turretL.position.set(-3.0, 0.45, 0.4);
      const turretBaseL = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.35, 8), darkObsidianMat);
      turretL.add(turretBaseL);
      const barrelL = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.6, 6), goldMat);
      barrelL.rotateX(Math.PI / 2);
      barrelL.position.set(0, 0.18, 0.75);
      turretL.add(barrelL);
      bossGroup.add(turretL);

      const turretR = new THREE.Group();
      turretR.name = 'boss_turret_r';
      turretR.position.set(3.0, 0.45, 0.4);
      const turretBaseR = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.35, 8), darkObsidianMat);
      turretR.add(turretBaseR);
      const barrelR = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.6, 6), goldMat);
      barrelR.rotateX(Math.PI / 2);
      barrelR.position.set(0, 0.18, 0.75);
      turretR.add(barrelR);
      bossGroup.add(turretR);

      // 5. Massive Main Fusion Engine & exhaust plume
      const nozzleC = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.55, 1.3, 8), darkObsidianMat);
      nozzleC.rotateX(Math.PI / 2);
      nozzleC.position.set(0, 0, -4.0);
      bossGroup.add(nozzleC);

      const flameC = new THREE.Mesh(new THREE.ConeGeometry(0.75, 3.4, 8), engineFlameRed);
      flameC.rotateX(-Math.PI / 2);
      flameC.position.set(0, 0, -6.1);
      bossGroup.add(flameC);

      // Lateral secondary engine nozzles
      for (let e = -1; e <= 1; e += 2) {
        const sideNozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.28, 0.75, 6), darkObsidianMat);
        sideNozzle.rotateX(Math.PI / 2);
        sideNozzle.position.set(e * 1.4, -0.18, -3.8);
        bossGroup.add(sideNozzle);

        const sideFlame = new THREE.Mesh(new THREE.ConeGeometry(0.4, 1.9, 6), engineFlameRed);
        sideFlame.rotateX(-Math.PI / 2);
        sideFlame.position.set(e * 1.4, -0.18, -5.0);
        bossGroup.add(sideFlame);
      }

      // 6. Colossal Golden Star Fortress Shield
      const shieldGeom = new THREE.SphereGeometry(7.6, 16, 16);
      bossShield = new THREE.Mesh(shieldGeom, this.neonMaterials.bossShield);
      bossGroup.add(bossShield);
    }

    bossGroup.position.set(0, 0, -75);

    // Apply scaling boss health based on archetype and level progression
    let health = 35 + (this.level * 15);
    let maxShieldHealth = 0;
    if (bossIndex === 0) {
      health = 250 + (this.level * 35); // Defensive Carrier has highly durable hull
      maxShieldHealth = 120 + (this.level * 15);
    } else if (bossIndex === 1) {
      health = 180 + (this.level * 25); // Fast Assassin has slightly lower health but agile defenses
      maxShieldHealth = 90 + (this.level * 10);
    } else {
      health = 450 + (this.level * 60); // Stellar Titan has planetary grade durability
      maxShieldHealth = 250 + (this.level * 25);
    }

    const fireCooldown = Math.max(250, 1800 - (this.level * 110));

    this.enemies.push({
      mesh: bossGroup,
      type: 'boss',
      health,
      maxHealth: health,
      speed: bossIndex === 1 ? 5.5 : bossIndex === 0 ? 3.0 : 4.0, // Speed matches archetype
      phase: 0,
      fireCooldown,
      shieldMesh: bossShield,
      name: bossName,
      bossType: bossIndex,
      shieldHealth: maxShieldHealth,
      maxShieldHealth,
      lastHitTime: 0
    });

    this.scene.add(bossGroup);
    
    this.bossIntroActive = true;
    this.bossIntroTimer = 4.0;
    
    // Play customized Web Audio siren corresponding to this specific boss
    gameAudio.playAlarm(bossIndex);

    // Transmit descriptive tactical announcement to the player
    let tacticalAnnouncement = "";
    if (bossIndex === 0) {
      tacticalAnnouncement = `CRITICAL DETECT: "${bossName}" (Class-VI Defensive Carrier) warping in! Tactical scanners register rapid carrier launch vectors and shielding! Watch for interceptor swarms!`;
    } else if (bossIndex === 1) {
      tacticalAnnouncement = `CRITICAL DETECT: "${bossName}" (Class-X High-Velocity Reaper) warping in! Tactical registers extreme speed values. High threat level: evade tracking lasers!`;
    } else {
      tacticalAnnouncement = `CRITICAL DETECT: "${bossName}" (Planetary Dreadnought Final Titan) warping in! Multiphase armor systems, gold fort shields, and heavy turrets detected. This is a doom-level event!`;
    }

    this.sendCopilotTransmission(tacticalAnnouncement, 'copilot');
    this.triggerHUDUpdate();
  }

  private spawnPowerUp(pos: THREE.Vector3) {
    // 25% chance of spawning power-up upon enemy destruction
    if (Math.random() > 0.25) return;

    const types = [
      PowerUpType.SHIELD_REGEN,
      PowerUpType.TRIPLE_SHOT,
      PowerUpType.SLOW_MO,
      PowerUpType.WEAPON_BOOST,
      PowerUpType.SCORE_MULTIPLIER
    ];
    const chosenType = types[Math.floor(Math.random() * types.length)];

    // Custom Glowing Tetrahedral powerup crystal
    const geometry = new THREE.TetrahedronGeometry(1.0, 0);
    let color = 0x00ff66; // standard shield regen green
    
    if (chosenType === PowerUpType.TRIPLE_SHOT) color = 0x00ffff;
    if (chosenType === PowerUpType.SLOW_MO) color = 0x0044ff;
    if (chosenType === PowerUpType.WEAPON_BOOST) color = 0xff00ff;
    if (chosenType === PowerUpType.SCORE_MULTIPLIER) color = 0xffff00;

    const material = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 2.0,
      wireframe: true
    });

    const powerUpMesh = new THREE.Mesh(geometry, material);
    powerUpMesh.position.copy(pos);

    this.powerUps.push({
      mesh: powerUpMesh,
      type: chosenType,
      speed: 8
    });

    this.scene.add(powerUpMesh);
  }

  // --- LASERS & COLLISION DETECTIONS ---

  private firePlayerLaser() {
    if (this.gameState !== GameState.PLAYING) return;

    gameAudio.playLaser();
    const laserSpeed = 45;
    const damage = this.wingsStyle === 'crystals' ? 2 : 1;

    const fireBeam = (offsetX: number, angleZ = 0) => {
      const geometry = new THREE.CylinderGeometry(0.12, 0.12, 1.8, 4);
      geometry.rotateX(Math.PI / 2);
      const beam = new THREE.Mesh(geometry, this.neonMaterials.laserPlayer);

      // Start beam at blaster position
      const pos = new THREE.Vector3();
      this.playerGroup.getWorldPosition(pos);
      beam.position.set(pos.x + offsetX, pos.y - 0.1, pos.z - 1.5);

      const direction = new THREE.Vector3(0, 0, -1);
      if (angleZ !== 0) {
        direction.applyAxisAngle(new THREE.Vector3(0, 1, 0), angleZ);
        beam.rotation.y = angleZ;
      }

      this.lasers.push({
        mesh: beam,
        dir: direction,
        isPlayer: true,
        damage
      });
      this.scene.add(beam);
    };

    // Weapon leveling upgrade patterns
    if (this.weaponLevel === 1) {
      // Alternating blasters
      const altOffset = Math.sin(this.clock.getElapsedTime() * 20) > 0 ? -1.2 : 1.2;
      fireBeam(altOffset);
    } else if (this.weaponLevel === 2) {
      // Dual lasers
      fireBeam(-1.2);
      fireBeam(1.2);
    } else if (this.weaponLevel === 3) {
      // Triple spread shot
      fireBeam(0);
      fireBeam(-1.2, 0.15); // angle outwards left
      fireBeam(1.2, -0.15); // angle outwards right
    } else {
      // Quad high-energy lasers
      fireBeam(-1.5);
      fireBeam(-0.5);
      fireBeam(0.5);
      fireBeam(1.5);
    }

    // Weapon Pod Twin Lasers addition:
    if (this.weaponPods === 'dual') {
      fireBeam(-2.0); // left pod
      fireBeam(2.0);  // right pod
    }
  }

  private fireEnemyLaser(enemy: THREE.Group, speedMultiplier = 1.0) {
    gameAudio.playEnemyLaser();
    const geometry = new THREE.CylinderGeometry(0.12, 0.12, 1.8, 4);
    geometry.rotateX(Math.PI / 2);
    const beam = new THREE.Mesh(geometry, this.neonMaterials.laserEnemy);

    const pos = new THREE.Vector3();
    enemy.getWorldPosition(pos);
    beam.position.copy(pos);
    beam.position.z += 1.5; // shift in front of enemy (positive Z direction)

    this.lasers.push({
      mesh: beam,
      dir: new THREE.Vector3(0, 0, 1), // fire straight towards positive Z (direction of travel)
      isPlayer: false,
      damage: 1
    });

    this.scene.add(beam);
  }

  private fireEnemyLaserDirection(pos: THREE.Vector3, dir: THREE.Vector3, laserSpeed?: number, damage?: number, colorHex?: number, isBoss?: boolean) {
    gameAudio.playEnemyLaser();
    const radius = isBoss ? 0.35 : 0.15;
    const length = isBoss ? 3.5 : 2.0;
    const geometry = new THREE.CylinderGeometry(radius, radius, length, 4);
    geometry.rotateX(Math.PI / 2);

    let mat = this.neonMaterials.laserEnemy;
    if (colorHex !== undefined) {
      mat = new THREE.MeshBasicMaterial({ color: colorHex });
    } else if (isBoss) {
      mat = new THREE.MeshBasicMaterial({ color: 0xff3300 });
    }

    const beam = new THREE.Mesh(geometry, mat);
    beam.position.copy(pos);

    // Rotate mesh to align with direction
    const up = new THREE.Vector3(0, 0, -1);
    const quaternion = new THREE.Quaternion().setFromUnitVectors(up, dir.clone().normalize());
    beam.quaternion.copy(quaternion);

    this.lasers.push({
      mesh: beam,
      dir: dir.clone().normalize(),
      isPlayer: false,
      damage: damage || 1,
      speed: laserSpeed || 45,
      isBoss: !!isBoss
    });

    this.scene.add(beam);
  }

  private handleBossDeath(enemy: { mesh: THREE.Group; type: string; health: number; maxHealth: number; name?: string; bossType?: number; shieldMesh?: THREE.Mesh; isDying?: boolean }, hitPos: THREE.Vector3) {
    if (enemy.isDying) return;
    enemy.isDying = true;
    enemy.health = 0;
    if (enemy.shieldMesh) {
      enemy.shieldMesh.visible = false;
    }

    const bType = enemy.bossType !== undefined ? enemy.bossType : 0;
    const bName = enemy.name || "DREADNOUGHT";
    const mesh = enemy.mesh;

    if (bType === 2) {
      // Dramatic Multi-phase Destruction Sequence for Final Titan (Boss 3)
      this.bossDefeatCinematicActive = true;
      this.sendCopilotTransmission(`CRITICAL STRIKE! "${bName}" fusion reactor has suffered structural failure! Chain reaction in progress!`, 'copilot');

      let explosionCount = 0;
      const maxExplosions = 12;

      const destroyTimer = setInterval(() => {
        if (this.gameState !== GameState.PLAYING || !mesh.parent) {
          clearInterval(destroyTimer);
          this.bossDefeatCinematicActive = false;
          return;
        }

        const offset = new THREE.Vector3(
          THREE.MathUtils.randFloat(-5.0, 5.0),
          THREE.MathUtils.randFloat(-2.0, 2.0),
          THREE.MathUtils.randFloat(-4.0, 4.0)
        );
        const expPos = mesh.position.clone().add(offset);
        this.triggerExplosion(expPos, 'normal', 0xff3300);

        mesh.position.x += THREE.MathUtils.randFloat(-0.6, 0.6);
        mesh.position.y += THREE.MathUtils.randFloat(-0.6, 0.6);

        this.triggerHUDUpdate();

        explosionCount++;

        if (explosionCount >= maxExplosions) {
          clearInterval(destroyTimer);

          this.triggerExplosion(mesh.position, 'boss', 0xffaa00, 2);
          this.sendCopilotTransmission(`[TACTICAL SCAN] "${bName}" Core reactor collapsed! Supernova-level shockwave dissipated! Sector cleared!`, 'copilot');
          this.shields = Math.min(this.maxShields, this.shields + 100);

          for (let p = 0; p < 5; p++) {
            this.spawnPowerUp(mesh.position);
          }

          this.awardScore(2500, "TITAN DEFEATED");
          this.scene.remove(mesh);
          this.enemies = this.enemies.filter(e => e.mesh !== mesh);
          this.bossDefeatCinematicActive = false;

          this.levelUp();
          this.triggerHUDUpdate();
        }
      }, 200);
    } else {
      // Standard Boss 1 & 2 death explosion
      const pts = 1200;
      const explColor = bType === 0 ? 0x00ff88 : 0xff00bb;
      this.triggerExplosion(hitPos, 'boss', explColor, bType);
      this.awardScore(pts, bName.toUpperCase());

      this.sendCopilotTransmission(`"${bName}" destroyed! Incoming sector cargo dropped. Shield levels surging!`, 'copilot');
      this.shields = Math.min(this.maxShields, this.shields + 70);
      this.spawnPowerUp(hitPos);
      this.spawnPowerUp(hitPos);

      this.scene.remove(mesh);
      this.enemies = this.enemies.filter(e => e.mesh !== mesh);

      this.levelUp();
      this.triggerHUDUpdate();
    }
  }

  private triggerExplosion(pos: THREE.Vector3, type: 'small' | 'large' | 'asteroid' | 'normal' | 'boss', colorHex: number, bossType?: number) {
    // Play correct Web Audio sound effect
    gameAudio.playExplosion(type, bossType);

    const isLarge = type === 'large' || type === 'boss';
    const pCount = isLarge ? 100 : (type === 'asteroid' || type === 'normal') ? 60 : 30;
    const geom = new THREE.BufferGeometry();
    const positions: number[] = [];
    const velocities: number[] = [];

    for (let i = 0; i < pCount; i++) {
      positions.push(pos.x, pos.y, pos.z);
      
      // Velocity expanding radially in spherical directions
      const u = Math.random();
      const v = Math.random();
      const theta = u * 2.0 * Math.PI;
      const phi = Math.acos(2.0 * v - 1.0);
      const speed = THREE.MathUtils.randFloat(3, isLarge ? 18 : 10);
      
      const vx = speed * Math.sin(phi) * Math.cos(theta);
      const vy = speed * Math.sin(phi) * Math.sin(theta);
      const vz = speed * Math.cos(phi);

      velocities.push(vx, vy, vz);
    }

    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));

    // Glowy radial texture
    const size = 16;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createRadialGradient(size/2, size/2, 0, size/2, size/2, size/2);
    const colorStr = '#' + colorHex.toString(16).padStart(6, '0');
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.3, colorStr);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    const pMat = new THREE.PointsMaterial({
      size: type === 'large' ? 2.5 : 1.5,
      map: new THREE.CanvasTexture(canvas),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const points = new THREE.Points(geom, pMat);
    this.particles.push({
      mesh: points,
      velocities,
      lifespan: 0,
      maxLifespan: type === 'large' ? 1.5 : 0.8,
      colorType: colorStr
    });

    this.scene.add(points);
  }

  private awardScore(points: number, reason: string) {
    const isDoubleScore = this.activePowerUps[PowerUpType.SCORE_MULTIPLIER] > 0;
    const isTripleScore = this.cosmicEvent === CosmicEventType.HYPERSPACE_BOOST;
    const scoreMultiplierValue = isTripleScore ? 3 : (isDoubleScore ? 2 : 1);
    let actualPoints = points * this.multiplier * scoreMultiplierValue;
    if (this.cockpitStyle === 'tactical') {
      actualPoints = Math.ceil(actualPoints * 1.10); // +10% score multiplier for Tactical Visor Canopy!
    }
    this.score += actualPoints;

    // Combos build multiplier
    this.combo++;
    this.comboTimer = 100; // full combo bar is 100%

    if (this.combo >= 20) {
      this.multiplier = 4;
    } else if (this.combo >= 10) {
      this.multiplier = 3;
    } else if (this.combo >= 4) {
      this.multiplier = 2;
    } else {
      this.multiplier = 1;
    }

    this.updateDailyMissionProgress("m1", 1);
    this.updateDailyMissionProgress("m2", this.multiplier, true);

    // Level-up is now handled by defeating the boss at the end of each level!
    this.triggerHUDUpdate();
  }

  private handlePlayerHit(damageAmount: number = 25) {
    gameAudio.playPlayerHit();

    let finalDamage = damageAmount;
    if (this.wingsStyle === 'heavy') {
      finalDamage = Math.ceil(damageAmount * 0.70); // 30% damage reduction for Delta Heavy wings!
    }

    // Trigger high-impact camera shake for realistic collision feedback
    this.cameraShakeIntensity = 1.6;

    // Visual red hit flash
    const originalColor = (this.neonMaterials.player as THREE.MeshStandardMaterial).color.getHex();
    (this.neonMaterials.player as THREE.MeshStandardMaterial).color.setHex(0xff0000);
    setTimeout(() => {
      if (this.neonMaterials.player) {
        (this.neonMaterials.player as THREE.MeshStandardMaterial).color.setHex(originalColor);
      }
    }, 150);

    const hasShield = this.activePowerUps[PowerUpType.SHIELD_REGEN] > 0 || this.shields > 0;

    if (hasShield) {
      // Shields absorb hit
      if (this.shields > 0) {
        this.shields = Math.max(0, this.shields - finalDamage);
        // Show glowing shield briefly
        this.shieldBubble.visible = true;
        setTimeout(() => {
          if (this.shieldBubble) this.shieldBubble.visible = false;
        }, 300);
      }
      this.sendCopilotTransmission(`Shield holding! Charge level down to ${this.shields}%. Armor structural integrity still intact.`, 'copilot');
    } else {
      // Deduct Life
      this.lives--;
      this.shields = 100; // restore shield bar on life loss
      this.weaponLevel = Math.max(1, this.weaponLevel - 1); // penalize weapon upgrade
      this.combo = 0;
      this.multiplier = 1;

      this.sendCopilotTransmission(`Direct hull breach! System failsafes triaged. Lives remaining: ${this.lives}.`, 'copilot');

      if (this.lives <= 0) {
        this.gameOver();
      }
    }

    this.triggerHUDUpdate();
  }

  // --- CORE GAME UPDATE LOOP ---

  public update(delta: number) {
    this.timeElapsed += delta;

    // Handle Slow-Motion power up or Nebula Drift Cosmic Event
    const isSlowMo = this.activePowerUps[PowerUpType.SLOW_MO] > 0 || this.cosmicEvent === CosmicEventType.NEBULA_DRIFT;
    const simSpeed = isSlowMo ? 0.42 : (this.cosmicEvent === CosmicEventType.HYPERSPACE_BOOST ? 1.35 : 1.0);

    // 1. Move Starfield at speeds based on GameState and active effects
    const starSpeed = (this.gameState === GameState.PLAYING ? 65 : 15) * (isSlowMo ? 0.3 : 1.0);
    const posAttr = this.starGeometry.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      let z = posAttr.getZ(i);
      z += starSpeed * delta;
      // Loop back if star passes camera
      if (z > 15) {
        z = -300;
        posAttr.setX(i, THREE.MathUtils.randFloatSpread(100));
        posAttr.setY(i, THREE.MathUtils.randFloat(-10, 40));
      }
      posAttr.setZ(i, z);
    }
    posAttr.needsUpdate = true;

    // Decollect active powerup timers
    Object.keys(this.activePowerUps).forEach(type => {
      if (this.activePowerUps[type] > 0) {
        this.activePowerUps[type] = Math.max(0, this.activePowerUps[type] - delta * 1000);
        if (this.activePowerUps[type] === 0) {
          // Send notification when weapon boost drops
          this.sendCopilotTransmission(`System alert: ${type.replace('_', ' ')} power-up duration expired.`, 'copilot');
          if (type === PowerUpType.TRIPLE_SHOT || type === PowerUpType.WEAPON_BOOST) {
            this.weaponLevel = 1;
          }
          this.triggerHUDUpdate();
        }
      }
    });

    // Decollect combo meter
    if (this.gameState === GameState.PLAYING && this.combo > 0) {
      this.comboTimer = Math.max(0, this.comboTimer - delta * 12); // decays to zero in ~8 seconds
      if (this.comboTimer === 0) {
        this.combo = 0;
        this.multiplier = 1;
        this.triggerHUDUpdate();
      }
    }

    if (this.gameState === GameState.PLAYING) {
      if (this.bossIntroActive) {
        this.bossIntroTimer = Math.max(0, this.bossIntroTimer - delta);
        const elapsed = 4.0 - this.bossIntroTimer;
        const progress = elapsed / 4.0;

        // Animate Boss positioning and Camera Pan Sequence
        const boss = this.enemies.find(e => e.type === 'boss');
        if (boss) {
          const bossPos = boss.mesh.position;
          
          // Linearly animate the boss moving forward from -75 to -10 during the 4s intro
          bossPos.z = -75 + progress * 65;
          bossPos.x = 0;
          bossPos.y = 1.0;

          // Cinematic camera orbital sweep math
          const angle = 0.2 + progress * Math.PI * 0.8;
          const orbitPos = new THREE.Vector3(
            bossPos.x + Math.sin(angle) * 22,
            bossPos.y + 6 + Math.cos(progress * Math.PI) * 3,
            bossPos.z + 20
          );
          const orbitTarget = bossPos.clone();

          const gameplayPos = new THREE.Vector3(0, 14, 25);
          const gameplayTarget = new THREE.Vector3(0, 1, -8);

          if (progress < 0.75) {
            // Pure orbital sweep
            this.camera.position.copy(orbitPos);
            this.camera.lookAt(orbitTarget);
          } else {
            // Smoothly lerp back behind player
            const tLerp = (progress - 0.75) / 0.25;
            const tSmooth = tLerp * tLerp * (3 - 2 * tLerp); // smoothstep

            const cameraPos = new THREE.Vector3().lerpVectors(orbitPos, gameplayPos, tSmooth);
            const cameraTarget = new THREE.Vector3().lerpVectors(orbitTarget, gameplayTarget, tSmooth);

            this.camera.position.copy(cameraPos);
            this.camera.lookAt(cameraTarget);
          }
        }

        // Slow cinematic drift-center for player ship during intro
        const playerTargetPos = new THREE.Vector3(0, 0, 5);
        this.playerGroup.position.lerp(playerTargetPos, 0.05);
        this.playerGroup.rotation.z = THREE.MathUtils.lerp(this.playerGroup.rotation.z, 0, 0.1);

        this.triggerHUDUpdate();

        if (this.bossIntroTimer <= 0) {
          this.bossIntroActive = false;
          // Restore standard camera settings exactly
          this.camera.position.set(0, 14, 25);
          this.camera.lookAt(0, 1, -8);
          this.triggerHUDUpdate();
        }
      } else {
        // Standard gameplay updates
        // 2. Spawn entities over time
        this.spawnEntity(this.clock.getElapsedTime() * 1000);

        // 3. Process Player Controls & Movement
        this.updatePlayerMovement(delta);

        // --- Dynamic Custom Weapon Pod Auto-Fire Controllers ---
        const nowTime = this.clock.getElapsedTime() * 1000;

        // Fire heat-seeking rocket from rails every 1.5s
        if (this.weaponPods === 'heavy') {
          if (nowTime - this.lastRocketFireTime > 1500) {
            this.fireHomingRocket();
            this.lastRocketFireTime = nowTime;
          }
        }

        // Fire expanding plasma defense pulse every 3.5s
        if (this.weaponPods === 'plasma') {
          if (nowTime - this.lastPlasmaPulseTime > 3500) {
            this.triggerPlasmaPulse();
            this.lastPlasmaPulseTime = nowTime;
          }
        }

        // Handle Shooting
        if (this.keys[' '] || this.isPointerDown) {
          const now = this.clock.getElapsedTime() * 1000;
          const speedBoost = this.activePowerUps[PowerUpType.WEAPON_BOOST] > 0 || this.cosmicEvent === CosmicEventType.SOLAR_SUPERCHARGE;
          const currentFireCooldown = speedBoost ? this.fireCooldown * 0.5 : this.fireCooldown;
          
          if (now - this.lastFireTime > currentFireCooldown) {
            this.firePlayerLaser();
            this.lastFireTime = now;
          }
        }

        // --- GENTLE TRAILING CAMERA INERTIA & DETAILED PILOT PERSPECTIVE ---
        const targetCamX = this.playerGroup.position.x * 0.38;
        const targetCamY = 14 + (this.playerGroup.position.y) * 0.15;
        const targetCamZ = 25 - Math.abs(this.playerGroup.position.x) * 0.08;

        this.camera.position.x = THREE.MathUtils.lerp(this.camera.position.x, targetCamX, 0.08);
        this.camera.position.y = THREE.MathUtils.lerp(this.camera.position.y, targetCamY, 0.08);
        this.camera.position.z = THREE.MathUtils.lerp(this.camera.position.z, targetCamZ, 0.08);

        const targetLookAt = new THREE.Vector3(
          this.playerGroup.position.x * 0.15,
          1 + this.playerGroup.position.y * 0.1,
          -8
        );
        this.camera.lookAt(targetLookAt);

        // Apply high-fidelity screen shake offsets on taking damage or impact
        if (this.cameraShakeIntensity > 0) {
          this.camera.position.x += (Math.random() - 0.5) * this.cameraShakeIntensity;
          this.camera.position.y += (Math.random() - 0.5) * this.cameraShakeIntensity;
          this.camera.position.z += (Math.random() - 0.5) * this.cameraShakeIntensity * 0.5;
          // Slowly decay shake intensity over frames
          this.cameraShakeIntensity = Math.max(0, this.cameraShakeIntensity - delta * 4.5);
        }
      }
    }

    // Update laser positions
    this.updateLasers(delta, simSpeed);

    // Update asteroid physics
    this.updateAsteroids(delta, simSpeed);

    // Update enemy AI & projectiles
    this.updateEnemies(delta, simSpeed);

    // Update floating power-ups
    this.updatePowerUps(delta, simSpeed);

    // Update debris particles
    this.updateParticles(delta);

    // 1. Tick down and update EMP cooldowns
    if (this.empCooldown > 0) {
      const prevCooldown = this.empCooldown;
      this.empCooldown = Math.max(0, this.empCooldown - delta * 1000);
      if (this.empCooldown === 0) {
        this.triggerHUDUpdate();
        this.sendCopilotTransmission("TACTICAL DISPATCH: EMP shockwave fully charged! Tap [E] to disrupt sector!", "copilot");
      } else if (Math.ceil(prevCooldown / 1000) !== Math.ceil(this.empCooldown / 1000)) {
        this.triggerHUDUpdate();
      }
    }

    // 2. Animate expanding EMP wave meshes
    for (let i = this.empWaves.length - 1; i >= 0; i--) {
      const wave = this.empWaves[i];
      wave.scale += delta * 45; // Expand fast!
      wave.mesh.scale.set(wave.scale, wave.scale, 1);
      
      // Fade out wave opacity
      const mat = wave.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.max(0, 1.0 - (wave.scale / wave.maxScale));

      if (wave.scale >= wave.maxScale) {
        this.scene.remove(wave.mesh);
        wave.mesh.geometry.dispose();
        mat.dispose();
        this.empWaves.splice(i, 1);
      }
    }

    // 2b. Animate expanding Plasma pulse wave meshes
    for (let i = this.plasmaWaves.length - 1; i >= 0; i--) {
      const wave = this.plasmaWaves[i];
      wave.scale += delta * 24; // Expand medium-fast!
      wave.mesh.scale.set(wave.scale, wave.scale, 1);
      
      const mat = wave.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.max(0, 0.8 * (1.0 - (wave.scale / wave.maxScale)));

      // Check damage collisions with asteroids and enemies
      const waveRadius = wave.scale;
      this.asteroids.forEach(ast => {
        if (ast.health > 0) {
          const dist = wave.mesh.position.distanceTo(ast.mesh.position);
          if (Math.abs(dist - waveRadius) < 1.5) {
            ast.health -= delta * 15; // Burn hull with plasma
            if (ast.health <= 0) {
              this.awardScore(100, 'Asteroid Vaporized');
              this.triggerExplosion(ast.mesh.position, 'asteroid', 0xff00ff);
            }
          }
        }
      });

      this.enemies.forEach(enemy => {
        if (enemy.health > 0 && !enemy.isDying) {
          const dist = wave.mesh.position.distanceTo(enemy.mesh.position);
          const colRadius = enemy.type === 'boss' ? 5.5 : 1.6;
          if (Math.abs(dist - waveRadius) < 1.5 || dist < waveRadius) {
            if (enemy.type === 'boss') {
              if (enemy.shieldHealth !== undefined && enemy.shieldHealth > 0) {
                enemy.shieldHealth = Math.max(0, enemy.shieldHealth - delta * 20);
              } else {
                enemy.health = Math.max(0, enemy.health - delta * 20);
              }
              this.triggerHUDUpdate();
              if (enemy.health <= 0) {
                this.handleBossDeath(enemy, enemy.mesh.position);
              }
            } else {
              enemy.health -= delta * 15; // Melt enemy hulls
              if (enemy.health <= 0) {
                this.awardScore(250, `${enemy.type.toUpperCase()} Vaporized`);
                this.triggerExplosion(enemy.mesh.position, 'normal', 0xff00ff);
                this.scene.remove(enemy.mesh);
                this.enemies = this.enemies.filter(e => e !== enemy);
              }
            }
          }
        }
      });

      if (wave.scale >= wave.maxScale) {
        this.scene.remove(wave.mesh);
        wave.mesh.geometry.dispose();
        mat.dispose();
        this.plasmaWaves.splice(i, 1);
      }
    }

    // 2c. Update heat-seeking homing rockets
    this.updatePlayerRockets(delta);

    // 3. Update and follow companion drone
    if (this.droneActive && this.droneMesh) {
      const targetDronePos = new THREE.Vector3(
        this.playerGroup.position.x - 2.8,
        this.playerGroup.position.y + 1.2,
        this.playerGroup.position.z + 1.0
      );
      this.droneMesh.position.lerp(targetDronePos, 0.08);
      this.droneMesh.rotation.y = Math.sin(this.timeElapsed * 4.5) * 0.12;
      this.droneMesh.position.y += Math.sin(this.timeElapsed * 3.8) * 0.02;

      // Companion auto-fire rate check
      const now = this.clock.getElapsedTime() * 1000;
      if (this.gameState === GameState.PLAYING && this.enemies.length > 0) {
        if (!this.lastDroneFireTime) this.lastDroneFireTime = 0;
        if (now - this.lastDroneFireTime > 750) {
          this.fireDroneLaser();
          this.lastDroneFireTime = now;
        }
      }
    } else if (this.droneMesh) {
      this.scene.remove(this.droneMesh);
      this.droneMesh = undefined;
    }

    // Continuously update HUD during boss encounters for real-time HP bar updates
    if (this.enemies.some(e => e.type === 'boss')) {
      this.triggerHUDUpdate();
    }

    // Do rendering
    this.renderer.render(this.scene, this.camera);
  }

  private clampPositionToViewport(targetPos: THREE.Vector3): THREE.Vector3 {
    if (!this.camera) return targetPos;
    // Project the candidate targetPos to NDC
    const ndc = targetPos.clone().project(this.camera);
    
    // Clamp NDC to keep the ship inside the viewport boundaries
    // We use slightly narrower bounds to account for model size (wingspan)
    ndc.x = THREE.MathUtils.clamp(ndc.x, -0.92, 0.92);
    ndc.y = THREE.MathUtils.clamp(ndc.y, -0.85, 0.25);
    
    // Unproject back to world space at depth Z = 5
    const ndcNear = new THREE.Vector3(ndc.x, ndc.y, -1);
    ndcNear.unproject(this.camera);
    
    const ndcFar = new THREE.Vector3(ndc.x, ndc.y, 1);
    ndcFar.unproject(this.camera);
    
    const zDiff = ndcFar.z - ndcNear.z;
    if (Math.abs(zDiff) > 0.0001) {
      const t = (5 - ndcNear.z) / zDiff;
      targetPos.x = ndcNear.x + t * (ndcFar.x - ndcNear.x);
      targetPos.y = ndcNear.y + t * (ndcFar.y - ndcNear.y);
    }
    targetPos.z = 5;
    return targetPos;
  }

  private updatePlayerMovement(delta: number) {
    let moveSpeed = 24 * (1 + (this.engineLevel - 1) * 0.15);
    if (this.wingsStyle === 'straight') {
      moveSpeed *= 1.33; // +33% movement speed for Razor Straight wings!
    }
    const targetPos = new THREE.Vector3().copy(this.playerGroup.position);
    let tiltY = 0; // rotate along Z axis when rolling/leaning left or right

    if (this.settings.mouseControl) {
      // Direct NDC target from mouse coordinates
      const ndcX = THREE.MathUtils.clamp(this.mousePos.x, -0.92, 0.92);
      const ndcY = THREE.MathUtils.clamp(this.mousePos.y, -0.85, 0.25);
      
      const ndcNear = new THREE.Vector3(ndcX, ndcY, -1);
      ndcNear.unproject(this.camera);
      const ndcFar = new THREE.Vector3(ndcX, ndcY, 1);
      ndcFar.unproject(this.camera);
      
      const zDiff = ndcFar.z - ndcNear.z;
      if (Math.abs(zDiff) > 0.0001) {
        const t = (5 - ndcNear.z) / zDiff;
        const targetX = ndcNear.x + t * (ndcFar.x - ndcNear.x);
        const targetY = ndcNear.y + t * (ndcFar.y - ndcNear.y);
        
        targetPos.x = THREE.MathUtils.lerp(this.playerGroup.position.x, targetX, 0.15);
        targetPos.y = THREE.MathUtils.lerp(this.playerGroup.position.y, targetY, 0.15);
      }
      
      const diffX = targetPos.x - this.playerGroup.position.x;
      tiltY = -diffX * 0.4; // lean proportionally to movement speed
    } else {
      // Digital Keyboard controls
      let dx = 0;
      let dy = 0;

      if (this.keys['arrowleft'] || this.keys['a']) dx = -1;
      if (this.keys['arrowright'] || this.keys['d']) dx = 1;
      if (this.keys['arrowup'] || this.keys['w']) dy = 1;
      if (this.keys['arrowdown'] || this.keys['s']) dy = -1;

      targetPos.x += dx * moveSpeed * delta;
      targetPos.y += dy * moveSpeed * delta;

      tiltY = -dx * 0.45; // Lean heavily left or right
    }

    // Clamp coordinates inside arcade frame bounds dynamically using camera viewport
    const clampedPos = this.clampPositionToViewport(targetPos);
    this.playerGroup.position.copy(clampedPos);

    // Interpolate ship roll rotation smoothly
    this.playerGroup.rotation.z = THREE.MathUtils.lerp(this.playerGroup.rotation.z, tiltY, 0.15);

    // Engine thruster flames flicker
    const flames = [
      this.playerGroup.getObjectByName('thruster_left_inner'),
      this.playerGroup.getObjectByName('thruster_left_outer'),
      this.playerGroup.getObjectByName('thruster_right_inner'),
      this.playerGroup.getObjectByName('thruster_right_outer')
    ];
    flames.forEach(flame => {
      if (flame) {
        const flicker = 1.0 + Math.sin(this.clock.getElapsedTime() * 50) * 0.15;
        flame.scale.set(flicker, flicker, flicker);
      }
    });
  }

  private updateLasers(delta: number, speedMultiplier: number) {
    for (let i = this.lasers.length - 1; i >= 0; i--) {
      const laser = this.lasers[i];
      const laserSpeed = laser.speed !== undefined ? laser.speed : 45;
      laser.mesh.position.addScaledVector(laser.dir, !laser.isPlayer ? laserSpeed * speedMultiplier * delta : laserSpeed * delta);

      // Boundary check
      if (laser.mesh.position.z < -80 || laser.mesh.position.z > 35 || Math.abs(laser.mesh.position.x) > 35) {
        this.scene.remove(laser.mesh);
        this.lasers.splice(i, 1);
      }
    }
  }

  private updateAsteroids(delta: number, speedMultiplier: number) {
    const playerPos = new THREE.Vector3();
    this.playerGroup.getWorldPosition(playerPos);
    const pRadius = 1.8; // player ship collision radius

    for (let i = this.asteroids.length - 1; i >= 0; i--) {
      const ast = this.asteroids[i];
      
      // Move towards player (positive Z)
      ast.mesh.position.z += ast.speed * speedMultiplier * delta;
      ast.mesh.rotation.x += ast.rotSpeed.x * speedMultiplier * delta;
      ast.mesh.rotation.y += ast.rotSpeed.y * speedMultiplier * delta;

      // Check collision with player laser
      let astDestroyed = false;
      const astPos = ast.mesh.position;

      for (let j = this.lasers.length - 1; j >= 0; j--) {
        const laser = this.lasers[j];
        if (!laser.isPlayer) continue;

        const dist = astPos.distanceTo(laser.mesh.position);
        if (dist < ast.radius + 0.8) {
          // Remove laser
          this.scene.remove(laser.mesh);
          this.lasers.splice(j, 1);

          // Apply damage
          ast.health -= laser.damage;
          
          // Flash asteroid white briefly
          (ast.mesh.material as THREE.MeshStandardMaterial).color.setHex(0xffffff);
          setTimeout(() => {
            if (ast.mesh && ast.mesh.material) {
              (ast.mesh.material as THREE.MeshStandardMaterial).color.setHex(0x4a4a5a);
            }
          }, 80);

          if (ast.health <= 0) {
            this.triggerExplosion(astPos, 'asteroid', 0xffaa00);
            this.awardScore(Math.ceil(ast.radius * 30), 'ASTEROID');
            
            // Chance of spawning Power-Up
            this.spawnPowerUp(astPos);

            this.scene.remove(ast.mesh);
            this.asteroids.splice(i, 1);
            astDestroyed = true;
            break;
          }
        }
      }

      if (astDestroyed) continue;

      // Check collision with Player ship itself
      const distToPlayer = astPos.distanceTo(playerPos);
      if (this.gameState === GameState.PLAYING && distToPlayer < ast.radius + pRadius) {
        // Trigger explosion
        this.triggerExplosion(astPos, 'asteroid', 0xff5500);
        this.scene.remove(ast.mesh);
        this.asteroids.splice(i, 1);

        this.handlePlayerHit();
        continue;
      }

      // Past player boundary (passed into camera foreground)
      if (ast.mesh.position.z > 22) {
        this.scene.remove(ast.mesh);
        this.asteroids.splice(i, 1);
      }
    }
  }

  private updateEnemies(delta: number, speedMultiplier: number) {
    const playerPos = new THREE.Vector3();
    this.playerGroup.getWorldPosition(playerPos);
    const pRadius = 1.8;

    const isSlowMo = this.activePowerUps[PowerUpType.SLOW_MO] > 0 || this.cosmicEvent === CosmicEventType.NEBULA_DRIFT;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const enemy = this.enemies[i];
      const mesh = enemy.mesh;
      const enemyPos = mesh.position;

      // Rotate Tier 5 support rings/cores if present
      const supportRing = mesh.getObjectByName('support_ring');
      if (supportRing) {
        supportRing.rotation.z -= delta * 1.5;
      }
      const supportCore = mesh.getObjectByName('support_core');
      if (supportCore) {
        supportCore.rotation.y += delta * 2.0;
        supportCore.rotation.x += delta * 1.0;
      }

      // 1. Move enemy according to ship behavior pattern
      enemy.phase += delta * (isSlowMo ? 1.5 : 3.5);

      if (enemy.type === 'normal') {
        // Sweep horizontal sinusoidal wave depending on Level (Level 1 simple straight, Level 2 gentle sway, Level 3+ aggressive zigzag)
        enemyPos.z += enemy.speed * speedMultiplier * delta;
        if (this.level === 2) {
          enemyPos.x += Math.sin(enemy.phase * 0.8) * 5.0 * delta * speedMultiplier;
        } else if (this.level >= 3) {
          enemyPos.x += Math.sin(enemy.phase * 1.6) * 14.0 * delta * speedMultiplier;
        }
      } else if (enemy.type === 'fast') {
        // Dash straight down extremely fast
        enemyPos.z += enemy.speed * speedMultiplier * delta;
      } else if (enemy.type === 'heavy') {
        // Slowly glide down, fire standard intervals
        enemyPos.z += enemy.speed * speedMultiplier * delta;
        
        // Horizontal swaying
        enemyPos.x += Math.cos(enemy.phase * 0.5) * 4 * delta * speedMultiplier;

        // Shoot back!
        enemy.fireCooldown -= delta * 1000 * speedMultiplier;
        if (enemy.fireCooldown <= 0) {
          this.fireEnemyLaser(mesh);
          enemy.fireCooldown = 1500; // reload
        }
      } else if (enemy.type === 'boss') {
        if (enemy.isDying) {
          continue;
        }
        const bType = enemy.bossType !== undefined ? enemy.bossType : 0;
        const bName = enemy.name || "BOSS";
        const healthRatio = enemy.health / enemy.maxHealth;

        // Boss active shield regeneration logic
        const now = this.clock.getElapsedTime();
        if (enemy.shieldHealth !== undefined && enemy.maxShieldHealth !== undefined && enemy.shieldHealth < enemy.maxShieldHealth) {
          const elapsedSinceHit = now - (enemy.lastHitTime || 0);
          if (elapsedSinceHit > 3.0) {
            const wasShieldDown = enemy.shieldHealth === 0;
            const regenRate = 15 + this.level * 2;
            enemy.shieldHealth = Math.min(enemy.maxShieldHealth, enemy.shieldHealth + delta * regenRate);
            
            if (wasShieldDown && enemy.shieldHealth > 0) {
              if (enemy.shieldMesh) {
                enemy.shieldMesh.visible = true;
              }
              this.sendCopilotTransmission(`[TACTICAL ALERT] Warning! "${bName}" shield generator has rebooted! Energy barriers are online!`, 'copilot');
            }
          }
        }

        if (!this.bossIntroActive) {
          // Boss moves down to Z according to type and hovers
          const targetZ = bType === 1 ? -8.0 : bType === 0 ? -12.0 : -14.0;
          if (enemyPos.z < targetZ) {
            enemyPos.z += enemy.speed * speedMultiplier * delta;
          } else {
            // Hover swaying motions
            if (bType === 0) {
              // Slow carrier sway
              enemyPos.y = 1.0 + Math.sin(enemy.phase * 0.5) * 1.0;
              enemyPos.x = Math.sin(enemy.phase * 0.25) * 8.0;
            } else if (bType === 1) {
              // Hyperactive fast sweeps
              enemyPos.y = 1.0 + Math.sin(enemy.phase * 1.2) * 1.8;
              enemyPos.x = Math.sin(enemy.phase * 0.8) * 18.0;
            } else {
              // Heavy Monolithic titan
              enemyPos.y = 0.5 + Math.sin(enemy.phase * 0.3) * 0.8;
              enemyPos.x = Math.sin(enemy.phase * 0.15) * 6.0;
            }
          }

          // Unique Boss Attack Patterns!
          enemy.fireCooldown -= delta * 1000 * speedMultiplier;
          if (enemy.fireCooldown <= 0) {
            const patternIndex = Math.floor(enemy.phase / 10) % 3;
            const pos = new THREE.Vector3();
            mesh.getWorldPosition(pos);

            if (bType === 0) {
              // ==========================================
              // BOSS 1: Defensive Carrier Attack Patterns
              // ==========================================
              if (patternIndex === 0) {
                // Pattern 1: Interceptor Deployment (Upgraded to 3 Interceptors!)
                this.spawnCarrierInterceptor(pos);
                this.spawnCarrierInterceptor(pos.clone().add(new THREE.Vector3(-3.5, 0, 0)));
                this.spawnCarrierInterceptor(pos.clone().add(new THREE.Vector3(3.5, 0, 0)));
                if (this.level >= 6) {
                  this.spawnCarrierInterceptor(pos.clone().add(new THREE.Vector3(0, 0, -2.5)));
                }
                this.sendCopilotTransmission(`[CARRIER ALERT] "${bName}" deploying heavy Interceptor Fighter Wings! Clear the sky!`, 'copilot');
              } else if (patternIndex === 1) {
                // Pattern 2: Flak Dual Bay Arc (Upgraded with central tracking lasers)
                const lBay = new THREE.Vector3(-4.2, 0, 1.0).add(pos);
                const rBay = new THREE.Vector3(4.2, 0, 1.0).add(pos);
                
                // Outer spread
                this.fireEnemyLaserDirection(lBay, new THREE.Vector3(-0.35, 0, 0.9).normalize(), 55, 35, 0x00ff88, true);
                this.fireEnemyLaserDirection(lBay, new THREE.Vector3(0, 0, 1), 55, 35, 0x00ff88, true);
                this.fireEnemyLaserDirection(rBay, new THREE.Vector3(0, 0, 1), 55, 35, 0x00ff88, true);
                this.fireEnemyLaserDirection(rBay, new THREE.Vector3(0.35, 0, 0.9).normalize(), 55, 35, 0x00ff88, true);
                
                // Track player straight from center
                const playerPos = new THREE.Vector3();
                this.playerGroup.getWorldPosition(playerPos);
                const toPlayer = new THREE.Vector3().subVectors(playerPos, pos).normalize();
                this.fireEnemyLaserDirection(pos, toPlayer, 60, 35, 0x00ffbb, true);

                if (this.level >= 8) {
                  this.fireEnemyLaserDirection(lBay, new THREE.Vector3(-0.6, 0, 0.8).normalize(), 55, 35, 0x00ff88, true);
                  this.fireEnemyLaserDirection(rBay, new THREE.Vector3(0.6, 0, 0.8).normalize(), 55, 35, 0x00ff88, true);
                }
                this.sendCopilotTransmission(`[CARRIER ALERT] "${bName}" firing dual flak bay salvos with tracking lasers!`, 'copilot');
              } else {
                // Pattern 3: Deflect Pulse Spreads (Upgraded to 5 heavy walls of plasma)
                const dirs = [
                  new THREE.Vector3(-0.65, 0, 0.75).normalize(),
                  new THREE.Vector3(-0.3, 0, 0.95).normalize(),
                  new THREE.Vector3(0, 0, 1),
                  new THREE.Vector3(0.3, 0, 0.95).normalize(),
                  new THREE.Vector3(0.65, 0, 0.75).normalize(),
                ];
                dirs.forEach(d => this.fireEnemyLaserDirection(pos, d, 40, 35, 0x00e5ff, true));
                this.sendCopilotTransmission(`[CARRIER ALERT] "${bName}" deploying slow-moving heavy barrier energy waves!`, 'copilot');
              }
            } else if (bType === 1) {
              // ==========================================
              // BOSS 2: Fast Aggressive Attacker Attack Patterns
              // ==========================================
              if (patternIndex === 0) {
                // Pattern 1: Rapid Tracking Lock-on Laser Barrage (Upgraded to 10 rapid high-speed shots!)
                const playerPos = new THREE.Vector3();
                this.playerGroup.getWorldPosition(playerPos);
                const toPlayer = new THREE.Vector3().subVectors(playerPos, pos).normalize();
                this.fireEnemyLaserDirection(pos, toPlayer, 75, 40, 0xff00bb, true);
                
                const followUps = 9;
                for (let f = 1; f <= followUps; f++) {
                  setTimeout(() => {
                    if (this.gameState === GameState.PLAYING && mesh.parent) {
                      const pPos = new THREE.Vector3();
                      this.playerGroup.getWorldPosition(pPos);
                      const bPos = new THREE.Vector3();
                      mesh.getWorldPosition(bPos);
                      const toP = new THREE.Vector3().subVectors(pPos, bPos).normalize();
                      this.fireEnemyLaserDirection(bPos, toP, 75, 40, 0xff00bb, true);
                    }
                  }, f * 120);
                }
                this.sendCopilotTransmission(`[REAPER ALERT] "${bName}" lock-on sequence initiated! Evade rapid Tracking Barrage!`, 'copilot');
              } else if (patternIndex === 1) {
                // Pattern 2: Spiral Wave (Upgraded to 16-Ray Spiral Nova Starburst!)
                const laserCount = 16;
                for (let angleIdx = 0; angleIdx < laserCount; angleIdx++) {
                  const angle = (angleIdx / laserCount) * Math.PI * 2 + enemy.phase;
                  const dir = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle)).normalize();
                  this.fireEnemyLaserDirection(pos, dir, 55, 40, 0xaa00ff, true);
                }
                this.sendCopilotTransmission(`[REAPER ALERT] "${bName}" spinning core stabilizer! Spiral wave burst deployed!`, 'copilot');
              } else {
                // Pattern 3: Carpet-Bombing Strafes (Upgraded to dual sweeping grids!)
                for (let xOffset = -4; xOffset <= 4; xOffset++) {
                  setTimeout(() => {
                    if (this.gameState === GameState.PLAYING && mesh.parent) {
                      const dropPos1 = new THREE.Vector3(mesh.position.x + xOffset * 1.8, mesh.position.y, mesh.position.z + 1.5);
                      const dropPos2 = new THREE.Vector3(mesh.position.x - xOffset * 1.8, mesh.position.y, mesh.position.z + 3.0);
                      this.fireEnemyLaserDirection(dropPos1, new THREE.Vector3(0, 0, 1), 65, 40, 0xff0055, true);
                      this.fireEnemyLaserDirection(dropPos2, new THREE.Vector3(0, 0, 1), 65, 40, 0xff0055, true);
                    }
                  }, Math.abs(xOffset) * 80);
                }
                this.sendCopilotTransmission(`[REAPER ALERT] "${bName}" conducting high-speed strafing run! Watch the horizontal lines!`, 'copilot');
              }
            } else {
              // ==========================================
              // BOSS 3: Massive Final Titan (Multi-Phase)
              // ==========================================
              if (healthRatio > 0.65) {
                // Phase 1: Turret suppression and scatter rays (Upgraded to 5-way heavy scatter + dual rapid lock-ons)
                const scatterDirs = [
                  new THREE.Vector3(-0.4, 0, 0.9).normalize(),
                  new THREE.Vector3(-0.2, 0, 0.98).normalize(),
                  new THREE.Vector3(0, 0, 1),
                  new THREE.Vector3(0.2, 0, 0.98).normalize(),
                  new THREE.Vector3(0.4, 0, 0.9).normalize(),
                ];
                scatterDirs.forEach(d => this.fireEnemyLaserDirection(pos, d, 55, 50, 0xff5500, true));
                
                // Turrets fire 3-shot bursts
                const tL = mesh.getObjectByName('boss_turret_l');
                const tR = mesh.getObjectByName('boss_turret_r');
                if (tL && tR) {
                  const pPos = new THREE.Vector3(); this.playerGroup.getWorldPosition(pPos);
                  for (let s = 0; s < 3; s++) {
                    setTimeout(() => {
                      if (this.gameState === GameState.PLAYING && tL && tR && mesh.parent) {
                        const tLPos = new THREE.Vector3(); tL.getWorldPosition(tLPos);
                        const tRPos = new THREE.Vector3(); tR.getWorldPosition(tRPos);
                        const pPosTarget = new THREE.Vector3(); this.playerGroup.getWorldPosition(pPosTarget);
                        this.fireEnemyLaserDirection(tLPos, new THREE.Vector3().subVectors(pPosTarget, tLPos).normalize(), 65, 50, 0xff8800, true);
                        this.fireEnemyLaserDirection(tRPos, new THREE.Vector3().subVectors(pPosTarget, tRPos).normalize(), 65, 50, 0xff8800, true);
                      }
                    }, s * 120);
                  }
                }
                this.sendCopilotTransmission(`[TITAN PHASE 1] Heavy scatter armor active on "${bName}"! Turrets firing lock-ons!`, 'copilot');
              } else if (healthRatio > 0.3) {
                // Phase 2: Dual Interleaved Ring bursts & Core Overcharge (Upgraded to 24-ray vortex wave + rapid lock-ons)
                const laserCount = 12;
                const offsetAngle = this.clock.getElapsedTime();
                for (let angleIdx = 0; angleIdx < laserCount; angleIdx++) {
                  // Ring 1 rotating clockwise
                  const angle1 = (angleIdx / laserCount) * Math.PI * 2 + offsetAngle;
                  const dir1 = new THREE.Vector3(Math.cos(angle1), 0, Math.sin(angle1)).normalize();
                  this.fireEnemyLaserDirection(pos, dir1, 50, 50, 0xffaa00, true);
                  
                  // Ring 2 rotating counter-clockwise
                  const angle2 = (angleIdx / laserCount) * Math.PI * 2 - offsetAngle;
                  const dir2 = new THREE.Vector3(Math.cos(angle2), 0, Math.sin(angle2)).normalize();
                  this.fireEnemyLaserDirection(pos, dir2, 50, 50, 0xff3300, true);
                }
                
                // Rapid turret lasers (5-shot burst)
                const tL = mesh.getObjectByName('boss_turret_l');
                const tR = mesh.getObjectByName('boss_turret_r');
                if (tL && tR) {
                  const pPos = new THREE.Vector3(); this.playerGroup.getWorldPosition(pPos);
                  for (let s = 0; s < 5; s++) {
                    setTimeout(() => {
                      if (this.gameState === GameState.PLAYING && tL && tR && mesh.parent) {
                        const tLPos = new THREE.Vector3(); tL.getWorldPosition(tLPos);
                        const tRPos = new THREE.Vector3(); tR.getWorldPosition(tRPos);
                        const pPosTarget = new THREE.Vector3(); this.playerGroup.getWorldPosition(pPosTarget);
                        this.fireEnemyLaserDirection(tLPos, new THREE.Vector3().subVectors(pPosTarget, tLPos).normalize(), 65, 50, 0xff8800, true);
                        this.fireEnemyLaserDirection(tRPos, new THREE.Vector3().subVectors(pPosTarget, tRPos).normalize(), 65, 50, 0xff8800, true);
                      }
                    }, s * 100);
                  }
                }
                this.sendCopilotTransmission(`[TITAN PHASE 2] CORE CRITICAL! "${bName}" outer armor has split! Deploying massive Ring Wave Bursts!`, 'copilot');
              } else {
                // Phase 3: Doomsday sweeps and bullet hell (Upgraded to 3 giant sweeping lasers + 8 scatter bursts)
                const time = this.clock.getElapsedTime();
                const sweepAngle1 = Math.sin(time * 4.0) * 1.1;
                const sweepAngle2 = Math.sin(time * 4.0 + Math.PI/3) * 1.1;
                const sweepAngle3 = Math.sin(time * 4.0 - Math.PI/3) * 1.1;
                this.fireEnemyLaserDirection(pos, new THREE.Vector3(sweepAngle1, 0, 1).normalize(), 60, 50, 0xff0000, true);
                this.fireEnemyLaserDirection(pos, new THREE.Vector3(sweepAngle2, 0, 1).normalize(), 60, 50, 0xff3300, true);
                this.fireEnemyLaserDirection(pos, new THREE.Vector3(sweepAngle3, 0, 1).normalize(), 60, 50, 0xffaa00, true);
                
                // Rapid scatter burst - increased to 8 random directions
                for (let s = 0; s < 8; s++) {
                  const randDir = new THREE.Vector3(THREE.MathUtils.randFloat(-0.85, 0.85), 0, THREE.MathUtils.randFloat(0.5, 1)).normalize();
                  this.fireEnemyLaserDirection(pos, randDir, 55, 50, 0xff0055, true);
                }
                this.sendCopilotTransmission(`[TITAN PHASE 3] MELTDOWN! Reactor vents overloaded! Evade "${bName}" Sweeping Doomsday laser beams!`, 'copilot');
              }
            }

            enemy.fireCooldown = Math.max(200, 2400 - (this.level * 140));
            if (bType === 1) enemy.fireCooldown *= 0.65; // Fast Attacker fires much more frequently!
            if (bType === 2 && healthRatio <= 0.3) enemy.fireCooldown *= 0.5; // Melt-down fires extremely fast!
          }
        } else {
          // During intro, boss still increments phase for rotation effects
          enemy.phase += delta * (isSlowMo ? 1.5 : 3.5);
        }

        // ==========================================
        // Animations based on boss type
        // ==========================================
        if (bType === 0) {
          // Boss 1 Carrier: Rotate radar dish and bounce/pulse shield nodes
          const radar = mesh.getObjectByName('boss_radar');
          if (radar) {
            radar.rotation.y += delta * 2.8;
          }
          for (let n = 0; n < 4; n++) {
            const node = mesh.getObjectByName(`boss_shield_node_${n}`);
            if (node) {
              const pScale = 1.0 + Math.sin(this.clock.getElapsedTime() * 8.0 + n * 1.5) * 0.2;
              node.scale.set(pScale, pScale, pScale);
            }
          }
        } else if (bType === 1) {
          // Boss 2 Reaper: Gently oscillate/twitch forward swept wings, pulse core sensor eye
          const wL = mesh.getObjectByName('boss_wing_l');
          const wR = mesh.getObjectByName('boss_wing_r');
          if (wL && wR) {
            wL.rotation.y = -0.32 + Math.sin(this.clock.getElapsedTime() * 6.0) * 0.08;
            wR.rotation.y = 0.32 - Math.sin(this.clock.getElapsedTime() * 6.0) * 0.08;
          }
          const eyeCore = mesh.getObjectByName('boss_core');
          if (eyeCore) {
            const pulse = 1.0 + Math.sin(this.clock.getElapsedTime() * 18.0) * 0.18;
            eyeCore.scale.set(pulse, pulse, pulse);
          }
        } else {
          // Boss 3 Titan: Rotate massive gold rings, slide armor panels outward, track turrets
          const h1 = mesh.getObjectByName('boss_halo_1');
          const h2 = mesh.getObjectByName('boss_halo_2');
          if (h1) h1.rotation.z += delta * 3.8;
          if (h2) h2.rotation.x += delta * 2.6;

          const reactor = mesh.getObjectByName('boss_core');
          if (reactor && reactor instanceof THREE.Mesh) {
            const pulseFreq = healthRatio < 0.3 ? 24 : healthRatio < 0.65 ? 13 : 5;
            const pulseAmt = healthRatio < 0.3 ? 0.38 : 0.15;
            const scale = 1.0 + Math.sin(this.clock.getElapsedTime() * pulseFreq) * pulseAmt;
            reactor.scale.set(scale, scale, scale);
            
            if (healthRatio < 0.3 && reactor.material) {
              (reactor.material as THREE.MeshStandardMaterial).emissiveIntensity = 6.0 + Math.sin(this.clock.getElapsedTime() * 25.0) * 2.0;
            }
          }

          // Slide-out armor wings as health drops
          const w1L = mesh.getObjectByName('boss_wing1_l');
          const w1R = mesh.getObjectByName('boss_wing1_r');
          const w2L = mesh.getObjectByName('boss_wing2_l');
          const w2R = mesh.getObjectByName('boss_wing2_r');
          if (w1L && w1R && w2L && w2R) {
            const targetOffset = healthRatio < 0.3 ? 1.6 : healthRatio < 0.65 ? 0.85 : 0.0;
            w1L.position.x = THREE.MathUtils.lerp(w1L.position.x, -2.7 - targetOffset, delta * 3.0);
            w1R.position.x = THREE.MathUtils.lerp(w1R.position.x, 2.7 + targetOffset, delta * 3.0);
            w2L.position.x = THREE.MathUtils.lerp(w2L.position.x, -3.8 - targetOffset * 1.5, delta * 3.0);
            w2R.position.x = THREE.MathUtils.lerp(w2R.position.x, 3.8 + targetOffset * 1.5, delta * 3.0);
          }

          // Aim gun turrets at player
          const turL = mesh.getObjectByName('boss_turret_l');
          const turR = mesh.getObjectByName('boss_turret_r');
          if (turL && turR) {
            const posL = new THREE.Vector3(); turL.getWorldPosition(posL);
            const posR = new THREE.Vector3(); turR.getWorldPosition(posR);
            const angleL = Math.atan2(playerPos.x - posL.x, playerPos.z - posL.z);
            const angleR = Math.atan2(playerPos.x - posR.x, playerPos.z - posR.z);
            turL.rotation.y = THREE.MathUtils.lerp(turL.rotation.y, angleL, delta * 4.5);
            turR.rotation.y = THREE.MathUtils.lerp(turR.rotation.y, angleR, delta * 4.5);
          }
        }

        // Pulse the boss shield wireframe visual
        if (enemy.shieldMesh) {
          if (enemy.shieldHealth !== undefined && enemy.shieldHealth <= 0) {
            enemy.shieldMesh.visible = false;
          } else {
            enemy.shieldMesh.visible = true;
            const baseGlow = healthRatio < 0.25 ? 0.45 : 0.18;
            const speedFactor = healthRatio < 0.25 ? 13 : healthRatio < 0.65 ? 8 : 4.5;
            const glow = baseGlow + Math.abs(Math.sin(this.clock.getElapsedTime() * speedFactor)) * 0.28;
            (enemy.shieldMesh.material as THREE.MeshBasicMaterial).opacity = glow;
          }
        }
      }

      // 2. Check collisions with player lasers
      let enemyDestroyed = false;

      for (let j = this.lasers.length - 1; j >= 0; j--) {
        const laser = this.lasers[j];
        if (!laser.isPlayer) continue;

        const dist = enemyPos.distanceTo(laser.mesh.position);
        const colRadius = enemy.type === 'boss' ? 5.5 : 1.6;

        if (dist < colRadius + 0.8) {
          // Remove laser
          this.scene.remove(laser.mesh);
          this.lasers.splice(j, 1);

          // Update last hit time for shield recharge
          enemy.lastHitTime = this.clock.getElapsedTime();

          // Damage calculation (shield first)
          if (enemy.shieldHealth !== undefined && enemy.shieldHealth > 0) {
            enemy.shieldHealth -= laser.damage;
            
            // Shield hit spark explosion
            const shieldColor = enemy.bossType === 2 ? 0xffbb00 : enemy.bossType === 1 ? 0xff00bb : 0x00ffff;
            this.triggerExplosion(laser.mesh.position, 'small', shieldColor);

            if (enemy.shieldHealth <= 0) {
              enemy.shieldHealth = 0;
              if (enemy.shieldMesh) {
                enemy.shieldMesh.visible = false;
              }
              const bName = enemy.name || "DREADNOUGHT";
              this.sendCopilotTransmission(`[TACTICAL REPORT] "${bName}" energy shield has collapsed! Focus all fire on their exposed hull!`, 'copilot');
            }
          } else {
            // Shield is down, directly damage hull
            enemy.health -= laser.damage;
          }

          // Flash enemy white
          mesh.traverse((child) => {
            if (child instanceof THREE.Mesh && child.material) {
              const originalColor = child.material.color.getHex();
              child.material.color.setHex(0xffffff);
              setTimeout(() => {
                if (child.material) {
                  child.material.color.setHex(originalColor);
                }
              }, 60);
            }
          });

          if (enemy.health <= 0) {
            let pts = 100;
            let explColor = 0xff00ff;
            if (enemy.type === 'fast') { pts = 150; explColor = 0xff8800; }
            if (enemy.type === 'heavy') { pts = 250; explColor = 0xaa00ff; }

            if (enemy.type === 'boss') {
              this.handleBossDeath(enemy, laser.mesh.position);
              enemyDestroyed = true;
              break;
            } else {
              // Normal enemy hit & death
              this.triggerExplosion(enemyPos, 'normal', explColor);
              this.awardScore(pts, enemy.type.toUpperCase());
              this.spawnPowerUp(enemyPos);
              
              this.scene.remove(mesh);
              this.enemies.splice(i, 1);
              enemyDestroyed = true;
              break;
            }
          }
        }
      }

      if (enemyDestroyed) continue;

      // 3. Check enemy body crashing into player ship
      const distToPlayer = enemyPos.distanceTo(playerPos);
      const playerColRadius = enemy.type === 'boss' ? 4.5 : 1.8;
      if (this.gameState === GameState.PLAYING && distToPlayer < playerColRadius + pRadius) {
        this.triggerExplosion(enemyPos, enemy.type === 'boss' ? 'boss' : 'normal', 0xff0055);
        this.scene.remove(mesh);
        this.enemies.splice(i, 1);

        let ramDamage = 25;
        if (enemy.type === 'boss') ramDamage = 100;
        else if (enemy.type === 'heavy') ramDamage = 45;
        else if (enemy.isElite) ramDamage = 35;

        this.handlePlayerHit(ramDamage);
        continue;
      }

      // 4. Enemy laser shooting player
      for (let j = this.lasers.length - 1; j >= 0; j--) {
        const laser = this.lasers[j];
        if (laser.isPlayer) continue;

        const distToLaser = playerPos.distanceTo(laser.mesh.position);
        if (this.gameState === GameState.PLAYING && distToLaser < pRadius + 0.6) {
          // Laser hits player
          this.scene.remove(laser.mesh);
          this.lasers.splice(j, 1);

          const laserDmg = laser.damage !== undefined ? laser.damage : 25;
          this.handlePlayerHit(laserDmg);
          break;
        }
      }

      // Past player boundary
      if (enemyPos.z > 22) {
        this.scene.remove(mesh);
        this.enemies.splice(i, 1);
        
        // If boss gets past, player loses some shields
        if (enemy.type === 'boss') {
          this.shields = Math.max(0, this.shields - 50);
          this.sendCopilotTransmission(`Strategic failure: Dreadnought breached sector boundaries! Defense shield offline by 50%!`, 'copilot');
          this.triggerHUDUpdate();
        }
      }
    }
  }

  private updatePowerUps(delta: number, speedMultiplier: number) {
    const playerPos = new THREE.Vector3();
    this.playerGroup.getWorldPosition(playerPos);
    const pRadius = 2.0;

    for (let i = this.powerUps.length - 1; i >= 0; i--) {
      const pu = this.powerUps[i];
      const mesh = pu.mesh;

      // Drift down & spin
      mesh.position.z += pu.speed * speedMultiplier * delta;
      mesh.rotation.y += 2.5 * delta;
      mesh.rotation.x += 1.2 * delta;

      // Check collision with player
      const dist = mesh.position.distanceTo(playerPos);

      // Magnetic pull toward player if bubble cockpit is equipped!
      if (this.cockpitStyle === 'bubble' && dist < 20) {
        const pullDir = new THREE.Vector3().subVectors(playerPos, mesh.position).normalize();
        const pullForce = (20 - dist) * 1.2; // stronger as it gets closer
        mesh.position.addScaledVector(pullDir, pullForce * delta);
      }

      if (dist < pRadius + 1.0) {
        // Play SFX
        gameAudio.playPowerup();

        // Apply Power-up logic
        this.applyPowerUp(pu.type);

        // Remove from scene
        this.scene.remove(mesh);
        this.powerUps.splice(i, 1);
        continue;
      }

      // Past bottom
      if (mesh.position.z > 22) {
        this.scene.remove(mesh);
        this.powerUps.splice(i, 1);
      }
    }
  }

  private applyPowerUp(type: PowerUpType) {
    const duration = 10000; // 10 seconds of action!
    this.activePowerUps[type] = duration;

    let text = "";
    if (type === PowerUpType.SHIELD_REGEN) {
      this.shields = Math.min(this.maxShields, this.shields + 40);
      text = "Shield repair nanites injected. Regenerated +40% capacitor capacity!";
    } else if (type === PowerUpType.TRIPLE_SHOT) {
      this.weaponLevel = Math.max(3, this.weaponLevel);
      text = "Weapon level calibrated. Triple Spread lasers loaded!";
    } else if (type === PowerUpType.SLOW_MO) {
      text = "Tachyon matrix operational. Saccadic dilation slows time-dilation!";
    } else if (type === PowerUpType.WEAPON_BOOST) {
      this.weaponLevel = Math.max(2, this.weaponLevel + 1);
      text = "Rapid charger online! Laser reload speeds accelerated!";
    } else if (type === PowerUpType.SCORE_MULTIPLIER) {
      text = "Multiplier link active. Score collection efficiency doubled!";
    }

    this.sendCopilotTransmission(`Comms: Power-up salvaged! ${text}`, 'copilot');
    this.triggerHUDUpdate();
  }

  private updateParticles(delta: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const part = this.particles[i];
      part.lifespan += delta;

      const posAttr = part.mesh.geometry.attributes.position;
      const vels = part.velocities;

      for (let j = 0; j < posAttr.count; j++) {
        let x = posAttr.getX(j);
        let y = posAttr.getY(j);
        let z = posAttr.getZ(j);

        // Apply velocities with simple drag resistance
        x += vels[j * 3] * delta;
        y += vels[j * 3 + 1] * delta;
        z += vels[j * 3 + 2] * delta;

        // Apply slight drag
        vels[j * 3] *= 0.96;
        vels[j * 3 + 1] *= 0.96;
        vels[j * 3 + 2] *= 0.96;

        posAttr.setXYZ(j, x, y, z);
      }
      posAttr.needsUpdate = true;

      // Fade out size/material opacity
      const mat = part.mesh.material as THREE.PointsMaterial;
      mat.opacity = 1.0 - (part.lifespan / part.maxLifespan);

      if (part.lifespan >= part.maxLifespan) {
        this.scene.remove(part.mesh);
        this.particles.splice(i, 1);
      }
    }
  }

  // --- ANIMATION RECURSIVE LOOP ---

  private animate = () => {
    this.animationFrameId = requestAnimationFrame(this.animate);
    const delta = Math.min(0.05, this.clock.getDelta()); // clamp delta to avoid extreme jumps during lag spikes
    this.update(delta);
  };

  public setPlayerShipColor(hex: number) {
    if (this.neonMaterials.player) {
      (this.neonMaterials.player as THREE.MeshStandardMaterial).color.setHex(hex);
      (this.neonMaterials.player as THREE.MeshStandardMaterial).emissive.setHex(hex);
    }
  }

  private createDroneMesh() {
    if (this.droneMesh) {
      this.scene.remove(this.droneMesh);
    }

    const droneGroup = new THREE.Group();

    // Small spherical/octahedral core with cyan emissive glow
    const coreGeom = new THREE.OctahedronGeometry(0.35, 1);
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x00ffff,
      emissive: 0x008888,
      emissiveIntensity: 1.8,
      roughness: 0.1,
      metalness: 0.9
    });
    const core = new THREE.Mesh(coreGeom, coreMat);
    droneGroup.add(core);

    // Side deflector fins
    const finGeom = new THREE.BoxGeometry(0.7, 0.08, 0.15);
    const finMat = new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.8 });
    const fin = new THREE.Mesh(finGeom, finMat);
    fin.position.y = -0.05;
    droneGroup.add(fin);

    // Miniature thruster nozzle
    const nozzleGeom = new THREE.ConeGeometry(0.12, 0.25, 8);
    const nozzleMat = new THREE.MeshBasicMaterial({ color: 0x00ffff });
    const nozzle = new THREE.Mesh(nozzleGeom, nozzleMat);
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.z = 0.2;
    droneGroup.add(nozzle);

    this.droneMesh = droneGroup;
    this.scene.add(this.droneMesh);
  }

  private lastDroneFireTime = 0;

  private fireDroneLaser() {
    if (!this.droneMesh) return;
    
    const laserGeom = new THREE.CylinderGeometry(0.06, 0.06, 1.2, 8);
    const laserMat = new THREE.MeshBasicMaterial({ color: 0x00ffaa }); // Green laser for distinct drone blasters
    const laserMesh = new THREE.Mesh(laserGeom, laserMat);
    laserMesh.rotation.x = Math.PI / 2;
    laserMesh.position.copy(this.droneMesh.position);

    const dir = new THREE.Vector3(0, 0, -1);

    this.scene.add(laserMesh);
    this.lasers.push({
      mesh: laserMesh,
      dir,
      isPlayer: true,
      damage: 1
    });

    gameAudio.playLaser();
  }

  private updateDailyMissionProgress(missionId: string, increment: number, isSetMax: boolean = false) {
    const storedMissions = localStorage.getItem('retro_shooter_daily_missions');
    if (storedMissions) {
      try {
        const missions = JSON.parse(storedMissions);
        let updated = false;
        const newMissions = missions.map((m: any) => {
          if (m.id === missionId && !m.claimed) {
            if (isSetMax) {
              const oldVal = m.current || 0;
              m.current = Math.max(m.current || 0, increment);
              if (m.current > oldVal) updated = true;
            } else {
              m.current = Math.min(m.target, (m.current || 0) + increment);
              updated = true;
            }
            if (m.current >= m.target && !m.completed) {
              m.completed = true;
              this.sendCopilotTransmission(`MISSION TARGET FULFILLED: "${m.label.toUpperCase()}"! Claim Scrap in Hangar.`, 'copilot');
            }
          }
          return m;
        });
        if (updated) {
          localStorage.setItem('retro_shooter_daily_missions', JSON.stringify(newMissions));
        }
      } catch (e) {}
    }
  }

  private awardScrap(amount: number) {
    this.scrap += amount;
    localStorage.setItem('retro_shooter_scrap', String(this.scrap));
    this.triggerHUDUpdate();
    this.updateDailyMissionProgress("m4", amount);
    if (this.scrap >= 1000) {
      this.unlockAchievement("ach4");
    }
  }

  private unlockAchievement(achId: string) {
    const storedAchievements = localStorage.getItem('retro_shooter_achievements_v2');
    if (storedAchievements) {
      try {
        const achievements = JSON.parse(storedAchievements);
        let updated = false;
        const newAchievements = achievements.map((ach: any) => {
          if (ach.id === achId && !ach.unlocked) {
            ach.unlocked = true;
            this.sendCopilotTransmission(`PILOT DECORATION UNLOCKED: [${ach.badge}] ${ach.label.toUpperCase()}`, 'copilot');
            updated = true;
          }
          return ach;
        });
        if (updated) {
          localStorage.setItem('retro_shooter_achievements_v2', JSON.stringify(newAchievements));
        }
      } catch (e) {}
    }
  }

  private handleBossRaidSuccess(raidName: string, timeLeft: number) {
    const rewards = {
      "VOID TITAN": 300,
      "NEBULA REAPER": 500,
      "STELLAR GOLIATH": 800
    };
    const reward = rewards[raidName as keyof typeof rewards] || 300;
    
    this.awardScrap(reward);

    let rank = "S";
    if (timeLeft < 20) rank = "C";
    else if (timeLeft < 40) rank = "B";
    else if (timeLeft < 60) rank = "A";

    this.sendCopilotTransmission(`[RAID CLEAR] ${raidName} SLAYED! Grade: RANK ${rank}. +${reward} Scrap Credits saved to Hangar vault!`, 'copilot');

    if (raidName === "VOID TITAN") {
      this.unlockAchievement("ach1");
    }
    if (raidName === "STELLAR GOLIATH") {
      this.unlockAchievement("ach6");
    }

    this.updateDailyMissionProgress("m3", 1);
  }

  private triggerEMP() {
    if (!this.empUnlocked) {
      this.sendCopilotTransmission("COCKPIT LOG: EMP tactical core is locked. Upgrade your Tech Tree in the Hangar first!", "copilot");
      return;
    }
    if (this.gameState !== GameState.PLAYING || this.bossIntroActive || this.bossDefeatCinematicActive) {
      return;
    }
    if (this.empCooldown > 0) {
      this.sendCopilotTransmission(`TACTICAL WARNING: EMP charging! Cooldown: ${Math.ceil(this.empCooldown / 1000)}s.`, "copilot");
      return;
    }

    this.empCooldown = this.maxEmpCooldown;
    gameAudio.playEMP();
    this.triggerHUDUpdate();
    this.updateDailyMissionProgress("m5", 1);

    this.sendCopilotTransmission("TACTICAL ALERT: EMP discharged! Disruptor shockwave expanding across the sector!", "copilot");

    // Create EMP shockwave ring visual
    const geom = new THREE.RingGeometry(0.1, 1, 32);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x00ffff,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide
    });
    const mesh = new THREE.Mesh(geom, mat);
    mesh.position.copy(this.playerGroup.position);
    mesh.position.z -= 0.1;
    this.scene.add(mesh);
    this.empWaves.push({ mesh, scale: 1, maxScale: 30 });

    // 1. Destroy all enemy lasers on screen
    for (let j = this.lasers.length - 1; j >= 0; j--) {
      const laser = this.lasers[j];
      if (!laser.isPlayer) {
        this.triggerExplosion(laser.mesh.position, 'small', 0x00ffcc);
        this.scene.remove(laser.mesh);
        this.lasers.splice(j, 1);
      }
    }

    // 1b. Destroy all asteroid threats on screen
    for (let i = this.asteroids.length - 1; i >= 0; i--) {
      const ast = this.asteroids[i];
      const pos = ast.mesh.position;
      this.triggerExplosion(pos, 'normal', 0x00ffff);
      this.awardScore(50, "ASTEROID (EMP)");
      // spawn scrap or powerup occasionally
      if (Math.random() < 0.2) {
        this.spawnPowerUp(pos);
      }
      this.scene.remove(ast.mesh);
      this.asteroids.splice(i, 1);
    }

    // 2. Clear asteroid threats or damage/disable enemies on screen
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const enemy = this.enemies[i];
      const emesh = enemy.mesh;
      const pos = emesh.position;

      // Heavy damage
      const damageAmount = enemy.type === 'boss' ? 15 : 10;
      enemy.lastHitTime = this.clock.getElapsedTime();

      if (enemy.shieldHealth !== undefined && enemy.shieldHealth > 0) {
        // EMP is extremely effective against energy shields - deals 2.5x damage!
        const shieldDmg = damageAmount * 2.5;
        enemy.shieldHealth -= shieldDmg;
        
        // Shield hit spark explosion
        const shieldColor = enemy.bossType === 2 ? 0xffbb00 : enemy.bossType === 1 ? 0xff00bb : 0x00ffff;
        this.triggerExplosion(pos, 'small', shieldColor);

        if (enemy.shieldHealth <= 0) {
          enemy.shieldHealth = 0;
          if (enemy.shieldMesh) {
            enemy.shieldMesh.visible = false;
          }
          const bName = enemy.name || "DREADNOUGHT";
          this.sendCopilotTransmission(`[TACTICAL REPORT] "${bName}" energy shield collapsed from EMP overload!`, 'copilot');
        }
      } else {
        enemy.health -= damageAmount;
      }

      // Flash enemy white-cyan
      emesh.traverse((child) => {
        if (child instanceof THREE.Mesh && child.material) {
          const originalColor = child.material.color.getHex();
          child.material.color.setHex(0x00ffff);
          setTimeout(() => {
            if (child.material) {
              child.material.color.setHex(originalColor);
            }
          }, 150);
        }
      });

      if (enemy.type === 'boss') {
        this.triggerHUDUpdate();
      }

      if (enemy.health <= 0) {
        if (enemy.type === 'boss') {
          this.handleBossDeath(enemy, pos);
        } else {
          let pts = 100;
          let explColor = 0xff00ff;
          if (enemy.type === 'fast') { pts = 150; explColor = 0xff8800; }
          if (enemy.type === 'heavy') { pts = 250; explColor = 0xaa00ff; }

          this.triggerExplosion(pos, 'normal', explColor);
          this.awardScore(pts, enemy.type.toUpperCase());
          this.spawnPowerUp(pos);

          this.scene.remove(emesh);
          this.enemies.splice(i, 1);
        }
      }
    }
  }

  private fireHomingRocket() {
    if (this.gameState !== GameState.PLAYING || this.bossIntroActive || this.bossDefeatCinematicActive) {
      return;
    }

    const pos = new THREE.Vector3();
    this.playerGroup.getWorldPosition(pos);
    
    // Left or right wingtip launcher alternating
    const side = Math.sin(this.clock.getElapsedTime() * 10) > 0 ? -2.0 : 2.0;
    
    // Rocket mesh is a cylinder with a cone tip
    const rocketGroup = new THREE.Group();
    
    const cylinderGeom = new THREE.CylinderGeometry(0.12, 0.12, 0.8, 5);
    cylinderGeom.rotateX(Math.PI / 2);
    const cylinderMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8, roughness: 0.2 });
    const cylinder = new THREE.Mesh(cylinderGeom, cylinderMat);
    rocketGroup.add(cylinder);
    
    const coneGeom = new THREE.ConeGeometry(0.12, 0.35, 5);
    coneGeom.rotateX(Math.PI / 2);
    const coneMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const cone = new THREE.Mesh(coneGeom, coneMat);
    cone.position.z = -0.55;
    rocketGroup.add(cone);
    
    rocketGroup.position.set(pos.x + side, pos.y, pos.z - 1.0);
    this.scene.add(rocketGroup);
    
    this.playerRockets.push({
      mesh: rocketGroup as any,
      target: null,
      speed: 38,
      damage: 6, // heavy damage!
      lifespan: 0
    });
    
    gameAudio.playLaser();
  }

  private updatePlayerRockets(delta: number) {
    for (let i = this.playerRockets.length - 1; i >= 0; i--) {
      const rocket = this.playerRockets[i];
      rocket.lifespan += delta;
      
      if (rocket.lifespan > 3.0) { // explode after 3 seconds
        this.scene.remove(rocket.mesh);
        rocket.mesh.traverse(child => {
          if (child instanceof THREE.Mesh) {
            child.geometry.dispose();
            if (Array.isArray(child.material)) {
              child.material.forEach(m => m.dispose());
            } else {
              child.material.dispose();
            }
          }
        });
        this.playerRockets.splice(i, 1);
        continue;
      }
      
      // Find target if none or if target is dead
      let target = rocket.target;
      const isTargetValid = target && (
        (this.enemies.includes(target) && target.health > 0 && !target.isDying) ||
        (this.asteroids.includes(target) && target.health > 0)
      );
      
      if (!isTargetValid) {
        // Find nearest enemy or asteroid
        let nearest: any = null;
        let minDist = 9999;
        
        this.enemies.forEach(enemy => {
          if (enemy.health > 0 && !enemy.isDying) {
            const dist = rocket.mesh.position.distanceTo(enemy.mesh.position);
            if (dist < minDist) {
              minDist = dist;
              nearest = enemy;
            }
          }
        });
        
        this.asteroids.forEach(ast => {
          if (ast.health > 0) {
            const dist = rocket.mesh.position.distanceTo(ast.mesh.position);
            if (dist < minDist) {
              minDist = dist;
              nearest = ast;
            }
          }
        });
        
        rocket.target = nearest;
        target = nearest;
      }
      
      if (target) {
        // Homing steer towards target
        const targetPos = target.mesh.position.clone();
        const dir = new THREE.Vector3().subVectors(targetPos, rocket.mesh.position).normalize();
        
        rocket.mesh.position.addScaledVector(dir, rocket.speed * delta);
        rocket.mesh.lookAt(targetPos);
        
        // Collision check
        const dist = rocket.mesh.position.distanceTo(targetPos);
        const colRadius = target.type === 'boss' ? 5.5 : (target.radius !== undefined ? target.radius : 1.2);
        if (dist < colRadius + 0.6) {
          target.lastHitTime = this.clock.getElapsedTime();

          if (target.type === 'boss') {
            if (target.shieldHealth !== undefined && target.shieldHealth > 0) {
              target.shieldHealth = Math.max(0, target.shieldHealth - rocket.damage);
            } else {
              target.health = Math.max(0, target.health - rocket.damage);
            }
            this.triggerHUDUpdate();
            this.triggerExplosion(rocket.mesh.position, 'normal', 0xff3300);

            if (target.health <= 0) {
              this.handleBossDeath(target, rocket.mesh.position);
            }
          } else if (this.enemies.includes(target)) {
            target.health -= rocket.damage;
            this.triggerExplosion(rocket.mesh.position, 'normal', 0xff3300);
            if (target.health <= 0) {
              this.awardScore(250, `${target.type.toUpperCase()} Rocket Slayed`);
              this.triggerExplosion(target.mesh.position, 'normal', 0xffcc00);
              this.scene.remove(target.mesh);
              const idx = this.enemies.indexOf(target);
              if (idx !== -1) this.enemies.splice(idx, 1);
            }
          } else {
            target.health -= rocket.damage;
            this.triggerExplosion(rocket.mesh.position, 'normal', 0xff3300);
            if (target.health <= 0) {
              this.awardScore(100, 'Asteroid Rockets Crushed');
              this.triggerExplosion(target.mesh.position, 'asteroid', 0xffaa00);
              this.scene.remove(target.mesh);
              const idx = this.asteroids.indexOf(target);
              if (idx !== -1) this.asteroids.splice(idx, 1);
            }
          }
          
          // Remove rocket
          this.scene.remove(rocket.mesh);
          rocket.mesh.traverse(child => {
            if (child instanceof THREE.Mesh) {
              child.geometry.dispose();
              if (Array.isArray(child.material)) {
                child.material.forEach(m => m.dispose());
              } else {
                child.material.dispose();
              }
            }
          });
          this.playerRockets.splice(i, 1);
          continue;
        }
      } else {
        // Fly straight if no target
        rocket.mesh.position.z -= rocket.speed * delta;
      }
    }
  }

  private triggerPlasmaPulse() {
    if (this.gameState !== GameState.PLAYING || this.bossIntroActive || this.bossDefeatCinematicActive) {
      return;
    }

    const geom = new THREE.RingGeometry(0.1, 1, 24);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xff00ff,
      transparent: true,
      opacity: 0.8,
      side: THREE.DoubleSide
    });
    const mesh = new THREE.Mesh(geom, mat);
    
    const pos = new THREE.Vector3();
    this.playerGroup.getWorldPosition(pos);
    mesh.position.copy(pos);
    mesh.position.z -= 0.1;
    this.scene.add(mesh);
    this.plasmaWaves.push({ mesh, scale: 1, maxScale: 15 });
  }

  // --- CLEAN UP DISPOSALS ---

  public destroy() {
    window.removeEventListener('resize', this.handleResize);
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
    }
    
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
    }

    this.clearAllActiveEntities();
    this.scene.remove(this.playerGroup);
    this.scene.remove(this.starsPoints);

    // Dispose geometries & materials
    this.starGeometry.dispose();
    Object.values(this.neonMaterials).forEach(mat => mat.dispose());

    gameAudio.stopMusic();

    this.renderer.dispose();
  }
}
