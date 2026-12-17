export interface AudioSettings {
  enabled: boolean;
  muted: boolean;
  masterVolume: number;      // 0..1
  engineVolume: number;      // 0..1
  effectsVolume: number;     // 0..1
  environmentVolume: number; // 0..1
  uiVolume: number;          // 0..1
}

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  enabled: true,
  muted: false,
  masterVolume: 0.82,
  engineVolume: 0.85,
  effectsVolume: 0.85,
  environmentVolume: 0.72,
  uiVolume: 0.65,
};

const AUDIO_SETTINGS_STORAGE_KEY = 'slapins_racing_audio_settings_v1';

export function loadAudioSettings(): AudioSettings {
  try {
    const raw = localStorage.getItem(AUDIO_SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_AUDIO_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<AudioSettings>;
    const clamp01 = (v: unknown, fallback: number) =>
      typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : fallback;

    return {
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : DEFAULT_AUDIO_SETTINGS.enabled,
      muted: typeof parsed.muted === 'boolean' ? parsed.muted : DEFAULT_AUDIO_SETTINGS.muted,
      masterVolume: clamp01(parsed.masterVolume, DEFAULT_AUDIO_SETTINGS.masterVolume),
      engineVolume: clamp01(parsed.engineVolume, DEFAULT_AUDIO_SETTINGS.engineVolume),
      effectsVolume: clamp01(parsed.effectsVolume, DEFAULT_AUDIO_SETTINGS.effectsVolume),
      environmentVolume: clamp01(parsed.environmentVolume, DEFAULT_AUDIO_SETTINGS.environmentVolume),
      uiVolume: clamp01(parsed.uiVolume, DEFAULT_AUDIO_SETTINGS.uiVolume),
    };
  } catch {
    return { ...DEFAULT_AUDIO_SETTINGS };
  }
}

export function saveAudioSettings(settings: AudioSettings): void {
  try {
    localStorage.setItem(AUDIO_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export const AUDIO_ASSET_URLS = {
  engineMechLoop: '/audio/engine/mech_layer_loop.wav',
  engineAccelLoop: '/audio/engine/accel_layer_loop.wav',
  boostIgnite: '/audio/boost/boost_ignite.wav',
  boostSustainLoop: '/audio/boost/boost_sustain_loop.wav',
  boostRelease: '/audio/boost/boost_release.wav',
  gearUp: '/audio/gear/shift_up.wav',
  gearDown: '/audio/gear/shift_down.wav',
  tireRollLoop: '/audio/tires/tire_roll_loop.wav',
  tireScreechLoop: '/audio/tires/tire_screech_loop.wav',
  tireGravelLoop: '/audio/tires/tire_gravel_loop.wav',
  tireGrassLoop: '/audio/tires/tire_grass_loop.wav',
  impactLight: '/audio/collision/impact_light.wav',
  impactHeavy: '/audio/collision/impact_heavy.wav',
  barrierScrapeLoop: '/audio/collision/barrier_scrape_loop.wav',
  windLoop: '/audio/environment/wind_loop.wav',
  circuitAmbienceLoop: '/audio/environment/circuit_ambience_loop.wav',
  crowdAmbienceLoop: '/audio/environment/crowd_ambience_loop.wav',
  countdownBeep: '/audio/race/countdown_beep.wav',
  countdownGo: '/audio/race/countdown_go.wav',
  checkpointChime: '/audio/race/checkpoint_chime.wav',
  lapComplete: '/audio/race/lap_complete.wav',
  bestLap: '/audio/race/best_lap.wav',
  raceFinish: '/audio/race/race_finish.wav',
  uiHover: '/audio/ui/ui_hover.wav',
  uiClick: '/audio/ui/ui_click.wav',
  uiMenuOpen: '/audio/ui/ui_menu_open.wav',
  uiMenuClose: '/audio/ui/ui_menu_close.wav',
  uiCamera: '/audio/ui/ui_camera.wav',
} as const;

export type AudioAssetKey = keyof typeof AUDIO_ASSET_URLS;

export interface AudioBusContext {
  ctx: AudioContext;
  engineBus: GainNode;
  effectsBus: GainNode;
  environmentBus: GainNode;
  uiBus: GainNode;
  getBuffer: (key: AudioAssetKey) => AudioBuffer | null;
  getWhiteNoiseBuffer: () => AudioBuffer;
  onBuffersReady: (cb: () => void) => () => void;
}
