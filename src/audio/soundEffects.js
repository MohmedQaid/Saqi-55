/**
 * SAQI 55 — Procedural Desert & Irrigation Sound Effects (Web Audio API)
 * STRICTLY NO MUSIC: Zero melodies, zero background loops, zero musical chords.
 * Only authentic physical/environmental sound effects (sand footsteps, desert breeze,
 * metallic hand valve turn, water bubblers, 10L bucket water fill, salt pen pip, flow meter tick).
 */

const MUTE_STORAGE_KEY = 'saqi55_sfx_muted_v1';

class SoundEffectsEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.bubblerNode = null;
    this.bucketFillNodes = null;
    this.noiseBuffer = null;

    try {
      this.muted = localStorage.getItem(MUTE_STORAGE_KEY) === '1';
    } catch {
      this.muted = false;
    }
  }

  ensureContext() {
    if (this.muted || typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.noiseBuffer && this.ctx) {
      this.noiseBuffer = this.createPinkNoiseBuffer(2.0);
    }
    return this.ctx;
  }

  createPinkNoiseBuffer(seconds = 2.0) {
    const sampleRate = this.ctx.sampleRate;
    const length = Math.floor(sampleRate * seconds);
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const output = buffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.08;
      b6 = white * 0.115926;
    }
    return buffer;
  }

  setMuted(nextMuted) {
    this.muted = Boolean(nextMuted);
    try {
      localStorage.setItem(MUTE_STORAGE_KEY, this.muted ? '1' : '0');
    } catch {
      // ignore
    }
    if (this.muted) {
      this.stopBubblers();
      this.stopBucketFill();
    }
    return this.muted;
  }

  toggleMuted() {
    return this.setMuted(!this.muted);
  }

  isMuted() {
    return this.muted;
  }

  /** Crisp mechanical button click */
  playTap() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.032);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.038);
  }

  /** Soft dry sand crunch footstep */
  playSandFootstep() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(950 + Math.random() * 260, now);
    filter.Q.setValueAtTime(1.5, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.065, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);

    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(now, Math.random() * 1.2, 0.11);
  }

  /** Gentle desert breeze gust across sand dunes */
  playDesertWindGust() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(340, now);
    filter.frequency.linearRampToValueAtTime(520, now + 0.55);
    filter.frequency.linearRampToValueAtTime(280, now + 1.3);
    filter.Q.setValueAtTime(2.6, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.045, now + 0.45);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.35);

    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(now, Math.random() * 0.5, 1.4);
  }

  /** Metallic hand-valve wheel turn & detent */
  playValveTurn(opening = true) {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Two mechanical wheel turns
    [0, 0.14].forEach((offset, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      const startF = opening ? 140 + idx * 30 : 185 - idx * 30;
      const endF = opening ? 210 + idx * 35 : 120 - idx * 20;
      osc.frequency.setValueAtTime(startF, now + offset);
      osc.frequency.linearRampToValueAtTime(endF, now + offset + 0.09);

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(680, now + offset);
      filter.Q.setValueAtTime(4.0, now + offset);

      gain.gain.setValueAtTime(0.08, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.11);

      osc.connect(filter).connect(gain).connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.12);
    });
  }

  /** Start continuous pressurized water bubbler sound while section valve is open */
  startBubblers(heavyFlow = false) {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    this.stopBubblers();

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(heavyFlow ? 780 : 620, ctx.currentTime);
    filter.Q.setValueAtTime(1.8, ctx.currentTime);

    // Subtle LFO modulating water bubbling turbulence (not tonal/musical)
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.setValueAtTime(heavyFlow ? 9.5 : 6.8, ctx.currentTime);
    lfoGain.gain.setValueAtTime(180, ctx.currentTime);
    lfo.connect(lfoGain).connect(filter.frequency);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(heavyFlow ? 0.085 : 0.055, ctx.currentTime + 0.25);

    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start();
    lfo.start();

    this.bubblerNode = { src, lfo, gain };
  }

  stopBubblers() {
    if (!this.bubblerNode || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      this.bubblerNode.gain.gain.setValueAtTime(this.bubblerNode.gain.gain.value, now);
      this.bubblerNode.gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.18);
      this.bubblerNode.src.stop(now + 0.2);
      this.bubblerNode.lfo.stop(now + 0.2);
    } catch {
      // ignore already stopped
    }
    this.bubblerNode = null;
  }

  /**
   * 10-Liter plastic bucket filling from bubbler over 10 seconds:
   * Filtered water stream whose cavity resonance rises naturally as water level fills the bucket.
   */
  startBucketFill() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    this.stopBucketFill();

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(420, ctx.currentTime);
    filter.Q.setValueAtTime(3.4, ctx.currentTime);

    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.setValueAtTime(11, ctx.currentTime);
    lfoGain.gain.setValueAtTime(95, ctx.currentTime);
    lfo.connect(lfoGain).connect(filter.frequency);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.095, ctx.currentTime + 0.15);

    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start();
    lfo.start();

    this.bucketFillNodes = { src, lfo, filter, gain };
  }

  updateBucketFillProgress(progress0to1) {
    if (!this.bucketFillNodes || !this.ctx) return;
    const clamped = Math.min(1, Math.max(0, progress0to1));
    // Rising water column inside bucket shifts resonant splash frequency upward (420 Hz -> 980 Hz)
    this.bucketFillNodes.filter.frequency.setTargetAtTime(
      420 + clamped * 560,
      this.ctx.currentTime,
      0.08
    );
  }

  stopBucketFill() {
    if (!this.bucketFillNodes || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      this.bucketFillNodes.gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.15);
      this.bucketFillNodes.src.stop(now + 0.17);
      this.bucketFillNodes.lfo.stop(now + 0.17);
    } catch {
      // ignore
    }
    this.bucketFillNodes = null;
  }

  /** Short digital LCD salinity meter reading lock pip (not musical) */
  playMeterBeep() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(2350, now);
    gain.gain.setValueAtTime(0.075, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.075);
  }

  /** Mechanical well flow-meter tick / quota breach ratchet alert */
  playMeterTick(isAlert = false) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(isAlert ? 320 : 620, now);
    gain.gain.setValueAtTime(isAlert ? 0.075 : 0.025, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isAlert ? 0.09 : 0.022));
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + (isAlert ? 0.095 : 0.025));
  }
}

export const sfx = new SoundEffectsEngine();
