import * as THREE from 'three';
import { build3DRibbonGeometry } from './TrackSurface';
import { TrackData } from './trackData';
import { SciFiTrackTextures } from './trackTextures';

export interface TrackKerbsModule {
  group: THREE.Group;
  dispose: () => void;
}

/**
 * Sweeps a 3D cylindrical/chamfered glowing cyan guardrail tube along the circuit edge.
 */
function build3DRailTubeGeometry(
  track: TrackData,
  lateralOffset: number,
  railHeight: number,
  radius: number,
  uvTileLength: number,
): THREE.BufferGeometry {
  const samples = track.samples;
  const n = samples.length;
  const sides = 8;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= n; i++) {
    const s = samples[i % n];
    const arcS = i === n ? track.totalLength : s.s;
    const u = arcS / uvTileLength;

    const cx = s.point.x + s.right.x * lateralOffset + s.up.x * railHeight;
    const cy = s.point.y + s.right.y * lateralOffset + s.up.y * railHeight;
    const cz = s.point.z + s.right.z * lateralOffset + s.up.z * railHeight;

    for (let k = 0; k < sides; k++) {
      const ang = (k / sides) * Math.PI * 2;
      const cosA = Math.cos(ang) * radius;
      const sinA = Math.sin(ang) * radius;
      positions.push(
        cx + s.right.x * cosA + s.up.x * sinA,
        cy + s.right.y * cosA + s.up.y * sinA,
        cz + s.right.z * cosA + s.up.z * sinA,
      );
      uvs.push(u, k / sides);
    }
  }

  for (let i = 0; i < n; i++) {
    const r0 = i * sides;
    const r1 = (i + 1) * sides;
    for (let k = 0; k < sides; k++) {
      const kn = (k + 1) % sides;
      const a = r0 + k;
      const b = r0 + kn;
      const c = r1 + k;
      const d = r1 + kn;
      indices.push(a, c, d, a, d, b);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function createTrackKerbs(
  track: TrackData,
  textures: SciFiTrackTextures,
): TrackKerbsModule {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // 1. Cyber-Kerb Shoulder Ribbons (dark metallic trim + glowing cyan inner edge line)
  const kerbMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.kerbAlbedo,
      emissiveMap: textures.kerbEmissive,
      emissive: new THREE.Color('#38bdf8'),
      emissiveIntensity: 1.25,
      roughness: 0.42,
      metalness: 0.55,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );

  const kerbLeft = new THREE.Mesh(
    trackGeo(
      build3DRibbonGeometry(
        track,
        -track.halfWidth - track.kerbWidth,
        -track.halfWidth + 0.04,
        0.008,
        3.2,
      ),
    ),
    kerbMat,
  );
  const kerbRight = new THREE.Mesh(
    trackGeo(
      build3DRibbonGeometry(
        track,
        track.halfWidth - 0.04,
        track.halfWidth + track.kerbWidth,
        0.008,
        3.2,
      ),
    ),
    kerbMat,
  );
  kerbLeft.receiveShadow = true;
  kerbRight.receiveShadow = true;
  group.add(kerbLeft, kerbRight);

  // 2. Continuous Glowing Cyan Tubular Guardrails along both sides
  const railLat = track.barrierOffset - 0.62;
  const railHeight = 0.56;
  const railMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#7dd3fc'),
      emissive: new THREE.Color('#22d3ee'),
      emissiveIntensity: 1.65,
      roughness: 0.22,
      metalness: 0.65,
    }),
  );

  const leftRail = new THREE.Mesh(
    trackGeo(build3DRailTubeGeometry(track, -railLat, railHeight, 0.085, 10)),
    railMat,
  );
  const rightRail = new THREE.Mesh(
    trackGeo(build3DRailTubeGeometry(track, railLat, railHeight, 0.085, 10)),
    railMat,
  );
  group.add(leftRail, rightRail);

  // 3. Instanced Angled Guardrail Stanchion Brackets
  const step = 4; // every ~7.5m
  const maxInstances = Math.ceil(track.samples.length / step) * 2;
  const stanchionGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.62, 0.14));
  const stanchionMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#161c26'),
      metalness: 0.72,
      roughness: 0.36,
    }),
  );
  const stanchions = new THREE.InstancedMesh(stanchionGeo, stanchionMat, maxInstances);
  const dummy = new THREE.Object3D();
  const basis = new THREE.Matrix4();
  const tiltQuat = new THREE.Quaternion();
  const baseQuat = new THREE.Quaternion();
  let idx = 0;

  for (let i = 0; i < track.samples.length; i += step) {
    const s = track.samples[i];
    basis.makeBasis(s.right.clone().negate(), s.up, s.tangent);
    baseQuat.setFromRotationMatrix(basis);

    for (const side of [-1, 1]) {
      if (idx >= maxInstances) break;
      dummy.position
        .copy(s.point)
        .addScaledVector(s.right, side * (railLat + 0.12))
        .addScaledVector(s.up, railHeight * 0.5);
      tiltQuat.setFromAxisAngle(new THREE.Vector3(0, 0, 1), side * 0.22);
      dummy.quaternion.copy(baseQuat).multiply(tiltQuat);
      dummy.updateMatrix();
      stanchions.setMatrixAt(idx++, dummy.matrix);
    }
  }
  stanchions.count = idx;
  stanchions.instanceMatrix.needsUpdate = true;
  stanchions.computeBoundingSphere();
  group.add(stanchions);

  return {
    group,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
