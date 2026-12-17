import { AudioBusContext } from './audioTypes';

/**
 * Race lifecycle cues: 3-2-1-GO countdown signals, checkpoint confirmation chimes,
 * lap completion, new best lap fanfare, race finish, and race restart tones.
 */
export class RaceAudio {
  private readonly ctx: AudioContext;
  private readonly bus: AudioBusContext;

  private lastCountdown: string | null = null;
  private lastCheckpoint = 0;
  private lastLap = 1;
  private wasFinished = false;
  private lastBestLapMs: number | null = null;

  constructor(bus: AudioBusContext) {
    this.ctx = bus.ctx;
    this.bus = bus;
  }

  private playBufferOrFallback(
    key: 'countdownBeep' | 'countdownGo' | 'checkpointChime' | 'lapComplete' | 'bestLap' | 'raceFinish',
    gainVal: number,
    fallbackFreqs: number[],
    fallbackDur: number,
  ): void {
    const now = this.ctx.currentTime;
    const buf = this.bus.getBuffer(key);
    if (buf) {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(gainVal, now);
      src.connect(g);
      g.connect(this.bus.effectsBus);
      src.start(now);
      return;
    }

    // Immediate procedural fallback if buffers are still decoding
    fallbackFreqs.forEach((f, idx) => {
      const t0 = now + idx * 0.075;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t0);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(gainVal * 0.35, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + fallbackDur);
      osc.connect(g);
      g.connect(this.bus.effectsBus);
      osc.start(t0);
      osc.stop(t0 + fallbackDur + 0.02);
    });
  }

  public playRestart(): void {
    this.lastCountdown = null;
    this.lastCheckpoint = 0;
    this.lastLap = 1;
    this.wasFinished = false;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(840, now + 0.16);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g);
    g.connect(this.bus.effectsBus);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public syncTelemetry(telemetry: {
    countdownLabel: string | null;
    checkpointIndex: number;
    lap: number;
    bestLapMs: number | null;
    lastLapMs: number | null;
    raceFinished: boolean;
  }): void {
    // 1. Countdown 3 - 2 - 1 - GO!
    if (telemetry.countdownLabel !== this.lastCountdown) {
      if (
        telemetry.countdownLabel === '3' ||
        telemetry.countdownLabel === '2' ||
        telemetry.countdownLabel === '1'
      ) {
        this.playBufferOrFallback('countdownBeep', 0.45, [660], 0.2);
      } else if (telemetry.countdownLabel === 'GO!') {
        this.playBufferOrFallback('countdownGo', 0.58, [880, 1320], 0.48);
      }
      this.lastCountdown = telemetry.countdownLabel;
    }

    // 2. Checkpoint Confirmation
    if (telemetry.checkpointIndex > this.lastCheckpoint) {
      this.playBufferOrFallback('checkpointChime', 0.36, [784, 1174], 0.25);
    }
    this.lastCheckpoint = telemetry.checkpointIndex;

    // 3. New Best Lap / Lap Completion
    const newBestSet =
      telemetry.bestLapMs !== null &&
      telemetry.bestLapMs !== this.lastBestLapMs &&
      telemetry.lastLapMs !== null;

    if (telemetry.raceFinished && !this.wasFinished) {
      this.playBufferOrFallback('raceFinish', 0.58, [523, 659, 784, 1046], 0.6);
    } else if (newBestSet) {
      this.playBufferOrFallback('bestLap', 0.52, [587, 740, 880, 1175], 0.45);
    } else if (telemetry.lap > this.lastLap) {
      this.playBufferOrFallback('lapComplete', 0.46, [523, 659, 784], 0.38);
    }

    this.lastLap = telemetry.lap;
    this.lastBestLapMs = telemetry.bestLapMs;
    this.wasFinished = telemetry.raceFinished;
  }

  public dispose(): void {
    this.lastCountdown = null;
  }
}
