// Procedural Audio Engine using the Web Audio API for Retro Chiptunes and SFX
class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterVolume: GainNode | null = null;
  private musicVolume: GainNode | null = null;
  private sfxVolume: GainNode | null = null;
  private musicNode: OscillatorNode[] = [];
  private musicGains: GainNode[] = [];
  private isMusicPlaying = false;
  private musicIntervalId: any = null;

  soundEnabled = true;
  musicEnabled = true;

  constructor() {
    // Lazy initialization on first user interaction
  }

  private init() {
    if (this.ctx) return;
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      this.ctx = new AudioContextClass();
      
      this.masterVolume = this.ctx.createGain();
      this.masterVolume.gain.setValueAtTime(0.4, this.ctx.currentTime);
      this.masterVolume.connect(this.ctx.destination);

      // Music kept softer than sound effects so gameplay remains extremely clear and distinct
      this.musicVolume = this.ctx.createGain();
      this.musicVolume.gain.setValueAtTime(0.06, this.ctx.currentTime);
      this.musicVolume.connect(this.masterVolume);

      this.sfxVolume = this.ctx.createGain();
      this.sfxVolume.gain.setValueAtTime(0.65, this.ctx.currentTime);
      this.sfxVolume.connect(this.masterVolume);
    } catch (e) {
      console.warn('Web Audio API not supported in this environment', e);
    }
  }

  resume() {
    this.init();
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  playLaser() {
    if (!this.soundEnabled) return;
    this.resume();
    if (!this.ctx || !this.sfxVolume) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    // Small pitch variation to keep repeated shots from sounding identical
    const pitchShift = 1 + (Math.random() * 0.16 - 0.08); // +/- 8% pitch drift

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(800 * pitchShift, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(150 * pitchShift, this.ctx.currentTime + 0.15);

    gain.gain.setValueAtTime(0.28, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.15);

    osc.connect(gain);
    gain.connect(this.sfxVolume);

    osc.start();
    osc.stop(this.ctx.currentTime + 0.15);
  }

  playEnemyLaser() {
    if (!this.soundEnabled) return;
    this.resume();
    if (!this.ctx || !this.sfxVolume) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    // Small pitch variation to keep enemy barrage organic and retro
    const pitchShift = 1 + (Math.random() * 0.2 - 0.1); // +/- 10% pitch drift

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(480 * pitchShift, this.ctx.currentTime);
    osc.frequency.linearRampToValueAtTime(70 * pitchShift, this.ctx.currentTime + 0.2);

    gain.gain.setValueAtTime(0.2, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.2);

    osc.connect(gain);
    gain.connect(this.sfxVolume);

    osc.start();
    osc.stop(this.ctx.currentTime + 0.2);
  }

  playExplosion(type: 'small' | 'large' | 'asteroid' | 'normal' | 'boss' = 'asteroid', bossType: number = 0) {
    if (!this.soundEnabled) return;
    this.resume();
    if (!this.ctx || !this.sfxVolume) return;

    // Map legacy 'large' parameter to 'boss' for backwards-compatibility
    const activeType = type === 'large' ? 'boss' : type;

    if (activeType === 'boss') {
      // ==========================================
      // BOSS EXPLOSION: Custom sequences based on boss type index (0, 1, 2)
      // ==========================================
      const duration = bossType === 2 ? 3.5 : bossType === 1 ? 1.5 : 2.2;
      const bufferSize = this.ctx.sampleRate * duration;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);

      // Generate thick white noise
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;

      // Heavy lowpass filtering for primary bass shockwave
      const lowFilter = this.ctx.createBiquadFilter();
      lowFilter.type = 'lowpass';
      
      const startFreq = bossType === 2 ? 120 : bossType === 1 ? 280 : 160;
      lowFilter.frequency.setValueAtTime(startFreq, this.ctx.currentTime);
      lowFilter.frequency.exponentialRampToValueAtTime(5, this.ctx.currentTime + duration);

      const noiseGain = this.ctx.createGain();
      const maxGain = bossType === 2 ? 1.6 : bossType === 1 ? 0.95 : 1.2;
      noiseGain.gain.setValueAtTime(maxGain, this.ctx.currentTime);
      noiseGain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + duration);

      noise.connect(lowFilter);
      lowFilter.connect(noiseGain);
      noiseGain.connect(this.sfxVolume);

      // Sub-bass pitch sweep drone (shockwave rumble)
      const subOsc = this.ctx.createOscillator();
      const subGain = this.ctx.createGain();
      subOsc.type = bossType === 2 ? 'sawtooth' : 'triangle';
      const subFreq = bossType === 2 ? 90 : bossType === 1 ? 150 : 110;
      subOsc.frequency.setValueAtTime(subFreq, this.ctx.currentTime);
      subOsc.frequency.linearRampToValueAtTime(10, this.ctx.currentTime + duration);

      const subGainVal = bossType === 2 ? 1.4 : bossType === 1 ? 0.7 : 1.0;
      subGain.gain.setValueAtTime(subGainVal, this.ctx.currentTime);
      subGain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + duration);

      subOsc.connect(subGain);
      subGain.connect(this.sfxVolume);

      if (bossType === 0) {
        // Boss 1: Defensive Carrier -> Heavy industrial sequential metallic thuds
        for (let j = 0; j < 6; j++) {
          const delay = j * 0.25;
          const oscSec = this.ctx.createOscillator();
          const gainSec = this.ctx.createGain();
          oscSec.type = 'triangle';
          oscSec.frequency.setValueAtTime(130 - j * 15, this.ctx.currentTime + delay);
          oscSec.frequency.exponentialRampToValueAtTime(20, this.ctx.currentTime + delay + 0.4);

          gainSec.gain.setValueAtTime(0, this.ctx.currentTime);
          gainSec.gain.setValueAtTime(0.6 - j * 0.08, this.ctx.currentTime + delay);
          gainSec.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + delay + 0.4);

          oscSec.connect(gainSec);
          gainSec.connect(this.sfxVolume);
          oscSec.start(this.ctx.currentTime + delay);
          oscSec.stop(this.ctx.currentTime + delay + 0.4);
        }
      } else if (bossType === 1) {
        // Boss 2: Fast Attacker -> Rapid staccato/screeching plasma sizzling & cracking
        for (let j = 0; j < 10; j++) {
          const delay = j * 0.09;
          const oscSec = this.ctx.createOscillator();
          const gainSec = this.ctx.createGain();
          oscSec.type = 'sawtooth';
          oscSec.frequency.setValueAtTime(550 - j * 40, this.ctx.currentTime + delay);
          oscSec.frequency.exponentialRampToValueAtTime(80, this.ctx.currentTime + delay + 0.25);

          gainSec.gain.setValueAtTime(0, this.ctx.currentTime);
          gainSec.gain.setValueAtTime(0.35, this.ctx.currentTime + delay);
          gainSec.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + delay + 0.25);

          oscSec.connect(gainSec);
          gainSec.connect(this.sfxVolume);
          oscSec.start(this.ctx.currentTime + delay);
          oscSec.stop(this.ctx.currentTime + delay + 0.25);
        }
      } else {
        // Boss 3: Massive Titan -> Doomsday cascading chain reaction (15 sequential deep booms)
        const totalBooms = 15;
        for (let j = 0; j < totalBooms; j++) {
          const delay = j * 0.18;
          const isFinal = j === totalBooms - 1;
          
          setTimeout(() => {
            if (!this.ctx || !this.sfxVolume) return;
            const oscSec = this.ctx.createOscillator();
            const gainSec = this.ctx.createGain();
            const filterSec = this.ctx.createBiquadFilter();
            
            oscSec.type = isFinal ? 'sawtooth' : 'triangle';
            const baseFreq = isFinal ? 55 : (150 - (j % 4) * 25);
            oscSec.frequency.setValueAtTime(baseFreq, this.ctx.currentTime);
            oscSec.frequency.exponentialRampToValueAtTime(10, this.ctx.currentTime + (isFinal ? 1.6 : 0.5));
            
            filterSec.type = 'lowpass';
            filterSec.frequency.setValueAtTime(isFinal ? 280 : 180, this.ctx.currentTime);

            gainSec.gain.setValueAtTime(isFinal ? 1.6 : 0.75, this.ctx.currentTime);
            gainSec.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + (isFinal ? 1.6 : 0.5));

            oscSec.connect(filterSec);
            filterSec.connect(gainSec);
            gainSec.connect(this.sfxVolume);
            
            oscSec.start();
            oscSec.stop(this.ctx.currentTime + (isFinal ? 1.6 : 0.5));
          }, delay * 1000);
        }
      }

      // Spark crackles (common high element)
      for (let j = 0; j < 8; j++) {
        const sparkOsc = this.ctx.createOscillator();
        const sparkGain = this.ctx.createGain();
        sparkOsc.type = 'sawtooth';
        
        const delay = j * 0.16;
        const sparkFreq = 450 - j * 50;
        
        sparkOsc.frequency.setValueAtTime(sparkFreq, this.ctx.currentTime + delay);
        sparkOsc.frequency.exponentialRampToValueAtTime(20, this.ctx.currentTime + delay + 0.35);

        sparkGain.gain.setValueAtTime(0, this.ctx.currentTime);
        sparkGain.gain.setValueAtTime(0.3, this.ctx.currentTime + delay);
        sparkGain.gain.exponentialRampToValueAtTime(0.005, this.ctx.currentTime + delay + 0.35);

        sparkOsc.connect(sparkGain);
        sparkGain.connect(this.sfxVolume);
        
        sparkOsc.start(this.ctx.currentTime + delay);
        sparkOsc.stop(this.ctx.currentTime + delay + 0.35);
      }

      noise.start();
      noise.stop(this.ctx.currentTime + duration);
      subOsc.start();
      subOsc.stop(this.ctx.currentTime + duration);

    } else if (activeType === 'normal') {
      // ==========================================
      // NORMAL ENEMY: Crisper, highly satisfying metallic shattering, tearing hull + pitch-sweeping base blast
      // ==========================================
      const duration = 0.65;
      const bufferSize = this.ctx.sampleRate * duration;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);

      // Generate rich white noise
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;

      // Lowpass/bandpass filter combo for powerful heavy air blast
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(380, this.ctx.currentTime);
      filter.frequency.exponentialRampToValueAtTime(25, this.ctx.currentTime + duration);

      const noiseGain = this.ctx.createGain();
      noiseGain.gain.setValueAtTime(0.85, this.ctx.currentTime);
      noiseGain.gain.exponentialRampToValueAtTime(0.005, this.ctx.currentTime + duration);

      noise.connect(filter);
      filter.connect(noiseGain);
      noiseGain.connect(this.sfxVolume);

      // Layer 2: Pitch swept heavy metallic tearing core
      const metalOsc = this.ctx.createOscillator();
      const metalGain = this.ctx.createGain();
      metalOsc.type = 'sawtooth';
      metalOsc.frequency.setValueAtTime(350, this.ctx.currentTime);
      metalOsc.frequency.exponentialRampToValueAtTime(30, this.ctx.currentTime + duration);

      metalGain.gain.setValueAtTime(0.45, this.ctx.currentTime);
      metalGain.gain.exponentialRampToValueAtTime(0.005, this.ctx.currentTime + duration);

      metalOsc.connect(metalGain);
      metalGain.connect(this.sfxVolume);

      // Layer 3: Secondary Sub-Bass Impact (gives punch to the destruction)
      const subOsc = this.ctx.createOscillator();
      const subGain = this.ctx.createGain();
      subOsc.type = 'triangle';
      subOsc.frequency.setValueAtTime(140, this.ctx.currentTime);
      subOsc.frequency.linearRampToValueAtTime(20, this.ctx.currentTime + 0.3);

      subGain.gain.setValueAtTime(0.65, this.ctx.currentTime);
      subGain.gain.exponentialRampToValueAtTime(0.005, this.ctx.currentTime + 0.3);

      subOsc.connect(subGain);
      subGain.connect(this.sfxVolume);

      // Layer 4: Shrill structural crackle (glass/metal stress release)
      const crackleOsc = this.ctx.createOscillator();
      const crackleGain = this.ctx.createGain();
      crackleOsc.type = 'triangle';
      crackleOsc.frequency.setValueAtTime(800, this.ctx.currentTime);
      crackleOsc.frequency.exponentialRampToValueAtTime(100, this.ctx.currentTime + 0.2);

      crackleGain.gain.setValueAtTime(0.2, this.ctx.currentTime);
      crackleGain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.2);

      crackleOsc.connect(crackleGain);
      crackleGain.connect(this.sfxVolume);

      noise.start();
      noise.stop(this.ctx.currentTime + duration);
      metalOsc.start();
      metalOsc.stop(this.ctx.currentTime + duration);
      subOsc.start();
      subOsc.stop(this.ctx.currentTime + 0.3);
      crackleOsc.start();
      crackleOsc.stop(this.ctx.currentTime + 0.2);

    } else if (activeType === 'asteroid') {
      // ==========================================
      // ASTEROID: Powerful crumbly rock collision, deep gravel blast
      // ==========================================
      const duration = 0.7;
      const bufferSize = this.ctx.sampleRate * duration;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);

      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;

      // Heavy lowpass filter for deep rumbling gravel feel
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(220, this.ctx.currentTime);
      filter.frequency.exponentialRampToValueAtTime(6, this.ctx.currentTime + duration);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.8, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.005, this.ctx.currentTime + duration);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxVolume);

      // Deep rumble oscillator
      const rumbleOsc = this.ctx.createOscillator();
      const rumbleGain = this.ctx.createGain();
      rumbleOsc.type = 'triangle';
      rumbleOsc.frequency.setValueAtTime(85, this.ctx.currentTime);
      rumbleOsc.frequency.exponentialRampToValueAtTime(5, this.ctx.currentTime + duration);

      rumbleGain.gain.setValueAtTime(0.6, this.ctx.currentTime);
      rumbleGain.gain.exponentialRampToValueAtTime(0.005, this.ctx.currentTime + duration);

      rumbleOsc.connect(rumbleGain);
      rumbleGain.connect(this.sfxVolume);

      noise.start();
      noise.stop(this.ctx.currentTime + duration);
      rumbleOsc.start();
      rumbleOsc.stop(this.ctx.currentTime + duration);

    } else {
      // ==========================================
      // SMALL: Crisp, short impact sparks
      // ==========================================
      const duration = 0.18;
      const bufferSize = this.ctx.sampleRate * duration;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);

      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(550, this.ctx.currentTime);
      filter.frequency.exponentialRampToValueAtTime(60, this.ctx.currentTime + duration);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.4, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + duration);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxVolume);

      noise.start();
      noise.stop(this.ctx.currentTime + duration);
    }
  }

  playPowerup() {
    if (!this.soundEnabled) return;
    this.resume();
    if (!this.ctx || !this.sfxVolume) return;

    const time = this.ctx.currentTime;
    const notes = [261.63, 329.63, 392.00, 523.25]; // C4, E4, G4, C5 arpeggio

    notes.forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, time + idx * 0.08);

      gain.gain.setValueAtTime(0, time + idx * 0.08);
      gain.gain.linearRampToValueAtTime(0.2, time + idx * 0.08 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.01, time + idx * 0.08 + 0.25);

      osc.connect(gain);
      gain.connect(this.sfxVolume!);

      osc.start(time + idx * 0.08);
      osc.stop(time + idx * 0.08 + 0.3);
    });
  }

  playPlayerHit() {
    if (!this.soundEnabled) return;
    this.resume();
    if (!this.ctx || !this.sfxVolume) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    // Small pitch drift to keep the warning hit organic
    const pitchShift = 1 + (Math.random() * 0.1 - 0.05);

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150 * pitchShift, this.ctx.currentTime);
    osc.frequency.linearRampToValueAtTime(40 * pitchShift, this.ctx.currentTime + 0.3);

    gain.gain.setValueAtTime(0.45, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.3);

    osc.connect(gain);
    gain.connect(this.sfxVolume);

    osc.start();
    osc.stop(this.ctx.currentTime + 0.3);
  }

  playLevelUp() {
    if (!this.soundEnabled) return;
    this.resume();
    if (!this.ctx || !this.sfxVolume) return;

    const time = this.ctx.currentTime;
    const notes = [293.66, 349.23, 440.00, 587.33, 698.46, 880.00]; // D, F, A, D, F, A high arpeggio

    notes.forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, time + idx * 0.06);

      gain.gain.setValueAtTime(0, time + idx * 0.06);
      gain.gain.linearRampToValueAtTime(0.15, time + idx * 0.06 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.01, time + idx * 0.06 + 0.3);

      osc.connect(gain);
      gain.connect(this.sfxVolume!);

      osc.start(time + idx * 0.06);
      osc.stop(time + idx * 0.06 + 0.4);
    });
  }

  playEMP() {
    if (!this.soundEnabled) return;
    this.resume();
    if (!this.ctx || !this.sfxVolume) return;

    const time = this.ctx.currentTime;
    const duration = 1.2;

    // Layer 1: Downward frequency sweep with sawtooth for the electricity crackle
    const sweepOsc = this.ctx.createOscillator();
    const sweepGain = this.ctx.createGain();
    sweepOsc.type = 'sawtooth';
    sweepOsc.frequency.setValueAtTime(1200, time);
    sweepOsc.frequency.exponentialRampToValueAtTime(80, time + duration);

    // Filter to sweep lowpass alongside frequency for a muffled, powerful electric discharge
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1500, time);
    filter.frequency.exponentialRampToValueAtTime(120, time + duration);

    sweepGain.gain.setValueAtTime(0.5, time);
    sweepGain.gain.exponentialRampToValueAtTime(0.01, time + duration);

    sweepOsc.connect(filter);
    filter.connect(sweepGain);
    sweepGain.connect(this.sfxVolume);

    sweepOsc.start(time);
    sweepOsc.stop(time + duration);

    // Layer 2: Deep bass resonance boom (triangle wave)
    const bassOsc = this.ctx.createOscillator();
    const bassGain = this.ctx.createGain();
    bassOsc.type = 'triangle';
    bassOsc.frequency.setValueAtTime(150, time);
    bassOsc.frequency.linearRampToValueAtTime(30, time + duration * 0.8);

    bassGain.gain.setValueAtTime(0.8, time);
    bassGain.gain.exponentialRampToValueAtTime(0.01, time + duration * 0.8);

    bassOsc.connect(bassGain);
    bassGain.connect(this.sfxVolume);

    bassOsc.start(time);
    bassOsc.stop(time + duration * 0.8);

    // Layer 3: Rapid pulsing "power failure" sound (square wave modulating)
    const pulsator = this.ctx.createOscillator();
    const pulseGain = this.ctx.createGain();
    pulsator.type = 'square';
    pulsator.frequency.setValueAtTime(40, time);
    
    pulseGain.gain.setValueAtTime(0.3, time);
    pulseGain.gain.linearRampToValueAtTime(0.005, time + 0.6);

    // Rapid Tremolo modulating using LFO
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.setValueAtTime(18, time); // 18 Hz rapid tremble
    lfoGain.gain.setValueAtTime(0.25, time);

    lfo.connect(lfoGain);
    lfoGain.connect(pulseGain.gain); // modulate gain of pulse

    pulsator.connect(pulseGain);
    pulseGain.connect(this.sfxVolume);

    lfo.start(time);
    lfo.stop(time + 0.6);
    pulsator.start(time);
    pulsator.stop(time + 0.6);
  }

  playAlarm(bossType: number = 0) {
    if (!this.soundEnabled) return;
    this.resume();
    if (!this.ctx || !this.sfxVolume) return;

    const time = this.ctx.currentTime;
    
    if (bossType === 0) {
      // ==========================================
      // BOSS 1: Defensive Carrier -> Deep warning sound with low-frequency industrial horn/pings (carrier style).
      // ==========================================
      for (let i = 0; i < 3; i++) {
        const startTime = time + i * 1.0;
        
        // Deep low brass foghorn
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const filter = this.ctx.createBiquadFilter();
        
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(80, startTime);
        osc.frequency.linearRampToValueAtTime(70, startTime + 0.85);
        
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(250, startTime);
        
        gain.gain.setValueAtTime(0, startTime);
        gain.gain.linearRampToValueAtTime(0.7, startTime + 0.1);
        gain.gain.exponentialRampToValueAtTime(0.01, startTime + 0.9);
        
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.sfxVolume);
        
        osc.start(startTime);
        osc.stop(startTime + 0.95);
        
        // High industrial warning sonar ping
        const pingOsc = this.ctx.createOscillator();
        const pingGain = this.ctx.createGain();
        pingOsc.type = 'sine';
        pingOsc.frequency.setValueAtTime(1100, startTime + 0.15);
        pingGain.gain.setValueAtTime(0, startTime);
        pingGain.gain.linearRampToValueAtTime(0.25, startTime + 0.15 + 0.05);
        pingGain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.15 + 0.6);
        
        pingOsc.connect(pingGain);
        pingGain.connect(this.sfxVolume);
        
        pingOsc.start(startTime + 0.15);
        pingOsc.stop(startTime + 0.8);
      }
    } else if (bossType === 1) {
      // ==========================================
      // BOSS 2: Fast Aggressive Attacker -> Fast-paced, high-pitched rapid alarm siren (strobe alert style).
      // ==========================================
      for (let i = 0; i < 8; i++) {
        const startTime = time + i * 0.35;
        
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        
        osc.type = 'sawtooth';
        const freq = i % 2 === 0 ? 580 : 720;
        osc.frequency.setValueAtTime(freq, startTime);
        osc.frequency.linearRampToValueAtTime(freq - 120, startTime + 0.3);
        
        gain.gain.setValueAtTime(0, startTime);
        gain.gain.linearRampToValueAtTime(0.45, startTime + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.01, startTime + 0.32);
        
        osc.connect(gain);
        gain.connect(this.sfxVolume);
        
        osc.start(startTime);
        osc.stop(startTime + 0.33);
      }
    } else {
      // ==========================================
      // BOSS 3: Massive Final Titan -> Epic, slow, terrifying doomsday klaxon / deep brass pulses combined with high metallic squeals.
      // ==========================================
      for (let i = 0; i < 4; i++) {
        const startTime = time + i * 0.8;
        
        // Massive Horn
        const lowOsc = this.ctx.createOscillator();
        const lowGain = this.ctx.createGain();
        const lowFilter = this.ctx.createBiquadFilter();
        lowOsc.type = 'sawtooth';
        lowOsc.frequency.setValueAtTime(55, startTime);
        lowOsc.frequency.linearRampToValueAtTime(45, startTime + 0.7);
        lowFilter.type = 'lowpass';
        lowFilter.frequency.setValueAtTime(140, startTime);
        lowGain.gain.setValueAtTime(0, startTime);
        lowGain.gain.linearRampToValueAtTime(0.8, startTime + 0.1);
        lowGain.gain.exponentialRampToValueAtTime(0.01, startTime + 0.75);
        lowOsc.connect(lowFilter);
        lowFilter.connect(lowGain);
        lowGain.connect(this.sfxVolume);
        lowOsc.start(startTime);
        lowOsc.stop(startTime + 0.78);
        
        // High screeching siren
        const highOsc = this.ctx.createOscillator();
        const highGain = this.ctx.createGain();
        highOsc.type = 'triangle';
        highOsc.frequency.setValueAtTime(950, startTime);
        highOsc.frequency.linearRampToValueAtTime(300, startTime + 0.7);
        highGain.gain.setValueAtTime(0, startTime);
        highGain.gain.linearRampToValueAtTime(0.38, startTime + 0.05);
        highGain.gain.exponentialRampToValueAtTime(0.01, startTime + 0.75);
        highOsc.connect(highGain);
        highGain.connect(this.sfxVolume);
        highOsc.start(startTime);
        highOsc.stop(startTime + 0.78);
      }
    }
  }

  playGameOver() {
    if (!this.soundEnabled) return;
    this.resume();
    if (!this.ctx || !this.sfxVolume) return;

    const time = this.ctx.currentTime;
    const notes = [311.13, 293.66, 277.18, 220.00]; // Descending sad tone

    notes.forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, time + idx * 0.15);

      gain.gain.setValueAtTime(0, time + idx * 0.15);
      gain.gain.linearRampToValueAtTime(0.2, time + idx * 0.15 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.01, time + idx * 0.15 + 0.5);

      osc.connect(gain);
      gain.connect(this.sfxVolume!);

      osc.start(time + idx * 0.15);
      osc.stop(time + idx * 0.15 + 0.6);
    });
  }

  startMusic() {
    if (!this.musicEnabled || this.isMusicPlaying) return;
    this.resume();
    if (!this.ctx || !this.musicVolume) return;

    this.isMusicPlaying = true;
    let step = 0;

    // Simple procedural retro-wave bassline
    // Notes: Am - F - G - Em progression
    const bassChords = [
      [55.00, 110.00], // A1, A2
      [43.65, 87.31],  // F1, F2
      [49.00, 98.00],  // G1, G2
      [41.20, 82.41]   // E1, E2
    ];

    const melodyNotes = [
      220.00, 261.63, 329.63, 392.00, // A, C, E, G
      174.61, 220.00, 261.63, 349.23, // F, A, C, F
      196.00, 246.94, 293.66, 392.00, // G, B, D, G
      164.81, 196.00, 246.94, 329.63  // E, G, B, E
    ];

    const playStep = () => {
      if (!this.isMusicPlaying || !this.ctx || !this.musicVolume) return;

      const time = this.ctx.currentTime;
      const chordIndex = Math.floor(step / 8) % 4;
      const beat = step % 8;

      // Play bass note on 1st and 5th beat
      if (beat === 0 || beat === 4) {
        bassChords[chordIndex].forEach((freq) => {
          const osc = this.ctx!.createOscillator();
          const gain = this.ctx!.createGain();

          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, time);

          gain.gain.setValueAtTime(0.3, time);
          gain.gain.exponentialRampToValueAtTime(0.01, time + 0.35);

          osc.connect(gain);
          gain.connect(this.musicVolume!);

          osc.start(time);
          osc.stop(time + 0.4);
          this.musicNode.push(osc);
          this.musicGains.push(gain);
        });
      }

      // Play a simple retro synth melody on off-beats
      if (beat === 2 || beat === 5 || beat === 7) {
        const noteIndex = (chordIndex * 4) + (beat % 4);
        const freq = melodyNotes[noteIndex % melodyNotes.length];

        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, time);

        gain.gain.setValueAtTime(0.12, time);
        gain.gain.exponentialRampToValueAtTime(0.01, time + 0.25);

        osc.connect(gain);
        gain.connect(this.musicVolume);

        osc.start(time);
        osc.stop(time + 0.3);
        this.musicNode.push(osc);
        this.musicGains.push(gain);
      }

      step++;
    };

    // Trigger step every 150ms (100 BPM eighth notes)
    this.musicIntervalId = setInterval(playStep, 150);
  }

  stopMusic() {
    this.isMusicPlaying = false;
    if (this.musicIntervalId) {
      clearInterval(this.musicIntervalId);
      this.musicIntervalId = null;
    }

    this.musicNode.forEach(node => {
      try { node.stop(); } catch(e) {}
    });
    this.musicNode = [];
    this.musicGains = [];
  }

  updateSettings(soundEnabled: boolean, musicEnabled: boolean) {
    this.soundEnabled = soundEnabled;
    this.musicEnabled = musicEnabled;

    if (musicEnabled) {
      this.startMusic();
    } else {
      this.stopMusic();
    }
  }
}

export const gameAudio = new AudioEngine();
