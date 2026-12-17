import React, { useCallback, useState } from 'react';
import { audioManager, AudioSettings } from './audio/AudioManager';
import { AudioSettingsModal } from './components/AudioSettingsModal';
import { RaceCanvas } from './components/RaceCanvas';
import { RacingHud } from './components/RacingHud';
import { VehicleShowroom } from './components/showroom/VehicleShowroom';
import { RaceCameraMode } from './racing/cameraRig';
import { RaceTelemetry } from './racing/raceLogic';
import {
  getSelectedVehicleId,
  setSelectedVehicleId as persistSelectedVehicleId,
} from './vehicle/SelectedVehicleManager';
import { PAINT_FINISHES, PaintFinish } from './vehicle/specs';
import { getNextVehicleId, getVehicleById, VehicleId } from './vehicle/VehicleRegistry';

const REFERENCE_IMAGE_URL =
  '/assets/aistudio/35_Unofficial_Concept_Car_Designs_You_Will_Wish_Were_Real_3f872f0a.jpg';

const INITIAL_TELEMETRY: RaceTelemetry = {
  countdownLabel: '3',
  gantryState: 'red1',
  controlsLocked: true,
  lap: 1,
  totalLaps: 3,
  checkpointIndex: 0,
  totalCheckpoints: 5,
  lapTimeMs: 0,
  bestLapMs: null,
  lastLapMs: null,
  totalTimeMs: 0,
  position: 4,
  totalCars: 4,
  raceFinished: false,
  speedKmh: 0,
  gear: 'N',
  rpm: 1050,
  boostEnergy: 100,
  isBoosting: false,
  isDrifting: false,
};

export default function App() {
  const [appMode, setAppMode] = useState<'race' | 'showroom'>('race');
  const [selectedVehicleId, setSelectedVehicleId] = useState<VehicleId>(() =>
    getSelectedVehicleId(),
  );
  const [showroomInitialBrowseId, setShowroomInitialBrowseId] = useState<VehicleId>(() =>
    getSelectedVehicleId(),
  );

  // Racing state
  const [raceCameraMode, setRaceCameraMode] = useState<RaceCameraMode>('chase');
  const [telemetry, setTelemetry] = useState<RaceTelemetry>(INITIAL_TELEMETRY);
  const [resetSignal, setResetSignal] = useState(0);
  const [restartSignal, setRestartSignal] = useState(0);

  // Shared Paint Finish (defaults to exact Reference Satin Silver)
  const [paintFinish, setPaintFinish] = useState<PaintFinish>(PAINT_FINISHES[0]);
  const [contextLost, setContextLost] = useState(false);

  // Audio Settings modal state
  const [audioSettingsOpen, setAudioSettingsOpen] = useState(false);
  const [audioSettings, setAudioSettings] = useState<AudioSettings>(() =>
    audioManager.getSettings(),
  );

  const handleUpdateAudioSettings = useCallback((patch: Partial<AudioSettings>) => {
    const next = audioManager.updateSettings(patch);
    setAudioSettings(next);
  }, []);

  const handleToggleMute = useCallback(() => {
    const curr = audioManager.getSettings();
    const nextMuted = !curr.muted;
    const next = audioManager.updateSettings({ muted: nextMuted });
    setAudioSettings(next);
    if (!nextMuted) {
      audioManager.playUi('click');
    }
  }, []);

  const handleSelectVehicle = useCallback((id: VehicleId) => {
    const persisted = persistSelectedVehicleId(id);
    setSelectedVehicleId(persisted);
  }, []);

  const handleOpenShowroomCurrent = useCallback(() => {
    setShowroomInitialBrowseId(selectedVehicleId);
    setAppMode('showroom');
  }, [selectedVehicleId]);

  const handleOpenShowroomNext = useCallback(() => {
    setShowroomInitialBrowseId(getNextVehicleId(selectedVehicleId));
    setAppMode('showroom');
  }, [selectedVehicleId]);

  const handleStartRaceFromShowroom = useCallback((chosenId: VehicleId) => {
    const persisted = persistSelectedVehicleId(chosenId);
    setSelectedVehicleId(persisted);
    setTelemetry(INITIAL_TELEMETRY);
    setAppMode('race');
  }, []);

  const activeVehicle = getVehicleById(selectedVehicleId);

  if (contextLost) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-[#070a10] text-slate-100">
        <p className="font-display text-lg font-semibold mb-2">
          3D WebGL Context Interrupted
        </p>
        <p className="text-sm text-slate-400 max-w-md mb-4">
          Graphics context was reset by the browser. Reload the page to restore the 3D viewport.
        </p>
        <img
          src={REFERENCE_IMAGE_URL}
          alt="Slapins Hot Rod Concept reference sheet"
          referrerPolicy="no-referrer"
          className="max-h-72 rounded-lg border border-white/10 object-contain"
        />
      </div>
    );
  }

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#070a10] text-slate-100">
      {appMode === 'race' ? (
        <>
          <RaceCanvas
            selectedVehicleId={selectedVehicleId}
            cameraMode={raceCameraMode}
            onCameraModeChange={setRaceCameraMode}
            paintFinish={paintFinish}
            resetSignal={resetSignal}
            restartSignal={restartSignal}
            onTelemetry={setTelemetry}
            onContextLostChange={setContextLost}
          />
          <RacingHud
            vehicleName={activeVehicle.shortName}
            telemetry={telemetry}
            cameraMode={raceCameraMode}
            audioMuted={audioSettings.muted}
            audioEnabled={audioSettings.enabled}
            onSelectCameraMode={setRaceCameraMode}
            onResetToTrack={() => setResetSignal((n) => n + 1)}
            onRestartRace={() => setRestartSignal((n) => n + 1)}
            onOpenShowroom={handleOpenShowroomCurrent}
            onOpenVehiclePreview={handleOpenShowroomNext}
            onToggleMute={handleToggleMute}
            onOpenAudioSettings={() => setAudioSettingsOpen(true)}
          />
        </>
      ) : (
        <VehicleShowroom
          selectedVehicleId={selectedVehicleId}
          initialBrowseVehicleId={showroomInitialBrowseId}
          paintFinish={paintFinish}
          audioMuted={audioSettings.muted}
          audioEnabled={audioSettings.enabled}
          onChangePaintFinish={setPaintFinish}
          onSelectVehicle={handleSelectVehicle}
          onStartRace={handleStartRaceFromShowroom}
          onToggleMute={handleToggleMute}
          onOpenAudioSettings={() => setAudioSettingsOpen(true)}
          onContextLostChange={setContextLost}
        />
      )}

      <AudioSettingsModal
        open={audioSettingsOpen}
        settings={audioSettings}
        onUpdateSettings={handleUpdateAudioSettings}
        onClose={() => setAudioSettingsOpen(false)}
      />
    </div>
  );
}
