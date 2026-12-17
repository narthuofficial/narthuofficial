import { AudioBusContext } from './audioTypes';

export interface EngineTelemetryInput {
  rpm: number;            // 950 .. 8200
  speedKmh: number;
  throttle: number;       // 0 .. 1
  brake: number;          // 0 .. 1
  steerAngleRad: number;
  gear: 'R' | 'N' | '1' | '2' | '3' | '4' | '5' | '6';
  isBoosting: boolean;
  isCockpit: boolean;
  active: boolean;        // True in race mode, false in showroom
}

function makeDriveCurve(amount = 28): Float32Array<ArrayBuffer> {
  const n = 512;
  const buf = new ArrayBuffer(n * 4);
  const curve = new Float32Array(buf);
  const k = amount;
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = ((3 + k) * x * 20 * (Math.PI / 180)) / (Math.PI + k * Math.abs(x));
  }
  return curve;
}

const GEAR_ORDER: Record<EngineTelemetryInput['gear'], number> = {
  R: -1,
  N: 0,
  '1': 1,
  '2': 2,
  '3': 3,
  '4': 4,
  '5': 5,
  '6': 6,
};

/**
 * Multi-layered futuristic hybrid electric-turbine drivetrain + synchronized gear shift SFX.
 */
export class EngineAudio {
  private readonly ctx: AudioContext;
  private readonly bus: AudioBusContext;

  private readonly masterEngineGain: GainNode;
  private readonly cabinFilter: BiquadFilterNode;
  private readonly panner: StereoPannerNode;

  // Layer 1: Deep electric motor hum + sub-harmonic bass
  private readonly subOsc: OscillatorNode;
  private readonly motorOsc: OscillatorNode;
  private readonly motorFilter: BiquadFilterNode;
  private readonly motorGain: GainNode;

  // Layer 2: Layered mechanical growl (driven saw + loop sample)
  private readonly growlOsc: OscillatorNode;
  private readonly driveShaper: WaveShaperNode;
  private readonly growlFilter: BiquadFilterNode;
  private readonly growlGain: GainNode;
  private mechLoopSource: AudioBufferSourceNode | null = null;
  private readonly mechLoopGain: GainNode;
  private accelLoopSource: AudioBufferSourceNode | null = null;
  private readonly accelLoopGain: GainNode;

  // Layer 3: High-pitched dual electric turbine whine
  private readonly turbineOsc1: OscillatorNode;
  private readonly turbineOsc2: OscillatorNode;
  private readonly turbineFilter: BiquadFilterNode;
  private readonly turbineGain: GainNode;

  private shiftDipMultiplier = 1.0;
  private shiftDipUntil = 0;
  private lastGear: EngineTelemetryInput['gear'] = 'N';
  private lastShiftTime = 0;
  private unsubReady: (() => void) | null = null;
  private disposed = false;

  constructor(bus: AudioBusContext) {
    this.ctx = bus.ctx;
    this.bus = bus;

    this.masterEngineGain = this.ctx.createGain();
    this.masterEngineGain.gain.value = 0;

    this.cabinFilter = this.ctx.createBiquadFilter();
    this.cabinFilter.type = 'lowpass';
    this.cabinFilter.frequency.value = 14000;
    this.cabinFilter.Q.value = 0.7;

    this.panner = this.ctx.createStereoPanner();
    this.panner.pan.value = 0;

    this.masterEngineGain.connect(this.cabinFilter);
    this.cabinFilter.connect(this.panner);
    this.panner.connect(bus.engineBus);

    // Layer 1: Deep electric motor hum
    this.subOsc = this.ctx.createOscillator();
    this.subOsc.type = 'sine';
    this.subOsc.frequency.value = 42;

    this.motorOsc = this.ctx.createOscillator();
    this.motorOsc.type = 'triangle';
    this.motorOsc.frequency.value = 84;

    this.motorFilter = this.ctx.createBiquadFilter();
    this.motorFilter.type = 'lowpass';
    this.motorFilter.frequency.value = 320;
    this.motorFilter.Q.value = 1.4;

    this.motorGain = this.ctx.createGain();
    this.motorGain.gain.value = 0.28;

    this.subOsc.connect(this.motorFilter);
    this.motorOsc.connect(this.motorFilter);
    this.motorFilter.connect(this.motorGain);
    this.motorGain.connect(this.masterEngineGain);

    // Layer 2: Layered mechanical growl
    this.growlOsc = this.ctx.createOscillator();
    this.growlOsc.type = 'sawtooth';
    this.growlOsc.frequency.value = 64;

    this.driveShaper = this.ctx.createWaveShaper();
    this.driveShaper.curve = makeDriveCurve(24);
    this.driveShaper.oversample = '2x';

    this.growlFilter = this.ctx.createBiquadFilter();
    this.growlFilter.type = 'lowpass';
    this.growlFilter.frequency.value = 540;
    this.growlFilter.Q.value = 2.0;

    this.growlGain = this.ctx.createGain();
    this.growlGain.gain.value = 0.14;

    this.growlOsc.connect(this.driveShaper);
    this.driveShaper.connect(this.growlFilter);
    this.growlFilter.connect(this.growlGain);
    this.growlGain.connect(this.masterEngineGain);

    this.mechLoopGain = this.ctx.createGain();
    this.mechLoopGain.gain.value = 0.16;
    this.mechLoopGain.connect(this.masterEngineGain);

    this.accelLoopGain = this.ctx.createGain();
    this.accelLoopGain.gain.value = 0;
    this.accelLoopGain.connect(this.masterEngineGain);

    // Layer 3: Futuristic electric turbine whine
    this.turbineOsc1 = this.ctx.createOscillator();
    this.turbineOsc1.type = 'sine';
    this.turbineOsc1.frequency.value = 390;

    this.turbineOsc2 = this.ctx.createOscillator();
    this.turbineOsc2.type = 'triangle';
    this.turbineOsc2.frequency.value = 585;

    this.turbineFilter = this.ctx.createBiquadFilter();
    this.turbineFilter.type = 'bandpass';
    this.turbineFilter.frequency.value = 900;
    this.turbineFilter.Q.value = 1.6;

    this.turbineGain = this.ctx.createGain();
    this.turbineGain.gain.value = 0.04;

    this.turbineOsc1.connect(this.turbineFilter);
    this.turbineOsc2.connect(this.turbineFilter);
    this.turbineFilter.connect(this.turbineGain);
    this.turbineGain.connect(this.masterEngineGain);

    this.subOsc.start();
    this.motorOsc.start();
    this.growlOsc.start();
    this.turbineOsc1.start();
    this.turbineOsc2.start();

    this.attachLoops();
    this.unsubReady = bus.onBuffersReady(() => this.attachLoops());
  }

  private attachLoops(): void {
    if (this.disposed) return;

    if (!this.mechLoopSource) {
      const mechBuf = this.bus.getBuffer('engineMechLoop');
      if (mechBuf) {
        const src = this.ctx.createBufferSource();
        src.buffer = mechBuf;
        src.loop = true;
        src.connect(this.mechLoopGain);
        src.start();
        this.mechLoopSource = src;
      }
    }

    if (!this.accelLoopSource) {
      const accelBuf = this.bus.getBuffer('engineAccelLoop');
      if (accelBuf) {
        const src = this.ctx.createBufferSource();
        src.buffer = accelBuf;
        src.loop = true;
        src.connect(this.accelLoopGain);
        src.start();
        this.accelLoopSource = src;
      }
    }
  }

  private triggerGearShift(prevGear: EngineTelemetryInput['gear'], nextGear: EngineTelemetryInput['gear']): void {
    const now = this.ctx.currentTime;
    if (now - this.lastShiftTime < 0.14) return;
    // Skip silent idle-to-neutral noise when sitting stopped
    if (prevGear === 'N' && nextGear === 'N') return;
    this.lastShiftTime = now;

    const isUpshift = GEAR_ORDER[nextGear] > GEAR_ORDER[prevGear];
    // Brief engine torque-cut pitch/gain dip + recovery
    this.shiftDipMultiplier = 0.84;
    this.shiftDipUntil = now + 0.11;

    // Play sample layer if loaded
    const buf = this.bus.getBuffer(isUpshift ? 'gearUp' : 'gearDown');
    if (buf) {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.45, now);
      src.connect(g);
      g.connect(this.bus.effectsBus);
      src.start(now);
    }

    // Deep mechanical shift impact + futuristic electronic transmission chirp
    const thud = this.ctx.createOscillator();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(isUpshift ? 128 : 108, now);
    thud.frequency.exponentialRampToValueAtTime(40, now + 0.11);

    const thudGain = this.ctx.createGain();
    thudGain.gain.setValueAtTime(0.32, now);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);

    thud.connect(thudGain);
    thudGain.connect(this.bus.effectsBus);
    thud.start(now);
    thud.stop(now + 0.14);

    const servo = this.ctx.createOscillator();
    servo.type = 'triangle';
    servo.frequency.setValueAtTime(isUpshift ? 820 : 1240, now);
    servo.frequency.exponentialRampToValueAtTime(isUpshift ? 1460 : 680, now + 0.085);

    const servoGain = this.ctx.createGain();
    servoGain.gain.setValueAtTime(0.11, now);
    servoGain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);

    servo.connect(servoGain);
    servoGain.connect(this.bus.effectsBus);
    servo.start(now);
    servo.stop(now + 0.1);
  }

  public resetGearTracking(gear: EngineTelemetryInput['gear'] = 'N'): void {
    this.lastGear = gear;
  }

  public update(state: EngineTelemetryInput): void {
    if (this.disposed) return;
    const now = this.ctx.currentTime;

    if (!state.active) {
      this.masterEngineGain.gain.setTargetAtTime(0, now, 0.06);
      this.lastGear = state.gear;
      return;
    }

    // Detect real discrete gear change events
    if (state.gear !== this.lastGear) {
      // Avoid initial startup click if jumping straight from N at speed 0 on reset
      if (state.speedKmh > 2 || state.throttle > 0.1 || state.brake > 0.1) {
        this.triggerGearShift(this.lastGear, state.gear);
      }
      this.lastGear = state.gear;
    }

    if (now > this.shiftDipUntil) {
      this.shiftDipMultiplier = 1.0;
    }

    const rpmNorm = Math.min(1, Math.max(0, (state.rpm - 950) / (8200 - 950)));
    const speedNorm = Math.min(1, Math.max(0, state.speedKmh / 290));
    const load = Math.max(state.throttle, state.isBoosting ? 1 : 0);
    const decelFactor = state.brake > 0.1 && state.speedKmh > 12 ? 0.88 : 1.0;

    // 1. Deep Electric Motor Hum & Sub Frequency
    const dipFreqFactor = now < this.shiftDipUntil ? 0.91 : 1.0;
    const motorBaseHz = (42 + rpmNorm * 138 + speedNorm * 32) * dipFreqFactor;
    this.subOsc.frequency.setTargetAtTime(motorBaseHz * 0.5, now, 0.03);
    this.motorOsc.frequency.setTargetAtTime(motorBaseHz, now, 0.03);
    this.motorFilter.frequency.setTargetAtTime(220 + rpmNorm * 950 + load * 600, now, 0.045);
    this.motorGain.gain.setTargetAtTime(0.24 + load * 0.14 + speedNorm * 0.08, now, 0.04);

    // 2. Layered Mechanical Growl + Sample Rate Tracking
    const growlHz = (56 + rpmNorm * 165) * dipFreqFactor;
    this.growlOsc.frequency.setTargetAtTime(growlHz, now, 0.03);
    this.growlFilter.frequency.setTargetAtTime(340 + rpmNorm * 1850 + load * 900, now, 0.04);
    this.growlGain.gain.setTargetAtTime((0.08 + load * 0.13 + rpmNorm * 0.08) * decelFactor, now, 0.04);

    if (this.mechLoopSource) {
      this.mechLoopSource.playbackRate.setTargetAtTime(
        (0.65 + rpmNorm * 1.15) * dipFreqFactor,
        now,
        0.04,
      );
      this.mechLoopGain.gain.setTargetAtTime(0.14 + rpmNorm * 0.16 + load * 0.08, now, 0.04);
    }

    if (this.accelLoopSource) {
      this.accelLoopSource.playbackRate.setTargetAtTime(
        (0.75 + rpmNorm * 1.25) * dipFreqFactor,
        now,
        0.04,
      );
      this.accelLoopGain.gain.setTargetAtTime(load * (0.14 + rpmNorm * 0.2), now, 0.05);
    }

    // 3. Electric Turbine Whine (prominent high-tech harmonic whistle proportional to speed + RPM)
    const turbineHz = (340 + speedNorm * 1450 + rpmNorm * 580) * dipFreqFactor;
    this.turbineOsc1.frequency.setTargetAtTime(turbineHz, now, 0.035);
    this.turbineOsc2.frequency.setTargetAtTime(turbineHz * 1.498, now, 0.035);
    this.turbineFilter.frequency.setTargetAtTime(turbineHz * 1.15, now, 0.04);
    const turbineTargetGain =
      0.015 + speedNorm * 0.085 + load * 0.05 + (state.isBoosting ? 0.04 : 0);
    this.turbineGain.gain.setTargetAtTime(turbineTargetGain, now, 0.05);

    // Master engine envelope (idle quiet hum -> ferocious throttle roar)
    const masterTarget = (0.34 + load * 0.34 + rpmNorm * 0.22) * this.shiftDipMultiplier;
    this.masterEngineGain.gain.setTargetAtTime(masterTarget, now, 0.04);

    // Cabin damping when in cockpit camera
    this.cabinFilter.frequency.setTargetAtTime(state.isCockpit ? 3600 : 14500, now, 0.08);
    // Subtle stereo shift into turns
    this.panner.pan.setTargetAtTime(
      Math.max(-0.18, Math.min(0.18, -state.steerAngleRad * 0.32)),
      now,
      0.06,
    );
  }

  public dispose(): void {
    this.disposed = true;
    this.unsubReady?.();
    try {
      this.subOsc.stop();
      this.motorOsc.stop();
      this.growlOsc.stop();
      this.turbineOsc1.stop();
      this.turbineOsc2.stop();
      this.mechLoopSource?.stop();
      this.accelLoopSource?.stop();
    } catch {
      // Ignore already-stopped nodes
    }
    this.masterEngineGain.disconnect();
  }
}
