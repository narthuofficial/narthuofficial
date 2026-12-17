import * as THREE from 'three';

export interface TrackSample {
  s: number;              // Cumulative arc length in meters [0, totalLength)
  t: number;              // Normalized parameter [0, 1)
  point: THREE.Vector3;   // Centerline world position (includes 3D elevation y)
  tangent: THREE.Vector3; // 3D unit forward tangent
  right: THREE.Vector3;   // 3D unit right-hand lateral vector (accounts for banking)
  up: THREE.Vector3;      // 3D surface normal up vector
  pitch: number;          // Signed vertical slope angle (radians, + = uphill)
  bank: number;           // Signed lateral banking angle (radians)
  curvature: number;      // Signed horizontal turning curvature (rad/m)
}

export interface TrackProjection {
  sample: TrackSample;
  index: number;
  lateralOffset: number; // Positive = right of centerline, Negative = left
  distSq: number;
}

export interface TrackData {
  curve: THREE.CatmullRomCurve3;
  samples: TrackSample[];
  totalLength: number;
  halfWidth: number;      // Drivable metallic road half-width (8.6m -> 17.2m wide)
  kerbWidth: number;      // Inner cyber-kerb border width (0.95m)
  barrierOffset: number;  // Outer barrier wall centerline distance (10.45m)
  checkpointCount: number;
  checkpointDistances: number[];
  getSampleAtS: (s: number) => TrackSample;
  getInterpolatedSampleAtS: (s: number) => TrackSample;
  findClosestPoint: (x: number, z: number, hintIndex?: number) => TrackProjection;
}

/**
 * Builds a closed-loop 3D elevated cyber-highway circuit (~1,580m) inspired directly
 * by the sci-fi reference renders:
 * - Long elevated start/finish straightaway at y = 12m heading +Z
 * - Sweeping high-speed right-hand elevated curve climbing to y = 19m
 * - Flowing S-curve viaducts descending smoothly to y = 6m
 * - Long sweeping elevated cross-span overpass (visible across the void!)
 * - Technical double-apex cyber bend climbing smoothly back to y = 12m
 */
export function createTrackData(): TrackData {
  const controlPoints = [
    new THREE.Vector3(0, 12.0, -70),     // Entry to Start/Finish straight
    new THREE.Vector3(0, 12.0, 0),       // Start/Finish gate (heading +Z)
    new THREE.Vector3(0, 12.4, 90),      // End of main straightaway
    new THREE.Vector3(30, 15.2, 165),    // Turn 1 sweeping entry (climbing)
    new THREE.Vector3(105, 18.6, 188),   // Elevated Turn 1 apex (crest)
    new THREE.Vector3(172, 17.4, 140),   // Turn 2 high-speed exit
    new THREE.Vector3(195, 13.5, 62),    // Descending viaduct right
    new THREE.Vector3(248, 9.6, -2),     // Sweeping S-curve left
    new THREE.Vector3(292, 7.0, -74),    // S-curve right (lower span)
    new THREE.Vector3(262, 6.2, -160),   // Far East sweeping hairpin
    new THREE.Vector3(182, 8.8, -198),   // Long distant elevated cross-span
    new THREE.Vector3(88, 13.0, -184),   // Climbing fast kink
    new THREE.Vector3(16, 16.5, -214),   // Elevated technical chicane entry
    new THREE.Vector3(-56, 15.6, -196),  // Chicane apex
    new THREE.Vector3(-82, 13.4, -135),  // Final sweeping curve
    new THREE.Vector3(-38, 12.2, -96),   // Rejoining main straight
  ];

  const curve = new THREE.CatmullRomCurve3(controlPoints, true, 'catmullrom', 0.45);
  const sampleCount = 840;
  const rawPoints = curve.getSpacedPoints(sampleCount);

  const worldUp = new THREE.Vector3(0, 1, 0);
  const rawCurvatures: number[] = [];

  for (let i = 0; i < sampleCount; i++) {
    const pPrev = rawPoints[(i - 1 + sampleCount) % sampleCount];
    const pCurr = rawPoints[i];
    const pNext = rawPoints[(i + 1) % sampleCount];
    const v1 = new THREE.Vector3().subVectors(pCurr, pPrev).setY(0).normalize();
    const v2 = new THREE.Vector3().subVectors(pNext, pCurr).setY(0).normalize();
    const crossY = v1.z * v2.x - v1.x * v2.z;
    const segLen = Math.max(0.01, pPrev.distanceTo(pCurr));
    rawCurvatures.push(crossY / segLen);
  }

  // Smooth curvature slightly for gentle, realistic curve banking
  const smoothCurvature = (idx: number): number => {
    let sum = 0;
    const radius = 5;
    for (let k = -radius; k <= radius; k++) {
      sum += rawCurvatures[(idx + k + sampleCount) % sampleCount];
    }
    return sum / (radius * 2 + 1);
  };

  const samples: TrackSample[] = [];
  let cumulativeS = 0;

  for (let i = 0; i < sampleCount; i++) {
    const pPrev = rawPoints[(i - 1 + sampleCount) % sampleCount];
    const pCurr = rawPoints[i];
    const pNext = rawPoints[(i + 1) % sampleCount];

    if (i > 0) {
      cumulativeS += pCurr.distanceTo(rawPoints[i - 1]);
    }

    const tangent = new THREE.Vector3().subVectors(pNext, pPrev).normalize();
    const flatRight = new THREE.Vector3().crossVectors(tangent, worldUp).normalize();

    const curvature = smoothCurvature(i);
    // Subtle road banking into fast turns (max ~4.5 degrees) so cars stay smoothly planted
    const bank = THREE.MathUtils.clamp(-curvature * 3.8, -0.075, 0.075);

    const right = flatRight.clone().applyAxisAngle(tangent, bank).normalize();
    const up = new THREE.Vector3().crossVectors(right, tangent).normalize();
    const horizLen = Math.hypot(tangent.x, tangent.z);
    const pitch = Math.atan2(tangent.y, Math.max(0.0001, horizLen));

    samples.push({
      s: cumulativeS,
      t: i / sampleCount,
      point: pCurr.clone(),
      tangent,
      right,
      up,
      pitch,
      bank,
      curvature,
    });
  }

  const totalLength = cumulativeS + rawPoints[0].distanceTo(rawPoints[sampleCount - 1]);

  // Re-index start so s = 0 is right at (0, y, 0) on the start/finish straight
  let startIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < samples.length; i++) {
    const d = samples[i].point.x * samples[i].point.x + samples[i].point.z * samples[i].point.z;
    if (d < bestDist && samples[i].tangent.z > 0.85) {
      bestDist = d;
      startIdx = i;
    }
  }

  const rotated: TrackSample[] = [];
  let sAccum = 0;
  for (let k = 0; k < sampleCount; k++) {
    const src = samples[(startIdx + k) % sampleCount];
    if (k > 0) {
      sAccum += src.point.distanceTo(rotated[k - 1].point);
    }
    rotated.push({
      ...src,
      point: src.point.clone(),
      tangent: src.tangent.clone(),
      right: src.right.clone(),
      up: src.up.clone(),
      s: sAccum,
      t: sAccum / totalLength,
    });
  }

  const getSampleAtS = (sInput: number): TrackSample => {
    const sWrapped = ((sInput % totalLength) + totalLength) % totalLength;
    const approxIdx = Math.floor((sWrapped / totalLength) * sampleCount) % sampleCount;
    let idx = approxIdx;
    while (idx + 1 < sampleCount && rotated[idx + 1].s <= sWrapped) idx++;
    while (idx > 0 && rotated[idx].s > sWrapped) idx--;
    return rotated[idx];
  };

  const getInterpolatedSampleAtS = (sInput: number): TrackSample => {
    const sWrapped = ((sInput % totalLength) + totalLength) % totalLength;
    let idx = Math.floor((sWrapped / totalLength) * sampleCount) % sampleCount;
    while (idx + 1 < sampleCount && rotated[idx + 1].s <= sWrapped) idx++;
    while (idx > 0 && rotated[idx].s > sWrapped) idx--;

    const nextIdx = (idx + 1) % sampleCount;
    const a = rotated[idx];
    const b = rotated[nextIdx];
    const segSpan = nextIdx === 0 ? Math.max(0.001, totalLength - a.s) : Math.max(0.001, b.s - a.s);
    const alpha = THREE.MathUtils.clamp((sWrapped - a.s) / segSpan, 0, 1);

    const point = new THREE.Vector3().lerpVectors(a.point, b.point, alpha);
    const tangent = new THREE.Vector3().lerpVectors(a.tangent, b.tangent, alpha).normalize();
    const right = new THREE.Vector3().lerpVectors(a.right, b.right, alpha).normalize();
    const up = new THREE.Vector3().lerpVectors(a.up, b.up, alpha).normalize();

    return {
      s: sWrapped,
      t: sWrapped / totalLength,
      point,
      tangent,
      right,
      up,
      pitch: THREE.MathUtils.lerp(a.pitch, b.pitch, alpha),
      bank: THREE.MathUtils.lerp(a.bank, b.bank, alpha),
      curvature: THREE.MathUtils.lerp(a.curvature, b.curvature, alpha),
    };
  };

  const findClosestPoint = (x: number, z: number, hintIndex?: number): TrackProjection => {
    let bestIdx = 0;
    let minD2 = Infinity;

    if (hintIndex !== undefined) {
      for (let offset = -55; offset <= 55; offset++) {
        const idx = (hintIndex + offset + sampleCount) % sampleCount;
        const p = rotated[idx].point;
        const dx = x - p.x;
        const dz = z - p.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < minD2) {
          minD2 = d2;
          bestIdx = idx;
        }
      }
      if (minD2 > 480) {
        hintIndex = undefined;
      }
    }

    if (hintIndex === undefined) {
      for (let i = 0; i < sampleCount; i++) {
        const p = rotated[i].point;
        const dx = x - p.x;
        const dz = z - p.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < minD2) {
          minD2 = d2;
          bestIdx = i;
        }
      }
    }

    const sample = rotated[bestIdx];
    const dx = x - sample.point.x;
    const dz = z - sample.point.z;
    const lateralOffset = dx * sample.right.x + dz * sample.right.z;

    return {
      sample,
      index: bestIdx,
      lateralOffset,
      distSq: minD2,
    };
  };

  const checkpointCount = 5;
  const checkpointDistances: number[] = [];
  for (let c = 1; c <= checkpointCount; c++) {
    checkpointDistances.push((c / (checkpointCount + 1)) * totalLength);
  }

  return {
    curve,
    samples: rotated,
    totalLength,
    halfWidth: 8.6,
    kerbWidth: 0.95,
    barrierOffset: 10.45,
    checkpointCount,
    checkpointDistances,
    getSampleAtS,
    getInterpolatedSampleAtS,
    findClosestPoint,
  };
}
