import { AudioBusContext } from './audioTypes';

/**
 * Explosive futuristic plasma/energy boost audio synchronized directly
 * to boost activation, sustained thrust, and release edges.
 */
export class BoostAudio {
  private readonly ctx: AudioContext;
  private readonly bus: AudioBusContext;

  private readonly sustainGain: GainNode;
  private readonly thrusterFilter: BiquadFilterNode;
  private readonly thrusterOsc: OscillatorNode;
  private readonly thrusterOscGain: GainNode;
  private sustainLoopSource: AudioBufferSourceNode | null = null;
  private noiseSource: AudioBufferSourceNode | null = null;

  private wasBoosting = false;
  private unsubReady: (() => void) | null = null;
  private disposed = false;

  constructor(bus: AudioBusContext) {
    this.ctx = bus.ctx;
    this.bus = bus;

    this.sustainGain = this.ctx.createGain();
    this.sustainGain.gain.value = 0;

    this.thrusterFilter = this.ctx.createBiquadFilter();
    this.thrusterFilter.type = 'bandpass';
    this.thrusterFilter.frequency.value = 620;
    this.thrusterFilter.Q.value = 1.1;

    this.thrusterFilter.connect(this.sustainGain);
    this.sustainGain.connect(bus.effectsBus);

    // Harmonic sub-thruster core
    this.thrusterOsc = this.ctx.createOscillator();
    this.thrusterOsc.type = 'sawtooth';
    this.thrusterOsc.frequency.value = 115;

    this.thrusterOscGain = this.ctx.createGain();
    this.thrusterOscGain.gain.value = 0.25;
    this.thrusterOsc.connect(this.thrusterOscGain);
    this.thrusterOscGain.connect(this.sustainGain);
    this.thrusterOsc.start();

    this.attachSources();
    this.unsubReady = bus.onBuffersReady(() => this.attachSources());
  }

  private attachSources(): void {
    if (this.disposed) return;

    if (!this.sustainLoopSource) {
      const buf = this.bus.getBuffer('boostSustainLoop');
      if (buf) {
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        src.connect(this.sustainGain);
        src.start();
        this.sustainLoopSource = src;
      }
    }

    if (!this.noiseSource) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.bus.getWhiteNoiseBuffer();
      noise.loop = true;
      noise.connect(this.thrusterFilter);
      noise.start();
      this.noiseSource = noise;
    }
  }

  private playIgnite(): void {
    const now = this.ctx.currentTime;

    const igniteBuf = this.bus.getBuffer('boostIgnite');
    if (igniteBuf) {
      const src = this.ctx.createBufferSource();
      src.buffer = igniteBuf;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.7, now);
      src.connect(g);
      g.connect(this.bus.effectsBus);
      src.start(now);
    }

    // Deep bass shockwave impact
    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(105, now);
    sub.frequency.exponentialRampToValueAtTime(32, now + 0.34);

    const subG = this.ctx.createGain();
    subG.gain.setValueAtTime(0.55, now);
    subG.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

    sub.connect(subG);
    subG.connect(this.bus.effectsBus);
    sub.start(now);
    sub.stop(now + 0.38);

    // Futuristic electronic energy charging sweep
    const charge = this.ctx.createOscillator();
    charge.type = 'triangle';
    charge.frequency.setValueAtTime(280, now);
    charge.frequency.exponentialRampToValueAtTime(1750, now + 0.24);

    const chargeG = this.ctx.createGain();
    chargeG.gain.setValueAtTime(0.01, now);
    chargeG.gain.linearRampToValueAtTime(0.18, now + 0.04);
    chargeG.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    charge.connect(chargeG);
    chargeG.connect(this.bus.effectsBus);
    charge.start(now);
    charge.stop(now + 0.3);
  }

  private playRelease(): void {
    const now = this.ctx.currentTime;
    const relBuf = this.bus.getBuffer('boostRelease');
    if (relBuf) {
      const src = this.ctx.createBufferSource();
      src.buffer = relBuf;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.42, now);
      src.connect(g);
      g.connect(this.bus.effectsBus);
      src.start(now);
    }

    const vent = this.ctx.createOscillator();
    vent.type = 'sine';
    vent.frequency.setValueAtTime(980, now);
    vent.frequency.exponentialRampToValueAtTime(180, now + 0.25);

    const ventG = this.ctx.createGain();
    ventG.gain.setValueAtTime(0.14, now);
    ventG.gain.exponentialRampToValueAtTime(0.001, now + 0.27);

    vent.connect(ventG);
    ventG.connect(this.bus.effectsBus);
    vent.start(now);
    vent.stop(now + 0.28);
  }

  public update(isBoosting: boolean, speedKmh: number, active: boolean): void {
    if (this.disposed) return;
    const now = this.ctx.currentTime;
    const activeBoost = active && isBoosting;

    if (activeBoost && !this.wasBoosting) {
      this.playIgnite();
    } else if (!activeBoost && this.wasBoosting && active) {
      this.playRelease();
    }
    this.wasBoosting = activeBoost;

    const speedNorm = Math.min(1, Math.max(0, speedKmh / 295));
    this.sustainGain.gain.setTargetAtTime(activeBoost ? 0.52 : 0, now, activeBoost ? 0.045 : 0.08);
    this.thrusterFilter.frequency.setTargetAtTime(480 + speedNorm * 950, now, 0.05);
    this.thrusterOsc.frequency.setTargetAtTime(105 + speedNorm * 110, now, 0.05);
  }

  public reset(): void {
    this.wasBoosting = false;
    this.sustainGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.03);
  }

  public dispose(): void {
    this.disposed = true;
    this.unsubReady?.();
    try {
      this.thrusterOsc.stop();
      this.sustainLoopSource?.stop();
      this.noiseSource?.stop();
    } catch {
      // Ignore already stopped
    }
    this.sustainGain.disconnect();
  }
}
