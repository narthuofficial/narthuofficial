import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { audioManager } from '../audio/AudioManager';
import { createRaceTrack } from '../racing/RaceTrack';
import { setupTrackLighting } from '../racing/TrackLighting';
import { createRaceCameraRig, RaceCameraMode } from '../racing/cameraRig';
import {
  createInitialPhysicsState,
  DrivingInput,
  resetPhysicsToTrack,
  stepVehiclePhysics,
} from '../racing/physics';
import {
  createAiPack,
  RaceManager,
  RaceTelemetry,
} from '../racing/raceLogic';
import { createTrackData } from '../racing/trackData';
import { PAINT_FINISHES, PaintFinish } from '../vehicle/specs';
import { getVehicleById, VehicleId } from '../vehicle/VehicleRegistry';

export interface RaceCanvasProps {
  selectedVehicleId: VehicleId;
  cameraMode: RaceCameraMode;
  onCameraModeChange: (mode: RaceCameraMode) => void;
  paintFinish: PaintFinish;
  resetSignal: number;
  restartSignal: number;
  onTelemetry: (t: RaceTelemetry) => void;
  onContextLostChange?: (lost: boolean) => void;
}

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export const RaceCanvas: React.FC<RaceCanvasProps> = ({
  selectedVehicleId,
  cameraMode,
  onCameraModeChange,
  paintFinish,
  resetSignal,
  restartSignal,
  onTelemetry,
  onContextLostChange,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);

  const refs = useRef({
    cameraMode,
    paintFinish,
    onCameraModeChange,
    onTelemetry,
    onContextLostChange,
  });
  refs.current = {
    cameraMode,
    paintFinish,
    onCameraModeChange,
    onTelemetry,
    onContextLostChange,
  };

  const apiRef = useRef<{
    resetToTrack: () => void;
    restartRace: () => void;
    applyFinish: (f: PaintFinish) => void;
  }>({
    resetToTrack: () => {},
    restartRace: () => {},
    applyFinish: () => {},
  });

  useEffect(() => {
    if (resetSignal > 0) apiRef.current.resetToTrack();
  }, [resetSignal]);

  useEffect(() => {
    if (restartSignal > 0) apiRef.current.restartRace();
  }, [restartSignal]);

  useEffect(() => {
    apiRef.current.applyFinish(paintFinish);
  }, [paintFinish]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const width = mount.clientWidth || window.innerWidth;
    const height = mount.clientHeight || window.innerHeight;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50, width / height, 0.15, 750);
    audioManager.setRaceActive(true);

    // Cyber-Void Lighting & Wet Reflections
    const lighting = setupTrackLighting(scene, renderer, isSoftwareGl);

    // Sci-Fi Elevated Cyber-Highway Track & AI Pack
    const track = createTrackData();
    const raceTrack = createRaceTrack(track, renderer);
    scene.add(raceTrack.root);

    const aiPack = createAiPack(track);
    scene.add(aiPack.root);

    // EXACT SELECTED 3D VEHICLE MODEL (Unmodified 1:1 Dimensions, Geometry & Materials)
    const vehicleDef = getVehicleById(selectedVehicleId);
    const vehicle = vehicleDef.createInstance(
      renderer,
      isSoftwareGl,
      refs.current.paintFinish ?? PAINT_FINISHES[0],
    );
    scene.add(vehicle.root);

    // Starting Grid Position P4: s = totalLength - 21.5, lat = +3.2
    const startS = track.totalLength - 21.5;
    const startLat = 3.2;
    const physics = createInitialPhysicsState(startS, startLat, track);
    const cameraRig = createRaceCameraRig();
    const raceManager = new RaceManager(track);

    const _fwdVec = new THREE.Vector3();
    const _fwdProj = new THREE.Vector3();
    const _leftVec = new THREE.Vector3();
    const _basisMat = new THREE.Matrix4();

    const applyVehicleTransform = () => {
      vehicle.root.position.copy(physics.position);
      _fwdVec.set(Math.sin(physics.heading), 0, Math.cos(physics.heading));
      _fwdProj
        .copy(_fwdVec)
        .addScaledVector(physics.surfaceUp, -_fwdVec.dot(physics.surfaceUp))
        .normalize();
      _leftVec.crossVectors(physics.surfaceUp, _fwdProj).normalize();
      _basisMat.makeBasis(_leftVec, physics.surfaceUp, _fwdProj);
      vehicle.root.quaternion.setFromRotationMatrix(_basisMat);
    };

    applyVehicleTransform();
    lighting.updateForVehicle(physics.position, physics.heading);
    cameraRig.update(camera, physics, track, refs.current.cameraMode, 0.016, true);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const keys: Record<string, boolean> = {};
    const input: DrivingInput = {
      throttle: false,
      brakeReverse: false,
      left: false,
      right: false,
      handbrake: false,
      boost: false,
    };

    const syncInputFlags = () => {
      input.throttle = Boolean(keys['KeyW'] || keys['ArrowUp']);
      input.brakeReverse = Boolean(keys['KeyS'] || keys['ArrowDown']);
      input.left = Boolean(keys['KeyA'] || keys['ArrowLeft']);
      input.right = Boolean(keys['KeyD'] || keys['ArrowRight']);
      input.handbrake = Boolean(keys['Space']);
      input.boost = Boolean(keys['ShiftLeft'] || keys['ShiftRight']);
    };

    const modeCycle: RaceCameraMode[] = ['chase', 'close', 'hood', 'cockpit'];

    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      keys[e.code] = true;
      syncInputFlags();

      if (e.repeat) return;
      if (e.code === 'KeyR') {
        resetPhysicsToTrack(physics, track);
        audioManager.playUi('click');
      } else if (e.code === 'KeyC') {
        const idx = modeCycle.indexOf(refs.current.cameraMode);
        refs.current.onCameraModeChange(modeCycle[(idx + 1) % modeCycle.length]);
        audioManager.playUi('camera');
      } else if (e.code === 'Digit1') {
        refs.current.onCameraModeChange('chase');
        audioManager.playUi('camera');
      } else if (e.code === 'Digit2') {
        refs.current.onCameraModeChange('close');
        audioManager.playUi('camera');
      } else if (e.code === 'Digit3') {
        refs.current.onCameraModeChange('hood');
        audioManager.playUi('camera');
      } else if (e.code === 'Digit4') {
        refs.current.onCameraModeChange('cockpit');
        audioManager.playUi('camera');
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.code] = false;
      syncInputFlags();
    };

    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);

    apiRef.current = {
      resetToTrack() {
        resetPhysicsToTrack(physics, track);
      },
      restartRace() {
        const fresh = createInitialPhysicsState(startS, startLat, track);
        Object.assign(physics, fresh);
        physics.position.copy(fresh.position);
        physics.surfaceUp.copy(fresh.surfaceUp);
        aiPack.resetGrid();
        raceManager.reset(physics.trackS);
        audioManager.notifyRaceRestart();
        applyVehicleTransform();
        cameraRig.update(camera, physics, track, refs.current.cameraMode, 0.016, true);
      },
      applyFinish(f: PaintFinish) {
        vehicle.setPaintFinish(f);
      },
    };

    let disposed = false;
    let frameId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let lastHudEmit = 0;

    const afterDraw = (cb: () => void) => {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;

      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += dt;

      const telemetry = raceManager.update(dt, physics, aiPack);
      stepVehiclePhysics(physics, input, track, dt, telemetry.controlsLocked, elapsed);
      const aiEvents = aiPack.update(dt, !telemetry.controlsLocked, physics);

      audioManager.syncRaceTelemetry(telemetry);
      audioManager.updateFrame({
        engine: {
          rpm: physics.rpm,
          speedKmh: physics.speedKmh,
          throttle: physics.throttleInput,
          brake: physics.brakeInput,
          steerAngleRad: physics.steerAngleRad,
          gear: physics.gear,
          isBoosting: physics.isBoosting,
          isCockpit: refs.current.cameraMode === 'cockpit',
        },
        tires: {
          speedKmh: physics.speedKmh,
          lateralSpeed: physics.lateralSpeed,
          isDrifting: physics.isDrifting,
          handbrake: physics.handbrakeActive,
          steerAngleRad: physics.steerAngleRad,
          surfaceZone: physics.surfaceZone,
        },
        trackS: physics.trackS,
        totalTrackLength: track.totalLength,
        collidedWithBarrier: physics.collidedWithBarrier,
        collisionImpact: physics.collisionImpact,
        collisionPan: physics.collisionPan,
        aiCollisionIntensity: aiEvents.aiImpactIntensity,
        aiCollisionPan: aiEvents.aiImpactPan,
      });

      raceTrack.setGantryLightState(telemetry.gantryState);
      raceTrack.setCheckpointProgress(telemetry.checkpointIndex);

      // Apply exact 3D surface alignment + wheel & suspension kinematics
      applyVehicleTransform();
      vehicle.setSteerAngle(physics.steerAngleRad);
      vehicle.advanceWheelSpin(physics.wheelSpinDelta);
      vehicle.setSuspension(physics.suspPitch, physics.suspRoll, physics.suspHeave);

      lighting.updateForVehicle(physics.position, physics.heading);
      cameraRig.update(camera, physics, track, refs.current.cameraMode, dt);
      renderer.render(scene, camera);

      if (now - lastHudEmit > 45) {
        lastHudEmit = now;
        refs.current.onTelemetry(telemetry);
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    frameId = requestAnimationFrame(tick);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      refs.current.onContextLostChange?.(true);
    };
    const handleContextRestored = () => {
      refs.current.onContextLostChange?.(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const handleResize = () => {
      if (!mount || disposed) return;
      const w = mount.clientWidth || window.innerWidth;
      const h = mount.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    };
    window.addEventListener('resize', handleResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      audioManager.setRaceActive(false);
      vehicle.dispose();
      raceTrack.dispose();
      aiPack.dispose();
      lighting.dispose();
      renderer.dispose();

      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, [selectedVehicleId]);

  return <div ref={mountRef} className="relative w-full h-full" />;
};
