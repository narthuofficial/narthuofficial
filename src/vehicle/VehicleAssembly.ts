import * as THREE from 'three';
import { BodyworkAssembly, buildBodywork } from './buildBodywork';
import {
  buildWheelsAndSuspension,
  WheelsAndSuspensionAssembly,
} from './buildWheelsAndSuspension';
import { VehicleMaterials } from './materials';

export interface VehicleModel {
  root: THREE.Group;
  bodywork: BodyworkAssembly;
  runningGear: WheelsAndSuspensionAssembly;
  setExplodeProgress: (t: number) => void;
  setSteerAngle: (angleRad: number) => void;
  advanceWheelSpin: (deltaRad: number) => void;
  dispose: () => void;
}

export function createVehicleModel(materials: VehicleMaterials): VehicleModel {
  const root = new THREE.Group();
  const bodywork = buildBodywork(materials);
  const runningGear = buildWheelsAndSuspension(materials);

  root.add(bodywork.root, runningGear.root);

  // Store exploded offsets so CAD inspection glides smoothly along engineering axes
  const setExplodeProgress = (t: number) => {
    bodywork.frontNoseGroup.position.set(0, 0, t * 0.55);
    bodywork.hoodGroup.position.set(0, t * 0.36, t * 0.12);
    bodywork.cabinGroup.position.set(0, t * 0.48, 0);
    bodywork.rearGroup.position.set(0, t * 0.10, -t * 0.55);

    // Doors & wheels expand outward laterally
    bodywork.doorsGroup.scale.set(1 + t * 0.28, 1, 1);
    for (const w of runningGear.wheels) {
      w.pivot.position.set(
        w.basePosition.x + w.side * t * 0.48,
        w.basePosition.y,
        w.basePosition.z + (w.isFront ? t * 0.15 : -t * 0.15),
      );
    }
  };

  const dispose = () => {
    bodywork.geometries.forEach((g) => g.dispose());
    runningGear.geometries.forEach((g) => g.dispose());
  };

  return {
    root,
    bodywork,
    runningGear,
    setExplodeProgress,
    setSteerAngle: runningGear.setSteerAngle,
    advanceWheelSpin: runningGear.advanceWheelSpin,
    dispose,
  };
}
