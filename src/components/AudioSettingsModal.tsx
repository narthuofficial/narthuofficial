import React, { useEffect } from 'react';
import { RotateCcw, Volume2, VolumeX, X } from 'lucide-react';
import { AudioSettings, audioManager } from '../audio/AudioManager';
import { DEFAULT_AUDIO_SETTINGS } from '../audio/audioTypes';

export interface AudioSettingsModalProps {
  open: boolean;
  settings: AudioSettings;
  onUpdateSettings: (patch: Partial<AudioSettings>) => void;
  onClose: () => void;
}

const SLIDER_ROWS: {
  key: 'masterVolume' | 'engineVolume' | 'effectsVolume' | 'environmentVolume' | 'uiVolume';
  label: string;
  hint: string;
}[] = [
  { key: 'masterVolume', label: 'Master Volume', hint: 'Overall simulator audio output' },
  { key: 'engineVolume', label: 'Engine Volume', hint: 'Electric motor, turbine whine & drivetrain' },
  { key: 'effectsVolume', label: 'Effects Volume', hint: 'Boost, gear shifts, tires, crashes & race signals' },
  { key: 'environmentVolume', label: 'Environment Volume', hint: 'High-speed wind, circuit ambience & crowd' },
  { key: 'uiVolume', label: 'UI Volume', hint: 'HUD buttons, camera switches & menus' },
];

export const AudioSettingsModal: React.FC<AudioSettingsModalProps> = ({
  open,
  settings,
  onUpdateSettings,
  onClose,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        audioManager.playUi('menuClose');
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/75"
      onClick={() => {
        audioManager.playUi('menuClose');
        onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Audio Settings"
        className="w-full max-w-md bg-[#13161c] border border-white/15 rounded-2xl p-5 shadow-2xl text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-white/10">
          <div>
            <h2 className="font-display text-lg font-semibold tracking-tight text-slate-50">
              Audio Settings
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Dynamic Web Audio synthesizer &amp; circuit sound mix
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              audioManager.playUi('menuClose');
              onClose();
            }}
            aria-label="Close audio settings"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Audio Enable & Mute Controls */}
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => {
              const nextEnabled = !settings.enabled;
              onUpdateSettings({ enabled: nextEnabled });
              if (nextEnabled) audioManager.playUi('click');
            }}
            className={`px-3 py-2.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
              settings.enabled
                ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                : 'bg-white/5 border-white/10 text-slate-400 hover:text-slate-200'
            }`}
          >
            <span>Audio: {settings.enabled ? 'Enabled' : 'Disabled'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const nextMuted = !settings.muted;
              onUpdateSettings({ muted: nextMuted });
              if (!nextMuted) audioManager.playUi('click');
            }}
            disabled={!settings.enabled}
            className={`px-3 py-2.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer flex items-center justify-center gap-2 disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
              settings.muted
                ? 'bg-rose-500/15 border-rose-400/40 text-rose-300'
                : 'bg-white/6 border-white/12 text-slate-200 hover:bg-white/12'
            }`}
          >
            {settings.muted ? (
              <>
                <VolumeX className="w-3.5 h-3.5" />
                <span>Muted</span>
              </>
            ) : (
              <>
                <Volume2 className="w-3.5 h-3.5 text-amber-400" />
                <span>Sound On</span>
              </>
            )}
          </button>
        </div>

        {/* Interactive Volume Sliders */}
        <div className="mt-5 space-y-4">
          {SLIDER_ROWS.map((row) => {
            const val = settings[row.key];
            const pct = Math.round(val * 100);
            const dimmed = !settings.enabled || settings.muted;
            return (
              <div key={row.key} className={dimmed ? 'opacity-50' : ''}>
                <div className="flex items-baseline justify-between gap-2 mb-1.5">
                  <div>
                    <label
                      htmlFor={`audio-${row.key}`}
                      className="text-xs font-medium text-slate-200"
                    >
                      {row.label}
                    </label>
                    <div className="text-[11px] text-slate-400">{row.hint}</div>
                  </div>
                  <span className="font-mono tabular-nums text-xs font-semibold text-amber-400">
                    {pct}%
                  </span>
                </div>
                <input
                  id={`audio-${row.key}`}
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={val}
                  onChange={(e) => {
                    onUpdateSettings({ [row.key]: parseFloat(e.target.value) });
                    audioManager.playUi('slider');
                  }}
                  className="studio-slider w-full"
                />
              </div>
            );
          })}
        </div>

        {/* Footer Actions */}
        <div className="mt-5 pt-4 border-t border-white/10 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              onUpdateSettings({ ...DEFAULT_AUDIO_SETTINGS });
              audioManager.playUi('click');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-300 hover:text-white bg-white/6 hover:bg-white/12 rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Defaults</span>
          </button>

          <button
            type="button"
            onClick={() => {
              audioManager.playUi('menuClose');
              onClose();
            }}
            className="px-4 py-2 text-xs font-semibold text-slate-950 bg-amber-500 hover:bg-amber-400 rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
