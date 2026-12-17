import { AudioBusContext } from './audioTypes';

export interface TireTelemetryInput {
  speedKmh: number;
  lateralSpeed: number;
  isDrifting: boolean;
  handbrake: boolean;
  steerAngleRad: number;
  surfaceZone: 'road' | 'kerbs' | 'runoff';
  active: boolean;
}

/**
 * Dynamic speed- and slip-reactive tire rolling, corner screech, drift squeal,
 * kerb rumble, and off-road gravel/grass surface audio.
 */
export class TireAudio {
  private readonly ctx: AudioContext;
  private readonly bus: AudioBusContext;

  private readonly rollGain: GainNode;
  private readonly screechGain: GainNode;
  private readonly screechFilter: BiquadFilterNode;
  private readonly screechPanner: StereoPannerNode;
  private readonly gravelGain: GainNode;
  private readonly grassGain: GainNode;
  private readonly kerbOsc: OscillatorNode;
  private readonly kerbGain: GainNode;

  private rollSource: AudioBufferSourceNode | null = null;
  private screechSource: AudioBufferSourceNode | null = null;
  private gravelSource: AudioBufferSourceNode | null = null;
  private grassSource: AudioBufferSourceNode | null = null;

  private unsubReady: (() => void) | null = null;
  private disposed = false;

  constructor(bus: AudioBusContext) {
    this.ctx = bus.ctx;
    this.bus = bus;

    this.rollGain = this.ctx.createGain();
    this.rollGain.gain.value = 0;
    this.rollGain.connect(bus.effectsBus);

    this.screechFilter = this.ctx.createBiquadFilter();
    this.screechFilter.type = 'bandpass';
    this.screechFilter.frequency.value = 1180;
    this.screechFilter.Q.value = 2.4;

    this.screechGain = this.ctx.createGain();
    this.screechGain.gain.value = 0;

    this.screechPanner = this.ctx.createStereoPanner();
    this.screechPanner.pan.value = 0;

    this.screechFilter.connect(this.screechGain);
    this.screechGain.connect(this.screechPanner);
    this.screechPanner.connect(bus.effectsBus);

    this.gravelGain = this.ctx.createGain();
    this.gravelGain.gain.value = 0;
    this.gravelGain.connect(bus.effectsBus);

    this.grassGain = this.ctx.createGain();
    this.grassGain.gain.value = 0;
    this.grassGain.connect(bus.effectsBus);

    // Subtle kerb rib buzz
    this.kerbOsc = this.ctx.createOscillator();
    this.kerbOsc.type = 'sawtooth';
    this.kerbOsc.frequency.value = 68;
    const kerbLp = this.ctx.createBiquadFilter();
    kerbLp.type = 'lowpass';
    kerbLp.frequency.value = 190;
    this.kerbGain = this.ctx.createGain();
    this.kerbGain.gain.value = 0;
    this.kerbOsc.connect(kerbLp);
    kerbLp.connect(this.kerbGain);
    this.kerbGain.connect(bus.effectsBus);
    this.kerbOsc.start();

    this.attachLoops();
    this.unsubReady = bus.onBuffersReady(() => this.attachLoops());
  }

  private attachLoops(): void {
    if (this.disposed) return;

    const bindLoop = (
      current: AudioBufferSourceNode | null,
      key: 'tireRollLoop' | 'tireScreechLoop' | 'tireGravelLoop' | 'tireGrassLoop',
      dest: AudioNode,
    ): AudioBufferSourceNode | null => {
      if (current) return current;
      const buf = this.bus.getBuffer(key);
      if (!buf) return null;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.connect(dest);
      src.start();
      return src;
    };

    this.rollSource = bindLoop(this.rollSource, 'tireRollLoop', this.rollGain);
    this.screechSource = bindLoop(this.screechSource, 'tireScreechLoop', this.screechFilter);
    this.gravelSource = bindLoop(this.gravelSource, 'tireGravelLoop', this.gravelGain);
    this.grassSource = bindLoop(this.grassSource, 'tireGrassLoop', this.grassGain);
  }

  public update(state: TireTelemetryInput): void {
    if (this.disposed) return;
    const now = this.ctx.currentTime;

    if (!state.active || state.speedKmh < 1.5) {
      this.rollGain.gain.setTargetAtTime(0, now, 0.06);
      this.screechGain.gain.setTargetAtTime(0, now, 0.05);
      this.gravelGain.gain.setTargetAtTime(0, now, 0.06);
      this.grassGain.gain.setTargetAtTime(0, now, 0.06);
      this.kerbGain.gain.setTargetAtTime(0, now, 0.04);
      return;
    }

    const speedNorm = Math.min(1, Math.max(0, state.speedKmh / 270));
    const onPaved = state.surfaceZone === 'road' || state.surfaceZone === 'kerbs';

    // 1. Normal & High-Speed Tire Rolling
    const rollTarget = onPaved ? 0.06 + speedNorm * 0.28 : 0.04;
    this.rollGain.gain.setTargetAtTime(rollTarget, now, 0.05);
    if (this.rollSource) {
      this.rollSource.playbackRate.setTargetAtTime(0.68 + speedNorm * 0.98, now, 0.06);
    }

    // 2. Tire Screech / Drift / Handbrake Squeal (ZERO screech when driving normally!)
    const absLat = Math.abs(state.lateralSpeed);
    const slipThreshold = 2.6;
    const lateralSlip = Math.max(0, (absLat - slipThreshold) / 7.5);
    const handbrakeSlip = state.handbrake && state.speedKmh > 18 ? 0.62 : 0;
    const driftBoost = state.isDrifting && state.speedKmh > 22 ? 0.32 : 0;
    const totalSlip = Math.min(1, lateralSlip + handbrakeSlip + driftBoost);

    const screechTarget = onPaved && totalSlip > 0.04 ? totalSlip * (0.24 + speedNorm * 0.22) : 0;
    this.screechGain.gain.setTargetAtTime(screechTarget, now, 0.045);
    this.screechFilter.frequency.setTargetAtTime(1020 + totalSlip * 460 + speedNorm * 280, now, 0.05);
    this.screechPanner.pan.setTargetAtTime(
      Math.max(-0.4, Math.min(0.4, -state.steerAngleRad * 0.8)),
      now,
      0.06,
    );
    if (this.screechSource) {
      this.screechSource.playbackRate.setTargetAtTime(0.92 + totalSlip * 0.24, now, 0.05);
    }

    // 3. Kerb Rumble
    const onKerbs = state.surfaceZone === 'kerbs' && state.speedKmh > 12;
    this.kerbOsc.frequency.setTargetAtTime(52 + speedNorm * 45, now, 0.04);
    this.kerbGain.gain.setTargetAtTime(onKerbs ? 0.08 + speedNorm * 0.09 : 0, now, 0.04);

    // 4. Off-Road Shoulder Gravel & Grass Texture
    const offRoadFactor = state.surfaceZone === 'runoff' ? Math.min(1, state.speedKmh / 140) : 0;
    this.gravelGain.gain.setTargetAtTime(offRoadFactor * 0.36, now, 0.06);
    this.grassGain.gain.setTargetAtTime(offRoadFactor * 0.22, now, 0.06);
  }

  public dispose(): void {
    this.disposed = true;
    this.unsubReady?.();
    try {
      this.kerbOsc.stop();
      this.rollSource?.stop();
      this.screechSource?.stop();
      this.gravelSource?.stop();
      this.grassSource?.stop();
    } catch {
      // Ignore already stopped
    }
    this.rollGain.disconnect();
    this.screechGain.disconnect();
    this.gravelGain.disconnect();
    this.grassGain.disconnect();
    this.kerbGain.disconnect();
  }
}
