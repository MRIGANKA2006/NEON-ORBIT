import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RotateCw, Move3d, Compass, ZoomIn, ZoomOut, Eye, EyeOff, Activity } from 'lucide-react';

interface CustomizationOptions {
  primaryColor: string;
  engineGlow: string;
  wingsStyle: string;
  weaponPods: string;
  cockpitStyle: string;
}

interface ShipPreviewProps {
  customization?: CustomizationOptions;
  techTree?: {
    weaponLevel: number;
    shieldLevel: number;
    engineLevel: number;
    empUnlocked: boolean;
    droneUnlocked: boolean;
  };
  showRotateControls?: boolean;
  className?: string;
  key?: string;
}

export default function ShipPreview({ 
  customization, 
  techTree,
  showRotateControls = true,
  className = "" 
}: ShipPreviewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const shipGroupRef = useRef<THREE.Group | null>(null);

  // View modes
  const [webglSupported, setWebglSupported] = useState<boolean>(true);
  const [mode3D, setMode3D] = useState<boolean>(true);
  
  // Local active rotation angles
  const rotationRef = useRef({ x: 0.15, y: -0.4 });
  const isDragging = useRef(false);
  const previousMousePosition = useRef({ x: 0, y: 0 });
  const isOrbitEnabledRef = useRef(true);
  const idleTimerRef = useRef<number>(2.0); // start above the threshold so it rotates on load

  // Zoom management
  const targetZoomRef = useRef<number>(1.0);
  const currentZoomRef = useRef<number>(1.0);
  const [zoomLevelState, setZoomLevelState] = useState<number>(100); // UI display value

  // Holographic Slots & Scanning State
  const [showSlots, setShowSlots] = useState<boolean>(true);
  const [highlightedPart, setHighlightedPart] = useState<string | null>(null);
  const [autoOrbitState, setAutoOrbitState] = useState<boolean>(true);

  // Active customization values (either from props or loaded from localStorage)
  const [activeCustom, setActiveCustom] = useState<CustomizationOptions>({
    primaryColor: '#00e1ff',
    engineGlow: 'cyan',
    wingsStyle: 'swept',
    weaponPods: 'none',
    cockpitStyle: 'faceted'
  });

  const prevCustomRef = useRef<CustomizationOptions | null>(null);
  const prevTechRef = useRef<any>(null);

  const [activeTech, setActiveTech] = useState({
    weaponLevel: 1,
    shieldLevel: 1,
    engineLevel: 1,
    empUnlocked: false,
    droneUnlocked: false
  });

  // Load customizations and tech tree upgrades when props or storage change
  useEffect(() => {
    const loadFromStorage = () => {
      // 1. Customization
      let nextCustom = activeCustom;
      if (customization) {
        nextCustom = customization;
        setActiveCustom(customization);
      } else {
        const savedCustom = localStorage.getItem('retro_shooter_customization');
        if (savedCustom) {
          try {
            const parsed = JSON.parse(savedCustom);
            nextCustom = {
              primaryColor: parsed.primaryColor || '#00e1ff',
              engineGlow: parsed.engineGlow || 'cyan',
              wingsStyle: parsed.wingsStyle || 'swept',
              weaponPods: parsed.weaponPods || 'none',
              cockpitStyle: parsed.cockpitStyle || 'faceted'
            };
            setActiveCustom(nextCustom);
          } catch (e) {
            console.error("Error parsing saved customizations in preview", e);
          }
        }
      }

      // 2. Tech Tree Upgrades
      let nextTech = activeTech;
      if (techTree) {
        nextTech = techTree;
        setActiveTech(techTree);
      } else {
        const savedTech = localStorage.getItem('retro_shooter_tech_tree');
        if (savedTech) {
          try {
            const parsed = JSON.parse(savedTech);
            nextTech = {
              weaponLevel: parsed.weaponLevel || 1,
              shieldLevel: parsed.shieldLevel || 1,
              engineLevel: parsed.engineLevel || 1,
              empUnlocked: !!parsed.empUnlocked,
              droneUnlocked: !!parsed.droneUnlocked
            };
            setActiveTech(nextTech);
          } catch (e) {
            console.error("Error parsing saved tech tree in preview", e);
          }
        }
      }

      // 3. Highlight Changes
      let detected: string | null = null;
      if (prevCustomRef.current) {
        if (prevCustomRef.current.primaryColor !== nextCustom.primaryColor) detected = 'alloy';
        else if (prevCustomRef.current.engineGlow !== nextCustom.engineGlow) detected = 'engineGlow';
        else if (prevCustomRef.current.wingsStyle !== nextCustom.wingsStyle) detected = 'wings';
        else if (prevCustomRef.current.weaponPods !== nextCustom.weaponPods) detected = 'pods';
        else if (prevCustomRef.current.cockpitStyle !== nextCustom.cockpitStyle) detected = 'cockpit';
      }

      if (prevTechRef.current) {
        if (prevTechRef.current.weaponLevel < nextTech.weaponLevel) detected = 'weapon';
        else if (prevTechRef.current.shieldLevel < nextTech.shieldLevel) detected = 'shield';
        else if (prevTechRef.current.engineLevel < nextTech.engineLevel) detected = 'engine';
        else if (!prevTechRef.current.empUnlocked && nextTech.empUnlocked) detected = 'emp';
        else if (!prevTechRef.current.droneUnlocked && nextTech.droneUnlocked) detected = 'drone';
      }

      // Store current as previous for next comparison
      prevCustomRef.current = nextCustom;
      prevTechRef.current = nextTech;

      if (detected) {
        setHighlightedPart(detected);
        const timer = setTimeout(() => {
          setHighlightedPart(null);
        }, 1500);
        return () => clearTimeout(timer);
      }
    };

    loadFromStorage();

    window.addEventListener('rebuild-player-ship', loadFromStorage);
    return () => {
      window.removeEventListener('rebuild-player-ship', loadFromStorage);
    };
  }, [customization, techTree]);

  // Handle building the ship group with loaded customizations and tech upgrades
  const rebuildShip = (scene: THREE.Scene, custom: CustomizationOptions, tech: typeof activeTech) => {
    // Clear existing ship group
    if (shipGroupRef.current) {
      scene.remove(shipGroupRef.current);
      
      // Dispose geometries & materials to prevent memory leaks
      shipGroupRef.current.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.geometry.dispose();
          if (Array.isArray(child.material)) {
            child.material.forEach(mat => mat.dispose());
          } else {
            child.material.dispose();
          }
        }
      });
    }

    const shipGroup = new THREE.Group();
    shipGroupRef.current = shipGroup;

    // Resolve color codes
    let primaryColorHex = 0x00e1ff;
    if (custom.primaryColor) {
      primaryColorHex = parseInt(custom.primaryColor.replace('#', '0x'));
    }

    let engineGlowColorHex = 0x00ffff;
    let engineGlowColorAltHex = 0xcc00ff;

    const glowMap: { [key: string]: { main: number, alt: number } } = {
      cyan: { main: 0x00ffff, alt: 0xcc00ff },
      orange: { main: 0xff5500, alt: 0xffaa00 },
      magenta: { main: 0xff00ff, alt: 0xff0088 },
      green: { main: 0x00ff88, alt: 0x10b981 },
      purple: { main: 0xaa00ff, alt: 0x6d28d9 }
    };

    const colors = glowMap[custom.engineGlow] || glowMap.cyan;
    engineGlowColorHex = colors.main;
    engineGlowColorAltHex = colors.alt;

    const wingsStyle = custom.wingsStyle || 'swept';
    const weaponPods = custom.weaponPods || 'none';
    const cockpitStyle = custom.cockpitStyle || 'faceted';

    // Build materials
    const playerHullMaterial = new THREE.MeshStandardMaterial({
      color: primaryColorHex,
      roughness: 0.15,
      metalness: 0.85
    });

    const hullDarkSecondary = new THREE.MeshStandardMaterial({
      color: 0x15181c,
      roughness: 0.4,
      metalness: 0.8
    });

    const engineNozzleMetal = new THREE.MeshStandardMaterial({
      color: 0x2d2a28,
      roughness: 0.5,
      metalness: 0.9
    });

    const neonMagenta = new THREE.MeshStandardMaterial({
      color: engineGlowColorAltHex,
      emissive: engineGlowColorAltHex,
      emissiveIntensity: 2.2,
      roughness: 0.1,
      metalness: 0.1
    });

    const neonCyan = new THREE.MeshStandardMaterial({
      color: engineGlowColorHex,
      emissive: engineGlowColorHex,
      emissiveIntensity: 2.2,
      roughness: 0.1,
      metalness: 0.1
    });

    const orangeVentGlow = new THREE.MeshStandardMaterial({
      color: engineGlowColorHex,
      emissive: engineGlowColorHex,
      emissiveIntensity: 2.5,
      roughness: 0.2,
      metalness: 0.1
    });

    const cockpitGlass = new THREE.MeshStandardMaterial({
      color: 0x0c2542,
      emissive: 0x000d2b,
      transparent: true,
      opacity: 0.7,
      roughness: 0.05,
      metalness: 0.95
    });

    const thrusterBlue = new THREE.MeshBasicMaterial({
      color: engineGlowColorHex,
      transparent: true,
      opacity: 0.8
    });

    const thrusterPurple = new THREE.MeshBasicMaterial({
      color: engineGlowColorAltHex,
      transparent: true,
      opacity: 0.8
    });

    const thrusterOrange = new THREE.MeshBasicMaterial({
      color: 0xff6a00,
      transparent: true,
      opacity: 0.8
    });

    const gunmetalMaterial = new THREE.MeshStandardMaterial({
      color: 0x1f2326,
      roughness: 0.45,
      metalness: 0.85
    });

    const goldMaterial = new THREE.MeshStandardMaterial({
      color: 0xffaa00,
      roughness: 0.15,
      metalness: 0.95
    });

    const pilotSeatMat = new THREE.MeshStandardMaterial({
      color: 0x101010,
      roughness: 0.8,
      metalness: 0.1
    });

    const navigationRed = new THREE.MeshStandardMaterial({
      color: 0xff002b,
      emissive: 0xff0000,
      emissiveIntensity: 2.5
    });

    const navigationGreen = new THREE.MeshStandardMaterial({
      color: 0x2bff00,
      emissive: 0x00ff00,
      emissiveIntensity: 2.5
    });

    // 1. Cockpit Interior
    const cockpitSeatBack = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.35, 0.1), pilotSeatMat);
    cockpitSeatBack.position.set(0, 0.22, 0.0);
    shipGroup.add(cockpitSeatBack);

    const cockpitSeatBase = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.08, 0.2), pilotSeatMat);
    cockpitSeatBase.position.set(0, 0.06, -0.06);
    shipGroup.add(cockpitSeatBase);

    const cockpitConsole = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.1), neonCyan);
    cockpitConsole.position.set(0, 0.16, -0.32);
    cockpitConsole.rotation.x = -0.3;
    shipGroup.add(cockpitConsole);

    // 2. Central Fuselage
    const cabinGeom = new THREE.BoxGeometry(0.85, 0.55, 2.4);
    const cabin = new THREE.Mesh(cabinGeom, playerHullMaterial);
    cabin.position.set(0, 0, 0.3);
    shipGroup.add(cabin);

    const noseGeom = new THREE.ConeGeometry(0.42, 1.8, 6);
    noseGeom.rotateX(-Math.PI / 2);
    const nose = new THREE.Mesh(noseGeom, playerHullMaterial);
    nose.position.set(0, -0.02, -1.2);
    shipGroup.add(nose);

    // Dorsal spine
    const spineGeom = new THREE.BoxGeometry(0.18, 0.25, 1.6);
    const spine = new THREE.Mesh(spineGeom, hullDarkSecondary);
    spine.position.set(0, 0.35, 0.5);
    shipGroup.add(spine);

    // Engine Intakes
    const leftIntakeOuter = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.35, 0.8), hullDarkSecondary);
    leftIntakeOuter.position.set(-0.52, 0.05, -0.5);
    leftIntakeOuter.rotation.y = -0.15;
    shipGroup.add(leftIntakeOuter);

    const leftIntakeGlow = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.28, 0.6), orangeVentGlow);
    leftIntakeGlow.position.set(-0.64, 0.05, -0.52);
    leftIntakeGlow.rotation.y = -0.15;
    shipGroup.add(leftIntakeGlow);

    const rightIntakeOuter = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.35, 0.8), hullDarkSecondary);
    rightIntakeOuter.position.set(0.52, 0.05, -0.5);
    rightIntakeOuter.rotation.y = 0.15;
    shipGroup.add(rightIntakeOuter);

    const rightIntakeGlow = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.28, 0.6), orangeVentGlow);
    rightIntakeGlow.position.set(0.64, 0.05, -0.52);
    rightIntakeGlow.rotation.y = 0.15;
    shipGroup.add(rightIntakeGlow);

    // 3. Cockpit Canopy
    if (cockpitStyle === 'bubble') {
      const canopyGlassGeom = new THREE.SphereGeometry(0.32, 16, 16);
      const canopyGlass = new THREE.Mesh(canopyGlassGeom, cockpitGlass);
      canopyGlass.scale.set(1.0, 1.2, 2.2);
      canopyGlass.position.set(0, 0.32, -0.15);
      shipGroup.add(canopyGlass);

      const canopyRingGeom = new THREE.TorusGeometry(0.33, 0.03, 8, 16);
      const canopyRing = new THREE.Mesh(canopyRingGeom, neonMagenta);
      canopyRing.scale.set(1.0, 1.2, 1.5);
      canopyRing.position.set(0, 0.32, -0.15);
      shipGroup.add(canopyRing);
    } else if (cockpitStyle === 'tactical') {
      const canopyGlassGeom = new THREE.BoxGeometry(0.35, 0.28, 1.1);
      const canopyGlass = new THREE.Mesh(canopyGlassGeom, hullDarkSecondary);
      canopyGlass.position.set(0, 0.32, -0.15);
      shipGroup.add(canopyGlass);

      const visorGeom = new THREE.BoxGeometry(0.36, 0.06, 0.1);
      const visor = new THREE.Mesh(visorGeom, neonCyan);
      visor.position.set(0, 0.32, -0.65);
      shipGroup.add(visor);
    } else if (cockpitStyle === 'armored') {
      const canopyGlassGeom = new THREE.ConeGeometry(0.32, 1.2, 4);
      canopyGlassGeom.rotateX(-Math.PI / 2);
      const canopyGlass = new THREE.Mesh(canopyGlassGeom, playerHullMaterial);
      canopyGlass.position.set(0, 0.32, -0.15);
      canopyGlass.scale.set(1.0, 0.55, 1.0);
      shipGroup.add(canopyGlass);
    } else { // 'faceted'
      const canopyGlassGeom = new THREE.SphereGeometry(0.32, 8, 6);
      const canopyGlass = new THREE.Mesh(canopyGlassGeom, cockpitGlass);
      canopyGlass.scale.set(1.0, 1.0, 2.2);
      canopyGlass.position.set(0, 0.32, -0.15);
      shipGroup.add(canopyGlass);

      const canopyRingGeom = new THREE.TorusGeometry(0.33, 0.03, 8, 12);
      const canopyRing = new THREE.Mesh(canopyRingGeom, neonMagenta);
      canopyRing.scale.set(1.0, 1.0, 1.5);
      canopyRing.position.set(0, 0.32, -0.15);
      shipGroup.add(canopyRing);
    }

    // Nose accent
    const noseStripGeom = new THREE.BoxGeometry(0.08, 0.04, 1.0);
    const noseStrip = new THREE.Mesh(noseStripGeom, neonMagenta);
    noseStrip.position.set(0, 0.15, -1.1);
    shipGroup.add(noseStrip);

    // 4. Wings Style
    if (wingsStyle === 'straight') {
      const leftWingGeom = new THREE.BoxGeometry(2.3, 0.07, 1.0);
      const leftWing = new THREE.Mesh(leftWingGeom, playerHullMaterial);
      leftWing.position.set(-1.45, -0.05, 0.2);
      shipGroup.add(leftWing);

      const rightWingGeom = new THREE.BoxGeometry(2.3, 0.07, 1.0);
      const rightWing = new THREE.Mesh(rightWingGeom, playerHullMaterial);
      rightWing.position.set(1.45, -0.05, 0.2);
      shipGroup.add(rightWing);

      const leftWinglet = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.4, 0.8), hullDarkSecondary);
      leftWinglet.position.set(-2.6, 0.1, 0.2);
      shipGroup.add(leftWinglet);

      const rightWinglet = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.4, 0.8), hullDarkSecondary);
      rightWinglet.position.set(2.6, 0.1, 0.2);
      shipGroup.add(rightWinglet);
    } else if (wingsStyle === 'crystals') {
      const crystalMat = new THREE.MeshStandardMaterial({
        color: engineGlowColorHex,
        emissive: engineGlowColorHex,
        emissiveIntensity: 2.5,
        wireframe: true
      });
      for (let s = 0; s < 2; s++) {
        const offsetZ = s * 0.4;
        const leftSpike = new THREE.Mesh(new THREE.ConeGeometry(0.15, 2.0, 4), crystalMat);
        leftSpike.rotation.z = Math.PI / 2.3;
        leftSpike.position.set(-1.6, -0.05, 0.4 + offsetZ);
        shipGroup.add(leftSpike);

        const rightSpike = new THREE.Mesh(new THREE.ConeGeometry(0.15, 2.0, 4), crystalMat);
        rightSpike.rotation.z = -Math.PI / 2.3;
        rightSpike.position.set(1.6, -0.05, 0.4 + offsetZ);
        shipGroup.add(rightSpike);
      }
    } else if (wingsStyle === 'heavy') {
      const leftWingGeom = new THREE.BoxGeometry(2.1, 0.18, 1.4);
      const leftWing = new THREE.Mesh(leftWingGeom, hullDarkSecondary);
      leftWing.rotation.y = 0.2;
      leftWing.position.set(-1.25, -0.05, 0.5);
      shipGroup.add(leftWing);

      const rightWingGeom = new THREE.BoxGeometry(2.1, 0.18, 1.4);
      const rightWing = new THREE.Mesh(rightWingGeom, hullDarkSecondary);
      rightWing.rotation.y = -0.2;
      rightWing.position.set(1.25, -0.05, 0.5);
      shipGroup.add(rightWing);
    } else { // 'swept'
      const leftWingGeom = new THREE.BoxGeometry(2.2, 0.07, 1.3);
      const leftWing = new THREE.Mesh(leftWingGeom, playerHullMaterial);
      leftWing.rotation.y = 0.35;
      leftWing.position.set(-1.25, -0.05, 0.6);
      shipGroup.add(leftWing);

      const leftWingSlat = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.05, 0.3), hullDarkSecondary);
      leftWingSlat.rotation.y = 0.35;
      leftWingSlat.position.set(-1.3, -0.05, 1.25);
      shipGroup.add(leftWingSlat);

      const rightWingGeom = new THREE.BoxGeometry(2.2, 0.07, 1.3);
      const rightWing = new THREE.Mesh(rightWingGeom, playerHullMaterial);
      rightWing.rotation.y = -0.35;
      rightWing.position.set(1.25, -0.05, 0.6);
      shipGroup.add(rightWing);

      const rightWingSlat = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.05, 0.3), hullDarkSecondary);
      rightWingSlat.rotation.y = -0.35;
      rightWingSlat.position.set(1.3, -0.05, 1.25);
      shipGroup.add(rightWingSlat);

      const leftWingletGeom = new THREE.BoxGeometry(1.1, 0.05, 0.8);
      const leftWinglet = new THREE.Mesh(leftWingletGeom, playerHullMaterial);
      leftWinglet.rotation.y = 0.55;
      leftWinglet.rotation.z = -0.15;
      leftWinglet.position.set(-2.4, 0.05, 1.0);
      shipGroup.add(leftWinglet);

      const rightWingletGeom = new THREE.BoxGeometry(1.1, 0.05, 0.8);
      const rightWinglet = new THREE.Mesh(rightWingletGeom, playerHullMaterial);
      rightWinglet.rotation.y = -0.55;
      rightWinglet.rotation.z = 0.15;
      rightWinglet.position.set(2.4, 0.05, 1.0);
      shipGroup.add(rightWinglet);
    }

    // Neon wing stripes
    const leftNeonStripGeom = new THREE.BoxGeometry(2.0, 0.08, 0.08);
    const leftNeonStrip = new THREE.Mesh(leftNeonStripGeom, neonCyan);
    leftNeonStrip.rotation.y = 0.35;
    leftNeonStrip.position.set(-1.25, -0.01, 0.2);
    shipGroup.add(leftNeonStrip);

    const rightNeonStripGeom = new THREE.BoxGeometry(2.0, 0.08, 0.08);
    const rightNeonStrip = new THREE.Mesh(rightNeonStripGeom, neonCyan);
    rightNeonStrip.rotation.y = -0.35;
    rightNeonStrip.position.set(1.25, -0.01, 0.2);
    shipGroup.add(rightNeonStrip);

    // Tip lights
    const leftTipLightGeom = new THREE.SphereGeometry(0.12, 6, 6);
    const leftTipLight = new THREE.Mesh(leftTipLightGeom, navigationRed);
    leftTipLight.position.set(-2.9, 0.15, 1.2);
    shipGroup.add(leftTipLight);

    const rightTipLightGeom = new THREE.SphereGeometry(0.12, 6, 6);
    const rightTipLight = new THREE.Mesh(rightTipLightGeom, navigationGreen);
    rightTipLight.position.set(2.9, 0.15, 1.2);
    shipGroup.add(rightTipLight);

    // Tail Fins
    const leftFinGeom = new THREE.BoxGeometry(0.07, 1.0, 0.8);
    const leftFin = new THREE.Mesh(leftFinGeom, playerHullMaterial);
    leftFin.rotation.z = 0.22;
    leftFin.rotation.y = 0.15;
    leftFin.position.set(-0.55, 0.5, 1.1);
    shipGroup.add(leftFin);

    const rightFinGeom = new THREE.BoxGeometry(0.07, 1.0, 0.8);
    const rightFin = new THREE.Mesh(rightFinGeom, playerHullMaterial);
    rightFin.rotation.z = -0.22;
    rightFin.rotation.y = -0.15;
    rightFin.position.set(0.55, 0.5, 1.1);
    shipGroup.add(rightFin);

    const leftFinTipGeom = new THREE.BoxGeometry(0.09, 0.15, 0.8);
    const leftFinTip = new THREE.Mesh(leftFinTipGeom, neonMagenta);
    leftFinTip.rotation.z = 0.22;
    leftFinTip.position.set(-0.66, 1.0, 1.25);
    shipGroup.add(leftFinTip);

    const rightFinTipGeom = new THREE.BoxGeometry(0.09, 0.15, 0.8);
    const rightFinTip = new THREE.Mesh(rightFinTipGeom, neonMagenta);
    rightFinTip.rotation.z = -0.22;
    rightFinTip.position.set(0.66, 1.0, 1.25);
    shipGroup.add(rightFinTip);

    // --- DYNAMIC ARMOR PLATING (Based on shieldLevel) ---
    // Level 2-3 adds front shoulder armor plates
    if (tech.shieldLevel >= 2) {
      const leftShoulderPlating = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.75), gunmetalMaterial);
      leftShoulderPlating.position.set(-0.35, 0.15, -0.1);
      leftShoulderPlating.rotation.y = 0.12;
      shipGroup.add(leftShoulderPlating);

      const rightShoulderPlating = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.75), gunmetalMaterial);
      rightShoulderPlating.position.set(0.35, 0.15, -0.1);
      rightShoulderPlating.rotation.y = -0.12;
      shipGroup.add(rightShoulderPlating);

      // Add small neon shield nodes on the armor
      const nodeGeom = new THREE.SphereGeometry(0.04, 6, 6);
      const leftShieldNode = new THREE.Mesh(nodeGeom, neonCyan);
      leftShieldNode.position.set(-0.4, 0.26, -0.1);
      shipGroup.add(leftShieldNode);

      const rightShieldNode = new THREE.Mesh(nodeGeom, neonCyan);
      rightShieldNode.position.set(0.4, 0.26, -0.1);
      shipGroup.add(rightShieldNode);
    }

    // Level 4-5 adds heavy wing reinforced plating & nose armor guard
    if (tech.shieldLevel >= 4) {
      const leftWingPlate = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.05, 0.6), hullDarkSecondary);
      leftWingPlate.position.set(-1.1, 0.02, 0.5);
      leftWingPlate.rotation.y = 0.35;
      shipGroup.add(leftWingPlate);

      const rightWingPlate = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.05, 0.6), hullDarkSecondary);
      rightWingPlate.position.set(1.1, 0.02, 0.5);
      rightWingPlate.rotation.y = -0.35;
      shipGroup.add(rightWingPlate);

      // Nose cowls
      const noseCowl = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.4, 6, 1, true), gunmetalMaterial);
      noseCowl.rotation.x = Math.PI / 2;
      noseCowl.position.set(0, -0.01, -0.7);
      shipGroup.add(noseCowl);

      // Add high-detail gold rivets on armor plating for contrast
      const rivetGeom = new THREE.SphereGeometry(0.02, 4, 4);
      for (let r = 0; r < 3; r++) {
        const rivetL = new THREE.Mesh(rivetGeom, goldMaterial);
        rivetL.position.set(-1.2 + r * 0.2, 0.05, 0.45);
        shipGroup.add(rivetL);

        const rivetR = new THREE.Mesh(rivetGeom, goldMaterial);
        rivetR.position.set(1.2 - r * 0.2, 0.05, 0.45);
        shipGroup.add(rivetR);
      }
    }

    // --- DYNAMIC WEAPONS (Based on weaponLevel) ---
    // Level 1-2: Wing blasters
    if (tech.weaponLevel >= 1) {
      const leftBlasterBase = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.16, 0.5), hullDarkSecondary);
      leftBlasterBase.position.set(-1.25, -0.05, 0.2);
      shipGroup.add(leftBlasterBase);

      const rightBlasterBase = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.16, 0.5), hullDarkSecondary);
      rightBlasterBase.position.set(1.25, -0.05, 0.2);
      shipGroup.add(rightBlasterBase);

      const heatsinkGeom = new THREE.TorusGeometry(0.06, 0.02, 4, 8);
      heatsinkGeom.rotateY(Math.PI / 2);
      const leftHeatsink = new THREE.Mesh(heatsinkGeom, hullDarkSecondary);
      leftHeatsink.position.set(-1.25, -0.05, -0.15);
      shipGroup.add(leftHeatsink);

      const rightHeatsink = new THREE.Mesh(heatsinkGeom, hullDarkSecondary);
      rightHeatsink.position.set(1.25, -0.05, -0.15);
      shipGroup.add(rightHeatsink);

      if (tech.weaponLevel === 1) {
        // Simple double barrels
        const barrelGeom1 = new THREE.CylinderGeometry(0.038, 0.038, 1.1, 4);
        barrelGeom1.rotateX(-Math.PI / 2);
        
        const leftBlaster1 = new THREE.Mesh(barrelGeom1, neonCyan);
        leftBlaster1.position.set(-1.31, -0.05, -0.3);
        const leftBlaster2 = new THREE.Mesh(barrelGeom1, neonCyan);
        leftBlaster2.position.set(-1.19, -0.05, -0.3);

        const rightBlaster1 = new THREE.Mesh(barrelGeom1, neonCyan);
        rightBlaster1.position.set(1.19, -0.05, -0.3);
        const rightBlaster2 = new THREE.Mesh(barrelGeom1, neonCyan);
        rightBlaster2.position.set(1.31, -0.05, -0.3);

        shipGroup.add(leftBlaster1, leftBlaster2, rightBlaster1, rightBlaster2);
      } else {
        // Level 2+: Rotary quad-barreled blasters
        const barrelGeomQuad = new THREE.CylinderGeometry(0.022, 0.022, 1.25, 4);
        barrelGeomQuad.rotateX(-Math.PI / 2);

        // Render 4 compact rotating barrels on each side
        const barrelOffsets = [
          { dx: -0.08, dy: 0.06 },
          { dx: 0.08, dy: 0.06 },
          { dx: -0.08, dy: -0.06 },
          { dx: 0.08, dy: -0.06 }
        ];

        barrelOffsets.forEach((offset, idx) => {
          const barrelL = new THREE.Mesh(barrelGeomQuad, idx % 2 === 0 ? neonCyan : neonMagenta);
          barrelL.position.set(-1.25 + offset.dx, -0.05 + offset.dy, -0.35);
          shipGroup.add(barrelL);

          const barrelR = new THREE.Mesh(barrelGeomQuad, idx % 2 === 0 ? neonCyan : neonMagenta);
          barrelR.position.set(1.25 + offset.dx, -0.05 + offset.dy, -0.35);
          shipGroup.add(barrelR);
        });
      }
    }

    // Level 3+: Side-mounted heavy underwing Laser Cannons
    if (tech.weaponLevel >= 3) {
      const canonBaseGeom = new THREE.BoxGeometry(0.22, 0.22, 0.85);
      const canonBarrelGeom = new THREE.CylinderGeometry(0.05, 0.05, 1.4, 8);
      canonBarrelGeom.rotateX(-Math.PI / 2);

      const leftCanonBase = new THREE.Mesh(canonBaseGeom, gunmetalMaterial);
      leftCanonBase.position.set(-1.8, -0.1, 0.4);
      leftCanonBase.rotation.y = 0.15;
      shipGroup.add(leftCanonBase);

      const leftCanonBarrel = new THREE.Mesh(canonBarrelGeom, goldMaterial);
      leftCanonBarrel.position.set(-1.8, -0.1, -0.4);
      leftCanonBarrel.rotation.y = 0.15;
      shipGroup.add(leftCanonBarrel);

      const leftCanonTip = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.065, 0.12, 8), neonCyan);
      leftCanonTip.rotation.x = Math.PI / 2;
      leftCanonTip.position.set(-1.86, -0.1, -1.05);
      shipGroup.add(leftCanonTip);

      // Right canon
      const rightCanonBase = new THREE.Mesh(canonBaseGeom, gunmetalMaterial);
      rightCanonBase.position.set(1.8, -0.1, 0.4);
      rightCanonBase.rotation.y = -0.15;
      shipGroup.add(rightCanonBase);

      const rightCanonBarrel = new THREE.Mesh(canonBarrelGeom, goldMaterial);
      rightCanonBarrel.position.set(1.8, -0.1, -0.4);
      rightCanonBarrel.rotation.y = -0.15;
      shipGroup.add(rightCanonBarrel);

      const rightCanonTip = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.065, 0.12, 8), neonCyan);
      rightCanonTip.rotation.x = Math.PI / 2;
      rightCanonTip.position.set(1.86, -0.1, -1.05);
      shipGroup.add(rightCanonTip);
    }

    // Level 4+: Heavy spinal railgun (Tesla Plasma Charger)
    if (tech.weaponLevel >= 4) {
      const railgunMount = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.25, 0.45), gunmetalMaterial);
      railgunMount.position.set(0, 0.52, 0.5);
      shipGroup.add(railgunMount);

      const railgunBarrel = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 1.3), gunmetalMaterial);
      railgunBarrel.position.set(0, 0.65, 0.4);
      shipGroup.add(railgunBarrel);

      // Tesla energy rings wrapping the barrel
      const energyRingGeom = new THREE.TorusGeometry(0.12, 0.025, 8, 16);
      energyRingGeom.rotateY(Math.PI / 2);
      for (let i = 0; i < 3; i++) {
        const ring = new THREE.Mesh(energyRingGeom, goldMaterial);
        ring.position.set(0, 0.65, 0.1 + i * 0.25);
        shipGroup.add(ring);
      }

      // Glowing plasma core
      const plasmaCore = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), neonMagenta);
      plasmaCore.position.set(0, 0.65, 0.85);
      shipGroup.add(plasmaCore);
    }

    // Level 5+: Wing neon fiber energy conduit routing lines
    if (tech.weaponLevel >= 5) {
      const leftConduit = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.4, 6), neonCyan);
      leftConduit.rotation.z = Math.PI / 2;
      leftConduit.rotation.y = 0.35;
      leftConduit.position.set(-1.2, 0.05, 0.4);
      shipGroup.add(leftConduit);

      const rightConduit = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.4, 6), neonCyan);
      rightConduit.rotation.z = Math.PI / 2;
      rightConduit.rotation.y = -0.35;
      rightConduit.position.set(1.2, 0.05, 0.4);
      shipGroup.add(rightConduit);
    }

    // --- OPTIONAL WEAPON POD CUSTOMIZATIONS (from Garage Tab) ---
    if (weaponPods === 'dual') {
      const leftPod = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.6, 6), gunmetalMaterial);
      leftPod.rotation.x = Math.PI / 2;
      leftPod.position.set(-2.0, 0.02, 0.6);
      shipGroup.add(leftPod);

      const rightPod = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.6, 6), gunmetalMaterial);
      rightPod.rotation.x = Math.PI / 2;
      rightPod.position.set(2.0, 0.02, 0.6);
      shipGroup.add(rightPod);

      // Embedded rockets/missiles poking out of the tubes
      const rocketGeom = new THREE.ConeGeometry(0.045, 0.12, 4);
      rocketGeom.rotateX(-Math.PI / 2);
      const rocketOffsets = [
        { dx: -0.05, dy: 0.05 },
        { dx: 0.05, dy: 0.05 },
        { dx: -0.05, dy: -0.05 },
        { dx: 0.05, dy: -0.05 }
      ];

      rocketOffsets.forEach(offset => {
        const rL = new THREE.Mesh(rocketGeom, navigationRed);
        rL.position.set(-2.0 + offset.dx, 0.02 + offset.dy, 0.28);
        shipGroup.add(rL);

        const rR = new THREE.Mesh(rocketGeom, navigationRed);
        rR.position.set(2.0 + offset.dx, 0.02 + offset.dy, 0.28);
        shipGroup.add(rR);
      });

    } else if (weaponPods === 'heavy') {
      // Sleek missile crate with warning highlights
      const leftPodMesh = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.72), playerHullMaterial);
      leftPodMesh.position.set(-2.0, 0.02, 0.6);
      shipGroup.add(leftPodMesh);

      const rightPodMesh = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.72), playerHullMaterial);
      rightPodMesh.position.set(2.0, 0.02, 0.6);
      shipGroup.add(rightPodMesh);

      // Gold industrial warning bands
      const bandGeom = new THREE.BoxGeometry(0.29, 0.29, 0.08);
      const leftBand = new THREE.Mesh(bandGeom, goldMaterial);
      leftBand.position.set(-2.0, 0.02, 0.45);
      shipGroup.add(leftBand);

      const rightBand = new THREE.Mesh(bandGeom, goldMaterial);
      rightBand.position.set(2.0, 0.02, 0.45);
      shipGroup.add(rightBand);

    } else if (weaponPods === 'plasma') {
      const torusGeom = new THREE.TorusGeometry(0.22, 0.04, 4, 16);
      torusGeom.rotateY(Math.PI / 2);
      const leftTorus = new THREE.Mesh(torusGeom, neonMagenta);
      leftTorus.position.set(-2.0, 0.02, 0.6);
      shipGroup.add(leftTorus);

      const rightTorus = new THREE.Mesh(torusGeom, neonMagenta);
      rightTorus.position.set(2.0, 0.02, 0.6);
      shipGroup.add(rightTorus);

      const plasmaOrb = new THREE.SphereGeometry(0.06, 8, 8);
      const leftOrb = new THREE.Mesh(plasmaOrb, neonCyan);
      leftOrb.position.set(-2.0, 0.02, 0.6);
      shipGroup.add(leftOrb);

      const rightOrb = new THREE.Mesh(plasmaOrb, neonCyan);
      rightOrb.position.set(2.0, 0.02, 0.6);
      shipGroup.add(rightOrb);
    }

    // --- DYNAMIC ENGINES & FLAMES (Based on engineLevel) ---
    // Basic Left Pod Engine
    const leftPodGeom = new THREE.CylinderGeometry(0.22, 0.26, 0.8, 8);
    leftPodGeom.rotateX(-Math.PI / 2);
    const leftPodEngine = new THREE.Mesh(leftPodGeom, hullDarkSecondary);
    leftPodEngine.position.set(-0.35, -0.05, 1.25);
    shipGroup.add(leftPodEngine);

    // Basic Right Pod Engine
    const rightPodGeom = new THREE.CylinderGeometry(0.22, 0.26, 0.8, 8);
    rightPodGeom.rotateX(-Math.PI / 2);
    const rightPodEngine = new THREE.Mesh(rightPodGeom, hullDarkSecondary);
    rightPodEngine.position.set(0.35, -0.05, 1.25);
    shipGroup.add(rightPodEngine);

    const nozzleGeom = new THREE.CylinderGeometry(0.18, 0.22, 0.2, 8, 1, true);
    nozzleGeom.rotateX(-Math.PI / 2);
    const leftNozzle = new THREE.Mesh(nozzleGeom, engineNozzleMetal);
    leftNozzle.position.set(-0.35, -0.05, 1.65);
    shipGroup.add(leftNozzle);

    const rightNozzle = new THREE.Mesh(nozzleGeom, engineNozzleMetal);
    rightNozzle.position.set(0.35, -0.05, 1.65);
    shipGroup.add(rightNozzle);

    // Main Engine Flames (Pulsing scaled size based on engineLevel)
    const flameFactorScaleZ = 1.0 + (tech.engineLevel - 1) * 0.18;
    const flameFactorScaleXY = 1.0 + (tech.engineLevel - 1) * 0.08;

    const leftInnerFlameGeom = new THREE.ConeGeometry(0.1, 1.5, 6);
    leftInnerFlameGeom.rotateX(Math.PI / 2);
    const leftInnerFlame = new THREE.Mesh(leftInnerFlameGeom, thrusterBlue);
    leftInnerFlame.name = 'thruster_left_inner';
    leftInnerFlame.scale.set(flameFactorScaleXY, flameFactorScaleXY, flameFactorScaleZ);
    leftInnerFlame.position.set(-0.35, -0.05, 1.65 + 0.45 * flameFactorScaleZ);
    shipGroup.add(leftInnerFlame);

    const leftOuterFlameGeom = new THREE.ConeGeometry(0.18, 2.0, 6);
    leftOuterFlameGeom.rotateX(Math.PI / 2);
    const leftOuterFlame = new THREE.Mesh(leftOuterFlameGeom, thrusterPurple);
    leftOuterFlame.name = 'thruster_left_outer';
    leftOuterFlame.scale.set(flameFactorScaleXY, flameFactorScaleXY, flameFactorScaleZ);
    leftOuterFlame.position.set(-0.35, -0.05, 1.65 + 0.8 * flameFactorScaleZ);
    shipGroup.add(leftOuterFlame);

    const rightInnerFlameGeom = new THREE.ConeGeometry(0.1, 1.5, 6);
    rightInnerFlameGeom.rotateX(Math.PI / 2);
    const rightInnerFlame = new THREE.Mesh(rightInnerFlameGeom, thrusterBlue);
    rightInnerFlame.name = 'thruster_right_inner';
    rightInnerFlame.scale.set(flameFactorScaleXY, flameFactorScaleXY, flameFactorScaleZ);
    rightInnerFlame.position.set(0.35, -0.05, 1.65 + 0.45 * flameFactorScaleZ);
    shipGroup.add(rightInnerFlame);

    const rightOuterFlameGeom = new THREE.ConeGeometry(0.18, 2.0, 6);
    rightOuterFlameGeom.rotateX(Math.PI / 2);
    const rightOuterFlame = new THREE.Mesh(rightOuterFlameGeom, thrusterPurple);
    rightOuterFlame.name = 'thruster_right_outer';
    rightOuterFlame.scale.set(flameFactorScaleXY, flameFactorScaleXY, flameFactorScaleZ);
    rightOuterFlame.position.set(0.35, -0.05, 1.65 + 0.8 * flameFactorScaleZ);
    shipGroup.add(rightOuterFlame);

    // Level 2+ gets side Auxiliary Booster Engines!
    if (tech.engineLevel >= 2) {
      const auxPodGeom = new THREE.CylinderGeometry(0.11, 0.13, 0.45, 6);
      auxPodGeom.rotateX(-Math.PI / 2);

      const leftAuxPod = new THREE.Mesh(auxPodGeom, hullDarkSecondary);
      leftAuxPod.position.set(-0.48, 0.32, 0.95);
      shipGroup.add(leftAuxPod);

      const rightAuxPod = new THREE.Mesh(auxPodGeom, hullDarkSecondary);
      rightAuxPod.position.set(0.48, 0.32, 0.95);
      shipGroup.add(rightAuxPod);

      // Auxiliary thruster fire
      const auxFlameGeom = new THREE.ConeGeometry(0.05, 0.75, 4);
      auxFlameGeom.rotateX(Math.PI / 2);

      const leftAuxFlame = new THREE.Mesh(auxFlameGeom, thrusterBlue);
      leftAuxFlame.name = 'thruster_aux_left';
      leftAuxFlame.position.set(-0.48, 0.32, 1.4);
      shipGroup.add(leftAuxFlame);

      const rightAuxFlame = new THREE.Mesh(auxFlameGeom, thrusterBlue);
      rightAuxFlame.name = 'thruster_aux_right';
      rightAuxFlame.position.set(0.48, 0.32, 1.4);
      shipGroup.add(rightAuxFlame);
    }

    // Level 4+ gets a Massive Central Fusion Hyper-Engine!
    if (tech.engineLevel >= 4) {
      const centerNozzleGeom = new THREE.CylinderGeometry(0.2, 0.25, 0.25, 8);
      centerNozzleGeom.rotateX(-Math.PI / 2);
      const centerNozzle = new THREE.Mesh(centerNozzleGeom, engineNozzleMetal);
      centerNozzle.position.set(0, 0.12, 1.55);
      shipGroup.add(centerNozzle);

      // Giant center flame cones (pulsing orange/blue)
      const centerFlameInnerGeom = new THREE.ConeGeometry(0.12, 1.9, 8);
      centerFlameInnerGeom.rotateX(Math.PI / 2);
      const centerFlameInner = new THREE.Mesh(centerFlameInnerGeom, thrusterBlue);
      centerFlameInner.name = 'thruster_center_inner';
      centerFlameInner.position.set(0, 0.12, 2.3);
      shipGroup.add(centerFlameInner);

      const centerFlameOuterGeom = new THREE.ConeGeometry(0.24, 2.5, 8);
      centerFlameOuterGeom.rotateX(Math.PI / 2);
      const centerFlameOuter = new THREE.Mesh(centerFlameOuterGeom, thrusterOrange);
      centerFlameOuter.name = 'thruster_center_outer';
      centerFlameOuter.position.set(0, 0.12, 2.6);
      shipGroup.add(centerFlameOuter);
    }

    // --- DYNAMIC DEFENSIVE SHIELD BUBBLE (Based on shieldLevel) ---
    // Level 3+ gets a glowing rotating holographic forcefield shield
    if (tech.shieldLevel >= 3) {
      // 3D Wireframe Icosahedron shield sphere enveloping the ship
      const shieldSphereGeom = new THREE.IcosahedronGeometry(2.35, 2);
      const shieldSphereMat = new THREE.MeshBasicMaterial({
        color: engineGlowColorHex,
        transparent: true,
        opacity: 0.05,
        wireframe: true
      });
      const shieldSphere = new THREE.Mesh(shieldSphereGeom, shieldSphereMat);
      shieldSphere.name = 'shield_bubble';
      shipGroup.add(shieldSphere);

      // Double ring orbit
      const ringGeom = new THREE.RingGeometry(2.28, 2.32, 32);
      ringGeom.rotateX(Math.PI / 2);
      const ringMat = new THREE.MeshBasicMaterial({
        color: engineGlowColorAltHex,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.18
      });
      const shieldRing = new THREE.Mesh(ringGeom, ringMat);
      shieldRing.name = 'shield_orbit_ring';
      shipGroup.add(shieldRing);
    }

    // --- 3D INTERACTIVE HOLOGRAPHIC SLOT ANCHORS (Asphalt 8 / Sci-Fi CAD style) ---
    if (showSlots) {
      const slotMat = new THREE.MeshBasicMaterial({
        color: 0x00e1ff,
        transparent: true,
        opacity: 0.35,
        wireframe: true
      });
      
      const slotRingGeom = new THREE.TorusGeometry(0.24, 0.012, 4, 16);
      slotRingGeom.rotateX(Math.PI / 2); // lie flat

      const slotPositions = [
        { pos: [-1.25, -0.05, 0.2], label: 'SLOT: LASER_L' },
        { pos: [1.25, -0.05, 0.2], label: 'SLOT: LASER_R' },
        { pos: [0, 0.45, -0.1], label: 'SLOT: SHIELD' },
        { pos: [0, -0.05, 1.45], label: 'SLOT: THRUSTER' }
      ];

      if (custom.weaponPods !== 'none') {
        slotPositions.push({ pos: [-2.0, 0.02, 0.6], label: 'SLOT: POD_L' });
        slotPositions.push({ pos: [2.0, 0.02, 0.6], label: 'SLOT: POD_R' });
      }

      slotPositions.forEach((slot, index) => {
        const slotGroup = new THREE.Group();
        slotGroup.position.set(slot.pos[0], slot.pos[1], slot.pos[2]);
        slotGroup.name = `slot_indicator_${index}`;

        // Add flat torus ring
        const ring = new THREE.Mesh(slotRingGeom, slotMat);
        slotGroup.add(ring);

        // Add tiny rotating octahedron in the center
        const innerGeom = new THREE.OctahedronGeometry(0.08);
        const innerMesh = new THREE.Mesh(innerGeom, new THREE.MeshBasicMaterial({
          color: 0x00e1ff,
          transparent: true,
          opacity: 0.65,
          wireframe: true
        }));
        innerMesh.name = 'slot_inner';
        slotGroup.add(innerMesh);

        shipGroup.add(slotGroup);
      });
    }

    // --- REAL-TIME MOUNTING / UPGRADE GLOW HIGHLIGHTS ---
    if (highlightedPart) {
      const highlightGroup = new THREE.Group();
      highlightGroup.name = 'part_highlight';
      
      // Vivid color depending on upgrade category
      let hlColor = 0xff007f; // Vivid Pink/Red default
      if (highlightedPart === 'shield') hlColor = 0x10b981; // Green for shield
      else if (highlightedPart === 'engine' || highlightedPart === 'engineGlow') hlColor = 0xffaa00; // Orange for engine

      const highlightMat = new THREE.MeshBasicMaterial({
        color: hlColor,
        transparent: true,
        opacity: 0.85,
        wireframe: true
      });

      if (highlightedPart === 'shield') {
        const sphereGeom = new THREE.SphereGeometry(2.4, 16, 16);
        const mesh = new THREE.Mesh(sphereGeom, highlightMat);
        highlightGroup.add(mesh);
      } else if (highlightedPart === 'weapon') {
        const cylGeom = new THREE.CylinderGeometry(0.3, 0.3, 1.2, 8, 1, true);
        cylGeom.rotateX(-Math.PI / 2);
        const leftCyl = new THREE.Mesh(cylGeom, highlightMat);
        leftCyl.position.set(-1.25, -0.05, 0.1);
        const rightCyl = new THREE.Mesh(cylGeom, highlightMat);
        rightCyl.position.set(1.25, -0.05, 0.1);
        highlightGroup.add(leftCyl, rightCyl);
      } else if (highlightedPart === 'pods') {
        const cylGeom = new THREE.CylinderGeometry(0.4, 0.4, 1.0, 8, 1, true);
        cylGeom.rotateX(-Math.PI / 2);
        const leftCyl = new THREE.Mesh(cylGeom, highlightMat);
        leftCyl.position.set(-2.0, 0.02, 0.6);
        const rightCyl = new THREE.Mesh(cylGeom, highlightMat);
        rightCyl.position.set(2.0, 0.02, 0.6);
        highlightGroup.add(leftCyl, rightCyl);
      } else if (highlightedPart === 'engine' || highlightedPart === 'engineGlow') {
        const torusGeom = new THREE.TorusGeometry(0.35, 0.05, 8, 16);
        torusGeom.rotateY(Math.PI / 2);
        const leftT = new THREE.Mesh(torusGeom, highlightMat);
        leftT.position.set(-0.35, -0.05, 1.55);
        const rightT = new THREE.Mesh(torusGeom, highlightMat);
        rightT.position.set(0.35, -0.05, 1.55);
        highlightGroup.add(leftT, rightT);
      } else if (highlightedPart === 'cockpit') {
        const domeGeom = new THREE.SphereGeometry(0.5, 12, 12, 0, Math.PI * 2, 0, Math.PI / 2);
        const mesh = new THREE.Mesh(domeGeom, highlightMat);
        mesh.position.set(0, 0.28, -0.35);
        highlightGroup.add(mesh);
      } else if (highlightedPart === 'wings') {
        const wingBoxGeom = new THREE.BoxGeometry(2.8, 0.15, 1.0);
        const mesh = new THREE.Mesh(wingBoxGeom, highlightMat);
        mesh.position.set(0, 0.02, 0.4);
        highlightGroup.add(mesh);
      } else {
        const boxGeom = new THREE.BoxGeometry(2.0, 0.8, 3.2);
        const mesh = new THREE.Mesh(boxGeom, highlightMat);
        mesh.position.set(0, 0.1, 0.2);
        highlightGroup.add(mesh);
      }

      shipGroup.add(highlightGroup);
    }

    // Rotate ship group to be facing slightly forward-right initially
    shipGroup.rotation.x = rotationRef.current.x;
    shipGroup.rotation.y = rotationRef.current.y;

    scene.add(shipGroup);
  };

  // Setup Three.js scene (or 2.5D interaction loop)
  useEffect(() => {
    if (!containerRef.current) return;
    const containerEl = containerRef.current;

    let scene: THREE.Scene | null = null;
    let renderer: THREE.WebGLRenderer | null = null;
    let camera: THREE.PerspectiveCamera | null = null;
    let resizeObserver: ResizeObserver | null = null;
    let animationId: number;

    // 1. Conditional 3D Setup (Only if mode3D is active)
    if (mode3D) {
      try {
        // Create scene
        scene = new THREE.Scene();
        sceneRef.current = scene;

        // Camera
        const width = containerEl.clientWidth || 300;
        const height = containerEl.clientHeight || 220;
        camera = new THREE.PerspectiveCamera(38, height > 0 ? width / height : 1.36, 0.1, 100);
        camera.position.set(0, 3.8, 6.2);
        camera.lookAt(0, 0, 0);
        cameraRef.current = camera;

        // Renderer with defensive failure guard
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, failIfMajorPerformanceCaveat: false });
        renderer.setSize(width, height);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.shadowMap.enabled = true;
        containerEl.appendChild(renderer.domElement);
        rendererRef.current = renderer;

        // Lights
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.45);
        scene.add(ambientLight);

        // Beautiful high-key neon side directional light
        const dirLight1 = new THREE.DirectionalLight(0xffffff, 1.3);
        dirLight1.position.set(3, 5, 4);
        scene.add(dirLight1);

        // Sub-glowing color rim-lights to highlight metallic materials
        const rimLightBlue = new THREE.DirectionalLight(0x00e1ff, 0.85);
        rimLightBlue.position.set(-4, -2, -2);
        scene.add(rimLightBlue);

        const rimLightPink = new THREE.DirectionalLight(0xcc00ff, 0.65);
        rimLightPink.position.set(4, -3, -4);
        scene.add(rimLightPink);

        // Grid helper as holographic scanner platform
        const gridHelper = new THREE.GridHelper(8, 20, 0x00ffff, 0x003344);
        gridHelper.position.y = -0.7;
        (gridHelper.material as THREE.LineBasicMaterial).transparent = true;
        (gridHelper.material as THREE.LineBasicMaterial).opacity = 0.25;
        scene.add(gridHelper);

        // 4 vertical neon alignment guidelines at the platform corners
        const laserGeo = new THREE.CylinderGeometry(0.008, 0.008, 3.2, 4);
        const laserMat = new THREE.MeshBasicMaterial({
          color: 0x00e1ff,
          transparent: true,
          opacity: 0.16
        });

        const laserPositions = [
          { x: -3.2, z: -3.2 },
          { x: 3.2, z: -3.2 },
          { x: -3.2, z: 3.2 },
          { x: 3.2, z: 3.2 }
        ];

        laserPositions.forEach((pos) => {
          const laserCol = new THREE.Mesh(laserGeo, laserMat);
          laserCol.position.set(pos.x, 0.9, pos.z);
          scene?.add(laserCol);

          // Add a small neon base plate for each laser column
          const laserBase = new THREE.Mesh(
            new THREE.CylinderGeometry(0.08, 0.08, 0.02, 6),
            new THREE.MeshStandardMaterial({ color: 0x2d2a28, roughness: 0.5, metalness: 0.9 })
          );
          laserBase.position.set(pos.x, -0.69, pos.z);
          scene?.add(laserBase);
        });

        // Spawn 25 floating workshop sparks
        const sparkGeo = new THREE.BoxGeometry(0.015, 0.015, 0.015);
        const sparkMat = new THREE.MeshBasicMaterial({
          color: 0xffa500,
          transparent: true,
          opacity: 0.75
        });

        for (let i = 0; i < 25; i++) {
          const spark = new THREE.Mesh(sparkGeo, sparkMat);
          spark.name = `spark_${i}`;
          spark.position.set(
            THREE.MathUtils.randFloat(-2.5, 2.5),
            THREE.MathUtils.randFloat(-0.7, 1.8),
            THREE.MathUtils.randFloat(-2.2, 2.2)
          );
          scene.add(spark);
        }

        // Rebuild initial ship
        rebuildShip(scene, activeCustom, activeTech);

        // Resize handler for 3D
        const handleResize = () => {
          if (!containerEl || !renderer || !camera) return;
          const w = containerEl.clientWidth;
          const h = containerEl.clientHeight;
          camera.aspect = h > 0 ? w / h : 1.36;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
        };

        resizeObserver = new ResizeObserver(() => {
          window.requestAnimationFrame(() => {
            handleResize();
          });
        });
        resizeObserver.observe(containerEl);

      } catch (err) {
        console.warn("Failed to initialize WebGL Three.js context, falling back to 2.5D schematic:", err);
        setMode3D(false);
        setWebglSupported(false);
      }
    }

    // 2. Drag & Wheel event handlers (Universal for both 3D and 2.5D)
    const handleStartDrag = (clientX: number, clientY: number) => {
      isDragging.current = true;
      previousMousePosition.current = { x: clientX, y: clientY };
      idleTimerRef.current = 0;
    };

    const handleMoveDrag = (clientX: number, clientY: number) => {
      if (!isDragging.current) return;
      
      const deltaX = clientX - previousMousePosition.current.x;
      const deltaY = clientY - previousMousePosition.current.y;
      
      // Update rotation variables
      rotationRef.current.y += deltaX * 0.007;
      rotationRef.current.x += deltaY * 0.007;

      // Bound pitch so they don't flip upside down completely
      rotationRef.current.x = Math.max(-Math.PI/3, Math.min(Math.PI/3, rotationRef.current.x));

      previousMousePosition.current = { x: clientX, y: clientY };
      idleTimerRef.current = 0;
    };

    const handleEndDrag = () => {
      isDragging.current = false;
    };

    const handleMouseDown = (e: MouseEvent) => handleStartDrag(e.clientX, e.clientY);
    const handleMouseMove = (e: MouseEvent) => handleMoveDrag(e.clientX, e.clientY);
    const handleMouseUp = () => handleEndDrag();

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 1) {
        handleStartDrag(e.touches[0].clientX, e.touches[0].clientY);
      }
    };
    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 1) {
        handleMoveDrag(e.touches[0].clientX, e.touches[0].clientY);
      }
    };
    const handleTouchEnd = () => handleEndDrag();

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      // Up scrolling zooms in, down scrolling zooms out
      const zoomDelta = e.deltaY * 0.0012;
      targetZoomRef.current = Math.max(0.4, Math.min(1.8, targetZoomRef.current + zoomDelta));
      setZoomLevelState(Math.round((1.0 / targetZoomRef.current) * 100));
    };

    containerEl.addEventListener('mousedown', handleMouseDown);
    containerEl.addEventListener('touchstart', handleTouchStart, { passive: true });
    containerEl.addEventListener('touchmove', handleTouchMove, { passive: true });
    containerEl.addEventListener('touchend', handleTouchEnd);
    containerEl.addEventListener('wheel', handleWheel, { passive: false });
    
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);

    // 3. Animation and Render loops
    const clock = new THREE.Clock();

    const animate = () => {
      animationId = requestAnimationFrame(animate);
      const delta = clock.getDelta();
      const time = clock.getElapsedTime();

      // Slowly auto-rotate ship if orbit is enabled and user is idle for 1.5 seconds
      if (!isDragging.current) {
        idleTimerRef.current += delta;
        if (isOrbitEnabledRef.current && idleTimerRef.current > 1.5) {
          rotationRef.current.y += delta * 0.35;
          rotationRef.current.x = THREE.MathUtils.lerp(rotationRef.current.x, 0.15, 0.05);
        }
      }

      currentZoomRef.current += (targetZoomRef.current - currentZoomRef.current) * 0.08;

      if (mode3D && scene && camera && renderer && shipGroupRef.current) {
        // --- 3D RENDER AND ANIMATION MODE ---
        shipGroupRef.current.rotation.y = rotationRef.current.y;
        shipGroupRef.current.rotation.x = rotationRef.current.x;

        // Slight hover floating animation (pure diagnostic eye-candy!)
        shipGroupRef.current.position.y = Math.sin(time * 1.5) * 0.08;

        // Animate the forcefield shields if active
        const shieldBubble = shipGroupRef.current.getObjectByName('shield_bubble');
        const shieldOrbitRing = shipGroupRef.current.getObjectByName('shield_orbit_ring');
        if (shieldBubble) {
          shieldBubble.rotation.y -= delta * 0.45;
          shieldBubble.rotation.x += delta * 0.2;
          const shieldPulse = 1.0 + Math.sin(time * 4.0) * 0.02;
          shieldBubble.scale.set(shieldPulse, shieldPulse, shieldPulse);
        }
        if (shieldOrbitRing) {
          shieldOrbitRing.rotation.z += delta * 0.7;
        }

        // Pulse the thruster flame cones
        const leftInner = shipGroupRef.current.getObjectByName('thruster_left_inner');
        const leftOuter = shipGroupRef.current.getObjectByName('thruster_left_outer');
        const rightInner = shipGroupRef.current.getObjectByName('thruster_right_inner');
        const rightOuter = shipGroupRef.current.getObjectByName('thruster_right_outer');
        const auxLeft = shipGroupRef.current.getObjectByName('thruster_aux_left');
        const auxRight = shipGroupRef.current.getObjectByName('thruster_aux_right');
        const centerInner = shipGroupRef.current.getObjectByName('thruster_center_inner');
        const centerOuter = shipGroupRef.current.getObjectByName('thruster_center_outer');

        const pulseScaleZ = 1.0 + Math.sin(time * 25.0) * 0.15;
        const pulseScaleXY = 0.95 + Math.sin(time * 30.0 + 1.0) * 0.05;

        if (leftInner) leftInner.scale.set(pulseScaleXY, pulseScaleXY, pulseScaleZ);
        if (leftOuter) leftOuter.scale.set(pulseScaleXY * 0.9, pulseScaleXY * 0.9, pulseScaleZ * 1.1);
        if (rightInner) rightInner.scale.set(pulseScaleXY, pulseScaleXY, pulseScaleZ);
        if (rightOuter) rightOuter.scale.set(pulseScaleXY * 0.9, pulseScaleXY * 0.9, pulseScaleZ * 1.1);
        if (auxLeft) auxLeft.scale.set(pulseScaleXY * 0.85, pulseScaleXY * 0.85, pulseScaleZ * 0.9);
        if (auxRight) auxRight.scale.set(pulseScaleXY * 0.85, pulseScaleXY * 0.85, pulseScaleZ * 0.9);
        if (centerInner) centerInner.scale.set(pulseScaleXY * 1.1, pulseScaleXY * 1.1, pulseScaleZ * 1.25);
        if (centerOuter) centerOuter.scale.set(pulseScaleXY * 1.0, pulseScaleXY * 1.0, pulseScaleZ * 1.3);

        // Animate floating sparks
        scene.traverse((child) => {
          if (child.name && child.name.startsWith('spark_')) {
            child.position.y += delta * 0.24;
            child.position.x += Math.sin(time * 0.5 + child.position.y * 2.0) * 0.002;
            if (child.position.y > 2.0) child.position.y = -0.7;
          }

          // Highlights
          if (child.name === 'part_highlight') {
            child.traverse((subChild) => {
              if (subChild instanceof THREE.Mesh) {
                subChild.scale.addScalar(delta * 0.3);
                if (subChild.material && 'opacity' in subChild.material) {
                  subChild.material.opacity = Math.max(0, subChild.material.opacity - delta * 0.65);
                  if (subChild.material.opacity <= 0) {
                    subChild.visible = false;
                  }
                }
              }
            });
          }

          // Slot Indicators
          if (child.name && child.name.startsWith('slot_indicator_')) {
            const inner = child.getObjectByName('slot_inner');
            if (inner) {
              inner.rotation.y += delta * 1.8;
              inner.rotation.x -= delta * 0.6;
            }
            const pulse = 1.0 + Math.sin(time * 4.5 + child.position.x * 2.5) * 0.06;
            child.scale.set(pulse, pulse, pulse);
          }
        });

        // Zoom & Camera
        const distance = 7.2 * currentZoomRef.current;
        camera.position.set(0, distance * 0.52, distance * 0.85);
        camera.lookAt(0, 0, 0);

        renderer.render(scene, camera);
      } else if (!mode3D && cardRef.current) {
        // --- 2.5D INTERACTIVE PARALLAX CARD MODE ---
        const rotY = rotationRef.current.y * (180 / Math.PI);
        const rotX = -rotationRef.current.x * (180 / Math.PI);

        // Map rotation smoothly into card tilts (clamped to prevent flat folding)
        const displayY = isDragging.current ? Math.max(-50, Math.min(50, rotY)) : Math.sin(time * 0.8) * 16;
        const displayX = isDragging.current ? Math.max(-25, Math.min(25, rotX)) : 10 + Math.cos(time * 1.2) * 3;
        const scale = (1.0 / currentZoomRef.current) * 0.85;

        cardRef.current.style.transform = `perspective(1000px) rotateY(${displayY}deg) rotateX(${displayX}deg) scale(${scale})`;
      }
    };

    animate();

    // 4. Cleanup
    return () => {
      cancelAnimationFrame(animationId);
      if (resizeObserver) resizeObserver.disconnect();
      
      containerEl.removeEventListener('mousedown', handleMouseDown);
      containerEl.removeEventListener('touchstart', handleTouchStart);
      containerEl.removeEventListener('touchmove', handleTouchMove);
      containerEl.removeEventListener('touchend', handleTouchEnd);
      containerEl.removeEventListener('wheel', handleWheel);
      
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);

      if (renderer) {
        try {
          containerEl.removeChild(renderer.domElement);
        } catch (e) {}
        renderer.dispose();
      }
    };
  }, [mode3D]);

  // Rebuild the ship whenever customization props, tech upgrades, slot markers, or highlight triggers change
  useEffect(() => {
    if (sceneRef.current) {
      rebuildShip(sceneRef.current, activeCustom, activeTech);
    }
  }, [activeCustom, activeTech, showSlots, highlightedPart]);

  const getGlowColors = (glowName: string) => {
    const map: { [key: string]: { main: string, alt: string, tailwind: string } } = {
      cyan: { main: '#00ffff', alt: '#00e1ff', tailwind: 'bg-cyan-500' },
      orange: { main: '#ff5500', alt: '#ffaa00', tailwind: 'bg-orange-500' },
      magenta: { main: '#ff00ff', alt: '#ff0088', tailwind: 'bg-pink-500' },
      green: { main: '#00ff88', alt: '#10b981', tailwind: 'bg-emerald-500' },
      purple: { main: '#aa00ff', alt: '#6d28d9', tailwind: 'bg-purple-500' }
    };
    return map[glowName] || map.cyan;
  };

  const render2DShip = () => {
    const primaryColor = activeCustom.primaryColor || '#00e1ff';
    const glowColors = getGlowColors(activeCustom.engineGlow);
    const shieldLevel = activeTech.shieldLevel;
    const weaponLevel = activeTech.weaponLevel;
    const weaponPods = activeCustom.weaponPods;
    const wingsStyle = activeCustom.wingsStyle;

    return (
      <div className="w-full h-full flex items-center justify-center relative select-none pointer-events-none">
        <style>{`
          @keyframes scan-sweep {
            0% { transform: translateY(0px); opacity: 0.15; }
            50% { transform: translateY(220px); opacity: 0.7; }
            100% { transform: translateY(0px); opacity: 0.15; }
          }
          .animate-scan-line {
            animation: scan-sweep 3.5s ease-in-out infinite;
          }
          @keyframes engine-flicker {
            0% { transform: scaleY(0.9) scaleX(0.96); opacity: 0.85; }
            50% { transform: scaleY(1.15) scaleX(1.04); opacity: 1; }
            100% { transform: scaleY(0.9) scaleX(0.96); opacity: 0.85; }
          }
          .animate-flame-pulse {
            animation: engine-flicker 0.1s infinite alternate;
            transform-origin: top center;
          }
          @keyframes shield-glow {
            0% { opacity: 0.35; filter: drop-shadow(0 0 3px ${shieldLevel >= 5 ? '#00f3ff' : '#10b981'}); }
            50% { opacity: 0.65; filter: drop-shadow(0 0 10px ${shieldLevel >= 5 ? '#00f3ff' : '#10b981'}); }
            100% { opacity: 0.35; filter: drop-shadow(0 0 3px ${shieldLevel >= 5 ? '#00f3ff' : '#10b981'}); }
          }
          .animate-shield-pulse {
            animation: shield-glow 2s ease-in-out infinite;
          }
          @keyframes spin-grid {
            from { transform: rotate(0deg); }
            to { transform: rotate(360deg); }
          }
          .animate-spin-grid {
            animation: spin-grid 16s linear infinite;
            transform-origin: 150px 150px;
          }
        `}</style>

        <svg 
          className="w-full h-full max-w-[260px] max-h-[260px] drop-shadow-[0_0_15px_rgba(6,182,212,0.15)]" 
          viewBox="0 0 300 300" 
          fill="none" 
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <filter id="glow-cyan" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <filter id="glow-engine" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="6" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <filter id="glow-shield" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            
            <radialGradient id="cockpit-grad" cx="50%" cy="40%" r="50%">
              <stop offset="0%" stopColor="#00f0ff" stopOpacity="0.8" />
              <stop offset="70%" stopColor="#023a73" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#0c1626" stopOpacity="1" />
            </radialGradient>

            <linearGradient id="exhaust-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="25%" stopColor={glowColors.main} />
              <stop offset="70%" stopColor={glowColors.alt} stopOpacity="0.6" />
              <stop offset="100%" stopColor={glowColors.main} stopOpacity="0" />
            </linearGradient>
            
            <linearGradient id="metal-dark" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#1e293b" />
              <stop offset="50%" stopColor="#334155" />
              <stop offset="100%" stopColor="#1e293b" />
            </linearGradient>
          </defs>

          {/* BACKGROUND BLUEPRINT TARGET GRID */}
          <circle cx="150" cy="150" r="125" fill="none" stroke="#06b6d4" strokeWidth="0.5" opacity="0.12" />
          <circle cx="150" cy="150" r="95" fill="none" stroke="#06b6d4" strokeWidth="0.5" opacity="0.08" />
          <circle cx="150" cy="150" r="60" fill="none" stroke="#06b6d4" strokeWidth="0.5" opacity="0.06" />
          <line x1="20" y1="150" x2="280" y2="150" stroke="#06b6d4" strokeWidth="0.5" opacity="0.1" />
          <line x1="150" y1="20" x2="150" y2="280" stroke="#06b6d4" strokeWidth="0.5" opacity="0.1" />
          <path d="M150,20 L150,25 M150,275 L150,280 M20,150 L25,150 M275,150 L280,150" stroke="#06b6d4" strokeWidth="1" opacity="0.3" />

          {/* THRUST FLAMES */}
          <g className="animate-flame-pulse">
            <path d="M124,220 L128,260 L132,220 Z" fill="url(#exhaust-grad)" filter="url(#glow-engine)" />
            <path d="M168,220 L172,260 L176,220 Z" fill="url(#exhaust-grad)" filter="url(#glow-engine)" />
            {activeTech.engineLevel >= 3 && (
              <path d="M140,220 L150,285 L160,220 Z" fill="url(#exhaust-grad)" filter="url(#glow-engine)" />
            )}
            {activeTech.engineLevel >= 5 && (
              <>
                <path d="M104,180 L102,215 L108,180 Z" fill="url(#exhaust-grad)" filter="url(#glow-engine)" />
                <path d="M192,180 L198,215 L196,180 Z" fill="url(#exhaust-grad)" filter="url(#glow-engine)" />
              </>
            )}
          </g>

          {/* WING CONFIGURATION LAYER */}
          {wingsStyle === 'forward' ? (
            <g>
              <path d="M120,155 L35,115 L45,95 L120,130 Z" fill={primaryColor} stroke="#04040a" strokeWidth="1" />
              <path d="M180,155 L265,115 L255,95 L180,130 Z" fill={primaryColor} stroke="#04040a" strokeWidth="1" />
              <path d="M120,135 L55,108" stroke="#ffffff" strokeWidth="0.5" opacity="0.25" />
              <path d="M180,135 L245,108" stroke="#ffffff" strokeWidth="0.5" opacity="0.25" />
            </g>
          ) : wingsStyle === 'delta' ? (
            <g>
              <path d="M120,110 L45,210 L120,210 Z" fill={primaryColor} stroke="#04040a" strokeWidth="1" />
              <path d="M180,110 L255,210 L180,210 Z" fill={primaryColor} stroke="#04040a" strokeWidth="1" />
              <path d="M120,140 L65,190 M120,170 L90,205" stroke="#ffffff" strokeWidth="0.5" opacity="0.2" />
              <path d="M180,140 L235,190 M180,170 L210,205" stroke="#ffffff" strokeWidth="0.5" opacity="0.2" />
            </g>
          ) : (
            <g>
              <path d="M120,145 L35,195 L55,215 L120,175 Z" fill={primaryColor} stroke="#04040a" strokeWidth="1" />
              <path d="M180,145 L265,195 L245,215 L180,175 Z" fill={primaryColor} stroke="#04040a" strokeWidth="1" />
              <path d="M120,155 L60,192 M120,165 L80,201" stroke="#ffffff" strokeWidth="0.5" opacity="0.2" />
              <path d="M180,155 L240,192 M180,165 L220,201" stroke="#ffffff" strokeWidth="0.5" opacity="0.2" />
            </g>
          )}

          {/* WEAPON POD ATTACHMENT MOUNTS */}
          {weaponPods === 'dual' ? (
            <g>
              <rect x="42" y="170" width="16" height="24" rx="2" fill="url(#metal-dark)" stroke={primaryColor} strokeWidth="1" />
              <circle cx="47" cy="174" r="2.2" fill="#ef4444" />
              <circle cx="53" cy="174" r="2.2" fill="#ef4444" />
              <circle cx="47" cy="182" r="2.2" fill="#eab308" />
              <circle cx="53" cy="182" r="2.2" fill="#eab308" />
              <rect x="242" y="170" width="16" height="24" rx="2" fill="url(#metal-dark)" stroke={primaryColor} strokeWidth="1" />
              <circle cx="247" cy="174" r="2.2" fill="#ef4444" />
              <circle cx="253" cy="174" r="2.2" fill="#ef4444" />
              <circle cx="247" cy="182" r="2.2" fill="#eab308" />
              <circle cx="253" cy="182" r="2.2" fill="#eab308" />
            </g>
          ) : weaponPods === 'heavy' ? (
            <g>
              <rect x="94" y="90" width="8" height="65" rx="1" fill="#475569" stroke={primaryColor} strokeWidth="0.5" />
              <rect x="92" y="115" width="12" height="18" fill="#1e293b" stroke="#00ffff" strokeWidth="0.5" />
              <line x1="98" y1="90" x2="98" y2="60" stroke="#00ffff" strokeWidth="1.5" filter="url(#glow-cyan)" />
              <rect x="198" y="90" width="8" height="65" rx="1" fill="#475569" stroke={primaryColor} strokeWidth="0.5" />
              <rect x="196" y="115" width="12" height="18" fill="#1e293b" stroke="#00ffff" strokeWidth="0.5" />
              <line x1="202" y1="90" x2="202" y2="60" stroke="#00ffff" strokeWidth="1.5" filter="url(#glow-cyan)" />
            </g>
          ) : weaponPods === 'plasma' ? (
            <g>
              <circle cx="62" cy="170" r="11" fill="none" stroke="#d946ef" strokeWidth="3.2" filter="url(#glow-shield)" />
              <circle cx="62" cy="170" r="5" fill="#ffffff" filter="url(#glow-shield)" />
              <circle cx="238" cy="170" r="11" fill="none" stroke="#d946ef" strokeWidth="3.2" filter="url(#glow-shield)" />
              <circle cx="238" cy="170" r="5" fill="#ffffff" filter="url(#glow-shield)" />
            </g>
          ) : null}

          {/* DYNAMIC SHIELD REINFORCEMENTS */}
          {shieldLevel >= 2 && (
            <g>
              <path d="M102,140 L118,145 L114,165 L98,160 Z" fill="url(#metal-dark)" stroke="#10b981" strokeWidth="1" />
              <path d="M198,140 L182,145 L186,165 L202,160 Z" fill="url(#metal-dark)" stroke="#10b981" strokeWidth="1" />
              {shieldLevel >= 4 && (
                <>
                  <circle cx="108" cy="152" r="2.5" fill="#00ffcc" filter="url(#glow-cyan)" />
                  <circle cx="192" cy="152" r="2.5" fill="#00ffcc" filter="url(#glow-cyan)" />
                </>
              )}
            </g>
          )}

          {/* DYNAMIC WEAPON Emitters */}
          {weaponLevel >= 1 && (
            <g>
              <rect x="111" y="125" width="7" height="35" rx="1.5" fill="#0f172a" stroke="#ffffff" strokeWidth="0.5" />
              <line x1="114.5" y1="125" x2="114.5" y2="105" stroke="#38bdf8" strokeWidth="1" />
              <rect x="182" y="125" width="7" height="35" rx="1.5" fill="#0f172a" stroke="#ffffff" strokeWidth="0.5" />
              <line x1="185.5" y1="125" x2="185.5" y2="105" stroke="#38bdf8" strokeWidth="1" />
            </g>
          )}
          {weaponLevel >= 3 && (
            <g>
              <rect x="80" y="150" width="6" height="24" rx="1" fill="#1e293b" stroke={primaryColor} strokeWidth="0.5" />
              <line x1="83" y1="150" x2="83" y2="135" stroke="#f43f5e" strokeWidth="1" />
              <rect x="214" y="150" width="6" height="24" rx="1" fill="#1e293b" stroke={primaryColor} strokeWidth="0.5" />
              <line x1="217" y1="150" x2="217" y2="135" stroke="#f43f5e" strokeWidth="1" />
            </g>
          )}
          {weaponLevel >= 4 && (
            <g>
              <line x1="145" y1="45" x2="145" y2="60" stroke="#f43f5e" strokeWidth="1.5" />
              <line x1="155" y1="45" x2="155" y2="60" stroke="#f43f5e" strokeWidth="1.5" />
              <circle cx="145" cy="43" r="1.5" fill="#f43f5e" filter="url(#glow-cyan)" />
              <circle cx="155" cy="43" r="1.5" fill="#f43f5e" filter="url(#glow-cyan)" />
            </g>
          )}
          {weaponLevel >= 5 && (
            <g>
              <rect x="52" y="170" width="8" height="30" rx="1" fill="#020617" stroke="#fbbf24" strokeWidth="1" />
              <line x1="56" y1="170" x2="56" y2="140" stroke="#fbbf24" strokeWidth="2.0" filter="url(#glow-cyan)" />
              <rect x="240" y="170" width="8" height="30" rx="1" fill="#020617" stroke="#fbbf24" strokeWidth="1" />
              <line x1="244" y1="170" x2="244" y2="140" stroke="#fbbf24" strokeWidth="2.0" filter="url(#glow-cyan)" />
            </g>
          )}

          {/* CENTRAL HULL / FUSELAGE */}
          <g>
            <path d="M150,45 L118,125 L118,220 L182,220 L182,125 Z" fill="url(#metal-dark)" stroke="#04040a" strokeWidth="1.2" />
            <path d="M150,45 L130,105 L170,105 Z" fill={primaryColor} opacity="0.85" stroke="#04040a" strokeWidth="0.8" />
            <line x1="150" y1="45" x2="150" y2="215" stroke="#ffffff" strokeWidth="0.5" opacity="0.3" />
            <path d="M122,125 L132,135 L132,150 L122,145 Z" fill="#0f172a" stroke={primaryColor} strokeWidth="0.5" />
            <path d="M178,125 L168,135 L168,150 L178,145 Z" fill="#0f172a" stroke={primaryColor} strokeWidth="0.5" />
            <circle cx="37" cy="192" r="3" fill="#ff002b" filter="url(#glow-cyan)" />
            <circle cx="263" cy="192" r="3" fill="#2bff00" filter="url(#glow-cyan)" />
          </g>

          {/* COCKPIT CANOPY */}
          <g>
            <path d="M150,115 L133,155 L150,185 L167,155 Z" fill="url(#cockpit-grad)" stroke="#00f3ff" strokeWidth="1" />
            <path d="M150,118 L137,153 L142,153 L150,123 Z" fill="#ffffff" opacity="0.25" />
          </g>

          {/* FORCEFIELD SHIELD */}
          {shieldLevel >= 3 && (
            <g className="animate-shield-pulse">
              <circle cx="150" cy="150" r="120" fill="none" stroke={shieldLevel >= 5 ? '#00f3ff' : '#00ff88'} strokeWidth="1.8" strokeDasharray="15,8" filter="url(#glow-shield)" />
              <g className="animate-spin-grid" opacity="0.5">
                <circle cx="150" cy="150" r="132" fill="none" stroke={shieldLevel >= 5 ? '#00e1ff' : '#10b981'} strokeWidth="0.7" strokeDasharray="6,45" />
                <circle cx="150" cy="150" r="135" fill="none" stroke={shieldLevel >= 5 ? '#00e1ff' : '#10b981'} strokeWidth="0.5" strokeDasharray="2,12" />
              </g>
            </g>
          )}

          {/* SCANNER GRID ROW */}
          <line x1="15" y1="0" x2="285" y2="0" stroke="#00ffff" strokeWidth="1.8" filter="url(#glow-cyan)" className="animate-scan-line pointer-events-none" />
        </svg>
      </div>
    );
  };

  const handleResetRotation = () => {
    rotationRef.current = { x: 0.15, y: -0.4 };
    if (shipGroupRef.current) {
      shipGroupRef.current.rotation.x = 0.15;
      shipGroupRef.current.rotation.y = -0.4;
    }
    isOrbitEnabledRef.current = true;
    setAutoOrbitState(true);
    idleTimerRef.current = 2.0;
    targetZoomRef.current = 1.0;
    setZoomLevelState(100);
  };

  return (
    <div className={`relative bg-[#04040a]/80 border border-cyan-500/20 rounded-lg overflow-hidden flex flex-col justify-between select-none ${className}`}>
      
      {/* HUD diagnostic scan lines overlay */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(6,182,212,0.06)_0%,rgba(0,0,0,0)_70%)] pointer-events-none z-10" />
      <div className="absolute inset-x-0 h-[1px] bg-cyan-500/10 top-4 pointer-events-none z-10" />
      <div className="absolute inset-x-0 h-[1px] bg-cyan-500/10 bottom-4 pointer-events-none z-10" />
      <div className="absolute inset-y-0 w-[1px] bg-cyan-500/10 left-4 pointer-events-none z-10" />
      <div className="absolute inset-y-0 w-[1px] bg-cyan-500/10 right-4 pointer-events-none z-10" />

      {/* Futuristic Bracket Graphics */}
      <div className="absolute top-2 left-2 w-2 h-2 border-t border-l border-cyan-500/50 pointer-events-none z-10"></div>
      <div className="absolute top-2 right-2 w-2 h-2 border-t border-r border-cyan-500/50 pointer-events-none z-10"></div>
      <div className="absolute bottom-2 left-2 w-2 h-2 border-b border-l border-cyan-500/50 pointer-events-none z-10"></div>
      <div className="absolute bottom-2 right-2 w-2 h-2 border-b border-r border-cyan-500/50 pointer-events-none z-10"></div>

      {/* Active Diagnostics Indicator */}
      <div className="absolute top-3 left-3 flex items-center gap-1.5 z-10 pointer-events-none font-mono text-[8px] tracking-widest text-cyan-400">
        <span className={`w-1.5 h-1.5 rounded-full ${mode3D ? 'bg-cyan-400' : 'bg-amber-400'} animate-ping`} />
        <span>{mode3D ? 'DIAGNOSTIC HOLOGRAPH UPLINK' : 'SCHEMATIC CAD VECTOR VIEW'}</span>
      </div>

      {/* Navigation aid / compass */}
      <div className="absolute top-3 right-3 flex items-center gap-1 z-10 pointer-events-none font-mono text-[8px] text-slate-500">
        <Compass className={`w-3 h-3 ${mode3D ? 'text-cyan-500/60 animate-spin' : 'text-amber-500/60'}`} style={{ animationDuration: '8s' }} />
        <span>{mode3D ? 'SYS.3D_HOLO' : 'SYS.2D_CAD'}</span>
      </div>

      {/* Scanning Notification banner on part highlight */}
      {highlightedPart && (
        <div className="absolute top-9 left-1/2 -translate-x-1/2 z-20 px-3 py-1 bg-slate-950/95 border border-cyan-400/80 rounded-md shadow-[0_0_15px_rgba(6,182,212,0.35)] text-[8px] font-black text-center tracking-[0.2em] text-cyan-300 animate-pulse flex items-center gap-2">
          <Activity className="w-3 h-3 text-cyan-400 animate-bounce" />
          <span>[ MOUNTING {highlightedPart.toUpperCase()} SYSTEM ]</span>
        </div>
      )}



      {/* Main interactive container */}
      <div 
        ref={containerRef} 
        className="w-full h-full min-h-[180px] sm:min-h-[220px] cursor-grab active:cursor-grabbing flex-1 flex items-center justify-center relative overflow-hidden"
        title="Drag to rotate, scroll to zoom"
      >
        {/* If in 2.5D schematic mode, render the floating interactive schematic card */}
        {!mode3D && (
          <div 
            ref={cardRef}
            className="w-[260px] h-[260px] transition-transform duration-75 ease-out relative flex items-center justify-center"
            style={{ transformStyle: 'preserve-3d' }}
          >
            {render2DShip()}
          </div>
        )}
      </div>

      {/* Interactive HUD Control Panels Overlay */}
      {showRotateControls && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-3 py-2 bg-slate-950/95 border-t border-cyan-500/15 z-10 font-mono text-[8px] tracking-wider text-slate-400 relative">
          
          {/* Left panel: Active Toggles */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 mr-1">
              <Move3d className="w-3 h-3 text-cyan-400 shrink-0" />
              <span>ROTATE / SCROLL ZOOM</span>
            </div>

            {/* Orbit Button */}
            <button
              onClick={() => {
                const next = !isOrbitEnabledRef.current;
                isOrbitEnabledRef.current = next;
                setAutoOrbitState(next);
                if (next) idleTimerRef.current = 2.0; // trigger soon
              }}
              className={`flex items-center gap-1 px-1.5 py-0.5 rounded border transition-colors cursor-pointer text-[7px] font-black ${
                autoOrbitState 
                  ? 'border-cyan-400/50 bg-cyan-950/40 text-cyan-300' 
                  : 'border-slate-800 bg-slate-900/40 text-slate-500'
              }`}
              title="Toggle automatic turntable rotation"
            >
              <RotateCw className={`w-2 h-2 ${autoOrbitState ? 'animate-spin' : ''}`} style={{ animationDuration: '4s' }} />
              <span>ORBIT: {autoOrbitState ? 'ON' : 'OFF'}</span>
            </button>

            {/* View Mode Switcher Button */}
            <button
              onClick={() => {
                if (webglSupported) {
                  setMode3D(!mode3D);
                }
              }}
              disabled={!webglSupported}
              className={`flex items-center gap-1 px-1.5 py-0.5 rounded border transition-colors text-[7px] font-black ${
                !webglSupported
                  ? 'border-red-900/40 bg-red-950/10 text-red-500 cursor-not-allowed'
                  : mode3D
                    ? 'border-cyan-400/50 bg-cyan-950/40 text-cyan-300 cursor-pointer'
                    : 'border-amber-500/40 bg-amber-950/20 text-amber-300 cursor-pointer'
              }`}
              title={webglSupported ? "Toggle between 3D Hologram and 2.5D Vector Schematic views" : "3D WebGL not supported in this browser"}
            >
              <Move3d className="w-2.5 h-2.5" />
              <span>VIEW: {!webglSupported ? '2.5D ONLY' : mode3D ? '3D HOLO' : '2.5D SCHEM'}</span>
            </button>

            {/* Holographic Slots Button (Only in 3D Mode) */}
            {mode3D && (
              <button
                onClick={() => setShowSlots(!showSlots)}
                className={`flex items-center gap-1 px-1.5 py-0.5 rounded border transition-colors cursor-pointer text-[7px] font-black ${
                  showSlots 
                    ? 'border-cyan-400/50 bg-cyan-950/40 text-cyan-300' 
                    : 'border-slate-800 bg-slate-900/40 text-slate-500'
                }`}
                title="Toggle 3D visual attachment markers"
              >
                {showSlots ? <Eye className="w-2 h-2 text-cyan-400" /> : <EyeOff className="w-2 h-2 text-slate-500" />}
                <span>ANCHORS: {showSlots ? 'SHOWN' : 'HIDDEN'}</span>
              </button>
            )}
          </div>
          
          {/* Right panel: Zoom controls & Reset */}
          <div className="flex items-center gap-2 justify-between sm:justify-end">
            {/* Zoom Controls */}
            <div className="flex items-center bg-cyan-950/20 border border-cyan-500/20 rounded p-0.5">
              <button
                onClick={() => {
                  targetZoomRef.current = Math.max(0.4, targetZoomRef.current - 0.15);
                  setZoomLevelState(Math.round((1.0 / targetZoomRef.current) * 100));
                }}
                className="p-1 hover:text-cyan-200 cursor-pointer text-cyan-400"
                title="Zoom In"
              >
                <ZoomIn className="w-3 h-3" />
              </button>
              
              <span className="px-1 text-[7px] text-cyan-400/80 select-none min-w-[32px] text-center">
                {zoomLevelState}%
              </span>

              <button
                onClick={() => {
                  targetZoomRef.current = Math.min(1.8, targetZoomRef.current + 0.15);
                  setZoomLevelState(Math.round((1.0 / targetZoomRef.current) * 100));
                }}
                className="p-1 hover:text-cyan-200 cursor-pointer text-cyan-400"
                title="Zoom Out"
              >
                <ZoomOut className="w-3 h-3" />
              </button>
            </div>

            {/* Reset Button */}
            <button
              onClick={handleResetRotation}
              className="flex items-center gap-1 px-1.5 py-0.5 rounded border border-cyan-500/30 hover:border-cyan-400 text-cyan-400 hover:text-cyan-200 transition-colors cursor-pointer bg-cyan-950/20 font-bold"
              title="Reset rotation and zoom view"
            >
              <RotateCw className="w-2.5 h-2.5" />
              <span>RESET VIEW</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
