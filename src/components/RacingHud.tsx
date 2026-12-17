import React from 'react';
import { Camera, Eye, Flag, RotateCcw, SlidersHorizontal, Trophy, Volume2, VolumeX } from 'lucide-react';
import { audioManager } from '../audio/AudioManager';
import { RACE_CAMERA_MODES, RaceCameraMode } from '../racing/cameraRig';
import { RaceTelemetry } from '../racing/raceLogic';

export interface RacingHudProps {
  vehicleName: string;
  telemetry: RaceTelemetry;
  cameraMode: RaceCameraMode;
  audioMuted: boolean;
  audioEnabled: boolean;
  onSelectCameraMode: (mode: RaceCameraMode) => void;
  onResetToTrack: () => void;
  onRestartRace: () => void;
  onOpenShowroom: () => void;
  onOpenVehiclePreview: () => void;
  onToggleMute: () => void;
  onOpenAudioSettings: () => void;
}

function formatLapTime(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms)) return '--:--.--';
  const totalSec = Math.max(0, ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  const hundredths = Math.floor((totalSec * 100) % 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

export const RacingHud: React.FC<RacingHudProps> = ({
  vehicleName,
  telemetry,
  cameraMode,
  audioMuted,
  audioEnabled,
  onSelectCameraMode,
  onResetToTrack,
  onRestartRace,
  onOpenShowroom,
  onOpenVehiclePreview,
  onToggleMute,
  onOpenAudioSettings,
}) => {
  // Radial tachometer SVG geometry (240 deg sweep)
  const rpmFraction = Math.min(1, Math.max(0, telemetry.rpm / 8200));
  const arcRadius = 56;
  const arcCircumference = 2 * Math.PI * arcRadius;
  const sweepFraction = 240 / 360;
  const fullSweepLen = arcCircumference * sweepFraction;
  const activeSweepLen = fullSweepLen * rpmFraction;
  const isRedline = telemetry.rpm >= 7100;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-4 sm:p-5">
      {/* Top Bar: Race Standings & Timing (Left) + Camera & Race Actions (Right) */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        {/* Top-Left: Position, Lap, Checkpoints, Timers */}
        <div className="bg-[#111317]/88 border border-white/12 rounded-xl px-4 py-3 flex items-center gap-5 shadow-lg">
          <div>
            <div className="text-[11px] font-medium text-slate-400">Position</div>
            <div className="font-display text-2xl font-bold text-amber-400 font-mono tabular-nums leading-none mt-1">
              {telemetry.position}
              <span className="text-sm text-slate-400 font-normal">/{telemetry.totalCars}</span>
            </div>
          </div>

          <div className="w-px h-9 bg-white/10" />

          <div>
            <div className="text-[11px] font-medium text-slate-400">Lap</div>
            <div className="font-display text-2xl font-bold text-slate-50 font-mono tabular-nums leading-none mt-1">
              {telemetry.lap}
              <span className="text-sm text-slate-400 font-normal">/{telemetry.totalLaps}</span>
            </div>
          </div>

          <div className="w-px h-9 bg-white/10" />

          <div>
            <div className="text-[11px] font-medium text-slate-400">Sector</div>
            <div className="font-mono tabular-nums text-base font-semibold text-slate-100 leading-none mt-1.5">
              {telemetry.checkpointIndex}/{telemetry.totalCheckpoints}
            </div>
          </div>

          <div className="w-px h-9 bg-white/10 hidden sm:block" />

          <div className="hidden sm:flex items-center gap-5">
            <div>
              <div className="text-[11px] font-medium text-slate-400">Lap Time</div>
              <div className="font-mono tabular-nums text-base font-semibold text-slate-50 leading-none mt-1.5">
                {formatLapTime(telemetry.lapTimeMs)}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-medium text-slate-400">Best Lap</div>
              <div className="font-mono tabular-nums text-base font-semibold text-emerald-400 leading-none mt-1.5">
                {formatLapTime(telemetry.bestLapMs)}
              </div>
            </div>
          </div>
        </div>

        {/* Top-Right: Camera Mode Switcher + Vehicle Preview > + Reset / Restart / Showroom */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          <div
            className="flex items-center gap-1 p-1 bg-[#111317]/88 border border-white/12 rounded-lg"
            role="group"
            aria-label="Camera View Mode"
          >
            <Camera className="w-3.5 h-3.5 text-slate-400 ml-2 mr-1" />
            {RACE_CAMERA_MODES.map((m) => {
              const active = cameraMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onMouseEnter={() => audioManager.playUi('hover')}
                  onClick={() => {
                    audioManager.playUi('camera');
                    onSelectCameraMode(m.id);
                  }}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                    active
                      ? 'bg-amber-500 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center bg-[#111317]/88 border border-white/12 rounded-lg overflow-hidden">
            <span className="px-3 py-2 text-xs font-medium text-slate-300 whitespace-nowrap shrink-0">
              Vehicle: <strong className="text-slate-100 font-semibold">{vehicleName}</strong>
            </span>
            <button
              type="button"
              onMouseEnter={() => audioManager.playUi('hover')}
              onClick={() => {
                audioManager.playUi('preview');
                onOpenVehiclePreview();
              }}
              title="Browse Next Vehicle in 3D Showroom"
              aria-label="Browse next vehicle in 3D showroom"
              className="px-3 py-2 text-sm font-bold text-amber-400 hover:text-slate-950 hover:bg-amber-500 border-l border-white/12 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              &gt;
            </button>
          </div>

          <button
            type="button"
            onMouseEnter={() => audioManager.playUi('hover')}
            onClick={() => {
              audioManager.playUi('click');
              onResetToTrack();
            }}
            title="Reset Car to Track (R)"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 bg-[#111317]/88 hover:bg-[#1e222a] border border-white/12 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
            <span>Reset (R)</span>
          </button>

          <button
            type="button"
            onMouseEnter={() => audioManager.playUi('hover')}
            onClick={() => {
              audioManager.playUi('click');
              onRestartRace();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 bg-[#111317]/88 hover:bg-[#1e222a] border border-white/12 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <Flag className="w-3.5 h-3.5 text-emerald-400" />
            <span>Restart</span>
          </button>

          <button
            type="button"
            onMouseEnter={() => audioManager.playUi('hover')}
            onClick={() => {
              audioManager.playUi('menuOpen');
              onOpenShowroom();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 bg-[#111317]/88 hover:bg-[#1e222a] border border-white/12 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <Eye className="w-3.5 h-3.5 text-slate-300" />
            <span>3D Showroom</span>
          </button>

          <div className="flex items-center bg-[#111317]/88 border border-white/12 rounded-lg overflow-hidden">
            <button
              type="button"
              onMouseEnter={() => audioManager.playUi('hover')}
              onClick={onToggleMute}
              title={audioMuted || !audioEnabled ? 'Unmute Audio' : 'Mute Audio'}
              aria-label={audioMuted || !audioEnabled ? 'Unmute Audio' : 'Mute Audio'}
              className="px-2.5 py-2 text-xs font-medium text-slate-200 hover:bg-[#1e222a] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              {audioMuted || !audioEnabled ? (
                <VolumeX className="w-3.5 h-3.5 text-rose-400" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 text-cyan-400" />
              )}
            </button>
            <button
              type="button"
              onMouseEnter={() => audioManager.playUi('hover')}
              onClick={() => {
                audioManager.playUi('menuOpen');
                onOpenAudioSettings();
              }}
              title="Audio Settings"
              aria-label="Open audio settings"
              className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium text-slate-200 hover:bg-[#1e222a] border-l border-white/12 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />
              <span>Audio</span>
            </button>
          </div>
        </div>
      </div>

      {/* Center Countdown Banner (3, 2, 1, GO!) */}
      {telemetry.countdownLabel && !telemetry.raceFinished && (
        <div className="fixed inset-0 pointer-events-none flex items-center justify-center">
          <div
            className={`font-display font-bold tracking-tight select-none drop-shadow-[0_6px_28px_rgba(0,0,0,0.75)] ${
              telemetry.countdownLabel === 'GO!'
                ? 'text-7xl sm:text-8xl text-emerald-400'
                : 'text-7xl sm:text-8xl text-amber-400'
            }`}
          >
            {telemetry.countdownLabel}
          </div>
        </div>
      )}

      {/* Race Complete Summary Modal */}
      {telemetry.raceFinished && (
        <div className="fixed inset-0 pointer-events-auto flex items-center justify-center p-4 bg-black/60">
          <div className="bg-[#15181e] border border-white/15 rounded-2xl p-6 max-w-sm w-full shadow-2xl text-center">
            <div className="w-12 h-12 mx-auto rounded-full bg-amber-500/15 border border-amber-400/30 flex items-center justify-center mb-3">
              <Trophy className="w-6 h-6 text-amber-400" />
            </div>
            <h2 className="font-display text-2xl font-bold text-slate-50">
              Race Finished — P{telemetry.position}
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              {vehicleName} · {telemetry.totalLaps} Laps Completed
            </p>

            <div className="mt-5 grid grid-cols-2 gap-3 text-left bg-white/5 rounded-xl p-3.5 border border-white/8">
              <div>
                <div className="text-[11px] text-slate-400">Total Time</div>
                <div className="font-mono tabular-nums text-sm font-semibold text-slate-100 mt-0.5">
                  {formatLapTime(telemetry.totalTimeMs)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Best Lap</div>
                <div className="font-mono tabular-nums text-sm font-semibold text-emerald-400 mt-0.5">
                  {formatLapTime(telemetry.bestLapMs)}
                </div>
              </div>
            </div>

            <div className="mt-5 flex items-center gap-2.5">
              <button
                type="button"
                onClick={onRestartRace}
                className="flex-1 py-2.5 px-4 text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-lg transition-colors cursor-pointer"
              >
                Race Again
              </button>
              <button
                type="button"
                onClick={onOpenShowroom}
                className="py-2.5 px-4 text-xs font-medium bg-white/8 hover:bg-white/14 text-slate-200 rounded-lg transition-colors cursor-pointer"
              >
                Showroom
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Row: Controls Guide (Left) + Speedometer / Tachometer / Gear (Right) */}
      <div className="flex items-end justify-between gap-4">
        {/* Bottom-Left: Discreet Controls Legend */}
        <div className="hidden md:flex items-center gap-3 bg-[#111317]/84 border border-white/10 rounded-lg px-3.5 py-2 text-xs text-slate-300">
          <span>
            <strong className="text-slate-100 font-medium">WASD / Arrows</strong> Drive
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>
            <strong className="text-slate-100 font-medium">Space</strong> Handbrake
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>
            <strong className="text-slate-100 font-medium">Shift</strong> Boost
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>
            <strong className="text-slate-100 font-medium">C</strong> Camera
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>
            <strong className="text-slate-100 font-medium">R</strong> Reset
          </span>
        </div>

        {/* Bottom-Right: Motorsport Speedometer, Radial RPM Gauge, Gear & Boost */}
        <div className="ml-auto bg-[#111317]/90 border border-white/12 rounded-2xl px-4 py-3 flex items-center gap-4 shadow-xl">
          {/* Radial RPM Tachometer + Center Speed */}
          <div className="relative w-32 h-32 flex items-center justify-center">
            <svg viewBox="0 0 140 140" className="w-full h-full -rotate-[210deg]">
              {/* Track Arc */}
              <circle
                cx="70"
                cy="70"
                r={arcRadius}
                fill="none"
                stroke="rgba(255,255,255,0.12)"
                strokeWidth="10"
                strokeDasharray={`${fullSweepLen} ${arcCircumference}`}
                strokeLinecap="round"
              />
              {/* Active RPM Arc */}
              <circle
                cx="70"
                cy="70"
                r={arcRadius}
                fill="none"
                stroke={isRedline ? '#ef4444' : '#f59e0b'}
                strokeWidth="10"
                strokeDasharray={`${activeSweepLen} ${arcCircumference}`}
                strokeLinecap="round"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center pt-1">
              <span className="font-mono tabular-nums text-3xl font-bold text-slate-50 leading-none">
                {Math.round(telemetry.speedKmh)}
              </span>
              <span className="text-[10px] font-medium tracking-wider text-slate-400 mt-1">
                KM/H
              </span>
              <span className="font-mono tabular-nums text-[10px] text-slate-400 mt-1">
                {Math.round(telemetry.rpm)} RPM
              </span>
            </div>
          </div>

          {/* Gear, Boost Bar & Active Telemetry States */}
          <div className="flex flex-col justify-between h-28 min-w-[82px]">
            <div className="flex items-baseline justify-between">
              <span className="text-[11px] font-medium text-slate-400">Gear</span>
              <span className="font-display text-3xl font-bold text-amber-400 font-mono tabular-nums leading-none">
                {telemetry.gear}
              </span>
            </div>

            <div>
              <div className="flex items-center justify-between text-[11px] mb-1">
                <span className="text-slate-400">Boost</span>
                <span className="font-mono tabular-nums text-slate-200">
                  {Math.round(telemetry.boostEnergy)}%
                </span>
              </div>
              <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-75 ${
                    telemetry.isBoosting ? 'bg-cyan-400' : 'bg-amber-500'
                  }`}
                  style={{ width: `${Math.round(telemetry.boostEnergy)}%` }}
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 h-4 text-[10px] font-semibold tracking-wider">
              {telemetry.isBoosting && (
                <span className="text-cyan-400">BOOST</span>
              )}
              {telemetry.isDrifting && (
                <span className="text-rose-400">DRIFT</span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
