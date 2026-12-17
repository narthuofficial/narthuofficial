import { AudioBusContext } from './audioTypes';

export type UISoundType =
  | 'hover'
  | 'click'
  | 'menuOpen'
  | 'menuClose'
  | 'camera'
  | 'preview'
  | 'slider'
  | 'select'
  | 'launch';

/**
 * Clean, subtle futuristic electronic UI feedback routed through the dedicated uiBus.
 */
export class UIAudio {
  private readonly ctx: AudioContext;
  private readonly bus: AudioBusContext;
  private lastHoverAt = 0;
  private lastSliderAt = 0;

  constructor(bus: AudioBusContext) {
    this.ctx = bus.ctx;
    this.bus = bus;
  }

  public play(type: UISoundType): void {
    const now = this.ctx.currentTime;

    if (type === 'hover') {
      if (now - this.lastHoverAt < 0.065) return;
      this.lastHoverAt = now;
    } else if (type === 'slider') {
      if (now - this.lastSliderAt < 0.075) return;
      this.lastSliderAt = now;
    }

    if (type === 'select' || type === 'launch') {
      const freqs = type === 'launch' ? [440, 660, 880] : [620, 930];
      freqs.forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        osc.type = type === 'launch' ? 'triangle' : 'sine';
        const g = this.ctx.createGain();
        const start = now + idx * 0.055;
        const dur = type === 'launch' ? 0.22 : 0.14;
        osc.frequency.setValueAtTime(f, start);
        osc.frequency.exponentialRampToValueAtTime(f * 1.08, start + dur);
        g.gain.setValueAtTime(0.001, start);
        g.gain.linearRampToValueAtTime(type === 'launch' ? 0.15 : 0.12, start + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, start + dur);
        osc.connect(g);
        g.connect(this.bus.uiBus);
        osc.start(start);
        osc.stop(start + dur + 0.02);
      });
      return;
    }

    const bufferMap: Partial<Record<UISoundType, 'uiHover' | 'uiClick' | 'uiMenuOpen' | 'uiMenuClose' | 'uiCamera'>> = {
      hover: 'uiHover',
      click: 'uiClick',
      menuOpen: 'uiMenuOpen',
      menuClose: 'uiMenuClose',
      camera: 'uiCamera',
      preview: 'uiMenuOpen',
    };

    const key = bufferMap[type];
    const buf = key ? this.bus.getBuffer(key) : null;
    if (buf) {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const g = this.ctx.createGain();
      const level = type === 'hover' ? 0.16 : type === 'menuOpen' || type === 'menuClose' ? 0.28 : 0.24;
      g.gain.setValueAtTime(level, now);
      src.connect(g);
      g.connect(this.bus.uiBus);
      src.start(now);
      return;
    }

    // Crisp micro-synth fallback
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    const g = this.ctx.createGain();

    if (type === 'hover' || type === 'slider') {
      osc.frequency.setValueAtTime(type === 'hover' ? 1480 : 1120, now);
      osc.frequency.exponentialRampToValueAtTime(type === 'hover' ? 1760 : 1260, now + 0.04);
      g.gain.setValueAtTime(0.06, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.048);
      osc.connect(g);
      g.connect(this.bus.uiBus);
      osc.start(now);
      osc.stop(now + 0.052);
    } else if (type === 'menuOpen' || type === 'preview') {
      osc.frequency.setValueAtTime(480, now);
      osc.frequency.exponentialRampToValueAtTime(1180, now + 0.14);
      g.gain.setValueAtTime(0.12, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(g);
      g.connect(this.bus.uiBus);
      osc.start(now);
      osc.stop(now + 0.18);
    } else if (type === 'menuClose') {
      osc.frequency.setValueAtTime(980, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.12);
      g.gain.setValueAtTime(0.11, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(g);
      g.connect(this.bus.uiBus);
      osc.start(now);
      osc.stop(now + 0.15);
    } else {
      osc.frequency.setValueAtTime(type === 'camera' ? 1520 : 1180, now);
      osc.frequency.exponentialRampToValueAtTime(type === 'camera' ? 880 : 680, now + 0.075);
      g.gain.setValueAtTime(0.11, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
      osc.connect(g);
      g.connect(this.bus.uiBus);
      osc.start(now);
      osc.stop(now + 0.09);
    }
  }
}
