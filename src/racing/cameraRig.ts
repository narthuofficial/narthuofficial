import * as THREE from 'three';
import { VehiclePhysicsState } from './physics';
import { TrackData } from './trackData';

export type RaceCameraMode = 'chase' | 'close' | 'hood' | 'cockpit';

export const RACE_CAMERA_MODES: { id: RaceCameraMode; label: string }[] = [
  { id: 'chase', label: 'Chase' },
  { id: 'close', label: 'Close' },
  { id: 'hood', label: 'Hood' },
  { id: 'cockpit', label: 'Cockpit' },
];

export interface RaceCameraRig {
  update: (
    camera: THREE.PerspectiveCamera,
    physics: VehiclePhysicsState,
    track: TrackData,
    mode: RaceCameraMode,
    dt: number,
    snap?: boolean,
  ) => void;
}

const _desiredPos = new THREE.Vector3();
const _desiredLook = new THREE.Vector3();
const _currentLook = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();

export function createRaceCameraRig(): RaceCameraRig {
  let initialized = false;
  let smoothedHeading = 0;

  return {
    update(camera, physics, track, mode, dt, snap = false) {
      const clampedDt = Math.min(dt, 0.05);

      if (!initialized || snap) {
        smoothedHeading = physics.heading;
      }

      let hDiff = physics.heading - smoothedHeading;
      while (hDiff > Math.PI) hDiff -= Math.PI * 2;
      while (hDiff < -Math.PI) hDiff += Math.PI * 2;
      const headingLambda = mode === 'close' ? 7.5 : 5.2;
      smoothedHeading = snap
        ? physics.heading
        : smoothedHeading + hDiff * (1 - Math.exp(-headingLambda * clampedDt));

      const useHeading = mode === 'hood' || mode === 'cockpit' ? physics.heading : smoothedHeading;
      const sinH = Math.sin(useHeading);
      const cosH = Math.cos(useHeading);
      const slopeSin = Math.sin(physics.surfacePitch);

      _fwd.set(sinH, slopeSin * 0.75, cosH).normalize();
      _right.set(-cosH, 0, sinH);

      let targetFov = 50;

      if (mode === 'chase' || mode === 'close') {
        const dist = mode === 'chase' ? 6.2 : 4.1;
        const height = mode === 'chase' ? 2.25 : 1.54;
        const lookAhead = mode === 'chase' ? 8.2 : 6.2;

        const turnSwing =
          mode === 'chase'
            ? THREE.MathUtils.clamp(-physics.steerAngleRad * 1.4, -0.7, 0.7)
            : THREE.MathUtils.clamp(-physics.steerAngleRad * 0.8, -0.35, 0.35);

        _desiredPos
          .copy(physics.position)
          .addScaledVector(_fwd, -dist)
          .addScaledVector(_right, turnSwing);
        _desiredPos.y += height;

        // Anti-clipping relative to elevated road deck & cyber barriers
        const camProj = track.findClosestPoint(_desiredPos.x, _desiredPos.z, physics.trackIndex);
        const maxCamLat = track.barrierOffset - 0.95;
        if (Math.abs(camProj.lateralOffset) > maxCamLat) {
          const clampedLat = Math.sign(camProj.lateralOffset) * maxCamLat;
          _desiredPos.x = camProj.sample.point.x + camProj.sample.right.x * clampedLat;
          _desiredPos.z = camProj.sample.point.z + camProj.sample.right.z * clampedLat;
        }
        const deckHeightAtCam =
          camProj.sample.point.y + camProj.sample.right.y * camProj.lateralOffset;
        _desiredPos.y = Math.max(deckHeightAtCam + 0.65, _desiredPos.y);

        _desiredLook
          .copy(physics.position)
          .addScaledVector(_fwd, lookAhead);
        _desiredLook.y += 0.92;

        const speedNorm = THREE.MathUtils.clamp(physics.speedKmh / 270, 0, 1);
        targetFov =
          (mode === 'chase' ? 49 : 52) +
          speedNorm * 11 +
          (physics.isBoosting ? 4.5 : 0);
      } else if (mode === 'hood') {
        const cSin = Math.sin(physics.heading);
        const cCos = Math.cos(physics.heading);
        _desiredPos.set(
          physics.position.x + cSin * 0.42,
          physics.position.y + 1.05 + physics.suspHeave * 0.5,
          physics.position.z + cCos * 0.42,
        );
        _desiredLook.set(
          physics.position.x + cSin * 18,
          physics.position.y + 0.74 + slopeSin * 18 - physics.suspPitch * 8,
          physics.position.z + cCos * 18,
        );
        targetFov = 58 + (physics.isBoosting ? 4 : 0);
      } else {
        const cSin = Math.sin(physics.heading);
        const cCos = Math.cos(physics.heading);
        const localX = 0.30;
        const localZ = -0.06;
        _desiredPos.set(
          physics.position.x + localX * cCos + localZ * cSin,
          physics.position.y + 0.985 + physics.suspHeave * 0.4,
          physics.position.z - localX * cSin + localZ * cCos,
        );
        _desiredLook.set(
          _desiredPos.x + cSin * 20,
          _desiredPos.y - 0.16 + slopeSin * 20 - physics.suspPitch * 9,
          _desiredPos.z + cCos * 20,
        );
        targetFov = 60 + (physics.isBoosting ? 3 : 0);
      }

      if (!initialized || snap || mode === 'hood' || mode === 'cockpit') {
        camera.position.copy(_desiredPos);
        _currentLook.copy(_desiredLook);
        initialized = true;
      } else {
        const posLambda = mode === 'close' ? 14 : 10;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _desiredPos.x, posLambda, clampedDt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _desiredPos.y, posLambda, clampedDt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _desiredPos.z, posLambda, clampedDt);

        _currentLook.x = THREE.MathUtils.damp(_currentLook.x, _desiredLook.x, 14, clampedDt);
        _currentLook.y = THREE.MathUtils.damp(_currentLook.y, _desiredLook.y, 14, clampedDt);
        _currentLook.z = THREE.MathUtils.damp(_currentLook.z, _desiredLook.z, 14, clampedDt);
      }

      camera.lookAt(_currentLook);

      if (mode === 'chase' || mode === 'close') {
        camera.rotateZ(THREE.MathUtils.clamp(-physics.suspRoll * 0.38, -0.025, 0.025));
      }

      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 6, clampedDt);
        camera.updateProjectionMatrix();
      }
    },
  };
}
