import * as THREE from 'three';
import { TrackData } from './trackData';
import { SciFiTrackTextures } from './trackTextures';

export interface TrackBarriersModule {
  group: THREE.Group;
  dispose: () => void;
}

/**
 * Builds a 3D swept modular sci-fi wall following road elevation, pitch, and banking.
 */
function build3DBarrierWallGeometry(
  track: TrackData,
  lateralOffset: number,
  height: number,
  thickness: number,
  uvTileLength: number,
): THREE.BufferGeometry {
  const samples = track.samples;
  const n = samples.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const sign = Math.sign(lateralOffset);
  const innerOff = lateralOffset - sign * (thickness * 0.5);
  const outerOff = lateralOffset + sign * (thickness * 0.5);

  for (let i = 0; i <= n; i++) {
    const s = samples[i % n];
    const arcS = i === n ? track.totalLength : s.s;
    const u = arcS / uvTileLength;

    const ix = s.point.x + s.right.x * innerOff;
    const iy = s.point.y + s.right.y * innerOff;
    const iz = s.point.z + s.right.z * innerOff;

    const ox = s.point.x + s.right.x * outerOff;
    const oy = s.point.y + s.right.y * outerOff;
    const oz = s.point.z + s.right.z * outerOff;

    positions.push(
      ix, iy, iz,
      ix + s.up.x * height, iy + s.up.y * height, iz + s.up.z * height,
      ox + s.up.x * height, oy + s.up.y * height, oz + s.up.z * height,
      ox, oy, oz,
    );
    uvs.push(u, 0, u, 1, u, 1, u, 0);
  }

  for (let i = 0; i < n; i++) {
    const r0 = i * 4;
    const r1 = (i + 1) * 4;
    for (let k = 0; k < 4; k++) {
      const kn = (k + 1) % 4;
      const a = r0 + k;
      const b = r0 + kn;
      const c = r1 + k;
      const d = r1 + kn;
      if (sign > 0) {
        indices.push(a, c, d, a, d, b);
      } else {
        indices.push(a, d, c, a, b, d);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function createTrackBarriers(
  track: TrackData,
  textures: SciFiTrackTextures,
): TrackBarriersModule {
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

  // 1. Continuous Sci-Fi HUD Glyph Side Barrier Walls
  const wallHeight = 1.24;
  const wallThickness = 0.36;
  const wallMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.barrierAlbedo,
      emissiveMap: textures.barrierEmissive,
      emissive: new THREE.Color('#ffffff'),
      emissiveIntensity: 1.35,
      roughness: 0.45,
      metalness: 0.55,
    }),
  );

  const leftWall = new THREE.Mesh(
    trackGeo(
      build3DBarrierWallGeometry(track, -track.barrierOffset, wallHeight, wallThickness, 11),
    ),
    wallMat,
  );
  const rightWall = new THREE.Mesh(
    trackGeo(
      build3DBarrierWallGeometry(track, track.barrierOffset, wallHeight, wallThickness, 11),
    ),
    wallMat,
  );
  leftWall.castShadow = true;
  leftWall.receiveShadow = true;
  rightWall.castShadow = true;
  rightWall.receiveShadow = true;
  group.add(leftWall, rightWall);

  // 2. Glowing Cyan Top Cap Trim along Barriers
  const capMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#38bdf8'),
      emissive: new THREE.Color('#0ea5e9'),
      emissiveIntensity: 1.25,
      roughness: 0.28,
      metalness: 0.6,
    }),
  );
  const buildCapWall = (lat: number) =>
    build3DBarrierWallGeometry(track, lat, 0.09, 0.44, 16);

  const leftCap = new THREE.Mesh(trackGeo(buildCapWall(-track.barrierOffset)), capMat);
  const rightCap = new THREE.Mesh(trackGeo(buildCapWall(track.barrierOffset)), capMat);
  // Shift cap vertices up to sit flush atop wallHeight
  const shiftUp = (geo: THREE.BufferGeometry) => {
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      pos.setY(i, pos.getY(i) + wallHeight - 0.03);
    }
    pos.needsUpdate = true;
  };
  shiftUp(leftCap.geometry);
  shiftUp(rightCap.geometry);
  group.add(leftCap, rightCap);

  // 3. Instanced Dark Barrier Pilaster Pods with 5-Bar Glowing Pink/Peach Louvers
  const podStep = 5; // every ~9.4m
  const maxPods = Math.ceil(track.samples.length / podStep) * 2;
  const podGeo = trackGeo(new THREE.BoxGeometry(0.46, 1.38, 0.92));
  const podMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#131822'),
      metalness: 0.72,
      roughness: 0.35,
    }),
  );
  const louverGeo = trackGeo(new THREE.PlaneGeometry(0.72, 1.05));
  const louverMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.louverPodMap,
      emissiveMap: textures.louverPodMap,
      emissive: new THREE.Color('#ffd0e4'),
      emissiveIntensity: 1.55,
      roughness: 0.25,
      metalness: 0.2,
    }),
  );

  const pods = new THREE.InstancedMesh(podGeo, podMat, maxPods);
  const louvers = new THREE.InstancedMesh(louverGeo, louverMat, maxPods);
  const dummy = new THREE.Object3D();
  const basis = new THREE.Matrix4();
  const baseQuat = new THREE.Quaternion();
  const rotY90 = new THREE.Quaternion();
  let pIdx = 0;

  for (let i = 0; i < track.samples.length; i += podStep) {
    const s = track.samples[i];
    basis.makeBasis(s.right.clone().negate(), s.up, s.tangent);
    baseQuat.setFromRotationMatrix(basis);

    for (const side of [-1, 1]) {
      if (pIdx >= maxPods) break;
      dummy.position
        .copy(s.point)
        .addScaledVector(s.right, side * (track.barrierOffset - 0.14))
        .addScaledVector(s.up, 0.69);
      dummy.quaternion.copy(baseQuat);
      dummy.updateMatrix();
      pods.setMatrixAt(pIdx, dummy.matrix);

      // Louver face looks inward toward the track centerline
      dummy.position
        .copy(s.point)
        .addScaledVector(s.right, side * (track.barrierOffset - 0.38))
        .addScaledVector(s.up, 0.69);
      rotY90.setFromAxisAngle(new THREE.Vector3(0, 1, 0), side > 0 ? Math.PI / 2 : -Math.PI / 2);
      dummy.quaternion.copy(baseQuat).multiply(rotY90);
      dummy.updateMatrix();
      louvers.setMatrixAt(pIdx, dummy.matrix);
      pIdx++;
    }
  }
  pods.count = pIdx;
  louvers.count = pIdx;
  pods.instanceMatrix.needsUpdate = true;
  louvers.instanceMatrix.needsUpdate = true;
  pods.computeBoundingSphere();
  louvers.computeBoundingSphere();
  group.add(pods, louvers);

  return {
    group,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
