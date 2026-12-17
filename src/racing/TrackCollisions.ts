import * as THREE from 'three';
import { TrackData, TrackProjection, TrackSample } from './trackData';

export interface SurfaceContactResult {
  projection: TrackProjection;
  interpolatedSample: TrackSample;
  groundY: number;
  onKerbs: boolean;
  onRunoff: boolean;
  surfaceGrip: number;
  surfaceDrag: number;
  collidedWithBarrier: boolean;
  impactIntensity: number;
  barrierPan: number;
}

/**
 * Resolves 3D elevated road surface contact, kerb/shoulder grip zones,
 * and lateral guardrail/barrier collisions so vehicles stay firmly grounded
 * on the 3D sloped skyway without clipping or falling off.
 */
export function resolveTrackCollisionAndSurface(
  position: THREE.Vector3,
  velocity: { vx: number; vz: number },
  headingRef: { heading: number },
  track: TrackData,
  hintIndex: number,
  vehicleHalfWidth = 1.09,
  clampedDt = 0.016,
): SurfaceContactResult {
  const proj = track.findClosestPoint(position.x, position.z, hintIndex);

  // Compute refined continuous arc length s along local tangent for silky-smooth Y elevation
  const dx = position.x - proj.sample.point.x;
  const dz = position.z - proj.sample.point.z;
  const deltaS = dx * proj.sample.tangent.x + dz * proj.sample.tangent.z;
  const interpSample = track.getInterpolatedSampleAtS(proj.sample.s + deltaS);

  // Account for subtle banking height contribution across lateral width
  const effectiveLat = dx * interpSample.right.x + dz * interpSample.right.z;
  const bankHeightOffset =
    (interpSample.point.y + interpSample.right.y * effectiveLat) - interpSample.point.y;
  const groundY = interpSample.point.y + bankHeightOffset;

  position.y = groundY;

  const absLat = Math.abs(effectiveLat);
  const onKerbs = absLat > track.halfWidth && absLat <= track.halfWidth + track.kerbWidth;
  const onRunoff = absLat > track.halfWidth + track.kerbWidth;

  const surfaceGrip = onRunoff ? 0.78 : onKerbs ? 0.95 : 1.0;
  const surfaceDrag = onRunoff ? 1.55 : 1.0;

  let collidedWithBarrier = false;
  let impactIntensity = 0;
  let barrierPan = 0;
  const railClearance = track.barrierOffset - 0.62 - 0.09 - vehicleHalfWidth;
  if (absLat > railClearance) {
    collidedWithBarrier = true;
    const sign = Math.sign(effectiveLat);
    barrierPan = sign > 0 ? 0.65 : -0.65;
    const clampedLat = sign * railClearance;

    position.x = interpSample.point.x + interpSample.right.x * clampedLat;
    position.z = interpSample.point.z + interpSample.right.z * clampedLat;
    position.y = interpSample.point.y + interpSample.right.y * clampedLat;

    const nx = interpSample.right.x * sign;
    const nz = interpSample.right.z * sign;
    const vDotN = velocity.vx * nx + velocity.vz * nz;
    if (vDotN > 0) {
      impactIntensity = THREE.MathUtils.clamp((vDotN - 1.2) / 18, 0, 1);
      velocity.vx -= 1.22 * vDotN * nx;
      velocity.vz -= 1.22 * vDotN * nz;
      velocity.vx *= 0.88;
      velocity.vz *= 0.88;
    }

    const wallTangentHeading = Math.atan2(interpSample.tangent.x, interpSample.tangent.z);
    let hDiff = wallTangentHeading - headingRef.heading;
    while (hDiff > Math.PI) hDiff -= Math.PI * 2;
    while (hDiff < -Math.PI) hDiff += Math.PI * 2;
    headingRef.heading += hDiff * Math.min(1, clampedDt * 5.5);
  }

  return {
    projection: {
      ...proj,
      sample: interpSample,
      lateralOffset: THREE.MathUtils.clamp(effectiveLat, -railClearance, railClearance),
    },
    interpolatedSample: interpSample,
    groundY,
    onKerbs,
    onRunoff,
    surfaceGrip,
    surfaceDrag,
    collidedWithBarrier,
    impactIntensity,
    barrierPan,
  };
}
