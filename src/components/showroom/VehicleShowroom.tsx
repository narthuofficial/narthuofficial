import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Download,
  Eye,
  EyeOff,
  Lightbulb,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { audioManager } from '../../audio/AudioManager';
import { PAINT_FINISHES, PaintFinish } from '../../vehicle/specs';
import {
  getNextVehicleId,
  getPreviousVehicleId,
  getVehicleById,
  getVehicleIndex,
  ShowroomCameraId,
  VEHICLE_REGISTRY,
  VehicleId,
} from '../../vehicle/VehicleRegistry';
import { VehicleDisplay, VehicleDisplayHandle } from './VehicleDisplay';
import { VehicleNavigation } from './VehicleNavigation';
import { VehicleSelector } from './VehicleSelector';
import { VehicleSpecifications } from './VehicleSpecifications';

export interface VehicleShowroomProps {
  selectedVehicleId: VehicleId;
  initialBrowseVehicleId?: VehicleId;
  paintFinish: PaintFinish;
  audioMuted: boolean;
  audioEnabled: boolean;
  onChangePaintFinish: (finish: PaintFinish) => void;
  onSelectVehicle: (id: VehicleId) => void;
  onStartRace: (selectedId: VehicleId) => void;
  onToggleMute: () => void;
  onOpenAudioSettings: () => void;
  onContextLostChange?: (lost: boolean) => void;
}

export const VehicleShowroom: React.FC<VehicleShowroomProps> = ({
  selectedVehicleId,
  initialBrowseVehicleId,
  paintFinish,
  audioMuted,
  audioEnabled,
  onChangePaintFinish,
  onSelectVehicle,
  onStartRace,
  onToggleMute,
  onOpenAudioSettings,
  onContextLostChange,
}) => {
  const [browsedId, setBrowsedId] = useState<VehicleId>(
    initialBrowseVehicleId ?? selectedVehicleId,
  );
  const [transitionDir, setTransitionDir] = useState<1 | -1>(1);
  const [cameraPresetId, setCameraPresetId] = useState<ShowroomCameraId>('threeQuarter');
  const [cameraTrigger, setCameraTrigger] = useState(0);
  const [turntableActive, setTurntableActive] = useState(true);
  const [lightsEnabled, setLightsEnabled] = useState(true);
  const [hudHidden, setHudHidden] = useState(false);

  const displayRef = useRef<VehicleDisplayHandle>(null);

  useEffect(() => {
    audioManager.setShowroomActive(true);
    return () => {
      audioManager.setShowroomActive(false);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'h' || e.key === 'H') {
        setHudHidden((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const browsedVehicle = getVehicleById(browsedId);
  const selectedVehicle = getVehicleById(selectedVehicleId);
  const currentIndex = getVehicleIndex(browsedId);

  const handleNextVehicle = useCallback(() => {
    setTransitionDir(1);
    setCameraPresetId('threeQuarter');
    setBrowsedId((prev) => getNextVehicleId(prev));
  }, []);

  const handlePrevVehicle = useCallback(() => {
    setTransitionDir(-1);
    setCameraPresetId('threeQuarter');
    setBrowsedId((prev) => getPreviousVehicleId(prev));
  }, []);

  const handleSelectCamera = useCallback((id: ShowroomCameraId) => {
    audioManager.playUi('camera');
    setCameraPresetId(id);
    setCameraTrigger((n) => n + 1);
  }, []);

  const handleSelectCurrentVehicle = useCallback(() => {
    onSelectVehicle(browsedVehicle.id);
    displayRef.current?.triggerSelectEffect();
  }, [browsedVehicle.id, onSelectVehicle]);

  const handleStartRaceClick = useCallback(() => {
    onStartRace(selectedVehicleId);
  }, [onStartRace, selectedVehicleId]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#050812] text-slate-100">
      {/* Full-Viewport Futuristic Neon 3D Exhibition Showroom Canvas */}
      <div className="absolute inset-0">
        <VehicleDisplay
          ref={displayRef}
          vehicleId={browsedVehicle.id}
          transitionDirection={transitionDir}
          cameraPresetId={cameraPresetId}
          cameraTrigger={cameraTrigger}
          turntableActive={turntableActive}
          lightsEnabled={lightsEnabled}
          paintFinish={paintFinish}
          onUserInteract={() => setTurntableActive(false)}
          onContextLostChange={onContextLostChange}
        />
      </div>

      {/* Prominent Left / Right Navigation Arrows (< and >) */}
      {!hudHidden && (
        <VehicleNavigation
          currentIndex={currentIndex}
          totalCount={VEHICLE_REGISTRY.length}
          vehicleName={browsedVehicle.name}
          onPrevious={handlePrevVehicle}
          onNext={handleNextVehicle}
        />
      )}

      {/* Top Overlay: Exhibition Hall Header & Camera/Lighting Controls */}
      <header className="pointer-events-none fixed top-4 left-4 right-4 sm:top-5 sm:left-6 sm:right-6 z-20 flex flex-wrap items-start justify-between gap-3">
        {!hudHidden ? (
          <div className="pointer-events-auto bg-[#070b18]/84 border border-white/12 rounded-xl px-3.5 py-2 shadow-[0_6px_24px_rgba(0,0,0,0.45)]">
            <div className="flex items-center gap-2 text-xs font-medium text-cyan-300">
              <span>Exhibition Showroom</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="font-mono tabular-nums text-slate-300">
                {String(currentIndex + 1).padStart(2, '0')} /{' '}
                {String(VEHICLE_REGISTRY.length).padStart(2, '0')}
              </span>
            </div>
            <h1 className="font-display text-lg sm:text-xl font-bold tracking-tight text-slate-50 leading-tight mt-0.5">
              {browsedVehicle.name}
            </h1>
            <p className="mt-0.5 text-[11px] text-slate-400">
              Drag to Orbit 360° · Scroll to Zoom · Use &lt; &gt; Arrows to Browse Vehicles
            </p>
          </div>
        ) : (
          <div />
        )}

        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          {!hudHidden && (
            <>
              {/* Camera Angles */}
              <div
                className="flex flex-wrap items-center gap-1 p-1 bg-[#070b18]/88 border border-cyan-400/25 rounded-xl shadow-[0_0_20px_rgba(6,182,212,0.12)]"
                role="group"
                aria-label="Showroom Camera Angles"
              >
                {browsedVehicle.cameraPresets.map((preset) => {
                  const active = cameraPresetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onMouseEnter={() => audioManager.playUi('hover')}
                      onClick={() => handleSelectCamera(preset.id)}
                      className={`px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                        active
                          ? 'bg-cyan-400 text-slate-950 font-semibold shadow-[0_0_14px_rgba(34,211,238,0.45)]'
                          : 'text-slate-300 hover:text-white hover:bg-white/10'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              {/* Paint Swatches (when supported by selected model) */}
              {browsedVehicle.supportsPaintFinish && (
                <div
                  className="flex items-center gap-1.5 px-2.5 py-2 bg-[#070b18]/88 border border-white/15 rounded-xl"
                  role="group"
                  aria-label="Body Finish"
                >
                  {PAINT_FINISHES.map((finish) => {
                    const active = paintFinish.id === finish.id;
                    return (
                      <button
                        key={finish.id}
                        type="button"
                        title={finish.name}
                        aria-label={finish.name}
                        onClick={() => {
                          audioManager.playUi('click');
                          onChangePaintFinish(finish);
                        }}
                        className={`w-4 h-4 rounded-full border transition-transform cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                          active
                            ? 'border-cyan-300 scale-115'
                            : 'border-white/25 hover:scale-105'
                        }`}
                        style={{ backgroundColor: finish.bodyHex }}
                      />
                    );
                  })}
                </div>
              )}

              {/* Zoom, Turntable, Lights, Reset */}
              <div className="flex items-center gap-1 p-1 bg-[#070b18]/88 border border-white/15 rounded-xl">
                <button
                  type="button"
                  onClick={() => {
                    audioManager.playUi('click');
                    displayRef.current?.zoomStep(0.82);
                  }}
                  title="Zoom In"
                  aria-label="Zoom In"
                  className="p-1.5 text-slate-300 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    audioManager.playUi('click');
                    displayRef.current?.zoomStep(1.22);
                  }}
                  title="Zoom Out"
                  aria-label="Zoom Out"
                  className="p-1.5 text-slate-300 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    audioManager.playUi('click');
                    setTurntableActive((v) => !v);
                  }}
                  title="Toggle Turntable Spin"
                  aria-label="Toggle Turntable Spin"
                  className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                    turntableActive
                      ? 'bg-fuchsia-500/22 text-fuchsia-300'
                      : 'text-slate-300 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <RotateCw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    audioManager.playUi('click');
                    setLightsEnabled((v) => !v);
                  }}
                  title="Toggle Showcase Lights"
                  aria-label="Toggle Showcase Lights"
                  className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                    lightsEnabled
                      ? 'bg-cyan-500/22 text-cyan-300'
                      : 'text-slate-300 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <Lightbulb className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    audioManager.playUi('camera');
                    setCameraPresetId('threeQuarter');
                    setCameraTrigger((n) => n + 1);
                    displayRef.current?.resetView();
                  }}
                  title="Reset Camera View"
                  aria-label="Reset Camera View"
                  className="p-1.5 text-slate-300 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>

              {/* Audio Controls */}
              <div className="flex items-center bg-[#070b18]/88 border border-white/15 rounded-xl overflow-hidden">
                <button
                  type="button"
                  onMouseEnter={() => audioManager.playUi('hover')}
                  onClick={onToggleMute}
                  title={audioMuted || !audioEnabled ? 'Unmute Audio' : 'Mute Audio'}
                  aria-label={audioMuted || !audioEnabled ? 'Unmute Audio' : 'Mute Audio'}
                  className="px-2.5 py-2 text-xs font-medium text-slate-200 hover:bg-white/10 transition-colors cursor-pointer"
                >
                  {audioMuted || !audioEnabled ? (
                    <VolumeX className="w-4 h-4 text-rose-400" />
                  ) : (
                    <Volume2 className="w-4 h-4 text-cyan-400" />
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
                  className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium text-slate-200 hover:bg-white/10 border-l border-white/12 transition-colors cursor-pointer"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />
                  <span className="hidden sm:inline">Audio</span>
                </button>
              </div>
            </>
          )}

          {/* Clean View / Hide HUD Toggle (H) */}
          <button
            type="button"
            onClick={() => {
              audioManager.playUi('click');
              setHudHidden((v) => !v);
            }}
            title={hudHidden ? 'Show Showroom UI (H)' : 'Inspect Full Showroom (H)'}
            aria-label={hudHidden ? 'Show Showroom UI' : 'Hide Showroom UI'}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 hover:text-white bg-[#070b18]/88 hover:bg-[#0d162c] border border-white/15 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {hudHidden ? <Eye className="w-3.5 h-3.5 text-cyan-400" /> : <EyeOff className="w-3.5 h-3.5 text-slate-400" />}
            <span>{hudHidden ? 'Show UI (H)' : 'Inspect'}</span>
          </button>

          {/* Export Full Project ZIP */}
          {!hudHidden && (
            <a
              href="/project-export.zip"
              download="futuristic-racing-project.zip"
              onClick={() => audioManager.playUi('click')}
              title="Download Project ZIP to PC Downloads"
              aria-label="Download Project ZIP"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-cyan-200 hover:text-white bg-[#070b18]/88 hover:bg-[#0d162c] border border-cyan-400/30 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-cyan-400" />
              <span className="hidden sm:inline">Export ZIP</span>
            </a>
          )}
        </div>
      </header>

      {/* Bottom Bar: Specifications (Left/Center) + Select & Start Race (Right) */}
      {!hudHidden && (
        <footer className="pointer-events-none fixed bottom-4 left-4 right-4 sm:bottom-5 sm:left-6 sm:right-6 z-20 flex flex-col lg:flex-row items-stretch lg:items-end justify-between gap-3">
          <VehicleSpecifications vehicle={browsedVehicle} />
          <VehicleSelector
            browsedVehicle={browsedVehicle}
            selectedVehicle={selectedVehicle}
            onSelectVehicle={handleSelectCurrentVehicle}
            onStartRace={handleStartRaceClick}
          />
        </footer>
      )}
    </div>
  );
};
