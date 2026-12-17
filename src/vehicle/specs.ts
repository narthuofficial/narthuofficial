import * as THREE from 'three';

/**
 * Dimensional blueprint for the Jans Slapins Modernized Hot Rod Concept.
 * Units are in meters.
 * Coordinate system:
 *   +Y = Up (ground plane at Y = 0)
 *   +Z = Front of vehicle
 *   -Z = Rear of vehicle
 *   +X = Left side of vehicle (driver side)
 *   -X = Right side of vehicle (passenger side)
 */
export const VEHICLE_SPECS = {
  // Overall footprint
  totalLength: 4.38,
  totalWidth: 2.18,
  roofHeight: 1.13,
  groundClearance: 0.085,

  // Axles & Wheelbase
  frontAxleZ: 1.48,
  rearAxleZ: -1.42,
  wheelbase: 2.90,

  // Front Wheel (open-wheel hot rod stance)
  frontWheelRadius: 0.37,
  frontTireWidth: 0.255,
  frontTrackHalf: 0.90, // Wheel center X
  frontRimRadius: 0.285,

  // Rear Wheel (massive deep-dish rear tire)
  rearWheelRadius: 0.495,
  rearTireWidth: 0.38,
  rearTrackHalf: 0.90, // Wheel center X
  rearRimRadius: 0.39,

  // Hood & Engine Bay
  grilleZ: 1.76,
  grilleWidthTop: 0.52,
  grilleWidthBottom: 0.44,
  grilleHeightTop: 0.78,
  grilleHeightBottom: 0.22,
  cowlZ: 0.34,
  hoodWidthFront: 0.60,
  hoodWidthRear: 0.86,
  hoodHeightFront: 0.77,
  hoodHeightRear: 0.84,

  // Cabin & Body
  cabinFrontZ: 0.34,
  cabinRearZ: -1.86,
  bodyWidthDoor: 1.48,
  bodyWidthRear: 1.40,
  beltlineY: 0.89,
  windowTopY: 1.07,
  roofPeakY: 1.135,
  roofWidth: 1.18,
} as const;

export type CameraPresetId =
  | 'threeQuarter'
  | 'front'
  | 'rear'
  | 'left'
  | 'right'
  | 'top'
  | 'underside';

export interface CameraPreset {
  id: CameraPresetId;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

export const CAMERA_PRESETS: CameraPreset[] = [
  {
    id: 'threeQuarter',
    label: '3D View',
    position: [3.45, 1.38, 3.65],
    target: [0, 0.55, 0.05],
  },
  {
    id: 'front',
    label: 'Front',
    position: [0, 0.68, 4.95],
    target: [0, 0.54, 0.2],
  },
  {
    id: 'rear',
    label: 'Rear',
    position: [0, 0.76, -4.95],
    target: [0, 0.58, -0.2],
  },
  {
    id: 'left',
    label: 'Left',
    position: [5.1, 0.76, 0.02],
    target: [0, 0.56, 0.02],
  },
  {
    id: 'right',
    label: 'Right',
    position: [-5.1, 0.76, 0.02],
    target: [0, 0.56, 0.02],
  },
  {
    id: 'top',
    label: 'Top',
    position: [0, 5.4, 0.01],
    target: [0, 0.5, 0.02],
  },
  {
    id: 'underside',
    label: 'Underside',
    position: [2.4, -1.35, 2.2],
    target: [0, 0.35, 0.05],
  },
];

export interface PaintFinish {
  id: string;
  name: string;
  bodyHex: string;
  doorHex: string;
  metalness: number;
  roughness: number;
  clearcoat: number;
}

export const PAINT_FINISHES: PaintFinish[] = [
  {
    id: 'reference-silver',
    name: 'Reference Satin Silver',
    bodyHex: '#989fa6',
    doorHex: '#c2c8ce',
    metalness: 0.78,
    roughness: 0.28,
    clearcoat: 0.65,
  },
  {
    id: 'gunmetal',
    name: 'Dark Titanium',
    bodyHex: '#565c64',
    doorHex: '#7c838c',
    metalness: 0.84,
    roughness: 0.24,
    clearcoat: 0.75,
  },
  {
    id: 'brushed-alloy',
    name: 'Raw Brushed Alloy',
    bodyHex: '#b4bac0',
    doorHex: '#d8dee4',
    metalness: 0.90,
    roughness: 0.20,
    clearcoat: 0.45,
  },
  {
    id: 'stealth-obsidian',
    name: 'Stealth Obsidian',
    bodyHex: '#25282e',
    doorHex: '#3b4048',
    metalness: 0.68,
    roughness: 0.30,
    clearcoat: 0.80,
  },
];

export function tagPart(object: THREE.Object3D, partName: string, description: string): void {
  object.userData.partName = partName;
  object.userData.partDescription = description;
  object.traverse((child) => {
    if (!child.userData.partName) {
      child.userData.partName = partName;
      child.userData.partDescription = description;
    }
  });
}
