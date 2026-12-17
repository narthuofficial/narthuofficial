import { BoostAudio } from './BoostAudio';
import { CollisionAudio, CollisionKind } from './CollisionAudio';
import { EngineAudio, EngineTelemetryInput } from './EngineAudio';
import { EnvironmentAudio } from './EnvironmentAudio';
import { RaceAudio } from './RaceAudio';
import { TireAudio, TireTelemetryInput } from './TireAudio';
import { UIAudio, UISoundType } from './UIAudio';
import {
  AUDIO_ASSET_URLS,
  AudioAssetKey,
  AudioBusContext,
  AudioSettings,
  loadAudioSettings,
  saveAudioSettings,
} from './audioTypes';

export type { AudioSettings, UISoundType };

/**
 * Central Web Audio API coordinator managing autoplay unlock, submix buses,
 * compressor protection, WAV asset caching, settings persistence, and all audio subsystems.
 */
class GameAudioManager {
  private settings: AudioSettings = loadAudioSettings();
  private ctx: AudioContext | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;
  private engineBus: GainNode | null = null;
  private effectsBus: GainNode | null = null;
  private environmentBus: GainNode | null = null;
  private uiBus: GainNode | null = null;

  private readonly buffers = new Map<AudioAssetKey, AudioBuffer>();
  private whiteNoiseBuffer: AudioBuffer | null = null;
  private loadingStarted = false;
  private readonly readyListeners = new Set<() => void>();

  private engineAudio: EngineAudio | null = null;
  private boostAudio: BoostAudio | null = null;
  private tireAudio: TireAudio | null = null;
  private collisionAudio: CollisionAudio | null = null;
  private environmentAudio: EnvironmentAudio | null = null;
  private raceAudio: RaceAudio | null = null;
  private uiAudio: UIAudio | null = null;

  private activeRaceMode = true;
  private unlockBound = false;

  constructor() {
    this.bindAutoplayUnlock();
  }

  private bindAutoplayUnlock(): void {
    if (this.unlockBound || typeof window === 'undefined') return;
    this.unlockBound = true;

    const unlock = () => {
      this.ensureInitialized();
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      if (this.ctx && this.ctx.state === 'running') {
        window.removeEventListener('pointerdown', unlock, true);
        window.removeEventListener('keydown', unlock, true);
        window.removeEventListener('touchstart', unlock, true);
      }
    };

    window.addEventListener('pointerdown', unlock, { capture: true, passive: true });
    window.addEventListener('keydown', unlock, { capture: true, passive: true });
    window.addEventListener('touchstart', unlock, { capture: true, passive: true });
  }

  public ensureInitialized(): boolean {
    if (typeof window === 'undefined') return false;
    if (!this.settings.enabled) return false;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return false;

      const ctx = new AudioCtx();
      this.ctx = ctx;

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -10;
      compressor.knee.value = 12;
      compressor.ratio.value = 5;
      compressor.attack.value = 0.004;
      compressor.release.value = 0.16;
      compressor.connect(ctx.destination);
      this.compressor = compressor;

      const master = ctx.createGain();
      master.connect(compressor);
      this.masterGain = master;

      const engineBus = ctx.createGain();
      const effectsBus = ctx.createGain();
      const environmentBus = ctx.createGain();
      const uiBus = ctx.createGain();

      engineBus.connect(master);
      effectsBus.connect(master);
      environmentBus.connect(master);
      uiBus.connect(master);

      this.engineBus = engineBus;
      this.effectsBus = effectsBus;
      this.environmentBus = environmentBus;
      this.uiBus = uiBus;

      this.whiteNoiseBuffer = this.createNoiseBuffer(ctx, 2.0);

      const busCtx: AudioBusContext = {
        ctx,
        engineBus,
        effectsBus,
        environmentBus,
        uiBus,
        getBuffer: (key) => this.buffers.get(key) ?? null,
        getWhiteNoiseBuffer: () => this.whiteNoiseBuffer!,
        onBuffersReady: (cb) => {
          this.readyListeners.add(cb);
          return () => this.readyListeners.delete(cb);
        },
      };

      this.engineAudio = new EngineAudio(busCtx);
      this.boostAudio = new BoostAudio(busCtx);
      this.tireAudio = new TireAudio(busCtx);
      this.collisionAudio = new CollisionAudio(busCtx);
      this.environmentAudio = new EnvironmentAudio(busCtx);
      this.raceAudio = new RaceAudio(busCtx);
      this.uiAudio = new UIAudio(busCtx);

      this.applyBusGains(true);
      this.loadAllAssets(ctx);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return true;
  }

  private createNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private loadAllAssets(ctx: AudioContext): void {
    if (this.loadingStarted) return;
    this.loadingStarted = true;

    const entries = Object.entries(AUDIO_ASSET_URLS) as [AudioAssetKey, string][];
    void Promise.all(
      entries.map(async ([key, url]) => {
        try {
          const res = await fetch(url);
          if (!res.ok) return;
          const arr = await res.arrayBuffer();
          const decoded = await ctx.decodeAudioData(arr);
          this.buffers.set(key, decoded);
        } catch {
          // Procedural fallback voices remain active if fetch/decode fails
        }
      }),
    ).then(() => {
      this.readyListeners.forEach((cb) => cb());
    });
  }

  private applyBusGains(immediate = false): void {
    if (
      !this.ctx ||
      !this.masterGain ||
      !this.engineBus ||
      !this.effectsBus ||
      !this.environmentBus ||
      !this.uiBus
    ) {
      return;
    }

    const now = this.ctx.currentTime;
    const masterLevel =
      !this.settings.enabled || this.settings.muted ? 0 : this.settings.masterVolume;

    const setGain = (node: GainNode, value: number) => {
      if (immediate) {
        node.gain.setValueAtTime(value, now);
      } else {
        node.gain.setTargetAtTime(value, now, 0.04);
      }
    };

    setGain(this.masterGain, masterLevel);
    setGain(this.engineBus, this.settings.engineVolume);
    setGain(this.effectsBus, this.settings.effectsVolume);
    setGain(this.environmentBus, this.settings.environmentVolume);
    setGain(this.uiBus, this.settings.uiVolume);
  }

  public getSettings(): AudioSettings {
    return { ...this.settings };
  }

  public updateSettings(patch: Partial<AudioSettings>): AudioSettings {
    this.settings = {
      ...this.settings,
      ...patch,
    };
    saveAudioSettings(this.settings);
    if (this.settings.enabled) {
      this.ensureInitialized();
    }
    this.applyBusGains(false);
    return { ...this.settings };
  }

  public setRaceActive(active: boolean): void {
    this.activeRaceMode = active;
    if (active) {
      this.environmentAudio?.setShowroomMode(false);
    }
    if (!active && this.ctx) {
      // Quiet continuous driving loops cleanly when entering 3D Showroom
      this.engineAudio?.update({
        rpm: 950,
        speedKmh: 0,
        throttle: 0,
        brake: 0,
        steerAngleRad: 0,
        gear: 'N',
        isBoosting: false,
        isCockpit: false,
        active: false,
      });
      this.boostAudio?.update(false, 0, false);
      this.tireAudio?.update({
        speedKmh: 0,
        lateralSpeed: 0,
        isDrifting: false,
        handbrake: false,
        steerAngleRad: 0,
        surfaceZone: 'road',
        active: false,
      });
      this.collisionAudio?.updateContinuousScrape(false, 0, 0, false);
      this.environmentAudio?.update(0, 0, 1000, false, false);
    }
  }

  public setShowroomActive(active: boolean): void {
    if (active) {
      this.setRaceActive(false);
    }
    if (!this.ctx || !this.settings.enabled) return;
    this.environmentAudio?.setShowroomMode(active);
  }

  public updateFrame(params: {
    engine: Omit<EngineTelemetryInput, 'active'>;
    tires: Omit<TireTelemetryInput, 'active'>;
    trackS: number;
    totalTrackLength: number;
    collidedWithBarrier: boolean;
    collisionImpact: number;
    collisionPan: number;
    aiCollisionIntensity?: number;
    aiCollisionPan?: number;
  }): void {
    if (!this.ctx || !this.settings.enabled || this.ctx.state !== 'running') return;
    const active = this.activeRaceMode;

    this.engineAudio?.update({ ...params.engine, active });
    this.boostAudio?.update(params.engine.isBoosting, params.engine.speedKmh, active);
    this.tireAudio?.update({ ...params.tires, active });
    this.environmentAudio?.update(
      params.engine.speedKmh,
      params.trackS,
      params.totalTrackLength,
      params.engine.isCockpit,
      active,
    );

    if (active) {
      if (params.collisionImpact > 0.06) {
        this.collisionAudio?.triggerImpact(
          params.collisionImpact,
          'barrier',
          params.collisionPan,
        );
      }
      if ((params.aiCollisionIntensity ?? 0) > 0.06) {
        this.collisionAudio?.triggerImpact(
          params.aiCollisionIntensity!,
          'vehicle',
          params.aiCollisionPan ?? 0,
        );
      }
      this.collisionAudio?.updateContinuousScrape(
        params.collidedWithBarrier,
        params.engine.speedKmh,
        params.collisionPan,
        true,
      );
    }
  }

  public syncRaceTelemetry(telemetry: {
    countdownLabel: string | null;
    checkpointIndex: number;
    lap: number;
    bestLapMs: number | null;
    lastLapMs: number | null;
    raceFinished: boolean;
  }): void {
    if (!this.ctx || !this.settings.enabled || !this.activeRaceMode) return;
    this.raceAudio?.syncTelemetry(telemetry);
  }

  public notifyRaceRestart(): void {
    if (!this.ensureInitialized()) return;
    this.boostAudio?.reset();
    this.engineAudio?.resetGearTracking('N');
    this.raceAudio?.playRestart();
  }

  public triggerCollision(intensity: number, kind: CollisionKind, pan = 0): void {
    if (!this.ctx || !this.settings.enabled || !this.activeRaceMode) return;
    this.collisionAudio?.triggerImpact(intensity, kind, pan);
  }

  public playUi(type: UISoundType): void {
    if (!this.settings.enabled || this.settings.muted) return;
    if (!this.ensureInitialized()) return;
    this.uiAudio?.play(type);
  }

  public dispose(): void {
    this.engineAudio?.dispose();
    this.boostAudio?.dispose();
    this.tireAudio?.dispose();
    this.collisionAudio?.dispose();
    this.environmentAudio?.dispose();
    this.raceAudio?.dispose();
    this.compressor?.disconnect();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}

export const audioManager = new GameAudioManager();
