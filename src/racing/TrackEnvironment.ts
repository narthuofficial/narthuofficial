import * as THREE from 'three';
import { TrackData } from './trackData';
import { SciFiTrackTextures } from './trackTextures';

export interface TrackEnvironmentModule {
  group: THREE.Group;
  dispose: () => void;
}

/**
 * Builds a semicircular curved arch band geometry in XY plane (spanning 0..PI)
 * with configurable inner/outer radius and axial depth along Z.
 */
function buildSolidArchRingGeometry(
  innerR: number,
  outerR: number,
  depth: number,
  segments = 36,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const halfD = depth * 0.5;

  // Profile around each angle: front-inner, front-outer, back-outer, back-inner
  for (let i = 0; i <= segments; i++) {
    const theta = (i / segments) * Math.PI;
    const c = Math.cos(theta);
    const s = Math.sin(theta);
    const u = (i / segments) * 3.0;

    positions.push(
      c * innerR, s * innerR, halfD,
      c * outerR, s * outerR, halfD,
      c * outerR, s * outerR, -halfD,
      c * innerR, s * innerR, -halfD,
    );
    uvs.push(u, 0, u, 1, u, 0, u, 1);
  }

  for (let i = 0; i < segments; i++) {
    const r0 = i * 4;
    const r1 = (i + 1) * 4;
    for (let k = 0; k < 4; k++) {
      const kn = (k + 1) % 4;
      const a = r0 + k;
      const b = r0 + kn;
      const c = r1 + k;
      const d = r1 + kn;
      indices.push(a, b, d, a, d, c);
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
 * Builds a translucent curved canopy arch ribbon for the holographic cyan hex grid.
 */
function buildHexCanopyArchGeometry(
  radius: number,
  depth: number,
  segments = 32,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const halfD = depth * 0.5;

  for (let i = 0; i <= segments; i++) {
    const theta = (i / segments) * Math.PI;
    const x = Math.cos(theta) * radius;
    const y = Math.sin(theta) * radius;
    const u = (i / segments) * 4.0;

    positions.push(x, y, halfD, x, y, -halfD);
    uvs.push(u, 0, u, 1);
  }

  for (let i = 0; i < segments; i++) {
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

export function createTrackEnvironment(
  track: TrackData,
  textures: SciFiTrackTextures,
): TrackEnvironmentModule {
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

  // =========================================================================
  // 1. PAIRED OVERHEAD TECH HUD ARCHES & CYAN HEXAGONAL HOLOGRAPHIC ARCHES
  // =========================================================================
  const archSpanR = track.barrierOffset + 0.15; // 10.60m -> clears entire 21m deck
  const hudRingGeo = trackGeo(buildSolidArchRingGeometry(archSpanR - 0.52, archSpanR + 0.42, 0.72, 36));
  const hudRingMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.archHudAlbedo,
      emissiveMap: textures.archHudEmissive,
      emissive: new THREE.Color('#ffffff'),
      emissiveIntensity: 1.55,
      roughness: 0.35,
      metalness: 0.55,
    }),
  );

  const hexCanopyGeo = trackGeo(buildHexCanopyArchGeometry(archSpanR - 0.28, 2.35, 32));
  const hexCanopyMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: textures.archHexMap,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );

  // Arch attachments: Top waveform monitor, Central Amber Y-emblem, Side Chevron Pods, 3-Hex Emblem
  const housingMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#0c1119'),
      metalness: 0.75,
      roughness: 0.35,
    }),
  );
  const waveformGeo = trackGeo(new THREE.BoxGeometry(3.6, 1.55, 0.32));
  const waveformFaceGeo = trackGeo(new THREE.PlaneGeometry(3.4, 1.38));
  const waveformMat = trackMat(
    new THREE.MeshBasicMaterial({ map: textures.waveformScreen }),
  );

  const emblemYGeo = trackGeo(new THREE.BoxGeometry(2.1, 1.85, 0.38));
  const emblemYFaceGeo = trackGeo(new THREE.PlaneGeometry(1.96, 1.72));
  const emblemYMat = trackMat(
    new THREE.MeshBasicMaterial({ map: textures.emblemYMap }),
  );

  const sidePodGeo = trackGeo(new THREE.BoxGeometry(0.42, 3.25, 1.65));
  const sidePodFaceGeo = trackGeo(new THREE.PlaneGeometry(1.52, 3.1));
  const sidePodMat = trackMat(
    new THREE.MeshBasicMaterial({ map: textures.sidePodDialMap }),
  );

  const hexTriGeo = trackGeo(new THREE.BoxGeometry(1.45, 1.45, 0.36));
  const hexTriFaceGeo = trackGeo(new THREE.PlaneGeometry(1.36, 1.36));
  const hexTriMat = trackMat(
    new THREE.MeshBasicMaterial({ map: textures.hexTriEmblemMap }),
  );

  const basis = new THREE.Matrix4();
  const baseQuat = new THREE.Quaternion();

  const buildHudArchUnit = (sArc: number, includeHexPair: boolean) => {
    const sample = track.getInterpolatedSampleAtS(sArc);
    basis.makeBasis(sample.right.clone().negate(), sample.up, sample.tangent);
    baseQuat.setFromRotationMatrix(basis);

    const unit = new THREE.Group();
    unit.position.copy(sample.point);
    unit.quaternion.copy(baseQuat);

    // Solid HUD ring
    const ring = new THREE.Mesh(hudRingGeo, hudRingMat);
    unit.add(ring);

    // Top crown waveform display
    const wfBox = new THREE.Mesh(waveformGeo, housingMat);
    wfBox.position.set(0, archSpanR + 1.05, 0);
    unit.add(wfBox);

    for (const dir of [-1, 1]) {
      const wfFace = new THREE.Mesh(waveformFaceGeo, waveformMat);
      wfFace.position.set(0, archSpanR + 1.05, dir * 0.17);
      if (dir < 0) wfFace.rotation.y = Math.PI;
      unit.add(wfFace);
    }

    // Central Amber Y-emblem suspended just below top crown
    const yBox = new THREE.Mesh(emblemYGeo, housingMat);
    yBox.position.set(0, archSpanR - 0.55, 0);
    unit.add(yBox);

    for (const dir of [-1, 1]) {
      const yFace = new THREE.Mesh(emblemYFaceGeo, emblemYMat);
      yFace.position.set(0, archSpanR - 0.55, dir * 0.2);
      if (dir < 0) yFace.rotation.y = Math.PI;
      unit.add(yFace);
    }

    // Side angled chevron billboard pods on outer haunches (visible in ref images 2, 5, 6)
    for (const side of [-1, 1]) {
      const podGroup = new THREE.Group();
      const angle = side > 0 ? Math.PI * 0.24 : Math.PI * 0.76;
      podGroup.position.set(
        Math.cos(angle) * (archSpanR + 0.55),
        Math.sin(angle) * (archSpanR + 0.55),
        0,
      );
      podGroup.rotation.z = side > 0 ? -0.45 : 0.45;

      const podBox = new THREE.Mesh(sidePodGeo, housingMat);
      podGroup.add(podBox);

      const podFace = new THREE.Mesh(sidePodFaceGeo, sidePodMat);
      podFace.position.set(-side * 0.22, 0, 0);
      podFace.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
      podGroup.add(podFace);

      unit.add(podGroup);
    }

    // 3-Hexagon Amber Emblem on upper right haunch
    const hxBox = new THREE.Mesh(hexTriGeo, housingMat);
    hxBox.position.set(-archSpanR * 0.62, archSpanR * 0.76, 0);
    hxBox.rotation.z = 0.45;
    unit.add(hxBox);
    for (const dir of [-1, 1]) {
      const hxFace = new THREE.Mesh(hexTriFaceGeo, hexTriMat);
      hxFace.position.set(0, 0, dir * 0.19);
      if (dir < 0) hxFace.rotation.y = Math.PI;
      hxBox.add(hxFace);
    }

    // Paired translucent cyan hexagonal canopy arch right behind the HUD ring
    if (includeHexPair) {
      const hexMesh = new THREE.Mesh(hexCanopyGeo, hexCanopyMat);
      hexMesh.position.set(0, 0, 2.05);
      unit.add(hexMesh);
    }

    group.add(unit);
  };

  const buildSoloHexArchUnit = (sArc: number) => {
    const sample = track.getInterpolatedSampleAtS(sArc);
    basis.makeBasis(sample.right.clone().negate(), sample.up, sample.tangent);
    baseQuat.setFromRotationMatrix(basis);

    const hexMesh = new THREE.Mesh(hexCanopyGeo, hexCanopyMat);
    hexMesh.position.copy(sample.point);
    hexMesh.quaternion.copy(baseQuat);
    group.add(hexMesh);
  };

  // Place 18 rhythmic arch stations around the ~1,580m circuit:
  // Every even station has a full Solid HUD Arch + paired Hex Canopy,
  // and every odd station has a translucent Cyan Hex Canopy Arch!
  const archStations = 26;
  const stationSpacing = track.totalLength / archStations;
  for (let i = 0; i < archStations; i++) {
    const sArc = i * stationSpacing;
    if (i % 2 === 0) {
      buildHudArchUnit(sArc, true);
    } else {
      buildSoloHexArchUnit(sArc);
    }
  }

  // =========================================================================
  // 2. Y-FORKED CYAN LATTICE BRIDGE SUPPORT PYLONS (InstancedMesh)
  // =========================================================================
  const pylonFloorY = -30;
  const pylonSpacing = 32; // every ~32m around the circuit
  const pylonCount = Math.floor(track.totalLength / pylonSpacing);

  // Unit-height lattice leg scaled per bridge height
  const legGeo = trackGeo(new THREE.BoxGeometry(0.95, 1.0, 0.95));
  const legMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.pylonLatticeMap,
      emissiveMap: textures.pylonLatticeMap,
      emissive: new THREE.Color('#38bdf8'),
      emissiveIntensity: 1.35,
      roughness: 0.4,
      metalness: 0.6,
    }),
  );

  const forkArmGeo = trackGeo(new THREE.BoxGeometry(0.65, 5.4, 0.65));
  const crossBeamGeo = trackGeo(new THREE.BoxGeometry(11.4, 0.65, 0.72));

  // Two vertical lattice columns per pier (left/right under deck) + angled Y-braces + top cap beam
  const shafts = new THREE.InstancedMesh(legGeo, legMat, pylonCount * 2);
  const forks = new THREE.InstancedMesh(forkArmGeo, legMat, pylonCount * 2);
  const caps = new THREE.InstancedMesh(crossBeamGeo, housingMat, pylonCount);

  const dummy = new THREE.Object3D();
  const forkRot = new THREE.Quaternion();
  let sIdx = 0;
  let fIdx = 0;
  let cIdx = 0;

  for (let i = 0; i < pylonCount; i++) {
    const s = track.getInterpolatedSampleAtS(i * pylonSpacing + 14);
    const deckBottomY = s.point.y - 1.5;
    const shaftTopY = deckBottomY - 3.6;
    const shaftHeight = Math.max(4, shaftTopY - pylonFloorY);
    const shaftMidY = pylonFloorY + shaftHeight * 0.5;

    const flatTangent = new THREE.Vector3(s.tangent.x, 0, s.tangent.z).normalize();
    const flatRight = new THREE.Vector3().crossVectors(flatTangent, new THREE.Vector3(0, 1, 0)).normalize();
    basis.makeBasis(flatRight.clone().negate(), new THREE.Vector3(0, 1, 0), flatTangent);
    baseQuat.setFromRotationMatrix(basis);

    // Horizontal pier cap beam under bridge belly
    dummy.position.set(s.point.x, deckBottomY - 0.15, s.point.z);
    dummy.quaternion.copy(baseQuat);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    caps.setMatrixAt(cIdx++, dummy.matrix);

    // Two vertical cyan lattice columns + Y-fork arms spreading outward to support edges
    for (const side of [-1, 1]) {
      dummy.position.set(
        s.point.x + flatRight.x * (side * 3.4),
        shaftMidY,
        s.point.z + flatRight.z * (side * 3.4),
      );
      dummy.quaternion.copy(baseQuat);
      dummy.scale.set(1, shaftHeight, 1);
      dummy.updateMatrix();
      shafts.setMatrixAt(sIdx++, dummy.matrix);

      // Angled Y-fork strut from shaftTop up to outer deck edge
      dummy.position.set(
        s.point.x + flatRight.x * (side * 4.9),
        deckBottomY - 1.9,
        s.point.z + flatRight.z * (side * 4.9),
      );
      forkRot.setFromAxisAngle(new THREE.Vector3(0, 0, 1), side * 0.58);
      dummy.quaternion.copy(baseQuat).multiply(forkRot);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      forks.setMatrixAt(fIdx++, dummy.matrix);
    }
  }

  shafts.count = sIdx;
  forks.count = fIdx;
  caps.count = cIdx;
  shafts.instanceMatrix.needsUpdate = true;
  forks.instanceMatrix.needsUpdate = true;
  caps.instanceMatrix.needsUpdate = true;
  shafts.computeBoundingSphere();
  forks.computeBoundingSphere();
  caps.computeBoundingSphere();
  group.add(shafts, forks, caps);

  return {
    group,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
