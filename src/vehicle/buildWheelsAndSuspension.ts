import * as THREE from 'three';
import { createBeveledPolygon, createStrutMesh } from './geometryHelpers';
import { VehicleMaterials } from './materials';
import { tagPart, VEHICLE_SPECS } from './specs';

export interface WheelUnit {
  pivot: THREE.Group;       // Positioned at axle/track; handles steering (front)
  spinGroup: THREE.Group;   // Rotates around local Z (wheel rolling axis)
  basePosition: THREE.Vector3;
  isFront: boolean;
  side: 1 | -1;             // +1 = Left (+X), -1 = Right (-X)
}

export interface WheelsAndSuspensionAssembly {
  root: THREE.Group;
  wheels: WheelUnit[];
  suspensionGroup: THREE.Group;
  geometries: THREE.BufferGeometry[];
  setSteerAngle: (angleRad: number) => void;
  advanceWheelSpin: (deltaRad: number) => void;
}

function buildSingleWheel(
  radius: number,
  width: number,
  rimRadius: number,
  dishDepth: number,
  isFront: boolean,
  side: 1 | -1,
  materials: VehicleMaterials,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
): WheelUnit {
  const pivot = new THREE.Group();
  const orientGroup = new THREE.Group();
  // Orient local +Z outward (+X for left, -X for right) while keeping +Y up
  orientGroup.rotation.y = side === 1 ? Math.PI / 2 : -Math.PI / 2;
  pivot.add(orientGroup);

  const spinGroup = new THREE.Group();
  orientGroup.add(spinGroup);

  const halfW = width / 2;
  const shoulderR = radius - 0.024;
  const beadR = rimRadius + 0.008;

  // 1. Slick Racing Tire Profile via LatheGeometry (axis Y in Lathe -> rotate X 90deg to align with Z)
  const tirePoints: THREE.Vector2[] = [
    new THREE.Vector2(beadR, -halfW + 0.015),
    new THREE.Vector2(shoulderR - 0.015, -halfW),
    new THREE.Vector2(radius - 0.004, -halfW + 0.022),
    new THREE.Vector2(radius, -halfW * 0.65),
    new THREE.Vector2(radius, halfW * 0.65),
    new THREE.Vector2(radius - 0.004, halfW - 0.022),
    new THREE.Vector2(shoulderR - 0.015, halfW),
    new THREE.Vector2(beadR, halfW - 0.015),
  ];
  const tireGeo = trackGeo(new THREE.LatheGeometry(tirePoints, 48));
  tireGeo.rotateX(Math.PI / 2);
  const tireMesh = new THREE.Mesh(tireGeo, materials.tireRubber);
  tireMesh.castShadow = true;
  tireMesh.receiveShadow = true;
  spinGroup.add(tireMesh);

  // 2. Outer Sidewall Disc with Crisp "FIRESTONE / WIDE OVAL" Stencil UV Mapping
  const sidewallGeo = trackGeo(new THREE.RingGeometry(rimRadius + 0.002, radius - 0.018, 48, 1));
  const swPos = sidewallGeo.attributes.position;
  const swUv = sidewallGeo.attributes.uv;
  for (let i = 0; i < swPos.count; i++) {
    const px = swPos.getX(i);
    const py = swPos.getY(i);
    swUv.setXY(i, 0.5 + px / (radius * 2), 0.5 + py / (radius * 2));
  }
  swUv.needsUpdate = true;
  const sidewallMesh = new THREE.Mesh(sidewallGeo, materials.tireSidewall);
  sidewallMesh.position.z = halfW - 0.001;
  sidewallMesh.receiveShadow = true;
  spinGroup.add(sidewallMesh);

  // Inner sidewall ring
  const innerSideGeo = trackGeo(new THREE.RingGeometry(rimRadius + 0.002, radius - 0.018, 36));
  const innerSideMesh = new THREE.Mesh(innerSideGeo, materials.tireRubber);
  innerSideMesh.position.z = -halfW + 0.002;
  innerSideMesh.rotation.y = Math.PI;
  spinGroup.add(innerSideMesh);

  // 3. Deep Carbon-Fiber Wheel Barrel
  const barrelPoints: THREE.Vector2[] = [
    new THREE.Vector2(rimRadius + 0.005, halfW - 0.005),
    new THREE.Vector2(rimRadius - 0.018, halfW - 0.018),
    new THREE.Vector2(rimRadius - 0.022, -halfW + 0.025),
    new THREE.Vector2(rimRadius + 0.004, -halfW + 0.018),
  ];
  const barrelGeo = trackGeo(new THREE.LatheGeometry(barrelPoints, 44));
  barrelGeo.rotateX(Math.PI / 2);
  const barrelMesh = new THREE.Mesh(barrelGeo, materials.carbonFiber);
  barrelMesh.castShadow = true;
  barrelMesh.receiveShadow = true;
  spinGroup.add(barrelMesh);

  // Machined outer rim lip ring
  const lipGeo = trackGeo(new THREE.TorusGeometry(rimRadius - 0.004, 0.007, 10, 44));
  const lipMesh = new THREE.Mesh(lipGeo, materials.machinedAluminum);
  lipMesh.position.z = halfW - 0.010;
  spinGroup.add(lipMesh);

  // 4. 5-Spoke Directional Turbine Carbon Spokes + Machined Aluminum Trim + Copper Lip Accents
  const spokeOuterZ = halfW - 0.025;
  const dishAngle = Math.atan2(dishDepth, rimRadius * 0.72);
  const spokeShapeGeo = trackGeo(
    createBeveledPolygon(
      [
        [-0.032, 0.055],
        [0.038, 0.055],
        [0.095, rimRadius - 0.022],
        [-0.015, rimRadius - 0.022],
      ],
      0.020,
      { bevelSize: 0.003, bevelThickness: 0.003 },
    ),
  );

  // Swept machined silver accent vane on each spoke
  const vaneGeo = trackGeo(
    createBeveledPolygon(
      [
        [0.026, 0.068],
        [0.044, 0.068],
        [0.102, rimRadius - 0.026],
        [0.072, rimRadius - 0.026],
      ],
      0.024,
      { bevelSize: 0.002, bevelThickness: 0.002 },
    ),
  );

  // Secondary carbon web strut creating the geometric turbine lattice look
  const webGeo = trackGeo(
    createBeveledPolygon(
      [
        [-0.052, 0.11],
        [-0.024, 0.11],
        [-0.075, rimRadius - 0.028],
        [-0.105, rimRadius - 0.028],
      ],
      0.016,
      { bevelSize: 0.002, bevelThickness: 0.002 },
    ),
  );

  const copperTabGeo = trackGeo(new THREE.BoxGeometry(0.048, 0.018, 0.014));

  for (let i = 0; i < 5; i++) {
    const theta = (i / 5) * Math.PI * 2;
    const spokeHolder = new THREE.Group();
    spokeHolder.rotation.z = theta;

    // Tilt spoke inward for authentic deep concave dish
    const tiltPivot = new THREE.Group();
    tiltPivot.position.set(0, 0, spokeOuterZ - dishDepth * 0.55);
    tiltPivot.rotation.x = dishAngle;
    spokeHolder.add(tiltPivot);

    const spokeMesh = new THREE.Mesh(spokeShapeGeo, materials.carbonFiber);
    spokeMesh.castShadow = true;
    spokeMesh.receiveShadow = true;
    tiltPivot.add(spokeMesh);

    const vaneMesh = new THREE.Mesh(vaneGeo, materials.machinedAluminum);
    vaneMesh.position.z = 0.002;
    tiltPivot.add(vaneMesh);

    const webMesh = new THREE.Mesh(webGeo, materials.carbonFiber);
    webMesh.position.z = -0.003;
    tiltPivot.add(webMesh);

    // Copper/amber perimeter vent block at outer rim lip (distinctive detail in middle & bottom reference!)
    const copperTab = new THREE.Mesh(copperTabGeo, materials.copperAccent);
    copperTab.position.set(0.04, rimRadius - 0.026, halfW - 0.014);
    spokeHolder.add(copperTab);

    spinGroup.add(spokeHolder);
  }

  // 5. Machined Aluminum Center-Lock Hub Cone
  const hubZ = spokeOuterZ - dishDepth;
  const hubGeo = trackGeo(new THREE.CylinderGeometry(0.068, 0.088, 0.055, 24));
  hubGeo.rotateX(Math.PI / 2);
  const hubMesh = new THREE.Mesh(hubGeo, materials.machinedAluminum);
  hubMesh.position.z = hubZ + 0.01;
  spinGroup.add(hubMesh);

  const hubCapGeo = trackGeo(new THREE.CylinderGeometry(0.036, 0.042, 0.022, 16));
  hubCapGeo.rotateX(Math.PI / 2);
  const hubCap = new THREE.Mesh(hubCapGeo, materials.matteTrim);
  hubCap.position.z = hubZ + 0.035;
  spinGroup.add(hubCap);

  // 6. Cross-Drilled Metallic Brake Rotor (spins with wheel)
  const rotorR = rimRadius * 0.72;
  const rotorGeo = trackGeo(new THREE.CylinderGeometry(rotorR, rotorR, 0.022, 36));
  rotorGeo.rotateX(Math.PI / 2);
  const rotorMesh = new THREE.Mesh(rotorGeo, materials.brakeRotor);
  rotorMesh.position.z = hubZ - 0.035;
  spinGroup.add(rotorMesh);

  // 7. Stationary Brembo Red-Orange Brake Caliper at 6 o'clock (matches middle & bottom reference!)
  const caliperGeo = trackGeo(
    createBeveledPolygon(
      [
        [-0.072, -rotorR - 0.008],
        [0.072, -rotorR - 0.008],
        [0.058, -rotorR + 0.082],
        [-0.058, -rotorR + 0.082],
      ],
      0.068,
      { bevelSize: 0.008, bevelThickness: 0.008 },
    ),
  );
  const caliperMesh = new THREE.Mesh(caliperGeo, materials.caliperRed);
  caliperMesh.position.z = hubZ - 0.035;
  caliperMesh.castShadow = true;
  orientGroup.add(caliperMesh); // Attached to orientGroup so it does NOT spin with wheel!

  // Machined inner upright hub carrier visible behind rotor
  const carrierGeo = trackGeo(new THREE.CylinderGeometry(0.09, 0.09, 0.07, 16));
  carrierGeo.rotateX(Math.PI / 2);
  const carrierMesh = new THREE.Mesh(carrierGeo, materials.machinedAluminum);
  carrierMesh.position.z = hubZ - 0.075;
  orientGroup.add(carrierMesh);

  tagPart(
    pivot,
    isFront ? 'Front Open Wheel & Ceramic Brake' : 'Rear Deep-Dish Wheel & Ceramic Brake',
    isFront
      ? 'Firestone Wide Oval racing slick on 5-spoke turbine carbon/aluminum rim with cross-drilled rotor and 6-o-clock caliper.'
      : 'Oversized 0.99m deep-dish rear racing tire with directional carbon turbine spokes, copper lip vents, and red caliper.',
  );

  return {
    pivot,
    spinGroup,
    basePosition: new THREE.Vector3(),
    isFront,
    side,
  };
}

export function buildWheelsAndSuspension(
  materials: VehicleMaterials,
): WheelsAndSuspensionAssembly {
  const geometries: THREE.BufferGeometry[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };

  const root = new THREE.Group();
  const suspensionGroup = new THREE.Group();
  const wheels: WheelUnit[] = [];

  // 4 Wheels positioned accurately on ground plane (center Y == wheel radius!)
  const wheelConfigs: Array<{
    isFront: boolean;
    side: 1 | -1;
    x: number;
    y: number;
    z: number;
    r: number;
    w: number;
    rimR: number;
    dish: number;
  }> = [
    {
      isFront: true,
      side: 1,
      x: VEHICLE_SPECS.frontTrackHalf,
      y: VEHICLE_SPECS.frontWheelRadius,
      z: VEHICLE_SPECS.frontAxleZ,
      r: VEHICLE_SPECS.frontWheelRadius,
      w: VEHICLE_SPECS.frontTireWidth,
      rimR: VEHICLE_SPECS.frontRimRadius,
      dish: 0.065,
    },
    {
      isFront: true,
      side: -1,
      x: -VEHICLE_SPECS.frontTrackHalf,
      y: VEHICLE_SPECS.frontWheelRadius,
      z: VEHICLE_SPECS.frontAxleZ,
      r: VEHICLE_SPECS.frontWheelRadius,
      w: VEHICLE_SPECS.frontTireWidth,
      rimR: VEHICLE_SPECS.frontRimRadius,
      dish: 0.065,
    },
    {
      isFront: false,
      side: 1,
      x: VEHICLE_SPECS.rearTrackHalf,
      y: VEHICLE_SPECS.rearWheelRadius,
      z: VEHICLE_SPECS.rearAxleZ,
      r: VEHICLE_SPECS.rearWheelRadius,
      w: VEHICLE_SPECS.rearTireWidth,
      rimR: VEHICLE_SPECS.rearRimRadius,
      dish: 0.14,
    },
    {
      isFront: false,
      side: -1,
      x: -VEHICLE_SPECS.rearTrackHalf,
      y: VEHICLE_SPECS.rearWheelRadius,
      z: VEHICLE_SPECS.rearAxleZ,
      r: VEHICLE_SPECS.rearWheelRadius,
      w: VEHICLE_SPECS.rearTireWidth,
      rimR: VEHICLE_SPECS.rearRimRadius,
      dish: 0.14,
    },
  ];

  for (const cfg of wheelConfigs) {
    const unit = buildSingleWheel(
      cfg.r,
      cfg.w,
      cfg.rimR,
      cfg.dish,
      cfg.isFront,
      cfg.side,
      materials,
      trackGeo,
    );
    unit.pivot.position.set(cfg.x, cfg.y, cfg.z);
    unit.basePosition.set(cfg.x, cfg.y, cfg.z);
    wheels.push(unit);
    root.add(unit.pivot);
  }

  // =========================================================================
  // EXPOSED OPEN-WHEEL FRONT DOUBLE-WISHBONE & PUSHROD SUSPENSION
  // =========================================================================
  const fz = VEHICLE_SPECS.frontAxleZ;
  const fy = VEHICLE_SPECS.frontWheelRadius;

  for (const side of [-1, 1] as const) {
    const hubInX = side * 0.72;
    const chassisInX = side * 0.25;

    // Upper A-arm (front & rear legs)
    const upperFront = createStrutMesh(
      new THREE.Vector3(chassisInX, 0.48, fz + 0.15),
      new THREE.Vector3(hubInX, fy + 0.13, fz),
      0.015,
      0.013,
      materials.machinedAluminum,
    );
    const upperRear = createStrutMesh(
      new THREE.Vector3(chassisInX, 0.48, fz - 0.18),
      new THREE.Vector3(hubInX, fy + 0.13, fz),
      0.015,
      0.013,
      materials.machinedAluminum,
    );

    // Lower A-arm (front & rear legs)
    const lowerFront = createStrutMesh(
      new THREE.Vector3(chassisInX, 0.22, fz + 0.18),
      new THREE.Vector3(hubInX, fy - 0.14, fz),
      0.018,
      0.015,
      materials.darkChrome,
    );
    const lowerRear = createStrutMesh(
      new THREE.Vector3(chassisInX, 0.22, fz - 0.22),
      new THREE.Vector3(hubInX, fy - 0.14, fz),
      0.018,
      0.015,
      materials.darkChrome,
    );

    // Angled Pushrod / Coilover Damper
    const pushrod = createStrutMesh(
      new THREE.Vector3(side * 0.29, 0.56, fz - 0.04),
      new THREE.Vector3(hubInX - side * 0.06, fy - 0.08, fz - 0.02),
      0.022,
      0.016,
      materials.machinedAluminum,
    );

    // Coil spring sleeve on pushrod
    const coilGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.16, 12));
    const coil = new THREE.Mesh(coilGeo, materials.caliperRed);
    coil.position.set(side * 0.44, 0.45, fz - 0.03);
    coil.rotation.z = side * 0.92;

    // Steering tie rod
    const tieRod = createStrutMesh(
      new THREE.Vector3(chassisInX, 0.26, fz - 0.09),
      new THREE.Vector3(hubInX, fy - 0.05, fz - 0.09),
      0.010,
      0.010,
      materials.machinedAluminum,
    );

    // Machined vertical billet upright connecting upper & lower ball joints
    const upright = createStrutMesh(
      new THREE.Vector3(hubInX, fy - 0.15, fz),
      new THREE.Vector3(hubInX, fy + 0.14, fz),
      0.028,
      0.024,
      materials.machinedAluminum,
    );

    // Rear axle half-shaft & lower link (visible from underside & rear 3/4)
    const rz = VEHICLE_SPECS.rearAxleZ;
    const ry = VEHICLE_SPECS.rearWheelRadius;
    const halfShaft = createStrutMesh(
      new THREE.Vector3(side * 0.14, 0.16, rz),
      new THREE.Vector3(side * 0.68, ry - 0.08, rz),
      0.024,
      0.022,
      materials.darkChrome,
    );
    const rearLowerArm = createStrutMesh(
      new THREE.Vector3(side * 0.22, 0.11, rz + 0.28),
      new THREE.Vector3(side * 0.68, 0.18, rz),
      0.018,
      0.016,
      materials.machinedAluminum,
    );

    [upperFront, upperRear, lowerFront, lowerRear, pushrod, tieRod, upright, halfShaft, rearLowerArm].forEach(
      (m) => {
        trackGeo(m.geometry);
        suspensionGroup.add(m);
      },
    );
    suspensionGroup.add(coil);
  }

  tagPart(
    suspensionGroup,
    'Open-Wheel Double-Wishbone Suspension',
    'Exposed tubular A-arms, pushrod coilover dampers, billet uprights, steering tie rods, and rear drive half-shafts.',
  );

  root.add(suspensionGroup);

  let currentSpin = 0;

  return {
    root,
    wheels,
    suspensionGroup,
    geometries,
    setSteerAngle(angleRad: number) {
      for (const w of wheels) {
        if (w.isFront) {
          w.pivot.rotation.y = angleRad;
        }
      }
    },
    advanceWheelSpin(deltaRad: number) {
      currentSpin += deltaRad;
      for (const w of wheels) {
        // Left (+X) spins +Z to roll forward (+Z); Right (-X) spins -Z to roll forward (+Z)
        w.spinGroup.rotation.z = w.side === 1 ? currentSpin : -currentSpin;
      }
    },
  };
}
