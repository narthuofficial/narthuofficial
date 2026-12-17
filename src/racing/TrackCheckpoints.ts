import * as THREE from 'three';
import { TrackData } from './trackData';

export type GantryLightState = 'off' | 'red1' | 'red2' | 'red3' | 'green';

export interface TrackCheckpointsModule {
  group: THREE.Group;
  setGantryLightState: (state: GantryLightState) => void;
  setCheckpointProgress: (nextCheckpointIndex: number) => void;
  dispose: () => void;
}

export function createTrackCheckpoints(track: TrackData): TrackCheckpointsModule {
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
  // 1. START / FINISH RACE SIGNAL PODS (Suspended on Arch 0 above Start Grid)
  // =========================================================================
  const startSample = track.getInterpolatedSampleAtS(0);
  const startBasis = new THREE.Matrix4().makeBasis(
    startSample.right.clone().negate(),
    startSample.up,
    startSample.tangent,
  );
  const startGantry = new THREE.Group();
  startGantry.position.copy(startSample.point);
  startGantry.quaternion.setFromRotationMatrix(startBasis);

  const housingMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#111827',
      metalness: 0.78,
      roughness: 0.32,
    }),
  );
  const signalOffMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.35 }),
  );
  const signalRedMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ef4444',
      emissive: '#ff1e1e',
      emissiveIntensity: 2.6,
    }),
  );
  const signalGreenMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#22c55e',
      emissive: '#22ff55',
      emissiveIntensity: 2.6,
    }),
  );

  // Sleek cyber signal bar suspended at Y = 5.4m above Start/Finish line
  const lightBar = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(8.2, 0.86, 0.45)),
    housingMat,
  );
  lightBar.position.set(0, 5.5, 0);
  startGantry.add(lightBar);

  // Side suspension struts up into the start HUD arch
  for (const side of [-1, 1]) {
    const strut = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 4.9, 8)),
      housingMat,
    );
    strut.position.set(side * 3.6, 7.9, 0);
    startGantry.add(strut);
  }

  const podLenses: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const px = -2.7 + i * 1.8;
    const lens = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.1, 16)),
      signalOffMat,
    );
    lens.rotation.x = Math.PI / 2;
    lens.position.set(px, 5.5, -0.25); // Rear face facing starting grid
    startGantry.add(lens);
    podLenses.push(lens);
  }
  group.add(startGantry);

  // =========================================================================
  // 2. ORDERED CHECKPOINT SECTOR LIGHT STRIPS ALONG BARRIER CAPS
  // =========================================================================
  const cpActiveMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#fbbf24',
      emissive: '#f59e0b',
      emissiveIntensity: 1.6,
    }),
  );
  const cpIdleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#334155',
      emissive: '#0ea5e9',
      emissiveIntensity: 0.25,
      roughness: 0.4,
    }),
  );
  const cpPassedMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#34d399',
      emissive: '#10b981',
      emissiveIntensity: 1.25,
    }),
  );

  const cpBeacons: THREE.Mesh[] = [];
  const cpPylonGeo = trackGeo(new THREE.BoxGeometry(0.32, 3.8, 0.32));
  const cpBarGeo = trackGeo(new THREE.BoxGeometry(0.45, 0.25, 0.45));

  for (let c = 0; c < track.checkpointDistances.length; c++) {
    const sample = track.getInterpolatedSampleAtS(track.checkpointDistances[c]);
    const basis = new THREE.Matrix4().makeBasis(
      sample.right.clone().negate(),
      sample.up,
      sample.tangent,
    );

    const cpGroup = new THREE.Group();
    cpGroup.position.copy(sample.point);
    cpGroup.quaternion.setFromRotationMatrix(basis);

    for (const side of [-1, 1]) {
      const pylon = new THREE.Mesh(cpPylonGeo, housingMat);
      pylon.position.set(side * (track.barrierOffset - 0.15), 1.9, 0);
      cpGroup.add(pylon);
    }

    // Overhead glowing cyber sector indicator beam
    const beam = new THREE.Mesh(cpBarGeo, cpIdleMat);
    beam.scale.x = (track.barrierOffset * 2 - 0.4) / 0.45;
    beam.position.set(0, 3.85, 0);
    cpGroup.add(beam);
    cpBeacons.push(beam);
    group.add(cpGroup);
  }

  const setGantryLightState = (state: GantryLightState) => {
    podLenses.forEach((lens, idx) => {
      if (state === 'green') {
        lens.material = signalGreenMat;
      } else if (state === 'red3' && idx <= 3) {
        lens.material = signalRedMat;
      } else if (state === 'red2' && idx <= 2) {
        lens.material = signalRedMat;
      } else if (state === 'red1' && idx <= 1) {
        lens.material = signalRedMat;
      } else {
        lens.material = signalOffMat;
      }
    });
  };

  const setCheckpointProgress = (nextCheckpointIndex: number) => {
    cpBeacons.forEach((bar, idx) => {
      if (idx < nextCheckpointIndex) {
        bar.material = cpPassedMat;
      } else if (idx === nextCheckpointIndex) {
        bar.material = cpActiveMat;
      } else {
        bar.material = cpIdleMat;
      }
    });
  };

  return {
    group,
    setGantryLightState,
    setCheckpointProgress,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
