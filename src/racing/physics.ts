import * as THREE from 'three';
import { resolveTrackCollisionAndSurface } from './TrackCollisions';
import { TrackData } from './trackData';

export interface DrivingInput {
  throttle: boolean;
  brakeReverse: boolean;
  left: boolean;
  right: boolean;
  handbrake: boolean;
  boost: boolean;
}

export interface VehiclePhysicsState {
  position: THREE.Vector3;
  heading: number;        // Yaw in radians (0 = facing +Z)
  surfaceUp: THREE.Vector3; // Road surface normal at vehicle position
  surfacePitch: number;   // Signed climb angle along vehicle heading (rad)
  vx: number;
  vz: number;
  forwardSpeed: number;   // Signed m/s (+ forward, - reverse)
  lateralSpeed: number;   // Signed m/s (drift slip)
  speedKmh: number;
  steerAngleRad: number;
  gear: 'R' | 'N' | '1' | '2' | '3' | '4' | '5' | '6';
  rpm: number;            // 950 .. 8200
  boostEnergy: number;    // 0 .. 100
  isBoosting: boolean;
  isDrifting: boolean;
  suspPitch: number;      // Radians
  suspRoll: number;       // Radians
  suspHeave: number;      // Meters
  wheelSpinDelta: number; // Radians for this step
  trackIndex: number;
  trackS: number;
  lateralOffset: number;
  throttleInput: number;
  brakeInput: number;
  handbrakeActive: boolean;
  surfaceZone: 'road' | 'kerbs' | 'runoff';
  collidedWithBarrier: boolean;
  collisionImpact: number;
  collisionPan: number;
}

const GEAR_TOP_SPEEDS_KMH = [0, 52, 96, 142, 188, 234, 305];

export function createInitialPhysicsState(
  startS: number,
  startLat: number,
  track: TrackData,
): VehiclePhysicsState {
  const sample = track.getInterpolatedSampleAtS(startS);
  const startPos = sample.point
    .clone()
    .addScaledVector(sample.right, startLat);
  const startHeading = Math.atan2(sample.tangent.x, sample.tangent.z);
  const closest = track.findClosestPoint(startPos.x, startPos.z);

  return {
    position: startPos,
    heading: startHeading,
    surfaceUp: sample.up.clone(),
    surfacePitch: sample.pitch,
    vx: 0,
    vz: 0,
    forwardSpeed: 0,
    lateralSpeed: 0,
    speedKmh: 0,
    steerAngleRad: 0,
    gear: 'N',
    rpm: 1050,
    boostEnergy: 100,
    isBoosting: false,
    isDrifting: false,
    suspPitch: 0,
    suspRoll: 0,
    suspHeave: 0,
    wheelSpinDelta: 0,
    trackIndex: closest.index,
    trackS: sample.s,
    lateralOffset: startLat,
    throttleInput: 0,
    brakeInput: 0,
    handbrakeActive: false,
    surfaceZone: 'road',
    collidedWithBarrier: false,
    collisionImpact: 0,
    collisionPan: 0,
  };
}

export function resetPhysicsToTrack(
  state: VehiclePhysicsState,
  track: TrackData,
): void {
  const sample = track.getInterpolatedSampleAtS(state.trackS);
  state.position.copy(sample.point);
  state.heading = Math.atan2(sample.tangent.x, sample.tangent.z);
  state.surfaceUp.copy(sample.up);
  state.surfacePitch = sample.pitch;
  state.vx = 0;
  state.vz = 0;
  state.forwardSpeed = 0;
  state.lateralSpeed = 0;
  state.speedKmh = 0;
  state.steerAngleRad = 0;
  state.gear = 'N';
  state.rpm = 1050;
  state.isBoosting = false;
  state.isDrifting = false;
  state.suspPitch = 0;
  state.suspRoll = 0;
  state.suspHeave = 0;
  state.wheelSpinDelta = 0;
  state.lateralOffset = 0;
  state.trackS = sample.s;
  state.throttleInput = 0;
  state.brakeInput = 0;
  state.handbrakeActive = false;
  state.surfaceZone = 'road';
  state.collidedWithBarrier = false;
  state.collisionImpact = 0;
  state.collisionPan = 0;
}

export function stepVehiclePhysics(
  state: VehiclePhysicsState,
  input: DrivingInput,
  track: TrackData,
  dt: number,
  controlsLocked: boolean,
  elapsedTime: number,
): void {
  const clampedDt = Math.min(dt, 0.05);

  const sinH = Math.sin(state.heading);
  const cosH = Math.cos(state.heading);

  let fwdSpeed = state.vx * sinH + state.vz * cosH;
  let latSpeed = state.vx * cosH - state.vz * sinH;

  // Boost energy management
  const activeThrottle = !controlsLocked && input.throttle;
  const activeBrake = !controlsLocked && input.brakeReverse;
  const activeHandbrake = !controlsLocked && input.handbrake;
  const wantBoost = !controlsLocked && input.boost && activeThrottle && state.boostEnergy > 1;

  if (wantBoost) {
    state.boostEnergy = Math.max(0, state.boostEnergy - clampedDt * 24);
    state.isBoosting = true;
  } else {
    state.boostEnergy = Math.min(100, state.boostEnergy + clampedDt * 8.5);
    state.isBoosting = false;
  }

  // Speed-dependent steering (28 deg low speed -> 10.5 deg high speed)
  const absKmh = Math.abs(fwdSpeed) * 3.6;
  const speedRatio = THREE.MathUtils.clamp(absKmh / 245, 0, 1);
  const maxSteerDeg = THREE.MathUtils.lerp(28, 10.5, speedRatio);
  const steerDir = !controlsLocked ? (input.left ? 1 : 0) - (input.right ? 1 : 0) : 0;
  const targetSteerRad = THREE.MathUtils.degToRad(steerDir * maxSteerDeg);
  const steerRate = steerDir !== 0 ? 9.5 : 12.0;
  state.steerAngleRad = THREE.MathUtils.damp(
    state.steerAngleRad,
    targetSteerRad,
    steerRate,
    clampedDt,
  );

  // Surface zone friction from current track lateral offset
  const absLat = Math.abs(state.lateralOffset);
  const onKerbs = absLat > track.halfWidth && absLat <= track.halfWidth + track.kerbWidth;
  const onRunoff = absLat > track.halfWidth + track.kerbWidth;

  const surfaceGrip = onRunoff ? 0.78 : onKerbs ? 0.95 : 1.0;
  const surfaceDrag = onRunoff ? 1.55 : 1.0;

  // Longitudinal forces (acceleration, braking, reverse, handbrake, slope gravity, aero drag)
  const maxFwdSpeedMs = state.isBoosting ? 82.0 : 72.5;
  const maxRevSpeedMs = 15.5;

  let longAccel = 0;
  if (activeThrottle) {
    if (fwdSpeed < -0.5) {
      longAccel = 40.0;
    } else {
      const accelCurve = 1.0 - THREE.MathUtils.clamp(fwdSpeed / maxFwdSpeedMs, 0, 0.92);
      const baseThrust = state.isBoosting ? 42.0 : 28.5;
      longAccel = baseThrust * (0.35 + 0.65 * accelCurve);
    }
  } else if (activeBrake) {
    if (fwdSpeed > 0.8) {
      longAccel = -46.0;
    } else {
      const revCurve = 1.0 - THREE.MathUtils.clamp(-fwdSpeed / maxRevSpeedMs, 0, 1);
      longAccel = -16.5 * revCurve;
    }
  }

  if (activeHandbrake && Math.abs(fwdSpeed) > 1.0) {
    longAccel -= Math.sign(fwdSpeed) * 10.5;
  }

  // Subtle realistic slope gravity assist/resistance when moving
  const slopeGravity =
    Math.abs(fwdSpeed) > 0.4 ? -9.81 * Math.sin(state.surfacePitch) * 0.45 : 0;

  const drag = (0.32 * fwdSpeed + 0.0014 * fwdSpeed * Math.abs(fwdSpeed)) * surfaceDrag;
  const prevFwdSpeed = fwdSpeed;
  fwdSpeed += (longAccel + slopeGravity - drag) * clampedDt;

  if (!activeThrottle && !activeBrake && Math.abs(fwdSpeed) < 0.14) {
    fwdSpeed = 0;
  }
  fwdSpeed = THREE.MathUtils.clamp(fwdSpeed, -maxRevSpeedMs, maxFwdSpeedMs);

  // Bicycle-model angular yaw turn + handbrake drift oversteer
  const wheelbase = 2.9;
  let yawRate = 0;
  if (Math.abs(fwdSpeed) > 0.35) {
    const effectiveSpeed = Math.sign(fwdSpeed) * Math.min(Math.abs(fwdSpeed), 68);
    yawRate = (effectiveSpeed / wheelbase) * Math.tan(state.steerAngleRad);
    if (activeHandbrake) {
      yawRate *= 1.42;
    }
  }
  state.heading += yawRate * clampedDt;

  const lateralGrip = (activeHandbrake ? 2.4 : 9.4) * surfaceGrip;
  latSpeed *= Math.exp(-lateralGrip * clampedDt);
  state.isDrifting =
    (activeHandbrake && Math.abs(fwdSpeed) > 6) || Math.abs(latSpeed) > 3.2;

  const newSin = Math.sin(state.heading);
  const newCos = Math.cos(state.heading);
  state.vx = fwdSpeed * newSin + latSpeed * newCos;
  state.vz = fwdSpeed * newCos - latSpeed * newSin;

  // Integrate horizontal position
  state.position.x += state.vx * clampedDt;
  state.position.z += state.vz * clampedDt;

  // Resolve 3D elevated deck height, slope normal, and guardrail/barrier collisions
  const velocityProxy = { vx: state.vx, vz: state.vz };
  const headingProxy = { heading: state.heading };
  const contact = resolveTrackCollisionAndSurface(
    state.position,
    velocityProxy,
    headingProxy,
    track,
    state.trackIndex,
    1.09,
    clampedDt,
  );

  state.vx = velocityProxy.vx;
  state.vz = velocityProxy.vz;
  state.heading = headingProxy.heading;
  state.trackIndex = contact.projection.index;
  state.trackS = contact.interpolatedSample.s;
  state.lateralOffset = contact.projection.lateralOffset;

  state.throttleInput = activeThrottle ? 1 : 0;
  state.brakeInput = activeBrake ? 1 : 0;
  state.handbrakeActive = activeHandbrake;
  state.surfaceZone = contact.onRunoff ? 'runoff' : contact.onKerbs ? 'kerbs' : 'road';
  state.collidedWithBarrier = contact.collidedWithBarrier;
  state.collisionImpact = contact.impactIntensity;
  state.collisionPan = contact.barrierPan;

  // Smooth surface normal & slope pitch along car's heading
  state.surfaceUp.lerp(contact.interpolatedSample.up, Math.min(1, clampedDt * 18)).normalize();
  const fwdX = Math.sin(state.heading);
  const fwdZ = Math.cos(state.heading);
  const upDotFwd = fwdX * state.surfaceUp.x + fwdZ * state.surfaceUp.z;
  state.surfacePitch = Math.asin(THREE.MathUtils.clamp(-upDotFwd, -0.5, 0.5));

  if (contact.collidedWithBarrier) {
    fwdSpeed = state.vx * fwdX + state.vz * fwdZ;
    latSpeed = state.vx * fwdZ - state.vz * fwdX;
  }

  state.forwardSpeed = fwdSpeed;
  state.lateralSpeed = latSpeed;
  state.speedKmh = Math.abs(fwdSpeed) * 3.6;

  // Wheel rotation delta
  state.wheelSpinDelta = (fwdSpeed * clampedDt) / 0.43;

  // 6-Speed Gearbox & Engine RPM
  if (fwdSpeed < -0.5) {
    state.gear = 'R';
    state.rpm = THREE.MathUtils.clamp(1200 + (state.speedKmh / 55) * 5800, 1100, 7400);
  } else if (state.speedKmh < 1.5 && !activeThrottle) {
    state.gear = 'N';
    state.rpm = 1050 + Math.sin(elapsedTime * 18) * 35;
  } else {
    let gearIdx = 1;
    for (let g = 1; g <= 6; g++) {
      if (state.speedKmh <= GEAR_TOP_SPEEDS_KMH[g] || g === 6) {
        gearIdx = g;
        break;
      }
    }
    state.gear = String(gearIdx) as VehiclePhysicsState['gear'];
    const lowKmh = gearIdx === 1 ? 0 : GEAR_TOP_SPEEDS_KMH[gearIdx - 1] * 0.68;
    const highKmh = GEAR_TOP_SPEEDS_KMH[gearIdx];
    const ratio = THREE.MathUtils.clamp(
      (state.speedKmh - lowKmh) / Math.max(1, highKmh - lowKmh),
      0,
      1,
    );
    const revBoost = activeThrottle && state.speedKmh < 8 ? 1600 : 0;
    state.rpm = THREE.MathUtils.clamp(1400 + ratio * 6750 + revBoost, 1100, 8200);
  }

  // Suspension pitch (dive/squat), cornering roll, and cyber-kerb rumble heave
  const actualLongAccel = (fwdSpeed - prevFwdSpeed) / Math.max(0.001, clampedDt);
  const targetPitch = THREE.MathUtils.clamp(-actualLongAccel * 0.0011, -0.032, 0.028);
  const latG = fwdSpeed * yawRate;
  const targetRoll = THREE.MathUtils.clamp(latG * 0.0018, -0.042, 0.042);

  let rumble = 0;
  if (contact.onKerbs && state.speedKmh > 12) {
    rumble = Math.sin(elapsedTime * 55) * 0.008;
  } else if (contact.onRunoff && state.speedKmh > 8) {
    rumble = Math.sin(elapsedTime * 38) * 0.012;
  }

  state.suspPitch = THREE.MathUtils.damp(state.suspPitch, targetPitch, 10, clampedDt);
  state.suspRoll = THREE.MathUtils.damp(state.suspRoll, targetRoll, 9, clampedDt);
  state.suspHeave = THREE.MathUtils.damp(state.suspHeave, rumble, 18, clampedDt);
}
