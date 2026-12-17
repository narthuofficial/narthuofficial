import * as THREE from 'three';
import { createArmyVehicleMaterials } from './armyMaterials';
import { buildArmyVehicle } from './buildArmyVehicle';
import { createVehicleMaterials } from './materials';
import { CAMERA_PRESETS, PAINT_FINISHES, PaintFinish, VEHICLE_SPECS } from './specs';
import { createVehicleModel } from './VehicleAssembly';

export type VehicleId = 'vehicle_01' | 'vehicle_02';

export type ShowroomCameraId =
  | 'threeQuarter'
  | 'front'
  | 'rear'
  | 'left'
  | 'right'
  | 'top';

export interface ShowroomCameraPreset {
  id: ShowroomCameraId;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

export interface VehiclePerformanceRatings {
  maxSpeed: number;
  acceleration: number;
  handling: number;
  braking: number;
}

export interface PlayableVehicleInstance {
  id: VehicleId;
  root: THREE.Group;
  setSteerAngle: (angleRad: number) => void;
  advanceWheelSpin: (deltaRad: number) => void;
  setSuspension: (pitch: number, roll: number, heave: number) => void;
  setPaintFinish: (finish: PaintFinish) => void;
  setLightsEnabled: (enabled: boolean) => void;
  dispose: () => void;
}

export interface VehicleDefinition {
  id: VehicleId;
  code: string;
  name: string;
  shortName: string;
  category: string;
  engineType: string;
  maxSpeedText: string;
  dimensionsText: string;
  wheelbaseText: string;
  tiresText: string;
  accentHex: string;
  scale: 1;
  supportsPaintFinish: boolean;
  specs: VehiclePerformanceRatings;
  previewCamera: {
    position: [number, number, number];
    target: [number, number, number];
  };
  cameraPresets: ShowroomCameraPreset[];
  createInstance: (
    renderer: THREE.WebGLRenderer,
    isSoftwareGl: boolean,
    paintFinish?: PaintFinish,
  ) => PlayableVehicleInstance;
}

const SLAPINS_SHOWROOM_CAMERAS: ShowroomCameraPreset[] = CAMERA_PRESETS.filter(
  (p): p is (typeof CAMERA_PRESETS)[number] & { id: ShowroomCameraId } =>
    p.id !== 'underside',
).map((p) =>
  p.id === 'threeQuarter'
    ? { ...p, position: [3.85, 1.4, 3.95], target: [0, 0.54, 0.04] }
    : p.id === 'top'
      ? { ...p, position: [0, 5.35, 0.68], target: [0, 0.45, 0.02] }
      : { ...p },
);

const ARMY_SHOWROOM_CAMERAS: ShowroomCameraPreset[] = [
  {
    id: 'threeQuarter',
    label: '3D View',
    position: [4.55, 1.48, 4.15],
    target: [0, 0.54, 0],
  },
  {
    id: 'front',
    label: 'Front',
    position: [0, 0.82, 6.0],
    target: [0, 0.52, 0.2],
  },
  {
    id: 'rear',
    label: 'Rear',
    position: [0, 1.0, -6.0],
    target: [0, 0.58, -0.2],
  },
  {
    id: 'left',
    label: 'Left',
    position: [6.2, 0.92, 0],
    target: [0, 0.55, 0],
  },
  {
    id: 'right',
    label: 'Right',
    position: [-6.2, 0.92, 0],
    target: [0, 0.55, 0],
  },
  {
    id: 'top',
    label: 'Top',
    position: [0, 5.65, 0.72],
    target: [0, 0.45, 0],
  },
];

export const VEHICLE_REGISTRY: readonly VehicleDefinition[] = [
  {
    id: 'vehicle_01',
    code: '01',
    name: 'Slapins Hot Rod Concept',
    shortName: 'Slapins Hot Rod',
    category: 'Open-Wheel Faceted Coupe',
    engineType: 'Mid-Front Carbon Hybrid Drive',
    maxSpeedText: '295 km/h (Boost)',
    dimensionsText: `${Math.round(VEHICLE_SPECS.totalLength * 1000).toLocaleString()} × ${Math.round(VEHICLE_SPECS.totalWidth * 1000).toLocaleString()} × ${Math.round(VEHICLE_SPECS.roofHeight * 1000).toLocaleString()} mm`,
    wheelbaseText: `${Math.round(VEHICLE_SPECS.wheelbase * 1000).toLocaleString()} mm`,
    tiresText: 'Firestone Wide Oval',
    accentHex: '#f59e0b',
    scale: 1,
    supportsPaintFinish: true,
    specs: {
      maxSpeed: 94,
      acceleration: 92,
      handling: 90,
      braking: 88,
    },
    previewCamera: {
      position: [3.85, 1.4, 3.95],
      target: [0, 0.54, 0.04],
    },
    cameraPresets: SLAPINS_SHOWROOM_CAMERAS,
    createInstance(renderer, isSoftwareGl, paintFinish) {
      const materials = createVehicleMaterials(renderer, isSoftwareGl);
      materials.setPaintFinish(paintFinish ?? PAINT_FINISHES[0]);
      materials.setLightsEnabled(true);
      const vehicle = createVehicleModel(materials);

      return {
        id: 'vehicle_01',
        root: vehicle.root,
        setSteerAngle: vehicle.setSteerAngle,
        advanceWheelSpin: vehicle.advanceWheelSpin,
        setSuspension(pitch, roll, heave) {
          vehicle.bodywork.root.rotation.x = pitch;
          vehicle.bodywork.root.rotation.z = roll;
          vehicle.bodywork.root.position.y = heave;
        },
        setPaintFinish(finish) {
          materials.setPaintFinish(finish);
        },
        setLightsEnabled(enabled) {
          materials.setLightsEnabled(enabled);
        },
        dispose() {
          vehicle.dispose();
          materials.dispose();
        },
      };
    },
  },
  {
    id: 'vehicle_02',
    code: '02',
    name: 'U.S. Army #22 Combat Rat-Rod',
    shortName: 'U.S. Army #22',
    category: 'Armored Combat Rat-Rod',
    engineType: 'Supercharged V8 Blower',
    maxSpeedText: '295 km/h (Boost)',
    dimensionsText: '4,850 × 2,320 × 1,340 mm',
    wheelbaseText: '3,300 mm',
    tiresText: 'Goodyear Eagle #1 Knobby',
    accentHex: '#22d3ee',
    scale: 1,
    supportsPaintFinish: false,
    specs: {
      maxSpeed: 94,
      acceleration: 95,
      handling: 84,
      braking: 86,
    },
    previewCamera: {
      position: [4.55, 1.48, 4.15],
      target: [0, 0.54, 0],
    },
    cameraPresets: ARMY_SHOWROOM_CAMERAS,
    createInstance(renderer, isSoftwareGl) {
      const materials = createArmyVehicleMaterials(renderer, isSoftwareGl);
      const army = buildArmyVehicle(materials);
      const root = new THREE.Group();
      root.add(army.root);

      let currentSpin = 0;

      return {
        id: 'vehicle_02',
        root,
        setSteerAngle(angleRad) {
          const clampedSteer = THREE.MathUtils.clamp(angleRad, -0.26, 0.26);
          if (army.wheels[0]) army.wheels[0].rotation.y = clampedSteer;
          if (army.wheels[1]) army.wheels[1].rotation.y = clampedSteer;
        },
        advanceWheelSpin(deltaRad) {
          currentSpin += deltaRad;
          // wheels[0] & wheels[2] are left (+X, side = +1); wheels[1] & wheels[3] are right (-X, side = -1)
          for (let i = 0; i < army.wheels.length; i++) {
            const orient = army.wheels[i]?.children[0];
            if (!orient) continue;
            const side = i % 2 === 0 ? 1 : -1;
            orient.rotation.z = side === 1 ? currentSpin : -currentSpin;
          }
        },
        setSuspension(pitch, roll, heave) {
          army.root.rotation.x = pitch * 0.72;
          army.root.rotation.z = roll * 0.72;
          army.root.position.y = heave;
        },
        setPaintFinish() {
          // Tactical matte armor finish is fixed to reference specification
        },
        setLightsEnabled(enabled) {
          materials.headlightLed.emissiveIntensity = enabled ? 2.1 : 0.15;
          materials.taillightLed.emissiveIntensity = enabled ? 2.0 : 0.18;
        },
        dispose() {
          army.dispose();
          materials.dispose();
        },
      };
    },
  },
] as const;

export const DEFAULT_VEHICLE_ID: VehicleId = 'vehicle_01';

export function isValidVehicleId(id: string | null | undefined): id is VehicleId {
  return VEHICLE_REGISTRY.some((v) => v.id === id);
}

export function getVehicleById(id: string | null | undefined): VehicleDefinition {
  return VEHICLE_REGISTRY.find((v) => v.id === id) ?? VEHICLE_REGISTRY[0];
}

export function getVehicleIndex(id: VehicleId): number {
  const idx = VEHICLE_REGISTRY.findIndex((v) => v.id === id);
  return idx >= 0 ? idx : 0;
}

export function getNextVehicleId(currentId: VehicleId): VehicleId {
  const idx = getVehicleIndex(currentId);
  return VEHICLE_REGISTRY[(idx + 1) % VEHICLE_REGISTRY.length].id;
}

export function getPreviousVehicleId(currentId: VehicleId): VehicleId {
  const idx = getVehicleIndex(currentId);
  return VEHICLE_REGISTRY[(idx - 1 + VEHICLE_REGISTRY.length) % VEHICLE_REGISTRY.length].id;
}
