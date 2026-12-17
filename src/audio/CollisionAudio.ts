import { AudioBusContext } from './audioTypes';

export type CollisionKind = 'barrier' | 'vehicle';

/**
 * Intensity-scaled collision audio with cooldown gating and continuous
 * barrier scraping modulation so continuous wall contact never machine-guns.
 */
export class CollisionAudio {
  private readonly ctx: AudioContext;
  private readonly bus: AudioBusContext;

  private readonly scrapeGain: GainNode;
  private readonly scrapePanner: StereoPannerNode;
  private scrapeSource: AudioBufferSourceNode | null = null;

  private lastImpactTime = 0;
  private unsubReady: (() => void) | null = null;
  private disposed = false;

  constructor(bus: AudioBusContext) {
    this.ctx = bus.ctx;
    this.bus = bus;

    this.scrapeGain = this.ctx.createGain();
    this.scrapeGain.gain.value = 0;

    this.scrapePanner = this.ctx.createStereoPanner();
    this.scrapePanner.pan.value = 0;

    this.scrapeGain.connect(this.scrapePanner);
    this.scrapePanner.connect(bus.effectsBus);

    this.attachLoop();
    this.unsubReady = bus.onBuffersReady(() => this.attachLoop());
  }

  private attachLoop(): void {
    if (this.disposed || this.scrapeSource) return;
    const buf = this.bus.getBuffer('barrierScrapeLoop');
    if (!buf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.connect(this.scrapeGain);
    src.start();
    this.scrapeSource = src;
  }

  public triggerImpact(
    intensity: number, // 0..1
    kind: CollisionKind,
    panSide = 0, // -1 left, +1 right
  ): void {
    if (this.disposed || intensity <= 0.06) return;
    const now = this.ctx.currentTime;

    // Cooldown gate prevents rapid repeated triggers when touching barrier continuously
    if (now - this.lastImpactTime < 0.22) return;
    this.lastImpactTime = now;

    const clamped = Math.min(1, Math.max(0.12, intensity));
    const panner = this.ctx.createStereoPanner();
    panner.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, panSide)), now);
    panner.connect(this.bus.effectsBus);

    // 1. Sampled light vs heavy impact texture
    const key = clamped >= 0.44 ? 'impactHeavy' : 'impactLight';
    const buf = this.bus.getBuffer(key);
    if (buf) {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.setValueAtTime(0.92 + (1 - clamped) * 0.22, now);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.32 + clamped * 0.58, now);
      src.connect(g);
      g.connect(panner);
      src.start(now);
    }

    // 2. Deep chassis/tire thump + metallic body ring
    const thump = this.ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(98 + clamped * 45, now);
    thump.frequency.exponentialRampToValueAtTime(28, now + 0.18 + clamped * 0.14);

    const thumpG = this.ctx.createGain();
    thumpG.gain.setValueAtTime(0.26 + clamped * 0.42, now);
    thumpG.gain.exponentialRampToValueAtTime(0.001, now + 0.22 + clamped * 0.18);

    thump.connect(thumpG);
    thumpG.connect(panner);
    thump.start(now);
    thump.stop(now + 0.42);

    // Metallic barrier/body clang for stronger hits
    if (clamped >= 0.35 || kind === 'barrier') {
      const clang = this.ctx.createOscillator();
      clang.type = 'triangle';
      clang.frequency.setValueAtTime(kind === 'barrier' ? 420 : 310, now);
      clang.frequency.exponentialRampToValueAtTime(160, now + 0.22);

      const clangG = this.ctx.createGain();
      clangG.gain.setValueAtTime(clamped * 0.22, now);
      clangG.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

      clang.connect(clangG);
      clangG.connect(panner);
      clang.start(now);
      clang.stop(now + 0.26);
    }

    // Subtle debris/gravel scatter tail on heavy barrier impacts
    if (clamped >= 0.55) {
      const debris = this.ctx.createBufferSource();
      debris.buffer = this.bus.getWhiteNoiseBuffer();
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1650, now);
      bp.Q.value = 1.2;

      const dGain = this.ctx.createGain();
      dGain.gain.setValueAtTime(0.001, now);
      dGain.gain.linearRampToValueAtTime(clamped * 0.24, now + 0.03);
      dGain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

      debris.connect(bp);
      bp.connect(dGain);
      dGain.connect(panner);
      debris.start(now);
      debris.stop(now + 0.48);
    }
  }

  public updateContinuousScrape(
    touchingBarrier: boolean,
    speedKmh: number,
    panSide: number,
    active: boolean,
  ): void {
    if (this.disposed) return;
    const now = this.ctx.currentTime;
    const scraping = active && touchingBarrier && speedKmh > 14;
    const intensity = scraping ? Math.min(1, speedKmh / 180) * 0.34 : 0;

    this.scrapeGain.gain.setTargetAtTime(intensity, now, 0.04);
    this.scrapePanner.pan.setTargetAtTime(Math.max(-0.8, Math.min(0.8, panSide)), now, 0.05);
    if (this.scrapeSource && scraping) {
      this.scrapeSource.playbackRate.setTargetAtTime(0.85 + (speedKmh / 240) * 0.45, now, 0.05);
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.unsubReady?.();
    try {
      this.scrapeSource?.stop();
    } catch {
      // Ignore already stopped
    }
    this.scrapeGain.disconnect();
  }
}
