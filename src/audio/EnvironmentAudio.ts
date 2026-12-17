import { AudioBusContext } from './audioTypes';

/**
 * Immersive racing circuit atmosphere: speed-reactive aerodynamic wind rush,
 * cyber-arena drone, distant crowd ambience, and high-speed arch pass-by whooshes.
 */
export class EnvironmentAudio {
  private readonly ctx: AudioContext;
  private readonly bus: AudioBusContext;

  private readonly windGain: GainNode;
  private readonly windFilter: BiquadFilterNode;
  private readonly circuitGain: GainNode;
  private readonly crowdGain: GainNode;

  private windSource: AudioBufferSourceNode | null = null;
  private windNoiseSource: AudioBufferSourceNode | null = null;
  private circuitSource: AudioBufferSourceNode | null = null;
  private crowdSource: AudioBufferSourceNode | null = null;

  private lastArchBucket = -1;
  private unsubReady: (() => void) | null = null;
  private disposed = false;

  constructor(bus: AudioBusContext) {
    this.ctx = bus.ctx;
    this.bus = bus;

    this.windFilter = this.ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 320;
    this.windFilter.Q.value = 0.75;

    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0;

    this.windFilter.connect(this.windGain);
    this.windGain.connect(bus.environmentBus);

    this.circuitGain = this.ctx.createGain();
    this.circuitGain.gain.value = 0;
    this.circuitGain.connect(bus.environmentBus);

    this.crowdGain = this.ctx.createGain();
    this.crowdGain.gain.value = 0;
    this.crowdGain.connect(bus.environmentBus);

    this.attachLoops();
    this.unsubReady = bus.onBuffersReady(() => this.attachLoops());
  }

  private attachLoops(): void {
    if (this.disposed) return;

    const bind = (
      curr: AudioBufferSourceNode | null,
      key: 'windLoop' | 'circuitAmbienceLoop' | 'crowdAmbienceLoop',
      dest: AudioNode,
    ): AudioBufferSourceNode | null => {
      if (curr) return curr;
      const buf = this.bus.getBuffer(key);
      if (!buf) return null;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.connect(dest);
      src.start();
      return src;
    };

    this.windSource = bind(this.windSource, 'windLoop', this.windGain);
    this.circuitSource = bind(this.circuitSource, 'circuitAmbienceLoop', this.circuitGain);
    this.crowdSource = bind(this.crowdSource, 'crowdAmbienceLoop', this.crowdGain);

    if (!this.windNoiseSource) {
      const wn = this.ctx.createBufferSource();
      wn.buffer = this.bus.getWhiteNoiseBuffer();
      wn.loop = true;
      wn.connect(this.windFilter);
      wn.start();
      this.windNoiseSource = wn;
    }
  }

  private triggerArchPassWhoosh(speedNorm: number): void {
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340 + speedNorm * 280, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.16);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.055 * speedNorm, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    osc.connect(g);
    g.connect(this.bus.environmentBus);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public setShowroomMode(active: boolean): void {
    if (this.disposed) return;
    const now = this.ctx.currentTime;
    this.windGain.gain.setTargetAtTime(0, now, 0.08);
    this.crowdGain.gain.setTargetAtTime(0, now, 0.1);
    this.circuitGain.gain.setTargetAtTime(active ? 0.075 : 0, now, 0.18);
    this.lastArchBucket = -1;
  }

  public update(speedKmh: number, trackS: number, totalLength: number, isCockpit: boolean, active: boolean): void {
    if (this.disposed) return;
    const now = this.ctx.currentTime;

    if (!active) {
      this.windGain.gain.setTargetAtTime(0, now, 0.08);
      this.circuitGain.gain.setTargetAtTime(0, now, 0.12);
      this.crowdGain.gain.setTargetAtTime(0, now, 0.12);
      this.lastArchBucket = -1;
      return;
    }

    const speedNorm = Math.min(1, Math.max(0, speedKmh / 290));
    const cockpitDamp = isCockpit ? 0.52 : 1.0;

    // Aerodynamic wind rush increases nonlinearly with speed
    const windLevel = Math.pow(speedNorm, 1.35) * 0.42 * cockpitDamp;
    this.windGain.gain.setTargetAtTime(windLevel, now, 0.07);
    this.windFilter.frequency.setTargetAtTime(220 + speedNorm * 1450, now, 0.07);
    if (this.windSource) {
      this.windSource.playbackRate.setTargetAtTime(0.75 + speedNorm * 0.75, now, 0.07);
    }

    // Circuit cyber-arena drone + distant crowd atmosphere
    this.circuitGain.gain.setTargetAtTime(0.18 * cockpitDamp, now, 0.15);
    this.crowdGain.gain.setTargetAtTime((0.08 + speedNorm * 0.05) * cockpitDamp, now, 0.15);

    // Subtle trackside overhead arch Doppler pass-by cue at speed (> 90 km/h)
    const archSpacing = totalLength / 26;
    const bucket = Math.floor(trackS / archSpacing);
    if (this.lastArchBucket !== -1 && bucket !== this.lastArchBucket && speedKmh > 90) {
      this.triggerArchPassWhoosh(speedNorm);
    }
    this.lastArchBucket = bucket;
  }

  public dispose(): void {
    this.disposed = true;
    this.unsubReady?.();
    try {
      this.windSource?.stop();
      this.windNoiseSource?.stop();
      this.circuitSource?.stop();
      this.crowdSource?.stop();
    } catch {
      // Ignore already stopped
    }
    this.windGain.disconnect();
    this.circuitGain.disconnect();
    this.crowdGain.disconnect();
  }
}
