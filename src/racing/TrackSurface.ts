import * as THREE from 'three';
import { TrackData } from './trackData';
import { SciFiTrackTextures } from './trackTextures';

export interface TrackSurfaceModule {
  group: THREE.Group;
  dispose: () => void;
}

/**
 * Sweeps a 3D ribbon following the track's full 3D elevation, pitch, and banking.
 */
export function build3DRibbonGeometry(
  track: TrackData,
  innerOffset: number,
  outerOffset: number,
  heightOffset: number,
  uvTileLength: number,
): THREE.BufferGeometry {
  const samples = track.samples;
  const n = samples.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= n; i++) {
    const sample = samples[i % n];
    const arcS = i === n ? track.totalLength : sample.s;

    const pInX =
      sample.point.x + sample.right.x * innerOffset + sample.up.x * heightOffset;
    const pInY =
      sample.point.y + sample.right.y * innerOffset + sample.up.y * heightOffset;
    const pInZ =
      sample.point.z + sample.right.z * innerOffset + sample.up.z * heightOffset;

    const pOutX =
      sample.point.x + sample.right.x * outerOffset + sample.up.x * heightOffset;
    const pOutY =
      sample.point.y + sample.right.y * outerOffset + sample.up.y * heightOffset;
    const pOutZ =
      sample.point.z + sample.right.z * outerOffset + sample.up.z * heightOffset;

    positions.push(pInX, pInY, pInZ, pOutX, pOutY, pOutZ);

    const v = arcS / uvTileLength;
    uvs.push(0, v, 1, v);
  }

  for (let i = 0; i < n; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = (i + 1) * 2;
    const d = c + 1;
    indices.push(a, b, d, a, d, c);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a swept 3D side strip facing outward (used for the glowing amber-dots
 * + white/cyan LED bridge fascia along the outer edges of the elevated deck).
 */
function build3DFasciaStripGeometry(
  track: TrackData,
  side: -1 | 1,
  topLat: number,
  topY: number,
  botLat: number,
  botY: number,
  uvTileLength: number,
): THREE.BufferGeometry {
  const samples = track.samples;
  const n = samples.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= n; i++) {
    const sample = samples[i % n];
    const arcS = i === n ? track.totalLength : sample.s;
    const u = arcS / uvTileLength;

    const tx = sample.point.x + sample.right.x * (side * topLat) + sample.up.x * topY;
    const ty = sample.point.y + sample.right.y * (side * topLat) + sample.up.y * topY;
    const tz = sample.point.z + sample.right.z * (side * topLat) + sample.up.z * topY;

    const bx = sample.point.x + sample.right.x * (side * botLat) + sample.up.x * botY;
    const by = sample.point.y + sample.right.y * (side * botLat) + sample.up.y * botY;
    const bz = sample.point.z + sample.right.z * (side * botLat) + sample.up.z * botY;

    positions.push(tx, ty, tz, bx, by, bz);
    uvs.push(u, 1, u, 0);
  }

  for (let i = 0; i < n; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = (i + 1) * 2;
    const d = c + 1;
    if (side > 0) {
      indices.push(a, b, d, a, d, c);
    } else {
      indices.push(a, d, b, a, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the 3D under-bridge structural hull (chamfered sci-fi viaduct belly).
 */
function buildBridgeUnderHullGeometry(track: TrackData): THREE.BufferGeometry {
  const samples = track.samples;
  const n = samples.length;
  const positions: number[] = [];
  const indices: number[] = [];

  const outerLat = track.barrierOffset + 0.92;
  const bellyLat = track.barrierOffset - 1.85;
  const profile: [number, number][] = [
    [-outerLat, -0.02],
    [-outerLat - 0.15, -0.95],
    [-bellyLat, -1.52],
    [bellyLat, -1.52],
    [outerLat + 0.15, -0.95],
    [outerLat, -0.02],
  ];
  const ringLen = profile.length;

  for (let i = 0; i <= n; i++) {
    const s = samples[i % n];
    for (const [lat, h] of profile) {
      positions.push(
        s.point.x + s.right.x * lat + s.up.x * h,
        s.point.y + s.right.y * lat + s.up.y * h,
        s.point.z + s.right.z * lat + s.up.z * h,
      );
    }
  }

  for (let i = 0; i < n; i++) {
    const r0 = i * ringLen;
    const r1 = (i + 1) * ringLen;
    for (let k = 0; k < ringLen - 1; k++) {
      const a = r0 + k;
      const b = r0 + k + 1;
      const c = r1 + k;
      const d = r1 + k + 1;
      // Outer belly faces downward & outward
      indices.push(a, d, b, a, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function createTrackSurface(
  track: TrackData,
  textures: SciFiTrackTextures,
): TrackSurfaceModule {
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

  // 1. Wet Specular Metallic & Hex-Grate Racing Surface
  const roadGeo = trackGeo(
    build3DRibbonGeometry(track, -track.halfWidth, track.halfWidth, 0, 14),
  );
  const roadMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.roadAlbedo,
      roughnessMap: textures.roadRoughness,
      emissiveMap: textures.roadEmissive,
      emissive: new THREE.Color('#ffffff'),
      emissiveIntensity: 1.55,
      metalness: 0.58,
      roughness: 0.85,
      envMapIntensity: 1.35,
    }),
  );
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  // 2. Dark Brushed Deck Shoulder Aprons between Kerbs and Outer Edge
  const shoulderMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#141923'),
      metalness: 0.65,
      roughness: 0.34,
      envMapIntensity: 1.1,
    }),
  );
  const shoulderLeft = new THREE.Mesh(
    trackGeo(
      build3DRibbonGeometry(
        track,
        -track.barrierOffset - 0.92,
        -track.halfWidth,
        -0.015,
        12,
      ),
    ),
    shoulderMat,
  );
  const shoulderRight = new THREE.Mesh(
    trackGeo(
      build3DRibbonGeometry(
        track,
        track.halfWidth,
        track.barrierOffset + 0.92,
        -0.015,
        12,
      ),
    ),
    shoulderMat,
  );
  shoulderLeft.receiveShadow = true;
  shoulderRight.receiveShadow = true;
  group.add(shoulderLeft, shoulderRight);

  // 3. Elevated Viaduct Under-Hull & Glowing Amber-Dots / White-Cyan Outer Fascia
  const underHullMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#0a0e16'),
      metalness: 0.72,
      roughness: 0.42,
    }),
  );
  const underHull = new THREE.Mesh(
    trackGeo(buildBridgeUnderHullGeometry(track)),
    underHullMat,
  );
  group.add(underHull);

  const fasciaMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.fasciaAlbedo,
      emissiveMap: textures.fasciaEmissive,
      emissive: new THREE.Color('#ffffff'),
      emissiveIntensity: 1.65,
      roughness: 0.3,
      metalness: 0.4,
    }),
  );
  const fasciaLeft = new THREE.Mesh(
    trackGeo(
      build3DFasciaStripGeometry(
        track,
        -1,
        track.barrierOffset + 0.93,
        -0.01,
        track.barrierOffset + 1.1,
        -0.98,
        14,
      ),
    ),
    fasciaMat,
  );
  const fasciaRight = new THREE.Mesh(
    trackGeo(
      build3DFasciaStripGeometry(
        track,
        1,
        track.barrierOffset + 0.93,
        -0.01,
        track.barrierOffset + 1.1,
        -0.98,
        14,
      ),
    ),
    fasciaMat,
  );
  group.add(fasciaLeft, fasciaRight);

  // 4. Start/Finish Cyber Checkered Line & Glowing Grid Boxes aligned to 3D Deck
  const startSample = track.getInterpolatedSampleAtS(0);
  const basisMat = new THREE.Matrix4().makeBasis(
    startSample.right.clone().negate(),
    startSample.up,
    startSample.tangent,
  );

  const startLineGeo = trackGeo(new THREE.PlaneGeometry(track.halfWidth * 1.92, 2.6));
  startLineGeo.rotateX(-Math.PI / 2);
  const startLineMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.startFinishMap,
      emissiveMap: textures.startFinishMap,
      emissive: new THREE.Color('#38bdf8'),
      emissiveIntensity: 0.55,
      roughness: 0.35,
      metalness: 0.4,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  const startLine = new THREE.Mesh(startLineGeo, startLineMat);
  startLine.position.copy(startSample.point).addScaledVector(startSample.up, 0.012);
  startLine.quaternion.setFromRotationMatrix(basisMat);
  group.add(startLine);

  // Glowing Cyan Grid Boxes behind Start/Finish line
  const gridMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#67e8f9',
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  const gridSpecs: [number, number][] = [
    [-3.2, -6.5],
    [3.2, -11.5],
    [-3.2, -16.5],
    [3.2, -21.5],
  ];
  const barFrontGeo = trackGeo(new THREE.PlaneGeometry(2.8, 0.16));
  barFrontGeo.rotateX(-Math.PI / 2);
  const barSideGeo = trackGeo(new THREE.PlaneGeometry(0.16, 1.35));
  barSideGeo.rotateX(-Math.PI / 2);

  for (const [lat, sOffset] of gridSpecs) {
    const gs = track.getInterpolatedSampleAtS(track.totalLength + sOffset);
    const gMat = new THREE.Matrix4().makeBasis(
      gs.right.clone().negate(),
      gs.up,
      gs.tangent,
    );
    const gQuat = new THREE.Quaternion().setFromRotationMatrix(gMat);

    const gridSlot = new THREE.Group();
    gridSlot.position
      .copy(gs.point)
      .addScaledVector(gs.right, lat)
      .addScaledVector(gs.up, 0.014);
    gridSlot.quaternion.copy(gQuat);

    const frontBar = new THREE.Mesh(barFrontGeo, gridMat);
    frontBar.position.set(0, 0, 2.35);
    const leftBar = new THREE.Mesh(barSideGeo, gridMat);
    leftBar.position.set(1.32, 0, 1.72);
    const rightBar = new THREE.Mesh(barSideGeo, gridMat);
    rightBar.position.set(-1.32, 0, 1.72);

    gridSlot.add(frontBar, leftBar, rightBar);
    group.add(gridSlot);
  }

  return {
    group,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
