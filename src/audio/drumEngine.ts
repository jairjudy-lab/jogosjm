import { DrumKitPresetId, DrumPieceId, MusicStyle } from '../types/game';

export interface DrumPieceMeta {
  id: DrumPieceId;
  label: string;
  shortLabel: string;
  keyHint: string;
  altKeys: string[];
  color: string;
}

export const DRUM_PIECES: DrumPieceMeta[] = [
  { id: 'hihat', label: 'Chimbal', shortLabel: 'Chimbal', keyHint: 'D', altKeys: ['d', 'h'], color: '#EAB308' },
  { id: 'crash', label: 'Prato de Ataque', shortLabel: 'Ataque', keyHint: 'E', altKeys: ['e', 'c'], color: '#F59E0B' },
  { id: 'snare', label: 'Caixa', shortLabel: 'Caixa', keyHint: 'F', altKeys: ['f', 's'], color: '#E2E8F0' },
  { id: 'kick', label: 'Bumbo', shortLabel: 'Bumbo', keyHint: 'Espaço', altKeys: [' ', 'b'], color: '#D4AF37' },
  { id: 'tom1', label: 'Tom 1', shortLabel: 'Tom 1', keyHint: 'J', altKeys: ['j', 't'], color: '#94A3B8' },
  { id: 'tom2', label: 'Tom 2', shortLabel: 'Tom 2', keyHint: 'K', altKeys: ['k', 'y'], color: '#64748B' },
  { id: 'floor', label: 'Surdo', shortLabel: 'Surdo', keyHint: 'L', altKeys: ['l', 'g'], color: '#CBD5E1' },
  { id: 'ride', label: 'Prato de Condução', shortLabel: 'Condução', keyHint: 'I', altKeys: ['i', 'r'], color: '#FBBF24' },
];

export const KIT_PRESETS: { id: DrumKitPresetId; name: string; description: string }[] = [
  { id: 'rock-studio', name: 'Rock Studio Maple', description: 'Bumbo encorpado, caixa estalada e pratos brilhantes' },
  { id: 'vintage-60s', name: 'Vintage 60s Mahogany', description: 'Graves quentes orgânicos, caixa seca e pratos suaves' },
  { id: 'metal-arena', name: 'Metal Arena Punch', description: 'Ataque definido no bumbo, caixa cortante e sustain curto' },
  { id: 'jazz-bossa', name: 'Jazz & Bossa Acoustic', description: 'Bumbo aberto 18", caixa sensível e ride cristalino' },
];

class StudioDrumAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private customBuffers: Partial<Record<DrumPieceId, AudioBuffer>> = {};

  public masterVolume = 0.85;
  public kitPreset: DrumKitPresetId = 'rock-studio';
  public hihatOpen = false;
  public pieceVolumes: Record<DrumPieceId, number> = {
    kick: 0.95,
    snare: 0.9,
    tom1: 0.85,
    tom2: 0.85,
    floor: 0.9,
    hihat: 0.8,
    crash: 0.8,
    ride: 0.82,
  };

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx({ latencyHint: 'interactive' });

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.setValueAtTime(-12, this.ctx.currentTime);
      this.compressor.knee.setValueAtTime(14, this.ctx.currentTime);
      this.compressor.ratio.setValueAtTime(4, this.ctx.currentTime);
      this.compressor.attack.setValueAtTime(0.003, this.ctx.currentTime);
      this.compressor.release.setValueAtTime(0.18, this.ctx.currentTime);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.masterVolume, this.ctx.currentTime);

      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.noiseBuffer = this.createNoiseBuffer(this.ctx, 2.0);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public unlock() {
    this.ensureContext();
  }

  public setMasterVolume(val: number) {
    this.masterVolume = Math.max(0, Math.min(1, val));
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setValueAtTime(this.masterVolume, this.ctx.currentTime);
    }
  }

  public setPieceVolume(piece: DrumPieceId, val: number) {
    this.pieceVolumes[piece] = Math.max(0, Math.min(1.2, val));
  }

  public async loadCustomSample(piece: DrumPieceId, dataUrl: string): Promise<boolean> {
    const ctx = this.ensureContext();
    if (!ctx) return false;
    try {
      const res = await fetch(dataUrl);
      const arr = await res.arrayBuffer();
      const decoded = await ctx.decodeAudioData(arr);
      this.customBuffers[piece] = decoded;
      return true;
    } catch {
      return false;
    }
  }

  public clearCustomSample(piece: DrumPieceId) {
    delete this.customBuffers[piece];
  }

  private createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  public getAudioTime(): number {
    const ctx = this.ensureContext();
    return ctx ? ctx.currentTime : 0;
  }

  public trigger(piece: DrumPieceId, velocity = 1.0, scheduledTime?: number) {
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor) return;

    const now = scheduledTime ?? ctx.currentTime;
    const normVel = Math.max(0.18, Math.min(1.15, velocity));
    const vol = (this.pieceVolumes[piece] ?? 0.85) * normVel;

    // Play custom sample if registered by admin
    const customBuf = this.customBuffers[piece];
    if (customBuf) {
      const src = ctx.createBufferSource();
      src.buffer = customBuf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1800 + normVel * 14000, now);
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol, now);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.compressor);
      src.start(now);
      return;
    }

    switch (piece) {
      case 'kick':
        this.playKick(ctx, now, vol, normVel);
        break;
      case 'snare':
        this.playSnare(ctx, now, vol, normVel);
        break;
      case 'tom1':
        this.playTom(ctx, now, vol, 'high', normVel);
        break;
      case 'tom2':
        this.playTom(ctx, now, vol, 'mid', normVel);
        break;
      case 'floor':
        this.playTom(ctx, now, vol, 'floor', normVel);
        break;
      case 'hihat':
        this.playHiHat(ctx, now, vol, this.hihatOpen);
        break;
      case 'crash':
        this.playCrash(ctx, now, vol);
        break;
      case 'ride':
        this.playRide(ctx, now, vol);
        break;
    }
  }

  private playKick(ctx: AudioContext, t: number, vol: number, normVel = 1.0) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    const startHz =
      this.kitPreset === 'metal-arena' ? 175 :
      this.kitPreset === 'vintage-60s' ? 120 :
      this.kitPreset === 'jazz-bossa' ? 140 : 150;

    const endHz =
      this.kitPreset === 'jazz-bossa' ? 58 :
      this.kitPreset === 'vintage-60s' ? 48 : 42;

    const decay =
      this.kitPreset === 'metal-arena' ? 0.28 :
      this.kitPreset === 'vintage-60s' ? 0.38 : 0.42;

    osc.type = 'sine';
    osc.frequency.setValueAtTime(startHz * (0.9 + normVel * 0.14), t);
    osc.frequency.exponentialRampToValueAtTime(endHz, t + 0.085);

    gain.gain.setValueAtTime(vol * 1.12, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + decay);

    osc.connect(gain);
    gain.connect(this.compressor!);
    osc.start(t);
    osc.stop(t + decay + 0.02);

    // Beater click transient scales with velocity
    if (this.noiseBuffer) {
      const click = ctx.createBufferSource();
      click.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime((this.kitPreset === 'metal-arena' ? 3600 : 2100) * (0.75 + normVel * 0.35), t);
      filter.Q.setValueAtTime(1.5, t);

      const cg = ctx.createGain();
      const clickLevel = (this.kitPreset === 'metal-arena' ? 0.45 : this.kitPreset === 'vintage-60s' ? 0.14 : 0.28) * normVel;
      cg.gain.setValueAtTime(vol * clickLevel, t);
      cg.gain.exponentialRampToValueAtTime(0.001, t + 0.032);

      click.connect(filter);
      filter.connect(cg);
      cg.connect(this.compressor!);
      click.start(t);
      click.stop(t + 0.04);
    }
  }

  private playSnare(ctx: AudioContext, t: number, vol: number, normVel = 1.0) {
    // Shell body tone
    const osc = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    osc.type = 'triangle';

    const bodyHz =
      this.kitPreset === 'metal-arena' ? 215 :
      this.kitPreset === 'vintage-60s' ? 168 :
      this.kitPreset === 'jazz-bossa' ? 195 : 186;

    osc.frequency.setValueAtTime(bodyHz * (1.25 + normVel * 0.15), t);
    osc.frequency.exponentialRampToValueAtTime(bodyHz, t + 0.045);

    bodyGain.gain.setValueAtTime(vol * 0.65, t);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);

    osc.connect(bodyGain);
    bodyGain.connect(this.compressor!);
    osc.start(t);
    osc.stop(t + 0.18);

    // Snare wires noise burst (harder hits produce crisper high-frequency snap)
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;

      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(this.kitPreset === 'vintage-60s' ? 1100 : 1450, t);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(3200 + normVel * 9500, t);

      const bp = ctx.createBiquadFilter();
      bp.type = 'peaking';
      bp.frequency.setValueAtTime(3200, t);
      bp.gain.setValueAtTime(3 + normVel * 3, t);

      const ng = ctx.createGain();
      const wireDecay = (this.kitPreset === 'vintage-60s' ? 0.15 : this.kitPreset === 'metal-arena' ? 0.24 : 0.21) * (0.8 + normVel * 0.25);
      ng.gain.setValueAtTime(vol * 0.85, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + wireDecay);

      noise.connect(hp);
      hp.connect(lp);
      lp.connect(bp);
      bp.connect(ng);
      ng.connect(this.compressor!);
      noise.start(t);
      noise.stop(t + wireDecay + 0.02);
    }
  }

  private playTom(ctx: AudioContext, t: number, vol: number, size: 'high' | 'mid' | 'floor', normVel = 1.0) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    const baseMap = {
      high: this.kitPreset === 'jazz-bossa' ? 196 : 165,
      mid: this.kitPreset === 'jazz-bossa' ? 148 : 122,
      floor: this.kitPreset === 'jazz-bossa' ? 98 : 80,
    };
    const decayMap = {
      high: this.kitPreset === 'metal-arena' ? 0.28 : 0.36,
      mid: this.kitPreset === 'metal-arena' ? 0.34 : 0.44,
      floor: this.kitPreset === 'metal-arena' ? 0.42 : 0.56,
    };

    const targetHz = baseMap[size];
    const decay = decayMap[size];

    osc.type = 'sine';
    osc.frequency.setValueAtTime(targetHz * 1.48, t);
    osc.frequency.exponentialRampToValueAtTime(targetHz, t + 0.09);

    gain.gain.setValueAtTime(vol * 0.9, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + decay);

    osc.connect(gain);
    gain.connect(this.compressor!);
    osc.start(t);
    osc.stop(t + decay + 0.02);

    // Subtle stick attack
    if (this.noiseBuffer) {
      const atk = ctx.createBufferSource();
      atk.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(size === 'high' ? 1800 : size === 'mid' ? 1350 : 950, t);
      const ag = ctx.createGain();
      ag.gain.setValueAtTime(vol * 0.22, t);
      ag.gain.exponentialRampToValueAtTime(0.001, t + 0.025);
      atk.connect(bp);
      bp.connect(ag);
      ag.connect(this.compressor!);
      atk.start(t);
      atk.stop(t + 0.03);
    }
  }

  private playMetallicPartials(
    ctx: AudioContext,
    t: number,
    vol: number,
    ratios: number[],
    baseFreq: number,
    decay: number,
    hpFreq: number
  ) {
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(hpFreq, t);

    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + decay);

    hp.connect(g);
    g.connect(this.compressor!);

    ratios.forEach((r) => {
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(baseFreq * r, t);
      const og = ctx.createGain();
      og.gain.setValueAtTime(0.14, t);
      osc.connect(og);
      og.connect(hp);
      osc.start(t);
      osc.stop(t + decay + 0.02);
    });

    if (this.noiseBuffer) {
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.55, t);
      n.connect(ng);
      ng.connect(hp);
      n.start(t);
      n.stop(t + decay + 0.02);
    }
  }

  private playHiHat(ctx: AudioContext, t: number, vol: number, open: boolean) {
    const decay = open ? 0.42 : 0.075;
    const base = this.kitPreset === 'vintage-60s' ? 310 : 370;
    this.playMetallicPartials(ctx, t, vol * 0.45, [1, 1.34, 1.62, 2.08, 2.53, 3.12], base, decay, 6200);
  }

  private playCrash(ctx: AudioContext, t: number, vol: number) {
    const decay = this.kitPreset === 'vintage-60s' ? 1.15 : 1.35;
    const base = this.kitPreset === 'metal-arena' ? 350 : 295;
    this.playMetallicPartials(ctx, t, vol * 0.55, [1, 1.27, 1.54, 1.97, 2.41, 2.95], base, decay, 3400);
  }

  private playRide(ctx: AudioContext, t: number, vol: number) {
    const decay = this.kitPreset === 'jazz-bossa' ? 1.2 : 0.95;
    const base = this.kitPreset === 'jazz-bossa' ? 380 : 440;
    this.playMetallicPartials(ctx, t, vol * 0.48, [1, 1.41, 1.79, 2.24, 2.81], base, decay, 4200);

    // Ride stick ping
    const ping = ctx.createOscillator();
    const pg = ctx.createGain();
    ping.type = 'sine';
    ping.frequency.setValueAtTime(this.kitPreset === 'metal-arena' ? 2450 : 1980, t);
    pg.gain.setValueAtTime(vol * 0.25, t);
    pg.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    ping.connect(pg);
    pg.connect(this.compressor!);
    ping.start(t);
    ping.stop(t + 0.16);
  }

  public playMetronomeClick(accent: boolean, scheduledTime?: number) {
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor) return;
    const t = scheduledTime ?? ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(accent ? 1320 : 880, t);
    g.gain.setValueAtTime(accent ? 0.35 : 0.2, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
    osc.connect(g);
    g.connect(this.compressor);
    osc.start(t);
    osc.stop(t + 0.055);
  }

  public playBackingPulse(style: MusicStyle, rootHz: number, stepInBar: number, scheduledTime: number) {
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor) return;

    // Bass note on beats 1 & 3 (or syncopated for Funk/Samba)
    const playBass =
      style === 'Funk' ? stepInBar === 0 || stepInBar === 6 || stepInBar === 10 :
      style === 'Samba' ? stepInBar === 0 || stepInBar === 6 || stepInBar === 8 || stepInBar === 14 :
      stepInBar === 0 || stepInBar === 8;

    if (playBass) {
      const bass = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const g = ctx.createGain();

      bass.type = style === 'Metal' || style === 'Rock' ? 'sawtooth' : 'triangle';
      const freq = stepInBar === 8 && style !== 'Metal' ? rootHz * 1.5 : rootHz;
      bass.frequency.setValueAtTime(freq, scheduledTime);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(style === 'Metal' ? 520 : 380, scheduledTime);

      g.gain.setValueAtTime(0.22, scheduledTime);
      g.gain.exponentialRampToValueAtTime(0.001, scheduledTime + 0.24);

      bass.connect(filter);
      filter.connect(g);
      g.connect(this.compressor);
      bass.start(scheduledTime);
      bass.stop(scheduledTime + 0.26);
    }

    // Subtle harmonic chord pad on beat 1 of bar
    if (stepInBar === 0) {
      const chordRatios = style === 'Jazz' || style === 'Blues' ? [2, 2.38, 3, 3.56] : [2, 2.5, 3];
      chordRatios.forEach((ratio) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(rootHz * ratio, scheduledTime);
        g.gain.setValueAtTime(0.045, scheduledTime);
        g.gain.exponentialRampToValueAtTime(0.001, scheduledTime + 0.55);
        osc.connect(g);
        g.connect(this.compressor!);
        osc.start(scheduledTime);
        osc.stop(scheduledTime + 0.58);
      });
    }
  }

  public getCurrentTime(): number {
    return this.ctx ? this.ctx.currentTime : 0;
  }
}

export const drumEngine = new StudioDrumAudioEngine();
