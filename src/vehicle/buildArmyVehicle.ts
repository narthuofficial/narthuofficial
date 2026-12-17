import * as THREE from 'three';
import { ArmyVehicleMaterials } from './armyMaterials';
import {
  createBeveledPolygon,
  createLoftedGeometry,
  createStrutMesh,
  LoftPoint,
} from './geometryHelpers';

export interface ArmyVehicleAssembly {
  root: THREE.Group;
  wheels: THREE.Group[];
  dispose: () => void;
}

function buildArmyWheel(
  radius: number,
  width: number,
  rimRadius: number,
  side: 1 | -1, // +1 = Left (+X), -1 = Right (-X)
  materials: ArmyVehicleMaterials,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
): THREE.Group {
  const pivot = new THREE.Group();
  const orient = new THREE.Group();
  orient.rotation.y = side === 1 ? Math.PI / 2 : -Math.PI / 2;
  pivot.add(orient);

  const halfW = width / 2;
  const carcassR = radius - 0.028;

  // 1. Tire Carcass Base via LatheGeometry
  const carcassPts: THREE.Vector2[] = [
    new THREE.Vector2(rimRadius + 0.005, -halfW + 0.02),
    new THREE.Vector2(carcassR - 0.02, -halfW),
    new THREE.Vector2(carcassR, -halfW * 0.72),
    new THREE.Vector2(carcassR, halfW * 0.72),
    new THREE.Vector2(carcassR - 0.02, halfW),
    new THREE.Vector2(rimRadius + 0.005, halfW - 0.02),
  ];
  const carcassGeo = trackGeo(new THREE.LatheGeometry(carcassPts, 44));
  carcassGeo.rotateX(Math.PI / 2);
  const carcass = new THREE.Mesh(carcassGeo, materials.tireRubber);
  carcass.castShadow = true;
  carcass.receiveShadow = true;
  orient.add(carcass);

  // 2. Knobby Off-Road Mud-Terrain Tread Lugs (InstancedMesh around circumference)
  const lugRows = 26;
  const lugGeo = trackGeo(new THREE.BoxGeometry(width * 0.36, 0.042, 0.068));
  const lugs = new THREE.InstancedMesh(lugGeo, materials.tireRubber, lugRows * 3);
  lugs.castShadow = true;
  const dummy = new THREE.Object3D();
  let lIdx = 0;

  for (let i = 0; i < lugRows; i++) {
    const theta = (i / lugRows) * Math.PI * 2;
    const r = carcassR + 0.012;
    const cx = Math.cos(theta) * r;
    const cy = Math.sin(theta) * r;

    // Outer shoulder lug
    dummy.position.set(cx, cy, halfW * 0.56);
    dummy.rotation.set(0, 0, theta + Math.PI / 2);
    dummy.rotateY(0.24);
    dummy.updateMatrix();
    lugs.setMatrixAt(lIdx++, dummy.matrix);

    // Inner shoulder lug
    dummy.position.set(cx, cy, -halfW * 0.56);
    dummy.rotation.set(0, 0, theta + Math.PI / 2);
    dummy.rotateY(-0.24);
    dummy.updateMatrix();
    lugs.setMatrixAt(lIdx++, dummy.matrix);

    // Staggered center chevron lug
    const thetaMid = theta + Math.PI / lugRows;
    dummy.position.set(Math.cos(thetaMid) * r, Math.sin(thetaMid) * r, 0);
    dummy.rotation.set(0, 0, thetaMid + Math.PI / 2);
    dummy.rotateY((i % 2 === 0 ? 1 : -1) * 0.18);
    dummy.updateMatrix();
    lugs.setMatrixAt(lIdx++, dummy.matrix);
  }
  lugs.count = lIdx;
  lugs.instanceMatrix.needsUpdate = true;
  lugs.computeBoundingSphere();
  orient.add(lugs);

  // 3. Outer Sidewall Ring with GOODYEAR / EAGLE #1 / NASCAR Stenciling
  const swGeo = trackGeo(new THREE.RingGeometry(rimRadius + 0.004, carcassR - 0.015, 44, 1));
  const swPos = swGeo.attributes.position;
  const swUv = swGeo.attributes.uv;
  for (let i = 0; i < swPos.count; i++) {
    const px = swPos.getX(i);
    const py = swPos.getY(i);
    swUv.setXY(i, 0.5 + px / (carcassR * 2), 0.5 + py / (carcassR * 2));
  }
  swUv.needsUpdate = true;
  const swMesh = new THREE.Mesh(swGeo, materials.tireSidewall);
  swMesh.position.z = halfW - 0.002;
  orient.add(swMesh);

  const innerSwGeo = trackGeo(new THREE.RingGeometry(rimRadius + 0.004, carcassR - 0.015, 36));
  const innerSw = new THREE.Mesh(innerSwGeo, materials.tireRubber);
  innerSw.position.z = -halfW + 0.003;
  innerSw.rotation.y = Math.PI;
  orient.add(innerSw);

  // 4. Deep-Dish Wheel Barrel & Machined Lip
  const barrelPts: THREE.Vector2[] = [
    new THREE.Vector2(rimRadius + 0.006, halfW - 0.006),
    new THREE.Vector2(rimRadius - 0.018, halfW - 0.022),
    new THREE.Vector2(rimRadius - 0.020, -halfW + 0.024),
    new THREE.Vector2(rimRadius + 0.006, -halfW + 0.016),
  ];
  const barrelGeo = trackGeo(new THREE.LatheGeometry(barrelPts, 40));
  barrelGeo.rotateX(Math.PI / 2);
  const barrel = new THREE.Mesh(barrelGeo, materials.armorDark);
  orient.add(barrel);

  const lipGeo = trackGeo(new THREE.TorusGeometry(rimRadius - 0.004, 0.008, 10, 40));
  const lip = new THREE.Mesh(lipGeo, materials.machinedMetal);
  lip.position.z = halfW - 0.010;
  orient.add(lip);

  // 5. Split 5-Twin-Spoke Rim (10 sculpted gunmetal/chrome spokes in 5 pairs)
  const spokeZ = halfW - 0.055;
  const singleSpokeGeo = trackGeo(
    createBeveledPolygon(
      [
        [-0.014, 0.05],
        [0.014, 0.05],
        [0.011, rimRadius - 0.018],
        [-0.011, rimRadius - 0.018],
      ],
      0.022,
      { bevelSize: 0.003, bevelThickness: 0.003 },
    ),
  );

  for (let i = 0; i < 5; i++) {
    const baseTheta = (i / 5) * Math.PI * 2;
    for (const pairOffset of [-0.17, 0.17]) {
      const sp = new THREE.Mesh(singleSpokeGeo, materials.gunmetalChrome);
      sp.rotation.z = baseTheta + pairOffset;
      sp.position.z = spokeZ;
      sp.castShadow = true;
      orient.add(sp);
    }
  }

  // Center Hub, Lug Ring & Inner Brake Rotor
  const hubGeo = trackGeo(new THREE.CylinderGeometry(0.068, 0.075, 0.05, 20));
  hubGeo.rotateX(Math.PI / 2);
  const hub = new THREE.Mesh(hubGeo, materials.gunmetalChrome);
  hub.position.z = spokeZ + 0.005;
  orient.add(hub);

  const rotorGeo = trackGeo(new THREE.CylinderGeometry(rimRadius * 0.68, rimRadius * 0.68, 0.018, 28));
  rotorGeo.rotateX(Math.PI / 2);
  const rotor = new THREE.Mesh(rotorGeo, materials.machinedMetal);
  rotor.position.z = spokeZ - 0.04;
  orient.add(rotor);

  return pivot;
}

export function buildArmyVehicle(
  materials: ArmyVehicleMaterials,
): ArmyVehicleAssembly {
  const root = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const wheels: THREE.Group[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const makeMesh = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    castShadow = true,
    receiveShadow = true,
  ): THREE.Mesh => {
    trackGeo(geo);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    return mesh;
  };

  // =========================================================================
  // 1. 4 KNOBBY GOODYEAR EAGLE #1 OFF-ROAD WHEELS (Exact 1:1 Proportions)
  // =========================================================================
  const frontR = 0.45;
  const frontW = 0.36;
  const frontZ = 1.72;
  const frontX = 0.92;

  const rearR = 0.51;
  const rearW = 0.44;
  const rearZ = -1.58;
  const rearX = 0.94;

  const wheelCfgs: Array<{ x: number; y: number; z: number; r: number; w: number; rimR: number; side: 1 | -1 }> = [
    { x: frontX, y: frontR, z: frontZ, r: frontR, w: frontW, rimR: 0.285, side: 1 },
    { x: -frontX, y: frontR, z: frontZ, r: frontR, w: frontW, rimR: 0.285, side: -1 },
    { x: rearX, y: rearR, z: rearZ, r: rearR, w: rearW, rimR: 0.315, side: 1 },
    { x: -rearX, y: rearR, z: rearZ, r: rearR, w: rearW, rimR: 0.315, side: -1 },
  ];

  for (const cfg of wheelCfgs) {
    const w = buildArmyWheel(cfg.r, cfg.w, cfg.rimR, cfg.side, materials, trackGeo);
    w.position.set(cfg.x, cfg.y, cfg.z);
    wheels.push(w);
    root.add(w);
  }

  // =========================================================================
  // 2. ARMORED FRONT FENDER SHROUDS ("U.S. ARMY" + "22") & WHITE ARCH RINGS
  // =========================================================================
  for (const side of [-1, 1] as const) {
    // Swept wedge fender wrap shielding the front half of each front tire
    const fenderSections: LoftPoint[][] = [
      // Leading upper nose edge ahead of tire
      [
        { x: side * 0.68, y: 0.14, z: 2.34 },
        { x: side * 1.12, y: 0.14, z: 2.26 },
        { x: side * 1.12, y: 0.84, z: 2.28 },
        { x: side * 0.68, y: 0.86, z: 2.38 },
      ],
      // Wrapping over front shoulder of tire
      [
        { x: side * 0.68, y: 0.12, z: 1.78 },
        { x: side * 1.13, y: 0.12, z: 1.78 },
        { x: side * 1.13, y: 0.88, z: 1.88 },
        { x: side * 0.68, y: 0.90, z: 1.88 },
      ],
      // Lower rear fairing taper
      [
        { x: side * 0.68, y: 0.10, z: 1.48 },
        { x: side * 1.12, y: 0.10, z: 1.50 },
        { x: side * 1.12, y: 0.34, z: 1.46 },
        { x: side * 0.68, y: 0.34, z: 1.46 },
      ],
    ];
    if (side === -1) fenderSections.forEach((r) => r.reverse());
    const fenderHull = makeMesh(
      createLoftedGeometry(fenderSections, { closedLoop: true }),
      materials.armorMatte,
    );
    root.add(fenderHull);

    // Outer decal plate with U.S. ARMY, diagonal stripes & "22"
    const decalGeo = createBeveledPolygon(
      [
        [2.26, 0.14],
        [1.50, 0.11],
        [1.46, 0.34],
        [1.88, 0.87],
        [2.28, 0.83],
      ],
      0.015,
      { bevelSize: 0.002, bevelThickness: 0.002 },
    );
    // Normalize UVs cleanly onto [0,1] for the fender decal canvas
    const dPos = decalGeo.attributes.position;
    const dUv = decalGeo.attributes.uv;
    for (let i = 0; i < dPos.count; i++) {
      const px = dPos.getX(i);
      const py = dPos.getY(i);
      // Map X (2.28..1.46 -> 0..1) and Y (0.11..0.87 -> 0..1)
      const u = side === 1 ? (2.28 - px) / 0.84 : (px - 1.44) / 0.84;
      const v = (py - 0.10) / 0.78;
      dUv.setXY(i, THREE.MathUtils.clamp(u, 0, 1), THREE.MathUtils.clamp(v, 0, 1));
    }
    dUv.needsUpdate = true;
    decalGeo.rotateY(-Math.PI / 2);
    const decalPlate = makeMesh(decalGeo, materials.fenderDecal);
    decalPlate.position.set(side * 1.135, 0, 0);
    root.add(decalPlate);

    // Bright White Circular Fender-Arch Accent Ring framing the front wheel
    const whiteArcGeo = new THREE.TorusGeometry(0.455, 0.022, 10, 40, Math.PI * 1.42);
    const whiteArc = makeMesh(whiteArcGeo, materials.whiteTrimRing);
    whiteArc.position.set(side * 1.115, frontR, frontZ);
    whiteArc.rotation.y = side * (Math.PI / 2);
    whiteArc.rotation.z = -Math.PI * 0.22;
    root.add(whiteArc);

    // Horizontal Protective Hub Bar across outer front rim
    const guardBar = createStrutMesh(
      new THREE.Vector3(side * 1.14, frontR - 0.04, frontZ + 0.36),
      new THREE.Vector3(side * 1.14, frontR - 0.04, frontZ - 0.06),
      0.012,
      0.012,
      materials.armorDark,
    );
    trackGeo(guardBar.geometry);
    root.add(guardBar);
  }

  // =========================================================================
  // 3. FRONT NOSE POD, TWIN CIRCULAR HEADLIGHTS & INBOARD COILOVER SUSPENSION
  // =========================================================================
  const nosePodGeo = new THREE.BoxGeometry(0.56, 0.22, 0.76);
  const nosePod = makeMesh(nosePodGeo, materials.armorMatte);
  nosePod.position.set(0, 0.24, 1.88);
  root.add(nosePod);

  const frontSplitterGeo = new THREE.BoxGeometry(0.84, 0.04, 0.42);
  const frontSplitter = makeMesh(frontSplitterGeo, materials.armorDark);
  frontSplitter.position.set(0, 0.13, 2.02);
  root.add(frontSplitter);

  // Twin Circular Recessed Halo Headlights at very front nose
  for (const side of [-1, 1]) {
    const bezelGeo = new THREE.CylinderGeometry(0.068, 0.068, 0.06, 20);
    bezelGeo.rotateX(Math.PI / 2);
    const bezel = makeMesh(bezelGeo, materials.armorDark);
    bezel.position.set(side * 0.13, 0.25, 2.25);
    root.add(bezel);

    const haloGeo = new THREE.TorusGeometry(0.048, 0.010, 8, 24);
    const halo = makeMesh(haloGeo, materials.headlightLed, false, false);
    halo.position.set(side * 0.13, 0.25, 2.28);
    root.add(halo);
  }

  // Exposed Front Double-Wishbone Suspension & Center Inboard Coilover Spring
  for (const side of [-1, 1] as const) {
    const uArm = createStrutMesh(
      new THREE.Vector3(side * 0.26, 0.48, frontZ + 0.12),
      new THREE.Vector3(side * 0.72, frontR + 0.10, frontZ),
      0.018,
      0.016,
      materials.gunmetalChrome,
    );
    const lArm = createStrutMesh(
      new THREE.Vector3(side * 0.26, 0.24, frontZ + 0.12),
      new THREE.Vector3(side * 0.72, frontR - 0.12, frontZ),
      0.020,
      0.018,
      materials.armorDark,
    );
    const shockBody = createStrutMesh(
      new THREE.Vector3(side * 0.14, 0.36, frontZ + 0.04),
      new THREE.Vector3(side * 0.68, 0.38, frontZ + 0.04),
      0.036,
      0.030,
      materials.machinedMetal,
    );
    [uArm, lArm, shockBody].forEach((s) => {
      trackGeo(s.geometry);
      root.add(s);
    });

    // Machined spring coils around horizontal damper
    for (let c = 0; c < 6; c++) {
      const ringGeo = new THREE.TorusGeometry(0.042, 0.009, 8, 16);
      ringGeo.rotateY(Math.PI / 2);
      const ring = makeMesh(ringGeo, materials.armorDark);
      ring.position.set(side * (0.24 + c * 0.042), 0.365, frontZ + 0.04);
      root.add(ring);
    }
  }

  // =========================================================================
  // 4. LONG FUSELAGE, V8 BLOWER SCOOP, SIDE HEADERS & SILVER ACCENT BAND
  // =========================================================================
  const fuselageSections: LoftPoint[][] = [
    // Front bulkhead
    [
      { x: -0.26, y: 0.16, z: 1.65 },
      { x: 0.26, y: 0.16, z: 1.65 },
      { x: 0.28, y: 0.72, z: 1.65 },
      { x: 0.18, y: 0.80, z: 1.65 },
      { x: -0.18, y: 0.80, z: 1.65 },
      { x: -0.28, y: 0.72, z: 1.65 },
    ],
    // Mid engine bay
    [
      { x: -0.28, y: 0.14, z: 0.52 },
      { x: 0.28, y: 0.14, z: 0.52 },
      { x: 0.32, y: 0.76, z: 0.52 },
      { x: 0.20, y: 0.84, z: 0.52 },
      { x: -0.20, y: 0.84, z: 0.52 },
      { x: -0.32, y: 0.76, z: 0.52 },
    ],
    // Cockpit core rear taper
    [
      { x: -0.44, y: 0.14, z: -1.45 },
      { x: 0.44, y: 0.14, z: -1.45 },
      { x: 0.46, y: 0.78, z: -1.45 },
      { x: 0.24, y: 0.88, z: -1.45 },
      { x: -0.24, y: 0.88, z: -1.45 },
      { x: -0.46, y: 0.78, z: -1.45 },
    ],
    // Rear tail pod
    [
      { x: -0.28, y: 0.22, z: -2.02 },
      { x: 0.28, y: 0.22, z: -2.02 },
      { x: 0.30, y: 0.72, z: -2.02 },
      { x: 0.18, y: 0.78, z: -2.02 },
      { x: -0.18, y: 0.78, z: -2.02 },
      { x: -0.30, y: 0.72, z: -2.02 },
    ],
  ];
  const fuselageMesh = makeMesh(
    createLoftedGeometry(fuselageSections, { closedLoop: true }),
    materials.armorMatte,
  );
  root.add(fuselageMesh);

  // V8 Supercharger Bug-Catcher Blower Scoop on Front Hood
  const blowerBase = makeMesh(
    new THREE.BoxGeometry(0.32, 0.14, 0.42),
    materials.gunmetalChrome,
  );
  blowerBase.position.set(0, 0.88, 1.24);
  root.add(blowerBase);

  const blowerScoop = makeMesh(
    new THREE.BoxGeometry(0.30, 0.13, 0.48),
    materials.armorDark,
  );
  blowerScoop.position.set(0, 0.99, 1.28);
  root.add(blowerScoop);

  for (const bx of [-0.08, 0.08]) {
    const inletRing = makeMesh(
      new THREE.TorusGeometry(0.052, 0.012, 8, 20),
      materials.machinedMetal,
    );
    inletRing.position.set(bx, 0.99, 1.525);
    root.add(inletRing);
  }

  // Exposed Cowl Intake Roll-Cage Piping behind Blower
  for (const side of [-1, 1]) {
    const pipeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.18, 0.82, 0.98),
      new THREE.Vector3(side * 0.21, 0.96, 0.86),
      new THREE.Vector3(side * 0.18, 0.83, 0.72),
    ]);
    const pipe = makeMesh(
      new THREE.TubeGeometry(pipeCurve, 14, 0.022, 8, false),
      materials.machinedMetal,
    );
    root.add(pipe);
  }

  // 4 Side Engine Manifold Header Runners + Vertical Silver Accent Stripe Band
  for (const side of [-1, 1]) {
    const headerPocket = makeMesh(
      new THREE.BoxGeometry(0.05, 0.22, 0.44),
      materials.armorDark,
    );
    headerPocket.position.set(side * 0.295, 0.52, 0.96);
    root.add(headerPocket);

    for (let h = 0; h < 4; h++) {
      const pipeGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.18, 10);
      const pipe = makeMesh(pipeGeo, materials.gunmetalChrome);
      pipe.position.set(side * 0.315, 0.52, 0.82 + h * 0.09);
      root.add(pipe);
    }

    // Crisp Vertical Silver Band right behind engine bay (matches reference!)
    const silverBand = makeMesh(
      new THREE.BoxGeometry(0.03, 0.62, 0.075),
      materials.armorStripeSilver,
    );
    silverBand.position.set(side * 0.305, 0.48, 0.52);
    silverBand.rotation.x = -0.18;
    root.add(silverBand);
  }

  // =========================================================================
  // 5. ANGULAR SIDEPODS, INTAKE DUCTS, MIRRORS, DIAGONAL EXHAUSTS & AUTOCANNONS
  // =========================================================================
  for (const side of [-1, 1] as const) {
    // Sculpted Angular Sidepod Body (z = +0.44 to -0.82)
    const podSections: LoftPoint[][] = [
      // Front trapezoidal intake lip
      [
        { x: side * 0.30, y: 0.15, z: 0.44 },
        { x: side * 0.72, y: 0.19, z: 0.38 },
        { x: side * 0.76, y: 0.66, z: 0.26 },
        { x: side * 0.32, y: 0.74, z: 0.42 },
      ],
      // Mid wide shoulder
      [
        { x: side * 0.34, y: 0.15, z: -0.18 },
        { x: side * 0.84, y: 0.22, z: -0.18 },
        { x: side * 0.78, y: 0.70, z: -0.18 },
        { x: side * 0.36, y: 0.76, z: -0.18 },
      ],
      // Rear taper before rear tire
      [
        { x: side * 0.38, y: 0.18, z: -0.88 },
        { x: side * 0.68, y: 0.26, z: -0.88 },
        { x: side * 0.62, y: 0.66, z: -0.88 },
        { x: side * 0.40, y: 0.74, z: -0.88 },
      ],
    ];
    if (side === -1) podSections.forEach((r) => r.reverse());
    const podMesh = makeMesh(
      createLoftedGeometry(podSections, { closedLoop: true }),
      materials.armorMatte,
    );
    root.add(podMesh);

    // Recessed Dark Radiator Intake Mouth at Front of Sidepod
    const intakeHole = makeMesh(
      new THREE.BoxGeometry(0.32, 0.38, 0.08),
      materials.armorDark,
    );
    intakeHole.position.set(side * 0.52, 0.44, 0.35);
    intakeHole.rotation.y = side * -0.25;
    root.add(intakeHole);

    // Lower Aero Rocker Skirt + 4 Circular Silver Ports
    const rockerStrake = makeMesh(
      new THREE.BoxGeometry(0.14, 0.05, 1.35),
      materials.armorDark,
    );
    rockerStrake.position.set(side * 0.72, 0.16, -0.22);
    root.add(rockerStrake);

    for (let p = 0; p < 4; p++) {
      const port = makeMesh(
        new THREE.CylinderGeometry(0.016, 0.016, 0.02, 12),
        materials.machinedMetal,
      );
      port.rotation.z = Math.PI / 2;
      port.position.set(side * 0.79, 0.22, -0.34 - p * 0.065);
      root.add(port);
    }

    // Sleek Side Mirror on Sidepod Shoulder
    const mirrorStalk = makeMesh(
      new THREE.BoxGeometry(0.12, 0.025, 0.035),
      materials.armorMatte,
    );
    mirrorStalk.position.set(side * 0.74, 0.78, 0.05);
    root.add(mirrorStalk);

    const mirrorHead = makeMesh(
      new THREE.BoxGeometry(0.15, 0.065, 0.085),
      materials.armorStripeSilver,
    );
    mirrorHead.position.set(side * 0.80, 0.81, 0.04);
    mirrorHead.rotation.y = side * -0.25;
    root.add(mirrorHead);

    // Twin Parallel Diagonal Exhaust Pipes sweeping up the Rear Sidepod
    for (const offset of [-0.045, 0.045]) {
      const exCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.62, 0.34, -0.36 + offset),
        new THREE.Vector3(side * 0.66, 0.58, -0.74 + offset),
        new THREE.Vector3(side * 0.58, 0.84, -1.12 + offset),
        new THREE.Vector3(side * 0.56, 0.86, -1.24 + offset),
      ]);
      const exTube = makeMesh(
        new THREE.TubeGeometry(exCurve, 18, 0.024, 10, false),
        materials.gunmetalChrome,
      );
      root.add(exTube);
    }

    // Side-Mounted Twin/Rotary Autocannon Pod pointing Forward (matches reference!)
    const gunHousing = makeMesh(
      new THREE.CylinderGeometry(0.058, 0.065, 0.34, 12),
      materials.armorDark,
    );
    gunHousing.rotation.x = Math.PI / 2;
    gunHousing.position.set(side * 0.76, 0.39, -0.96);
    root.add(gunHousing);

    for (const [bx, by] of [
      [0.026, 0.024],
      [-0.026, 0.024],
      [0, -0.026],
    ]) {
      const barrel = makeMesh(
        new THREE.CylinderGeometry(0.013, 0.013, 0.72, 10),
        materials.gunmetalChrome,
      );
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(side * 0.76 + bx, 0.39 + by, -0.52);
      root.add(barrel);
    }

    // Muzzle Clamp Rings
    for (const cz of [-0.74, -0.45, -0.22]) {
      const clamp = makeMesh(
        new THREE.CylinderGeometry(0.044, 0.044, 0.032, 12),
        materials.machinedMetal,
      );
      clamp.rotation.x = Math.PI / 2;
      clamp.position.set(side * 0.76, 0.39, cz);
      root.add(clamp);
    }
  }

  // =========================================================================
  // 6. ARMORED COCKPIT CANOPY, SLIT WINDSCREEN, SHARK-FIN & WHIP ANTENNA
  // =========================================================================
  const canopySections: LoftPoint[][] = [
    [
      { x: -0.24, y: 0.80, z: 0.50 },
      { x: 0.24, y: 0.80, z: 0.50 },
      { x: 0.22, y: 0.94, z: 0.42 },
      { x: -0.22, y: 0.94, z: 0.42 },
    ],
    [
      { x: -0.34, y: 0.82, z: -0.25 },
      { x: 0.34, y: 0.82, z: -0.25 },
      { x: 0.26, y: 1.04, z: -0.25 },
      { x: -0.26, y: 1.04, z: -0.25 },
    ],
    [
      { x: -0.28, y: 0.78, z: -1.35 },
      { x: 0.28, y: 0.78, z: -1.35 },
      { x: 0.16, y: 0.96, z: -1.35 },
      { x: -0.16, y: 0.96, z: -1.35 },
    ],
  ];
  const canopy = makeMesh(
    createLoftedGeometry(canopySections, { closedLoop: true }),
    materials.armorMatte,
  );
  root.add(canopy);

  // Narrow Horizontal Slit Windscreen Visor
  const slitVisor = makeMesh(
    new THREE.BoxGeometry(0.42, 0.048, 0.05),
    materials.visorGlass,
    false,
    false,
  );
  slitVisor.position.set(0, 0.895, 0.455);
  root.add(slitVisor);

  // Roof Shark-Fin Air Scoop
  const finGeo = createBeveledPolygon(
    [
      [0.34, 0.94],
      [0.14, 0.94],
      [0.20, 1.06],
    ],
    0.028,
    { bevelSize: 0.004, bevelThickness: 0.004 },
  );
  finGeo.rotateY(-Math.PI / 2);
  const roofFin = makeMesh(finGeo, materials.armorMatte);
  root.add(roofFin);

  // Slender Rear Radio Whip Antenna
  const antenna = makeMesh(
    new THREE.CylinderGeometry(0.004, 0.007, 0.78, 6),
    materials.machinedMetal,
    false,
    false,
  );
  antenna.position.set(-0.42, 1.32, -1.35);
  root.add(antenna);

  // Rear Axle Half-Shafts & Taillight Strip
  for (const side of [-1, 1]) {
    const rearShaft = createStrutMesh(
      new THREE.Vector3(side * 0.25, 0.36, rearZ),
      new THREE.Vector3(side * 0.74, rearR, rearZ),
      0.026,
      0.024,
      materials.gunmetalChrome,
    );
    const rearWishbone = createStrutMesh(
      new THREE.Vector3(side * 0.28, 0.24, rearZ + 0.24),
      new THREE.Vector3(side * 0.74, 0.34, rearZ),
      0.020,
      0.018,
      materials.armorDark,
    );
    [rearShaft, rearWishbone].forEach((s) => {
      trackGeo(s.geometry);
      root.add(s);
    });
  }

  const rearLightBar = makeMesh(
    new THREE.BoxGeometry(0.46, 0.036, 0.03),
    materials.taillightLed,
    false,
    false,
  );
  rearLightBar.position.set(0, 0.64, -2.03);
  root.add(rearLightBar);

  // =========================================================================
  // 7. TALL FORMULA REAR WING WITH U.S. ARMY STAR & "22" ENDPLATES
  // =========================================================================
  for (const side of [-1, 1] as const) {
    // Wing support pylon
    const pylonGeo = createBeveledPolygon(
      [
        [-1.72, 0.64],
        [-1.96, 0.64],
        [-2.08, 1.24],
        [-1.92, 1.24],
      ],
      0.026,
      { bevelSize: 0.003, bevelThickness: 0.003 },
    );
    pylonGeo.rotateY(-Math.PI / 2);
    const pylon = makeMesh(pylonGeo, materials.armorDark);
    pylon.position.set(side * 0.22, 0, 0);
    root.add(pylon);

    // Large Wing Endplate with U.S. Army Star Circle & "22"
    const endplateGeo = createBeveledPolygon(
      [
        [-1.78, 0.90],
        [-2.32, 0.90],
        [-2.32, 1.34],
        [-1.78, 1.34],
      ],
      0.024,
      { bevelSize: 0.003, bevelThickness: 0.003 },
    );
    const epPos = endplateGeo.attributes.position;
    const epUv = endplateGeo.attributes.uv;
    for (let i = 0; i < epPos.count; i++) {
      const px = epPos.getX(i);
      const py = epPos.getY(i);
      // Map Z (-1.78..-2.32 -> 0..1) and Y (0.90..1.34 -> 0..1)
      const u = side === 1 ? (-1.78 - px) / 0.54 : (px + 2.32) / 0.54;
      const v = (py - 0.90) / 0.44;
      epUv.setXY(i, THREE.MathUtils.clamp(u, 0, 1), THREE.MathUtils.clamp(v, 0, 1));
    }
    epUv.needsUpdate = true;
    endplateGeo.rotateY(-Math.PI / 2);

    const endplate = makeMesh(endplateGeo, materials.wingEndplateDecal);
    endplate.position.set(side * 0.88, 0, 0);
    root.add(endplate);
  }

  // Dual-Plane Formula Rear Wing Airfoils
  const mainWing = makeMesh(
    new THREE.BoxGeometry(1.74, 0.042, 0.34),
    materials.armorMatte,
  );
  mainWing.position.set(0, 1.22, -2.04);
  mainWing.rotation.x = 0.16;
  root.add(mainWing);

  const upperFlap = makeMesh(
    new THREE.BoxGeometry(1.74, 0.028, 0.15),
    materials.armorDark,
  );
  upperFlap.position.set(0, 1.29, -2.18);
  upperFlap.rotation.x = 0.32;
  root.add(upperFlap);

  const dispose = () => {
    geometries.forEach((g) => g.dispose());
  };

  return {
    root,
    wheels,
    dispose,
  };
}
