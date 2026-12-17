import * as THREE from 'three';
import {
  createBeveledPolygon,
  createHexCellGeometry,
  createLoftedGeometry,
  createStrutMesh,
  LoftPoint,
} from './geometryHelpers';
import { VehicleMaterials } from './materials';
import { tagPart, VEHICLE_SPECS } from './specs';

export interface BodyworkAssembly {
  root: THREE.Group;
  chassisGroup: THREE.Group;
  frontNoseGroup: THREE.Group;
  hoodGroup: THREE.Group;
  cabinGroup: THREE.Group;
  doorsGroup: THREE.Group;
  rearGroup: THREE.Group;
  geometries: THREE.BufferGeometry[];
}

export function buildBodywork(materials: VehicleMaterials): BodyworkAssembly {
  const geometries: THREE.BufferGeometry[] = [];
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

  const root = new THREE.Group();
  const chassisGroup = new THREE.Group();
  const frontNoseGroup = new THREE.Group();
  const hoodGroup = new THREE.Group();
  const cabinGroup = new THREE.Group();
  const doorsGroup = new THREE.Group();
  const rearGroup = new THREE.Group();

  // =========================================================================
  // 1. CHASSIS FRAME, UNDERTRAY & SIDE SKIRTS
  // =========================================================================
  {
    const yFloor = VEHICLE_SPECS.groundClearance; // 0.085m

    // Central narrow chassis spine under the engine bay + wide cabin floor
    const floorSections: LoftPoint[][] = [
      // Front splitter base
      [
        { x: -0.22, y: yFloor + 0.015, z: 1.76 },
        { x: 0.22, y: yFloor + 0.015, z: 1.76 },
        { x: 0.24, y: yFloor + 0.05, z: 1.74 },
        { x: -0.24, y: yFloor + 0.05, z: 1.74 },
      ],
      // Front engine bay floor
      [
        { x: -0.28, y: yFloor + 0.01, z: 1.40 },
        { x: 0.28, y: yFloor + 0.01, z: 1.40 },
        { x: 0.30, y: yFloor + 0.06, z: 1.40 },
        { x: -0.30, y: yFloor + 0.06, z: 1.40 },
      ],
      // Cowl transition floor
      [
        { x: -0.36, y: yFloor, z: 0.42 },
        { x: 0.36, y: yFloor, z: 0.42 },
        { x: 0.38, y: yFloor + 0.07, z: 0.42 },
        { x: -0.38, y: yFloor + 0.07, z: 0.42 },
      ],
      // Wide cabin undertray start
      [
        { x: -0.71, y: yFloor, z: 0.24 },
        { x: 0.71, y: yFloor, z: 0.24 },
        { x: 0.73, y: yFloor + 0.075, z: 0.24 },
        { x: -0.73, y: yFloor + 0.075, z: 0.24 },
      ],
      // Cabin undertray ahead of rear tires
      [
        { x: -0.71, y: yFloor, z: -0.84 },
        { x: 0.71, y: yFloor, z: -0.84 },
        { x: 0.73, y: yFloor + 0.075, z: -0.84 },
        { x: -0.73, y: yFloor + 0.075, z: -0.84 },
      ],
      // Narrowed floor between huge rear tires
      [
        { x: -0.50, y: yFloor + 0.01, z: -1.00 },
        { x: 0.50, y: yFloor + 0.01, z: -1.00 },
        { x: 0.52, y: yFloor + 0.08, z: -1.00 },
        { x: -0.52, y: yFloor + 0.08, z: -1.00 },
      ],
      // Rear diffuser kick-up
      [
        { x: -0.52, y: yFloor + 0.09, z: -1.86 },
        { x: 0.52, y: yFloor + 0.09, z: -1.86 },
        { x: 0.54, y: yFloor + 0.16, z: -1.86 },
        { x: -0.54, y: yFloor + 0.16, z: -1.86 },
      ],
    ];
    const floorGeo = createLoftedGeometry(floorSections, { closedLoop: true });
    chassisGroup.add(makeMesh(floorGeo, materials.carbonFiber));

    // Underside mechanical rails, transmission tunnel, and oil pan (visible when viewing underside)
    const railPoints = [-0.20, 0.20];
    for (const rx of railPoints) {
      const rail = createStrutMesh(
        new THREE.Vector3(rx, yFloor - 0.004, 1.65),
        new THREE.Vector3(rx, yFloor - 0.004, -1.70),
        0.022,
        0.022,
        materials.darkChrome,
        10,
      );
      trackGeo(rail.geometry);
      chassisGroup.add(rail);
    }

    // Crossmembers & central transmission tunnel skid
    for (const cz of [1.45, 0.85, 0.25, -0.45, -1.10, -1.42]) {
      const halfSpan = cz > 0.35 ? 0.21 : 0.45;
      const cross = createStrutMesh(
        new THREE.Vector3(-halfSpan, yFloor - 0.002, cz),
        new THREE.Vector3(halfSpan, yFloor - 0.002, cz),
        0.018,
        0.018,
        materials.darkChrome,
        10,
      );
      trackGeo(cross.geometry);
      chassisGroup.add(cross);
    }

    const sumpGeo = new THREE.BoxGeometry(0.28, 0.05, 0.72);
    const sump = makeMesh(sumpGeo, materials.machinedAluminum);
    sump.position.set(0, yFloor + 0.005, 1.05);
    chassisGroup.add(sump);

    const diffGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.26, 16);
    diffGeo.rotateZ(Math.PI / 2);
    const diff = makeMesh(diffGeo, materials.darkChrome);
    diff.position.set(0, yFloor + 0.06, -1.42);
    chassisGroup.add(diff);

    // Sculpted side skirts, diagonal front gills & side exhaust outlets (both sides)
    for (const side of [-1, 1]) {
      // Lower carbon rocker blade extending slightly outward
      const skirtGeo = createBeveledPolygon(
        [
          [0.34, 0.0],
          [-0.86, 0.0],
          [-0.84, 0.095],
          [0.24, 0.085],
        ],
        0.055,
        { bevelSize: 0.006, bevelThickness: 0.006 },
      );
      skirtGeo.rotateY(-Math.PI / 2);
      const skirt = makeMesh(skirtGeo, materials.carbonFiber);
      skirt.position.set(side * 0.72, yFloor + 0.005, 0);
      chassisGroup.add(skirt);

      // 4 diagonal front gill slats on the rocker ahead of the door
      for (let g = 0; g < 4; g++) {
        const gillGeo = new THREE.BoxGeometry(0.025, 0.048, 0.014);
        const gill = makeMesh(gillGeo, materials.machinedAluminum);
        gill.position.set(side * 0.742, yFloor + 0.042, 0.20 - g * 0.042);
        gill.rotation.x = 0.42;
        chassisGroup.add(gill);
      }

      // Trapezoidal side exhaust outlet just ahead of the rear wheel
      const exBezelGeo = createBeveledPolygon(
        [
          [-0.08, -0.032],
          [0.09, -0.032],
          [0.065, 0.038],
          [-0.055, 0.038],
        ],
        0.04,
        { bevelSize: 0.004, bevelThickness: 0.004 },
      );
      exBezelGeo.rotateY(side * (Math.PI / 2));
      const exBezel = makeMesh(exBezelGeo, materials.machinedAluminum);
      exBezel.position.set(side * 0.745, yFloor + 0.052, -0.74);
      chassisGroup.add(exBezel);

      const exCoreGeo = createBeveledPolygon(
        [
          [-0.062, -0.02],
          [0.07, -0.02],
          [0.048, 0.024],
          [-0.042, 0.024],
        ],
        0.05,
        { bevelSize: 0.001, bevelThickness: 0.001 },
      );
      exCoreGeo.rotateY(side * (Math.PI / 2));
      const exCore = makeMesh(exCoreGeo, materials.panelSeam);
      exCore.position.set(side * 0.748, yFloor + 0.052, -0.74);
      chassisGroup.add(exCore);
    }

    tagPart(
      chassisGroup,
      'Carbon Undertray & Side Exhausts',
      'Flat aerodynamic carbon-fiber floor, tubular chassis rails, diagonal rocker gills, and trapezoidal side exhausts.',
    );
  }

  // =========================================================================
  // 2. FRONT NOSE, TOMBSTONE HEX GRILLE, CHIN SPLITTER & LED HEADLIGHTS
  // =========================================================================
  {
    const gz = VEHICLE_SPECS.grilleZ; // 1.76

    // Outer tombstone brushed-silver grille shell (extruded hollow bezel)
    const outerPts: [number, number][] = [
      [-0.14, 0.79],
      [0.14, 0.79],
      [0.245, 0.71],
      [0.23, 0.34],
      [0.15, 0.21],
      [0.0, 0.175],
      [-0.15, 0.21],
      [-0.23, 0.34],
      [-0.245, 0.71],
    ];
    const outerShape = new THREE.Shape();
    outerShape.moveTo(outerPts[0][0], outerPts[0][1]);
    outerPts.slice(1).forEach(([x, y]) => outerShape.lineTo(x, y));
    outerShape.closePath();

    const innerHole = new THREE.Path();
    const innerPts: [number, number][] = [
      [-0.115, 0.75],
      [-0.20, 0.685],
      [-0.19, 0.36],
      [-0.125, 0.245],
      [0.0, 0.215],
      [0.125, 0.245],
      [0.19, 0.36],
      [0.20, 0.685],
      [0.115, 0.75],
    ];
    innerHole.moveTo(innerPts[0][0], innerPts[0][1]);
    innerPts.slice(1).forEach(([x, y]) => innerHole.lineTo(x, y));
    innerHole.closePath();
    outerShape.holes.push(innerHole);

    const bezelGeo = new THREE.ExtrudeGeometry(outerShape, {
      depth: 0.11,
      bevelEnabled: true,
      bevelSize: 0.008,
      bevelThickness: 0.008,
      bevelSegments: 2,
    });
    bezelGeo.translate(0, 0, -0.055);
    bezelGeo.computeVertexNormals();

    const bezelMesh = makeMesh(bezelGeo, materials.bodyPaint);
    bezelMesh.position.set(0, 0, gz - 0.02);
    bezelMesh.rotation.x = -0.075; // Subtle aggressive hot-rod rake
    frontNoseGroup.add(bezelMesh);

    // Dark recessed radiator core backing inside grille
    const radGeo = createBeveledPolygon(innerPts, 0.025, {
      bevelSize: 0,
      bevelThickness: 0,
    });
    const radMesh = makeMesh(radGeo, materials.matteTrim);
    radMesh.position.set(0, 0, gz - 0.055);
    radMesh.rotation.x = -0.075;
    frontNoseGroup.add(radMesh);

    // 3D Bold Hexagonal Carbon Grille Mesh inside the tombstone frame
    const hexGroup = new THREE.Group();
    hexGroup.position.set(0, 0, gz + 0.015);
    hexGroup.rotation.x = -0.075;

    const hexRadius = 0.068;
    const hexInner = 0.051;
    const hexCellGeo = createHexCellGeometry(hexRadius, hexInner, 0.045, Math.PI / 6);
    trackGeo(hexCellGeo);

    const hexCoords: [number, number][] = [
      // Center column (4 hexes)
      [0, 0.68],
      [0, 0.56],
      [0, 0.44],
      [0, 0.32],
      // Left & right staggered columns (3 hexes each)
      [-0.106, 0.62],
      [-0.106, 0.50],
      [-0.106, 0.38],
      [0.106, 0.62],
      [0.106, 0.50],
      [0.106, 0.38],
    ];
    for (const [hx, hy] of hexCoords) {
      const hex = new THREE.Mesh(hexCellGeo, materials.carbonFiber);
      hex.position.set(hx, hy, 0);
      hex.castShadow = true;
      hex.receiveShadow = true;
      hexGroup.add(hex);
    }
    frontNoseGroup.add(hexGroup);

    // Angular W-shaped Front Carbon Chin Splitter & Vertical Strakes
    const chinGeo = createBeveledPolygon(
      [
        [-0.36, 0.14],
        [-0.24, 0.19],
        [-0.12, 0.11],
        [0.0, 0.17],
        [0.12, 0.11],
        [0.24, 0.19],
        [0.36, 0.14],
        [0.34, 0.095],
        [0.12, 0.085],
        [0.0, 0.125],
        [-0.12, 0.085],
        [-0.34, 0.095],
      ],
      0.16,
      { bevelSize: 0.005, bevelThickness: 0.005 },
    );
    const chinMesh = makeMesh(chinGeo, materials.carbonFiber);
    chinMesh.position.set(0, 0, gz - 0.03);
    frontNoseGroup.add(chinMesh);

    // Vertical twin chin fins & lateral winglet trays
    for (const side of [-1, 1]) {
      const finGeo = new THREE.BoxGeometry(0.018, 0.14, 0.18);
      const fin = makeMesh(finGeo, materials.carbonFiber);
      fin.position.set(side * 0.12, 0.155, gz - 0.02);
      fin.rotation.z = side * -0.18;
      frontNoseGroup.add(fin);

      // Vertical multi-element LED Headlights flanking lower grille cheeks
      const hlHousingGeo = createBeveledPolygon(
        [
          [0, 0],
          [0.085, 0.025],
          [0.095, 0.21],
          [0.01, 0.22],
        ],
        0.09,
        { bevelSize: 0.005, bevelThickness: 0.005 },
      );
      const hlHousing = makeMesh(hlHousingGeo, materials.carbonFiber);
      hlHousing.position.set(side * 0.21, 0.25, gz - 0.11);
      if (side === -1) hlHousing.scale.x = -1;
      frontNoseGroup.add(hlHousing);

      // Silver L-bracket accent on headlight outer cheek
      const bracketGeo = new THREE.BoxGeometry(0.016, 0.17, 0.085);
      const bracket = makeMesh(bracketGeo, materials.machinedAluminum);
      bracket.position.set(side * 0.295, 0.365, gz - 0.10);
      bracket.rotation.z = side * 0.06;
      frontNoseGroup.add(bracket);

      // 3 stacked crisp LED lenses inside each vertical headlight
      for (let i = 0; i < 3; i++) {
        const lensGeo = new THREE.BoxGeometry(0.042, 0.042, 0.024);
        const lens = makeMesh(lensGeo, materials.headlightLed, false, false);
        lens.position.set(side * 0.252, 0.295 + i * 0.056, gz - 0.055 - i * 0.006);
        lens.rotation.y = side * 0.18;
        frontNoseGroup.add(lens);
      }
    }

    tagPart(
      frontNoseGroup,
      'Tombstone Hex Grille & LED Headlights',
      'Forward-raked brushed silver grille shell with 3D carbon honeycomb mesh, W-splitter, and vertical multi-element LED headlights.',
    );
  }

  // =========================================================================
  // 3. LONG HOOD, CARBON SHOULDER VENTS & TRI-HEX AMBER ENGINE BAY SIDE PANELS
  // =========================================================================
  {
    // Main satin-silver hood top & faceted carbon side-shoulders lofted from grille to cowl
    const hoodTopSections: LoftPoint[][] = [
      // Front edge right behind grille
      [
        { x: -0.23, y: 0.72, z: 1.71 },
        { x: -0.14, y: 0.785, z: 1.72 },
        { x: 0.0, y: 0.80, z: 1.73 },
        { x: 0.14, y: 0.785, z: 1.72 },
        { x: 0.23, y: 0.72, z: 1.71 },
      ],
      // Mid-front hood
      [
        { x: -0.27, y: 0.74, z: 1.25 },
        { x: -0.17, y: 0.805, z: 1.25 },
        { x: 0.0, y: 0.822, z: 1.25 },
        { x: 0.17, y: 0.805, z: 1.25 },
        { x: 0.27, y: 0.74, z: 1.25 },
      ],
      // Cowl rear edge
      [
        { x: -0.34, y: 0.77, z: 0.35 },
        { x: -0.22, y: 0.84, z: 0.35 },
        { x: 0.0, y: 0.858, z: 0.35 },
        { x: 0.22, y: 0.84, z: 0.35 },
        { x: 0.34, y: 0.77, z: 0.35 },
      ],
    ];
    // Reverse each cross-section (+X -> -X) so open surface normals face +Y (upward)
    hoodTopSections.forEach((ring) => ring.reverse());
    const hoodTopGeo = createLoftedGeometry(hoodTopSections, { closedLoop: false });
    hoodGroup.add(makeMesh(hoodTopGeo, materials.bodyPaint));

    // Inner dark engine bay core block so there are zero hollow gaps between vents
    const engineCoreSections: LoftPoint[][] = [
      [
        { x: -0.21, y: 0.18, z: 1.66 },
        { x: 0.21, y: 0.18, z: 1.66 },
        { x: 0.23, y: 0.72, z: 1.66 },
        { x: -0.23, y: 0.72, z: 1.66 },
      ],
      [
        { x: -0.36, y: 0.15, z: 0.34 },
        { x: 0.36, y: 0.15, z: 0.34 },
        { x: 0.34, y: 0.77, z: 0.34 },
        { x: -0.34, y: 0.77, z: 0.34 },
      ],
    ];
    const engineCoreGeo = createLoftedGeometry(engineCoreSections, { closedLoop: true });
    hoodGroup.add(makeMesh(engineCoreGeo, materials.matteTrim));

    // Flanking dark carbon shoulder bevels & faceted engine bay side cowls (Left & Right)
    for (const side of [-1, 1]) {
      // Carbon hood shoulder slope running front to cowl
      const shoulderSections: LoftPoint[][] = [
        [
          { x: side * 0.228, y: 0.722, z: 1.70 },
          { x: side * 0.285, y: 0.635, z: 1.66 },
          { x: side * 0.275, y: 0.615, z: 1.66 },
          { x: side * 0.22, y: 0.70, z: 1.70 },
        ],
        [
          { x: side * 0.27, y: 0.742, z: 1.22 },
          { x: side * 0.36, y: 0.65, z: 1.22 },
          { x: side * 0.35, y: 0.63, z: 1.22 },
          { x: side * 0.26, y: 0.72, z: 1.22 },
        ],
        [
          { x: side * 0.34, y: 0.772, z: 0.35 },
          { x: side * 0.44, y: 0.68, z: 0.35 },
          { x: side * 0.43, y: 0.655, z: 0.35 },
          { x: side * 0.33, y: 0.75, z: 0.35 },
        ],
      ];
      if (side === 1) {
        shoulderSections.forEach((ring) => ring.reverse());
      }
      const shoulderGeo = createLoftedGeometry(shoulderSections, { closedLoop: true });
      hoodGroup.add(makeMesh(shoulderGeo, materials.carbonFiber));

      // Carbon-fiber outer perimeter frame for the engine bay side panel (matches middle reference!)
      const sideFrameGeo = createBeveledPolygon(
        [
          [1.24, 0.23],
          [0.42, 0.16],
          [0.36, 0.66],
          [0.74, 0.71],
          [1.26, 0.63],
          [1.36, 0.43],
        ],
        0.045,
        { bevelSize: 0.008, bevelThickness: 0.008 },
      );
      sideFrameGeo.rotateY(-Math.PI / 2);
      const sideFrame = makeMesh(sideFrameGeo, materials.carbonFiber);
      sideFrame.position.set(side * 0.39, 0, 0);
      sideFrame.rotation.y = -side * 0.065; // Slight flare widening toward cowl
      hoodGroup.add(sideFrame);

      // Recessed satin-silver engine bay side plate inside the carbon frame
      const sidePlateGeo = createBeveledPolygon(
        [
          [1.19, 0.28],
          [0.64, 0.23],
          [0.60, 0.61],
          [1.19, 0.56],
          [1.28, 0.42],
        ],
        0.032,
        { bevelSize: 0.005, bevelThickness: 0.005 },
      );
      sidePlateGeo.rotateY(-Math.PI / 2);
      const sidePlate = makeMesh(sidePlateGeo, materials.doorSilver);
      sidePlate.position.set(side * 0.405, 0, 0);
      sidePlate.rotation.y = -side * 0.065;
      hoodGroup.add(sidePlate);

      // Iconic Tri-Hex Amber-Orange Engine Bay Vents (2 stacked left + 1 right nestled between)
      const hexVentPositions: [number, number][] = [
        [1.06, 0.475],
        [1.06, 0.365],
        [0.955, 0.42],
      ];
      const ventOuterGeo = createHexCellGeometry(0.052, 0.037, 0.025, 0);
      ventOuterGeo.rotateY(-Math.PI / 2);
      trackGeo(ventOuterGeo);

      const ventBackGeo = new THREE.CylinderGeometry(0.038, 0.038, 0.014, 6);
      ventBackGeo.rotateZ(Math.PI / 2);
      trackGeo(ventBackGeo);

      for (const [vz, vy] of hexVentPositions) {
        const ventRing = new THREE.Mesh(ventOuterGeo, materials.amberHexGlow);
        // Compute flare X at vz (widens as vz goes toward cowl)
        const flareX = side * (0.415 - vz * 0.065);
        ventRing.position.set(flareX, vy, vz);
        ventRing.rotation.y = -side * 0.065;
        hoodGroup.add(ventRing);

        const ventCore = new THREE.Mesh(ventBackGeo, materials.panelSeam);
        ventCore.position.set(flareX - side * 0.008, vy, vz);
        ventCore.rotation.y = -side * 0.065;
        hoodGroup.add(ventCore);
      }
    }

    tagPart(
      hoodGroup,
      'Faceted Hood & Tri-Hex Engine Bay',
      'Tapered satin-silver hood with carbon shoulder vents and recessed side cowls housing three amber-orange hexagonal vents.',
    );
  }

  // =========================================================================
  // 4. CHOPPED CABIN, SPLIT WINDSHIELD, ROOF, SUNROOF, LOUVERS & SPOILER FINS
  // =========================================================================
  {
    // Stepped Front Cowl / Firewall Cheeks transitioning from narrow hood (0.43) to wide cab (0.74)
    for (const side of [-1, 1]) {
      const cheekSections: LoftPoint[][] = [
        [
          { x: side * 0.36, y: 0.14, z: 0.40 },
          { x: side * 0.44, y: 0.16, z: 0.40 },
          { x: side * 0.44, y: 0.68, z: 0.40 },
          { x: side * 0.34, y: 0.77, z: 0.40 },
        ],
        [
          { x: side * 0.42, y: 0.15, z: 0.28 },
          { x: side * 0.73, y: 0.17, z: 0.25 },
          { x: side * 0.66, y: 0.88, z: 0.27 },
          { x: side * 0.36, y: 0.85, z: 0.32 },
        ],
      ];
      if (side === -1) cheekSections.forEach((r) => r.reverse());
      const cheekGeo = createLoftedGeometry(cheekSections, { closedLoop: true });
      cabinGroup.add(makeMesh(cheekGeo, materials.bodyPaint));

      // Flush carbon-fiber cowl cheek & A-pillar armor strip
      const cowlTrimSections: LoftPoint[][] = [
        [
          { x: side * 0.42, y: 0.16, z: 0.40 },
          { x: side * 0.455, y: 0.165, z: 0.395 },
          { x: side * 0.455, y: 0.685, z: 0.395 },
          { x: side * 0.42, y: 0.69, z: 0.40 },
        ],
        [
          { x: side * 0.68, y: 0.17, z: 0.25 },
          { x: side * 0.742, y: 0.175, z: 0.25 },
          { x: side * 0.675, y: 0.885, z: 0.265 },
          { x: side * 0.625, y: 0.88, z: 0.265 },
        ],
      ];
      if (side === -1) cowlTrimSections.forEach((r) => r.reverse());
      const cowlTrimGeo = createLoftedGeometry(cowlTrimSections, { closedLoop: true });
      cabinGroup.add(makeMesh(cowlTrimGeo, materials.carbonFiber));
    }

    // Flat Cowl Dash Shelf bridging hood to windshield base
    const cowlShelfGeo = new THREE.BoxGeometry(1.18, 0.05, 0.18);
    const cowlShelf = makeMesh(cowlShelfGeo, materials.bodyPaint);
    cowlShelf.position.set(0, 0.845, 0.28);
    cabinGroup.add(cowlShelf);

    // Chopped Upright Split Windshield Frame & Glass
    const wsGroup = new THREE.Group();
    wsGroup.position.set(0, 0.86, 0.31);
    wsGroup.rotation.x = -0.20; // Subtle aggressive hot-rod rake backward

    // Outer windshield frame
    const wsFrameShape = new THREE.Shape();
    wsFrameShape.moveTo(-0.59, 0);
    wsFrameShape.lineTo(0.59, 0);
    wsFrameShape.lineTo(0.56, 0.26);
    wsFrameShape.lineTo(-0.56, 0.26);
    wsFrameShape.closePath();

    const wsLeftHole = new THREE.Path();
    wsLeftHole.moveTo(-0.53, 0.03);
    wsLeftHole.lineTo(-0.018, 0.03);
    wsLeftHole.lineTo(-0.018, 0.225);
    wsLeftHole.lineTo(-0.505, 0.225);
    wsLeftHole.closePath();

    const wsRightHole = new THREE.Path();
    wsRightHole.moveTo(0.018, 0.03);
    wsRightHole.lineTo(0.53, 0.03);
    wsRightHole.lineTo(0.505, 0.225);
    wsRightHole.lineTo(0.018, 0.225);
    wsRightHole.closePath();

    wsFrameShape.holes.push(wsLeftHole, wsRightHole);

    const wsFrameGeo = new THREE.ExtrudeGeometry(wsFrameShape, {
      depth: 0.045,
      bevelEnabled: true,
      bevelSize: 0.005,
      bevelThickness: 0.005,
      bevelSegments: 2,
    });
    wsFrameGeo.translate(0, 0, -0.0225);
    wsFrameGeo.computeVertexNormals();
    wsGroup.add(makeMesh(wsFrameGeo, materials.carbonFiber));

    // Metallic center split-windshield divider bar (matches top reference!)
    const splitBarGeo = new THREE.BoxGeometry(0.024, 0.22, 0.052);
    const splitBar = makeMesh(splitBarGeo, materials.machinedAluminum);
    splitBar.position.set(0, 0.128, 0.003);
    wsGroup.add(splitBar);

    // Windshield smoked glass panes
    const wsGlassGeo = new THREE.BoxGeometry(1.06, 0.20, 0.012);
    const wsGlass = makeMesh(wsGlassGeo, materials.glass, false, false);
    wsGlass.position.set(0, 0.128, -0.004);
    wsGlass.renderOrder = 4;
    wsGroup.add(wsGlass);

    cabinGroup.add(wsGroup);

    // Low-Slung Satin Silver Roof Shell + Sunroof Cutout
    const roofSections: LoftPoint[][] = [
      // Front header above windshield
      [
        { x: -0.57, y: 1.095, z: 0.26 },
        { x: -0.34, y: 1.132, z: 0.26 },
        { x: 0.0, y: 1.142, z: 0.26 },
        { x: 0.34, y: 1.132, z: 0.26 },
        { x: 0.57, y: 1.095, z: 0.26 },
      ],
      // Mid roof peak
      [
        { x: -0.60, y: 1.095, z: -0.55 },
        { x: -0.36, y: 1.136, z: -0.55 },
        { x: 0.0, y: 1.145, z: -0.55 },
        { x: 0.36, y: 1.136, z: -0.55 },
        { x: 0.60, y: 1.095, z: -0.55 },
      ],
      // Rear greenhouse roof before spoiler
      [
        { x: -0.56, y: 1.075, z: -1.48 },
        { x: -0.34, y: 1.118, z: -1.48 },
        { x: 0.0, y: 1.126, z: -1.48 },
        { x: 0.34, y: 1.118, z: -1.48 },
        { x: 0.56, y: 1.075, z: -1.48 },
      ],
      // Rear roof trailing lip
      [
        { x: -0.52, y: 1.06, z: -1.76 },
        { x: -0.32, y: 1.095, z: -1.76 },
        { x: 0.0, y: 1.102, z: -1.76 },
        { x: 0.32, y: 1.095, z: -1.76 },
        { x: 0.52, y: 1.06, z: -1.76 },
      ],
    ];
    // Reverse each cross-section (+X -> -X) so roof outer surface normals point +Y (upward)
    roofSections.forEach((ring) => ring.reverse());
    const roofGeo = createLoftedGeometry(roofSections, { closedLoop: false });
    cabinGroup.add(makeMesh(roofGeo, materials.bodyPaint));

    // Roof underside headliner so looking up/inside looks solid
    const headlinerGeo = new THREE.BoxGeometry(1.08, 0.025, 1.92);
    const headliner = makeMesh(headlinerGeo, materials.interiorDark);
    headliner.position.set(0, 1.078, -0.74);
    cabinGroup.add(headliner);

    // Tinted Sunroof Glass Insert in forward roof (visible in top 3/4 view)
    const sunroofGeo = new THREE.BoxGeometry(0.68, 0.016, 0.56);
    const sunroof = makeMesh(sunroofGeo, materials.glass, false, false);
    sunroof.position.set(0, 1.138, -0.14);
    cabinGroup.add(sunroof);

    const sunroofFrameGeo = new THREE.BoxGeometry(0.72, 0.012, 0.60);
    const sunroofFrame = makeMesh(sunroofFrameGeo, materials.panelSeam);
    sunroofFrame.position.set(0, 1.133, -0.14);
    cabinGroup.add(sunroofFrame);

    // Rear Roof Spoiler Lip & 4 Vertical Carbon Aero Fins (matches bottom rear view!)
    const spoilerLipGeo = new THREE.BoxGeometry(1.08, 0.018, 0.14);
    const spoilerLip = makeMesh(spoilerLipGeo, materials.carbonFiber);
    spoilerLip.position.set(0, 1.095, -1.72);
    spoilerLip.rotation.x = 0.08;
    cabinGroup.add(spoilerLip);

    for (const fx of [-0.42, -0.16, 0.16, 0.42]) {
      const finGeo = createBeveledPolygon(
        [
          [-1.50, 0.94],
          [-1.78, 0.94],
          [-1.77, 1.10],
          [-1.52, 1.11],
        ],
        0.018,
        { bevelSize: 0.002, bevelThickness: 0.002 },
      );
      finGeo.rotateY(-Math.PI / 2);
      const fin = makeMesh(finGeo, materials.carbonFiber);
      fin.position.set(fx, 0, 0);
      cabinGroup.add(fin);
    }

    // Side Windows, Carbon Louvered B/C-Pillars & Rear Quarter / Tailgate Glass
    for (const side of [-1, 1]) {
      // Chopped side window glass (door window)
      const sideGlassGeo = createBeveledPolygon(
        [
          [0.22, 0.91],
          [-0.60, 0.91],
          [-0.60, 1.075],
          [0.19, 1.075],
        ],
        0.012,
        { bevelSize: 0.001, bevelThickness: 0.001 },
      );
      sideGlassGeo.rotateY(-Math.PI / 2);
      const sideGlass = makeMesh(sideGlassGeo, materials.glass, false, false);
      sideGlass.position.set(side * 0.72, 0, 0);
      sideGlass.rotation.z = side * 0.12; // Slight tumblehome inward toward roof
      sideGlass.renderOrder = 3;
      cabinGroup.add(sideGlass);

      // Thin upper door window frame & B-pillar divider
      const pillarGeo = new THREE.BoxGeometry(0.025, 0.18, 0.032);
      const pillar = makeMesh(pillarGeo, materials.carbonFiber);
      pillar.position.set(side * 0.61, 0.99, -0.22);
      pillar.rotation.z = side * 0.12;
      cabinGroup.add(pillar);

      // Carbon-fiber louvered B/C-pillar panel behind side window (matches side & top views!)
      const louverBackGeo = createBeveledPolygon(
        [
          [-0.61, 0.905],
          [-1.02, 0.905],
          [-1.02, 1.08],
          [-0.61, 1.08],
        ],
        0.024,
        { bevelSize: 0.003, bevelThickness: 0.003 },
      );
      louverBackGeo.rotateY(-Math.PI / 2);
      const louverBack = makeMesh(louverBackGeo, materials.carbonFiber);
      louverBack.position.set(side * 0.725, 0, 0);
      louverBack.rotation.z = side * 0.12;
      cabinGroup.add(louverBack);

      // 4 crisp horizontal louver slats on the C-pillar
      for (let l = 0; l < 4; l++) {
        const slatGeo = new THREE.BoxGeometry(0.02, 0.012, 0.36);
        const slat = makeMesh(slatGeo, materials.machinedAluminum);
        slat.position.set(side * 0.622, 0.935 + l * 0.036, -0.815);
        cabinGroup.add(slat);
      }

      // Rear Quarter Window Glass wrapping back to the tail corner
      const qGlassGeo = createBeveledPolygon(
        [
          [-1.04, 0.91],
          [-1.66, 0.92],
          [-1.66, 1.065],
          [-1.04, 1.075],
        ],
        0.012,
        { bevelSize: 0.001, bevelThickness: 0.001 },
      );
      qGlassGeo.rotateY(-Math.PI / 2);
      const qGlass = makeMesh(qGlassGeo, materials.glass, false, false);
      qGlass.position.set(side * 0.70, 0, 0);
      qGlass.rotation.z = side * 0.12;
      qGlass.rotation.y = side * -0.05;
      qGlass.renderOrder = 3;
      cabinGroup.add(qGlass);

      // Rearmost C-pillar corner upright
      const cCornerGeo = new THREE.BoxGeometry(0.05, 0.17, 0.07);
      const cCorner = makeMesh(cCornerGeo, materials.bodyPaint);
      cCorner.position.set(side * 0.53, 0.99, -1.70);
      cCorner.rotation.z = side * 0.12;
      cabinGroup.add(cCorner);
    }

    // Recessed Rear Windshield Glass across the tail
    const rearGlassGeo = new THREE.BoxGeometry(1.02, 0.15, 0.014);
    const rearGlass = makeMesh(rearGlassGeo, materials.glass, false, false);
    rearGlass.position.set(0, 0.995, -1.66);
    rearGlass.rotation.x = 0.25;
    rearGlass.renderOrder = 4;
    cabinGroup.add(rearGlass);

    // Interior Cabin Details (visible through smoked windows)
    const dashGeo = new THREE.BoxGeometry(1.22, 0.26, 0.34);
    const dash = makeMesh(dashGeo, materials.interiorDark);
    dash.position.set(0, 0.72, 0.12);
    cabinGroup.add(dash);

    const wheelRimGeo = new THREE.TorusGeometry(0.14, 0.018, 10, 24);
    const steeringWheel = makeMesh(wheelRimGeo, materials.carbonFiber);
    steeringWheel.position.set(0.32, 0.78, -0.08);
    steeringWheel.rotation.x = -0.35;
    cabinGroup.add(steeringWheel);

    for (const sx of [-0.30, 0.30]) {
      const seatBackGeo = new THREE.BoxGeometry(0.38, 0.56, 0.12);
      const seatBack = makeMesh(seatBackGeo, materials.interiorDark);
      seatBack.position.set(sx, 0.64, -0.68);
      seatBack.rotation.x = -0.22;
      cabinGroup.add(seatBack);

      const headrestGeo = new THREE.BoxGeometry(0.20, 0.18, 0.09);
      const headrest = makeMesh(headrestGeo, materials.carbonFiber);
      headrest.position.set(sx, 0.94, -0.75);
      cabinGroup.add(headrest);
    }

    tagPart(
      cabinGroup,
      'Chopped Roof, Split Windshield & Greenhouse',
      'Low chopped split windshield with billet center pillar, tinted sunroof, louvered C-pillars, and 4-fin rear roof spoiler.',
    );
  }

  // =========================================================================
  // 5. DOORS, CARBON ARMOR BOLSTERS, INTAKE LOUVERS & SIDE MIRRORS
  // =========================================================================
  {
    for (const side of [-1, 1]) {
      // Carbon-fiber door armor frame / surround (matches bold black hexagon border in side view!)
      const doorFrameGeo = createBeveledPolygon(
        [
          [0.24, 0.17],
          [-0.84, 0.19],
          [-0.96, 0.42],
          [-0.90, 0.88],
          [0.20, 0.89],
          [0.28, 0.52],
        ],
        0.10,
        { bevelSize: 0.012, bevelThickness: 0.012 },
      );
      doorFrameGeo.rotateY(-Math.PI / 2);
      const doorFrame = makeMesh(doorFrameGeo, materials.carbonFiber);
      doorFrame.position.set(side * 0.67, 0, 0);
      doorsGroup.add(doorFrame);

      // Sculpted light satin-silver inner trapezoidal door panel (prominent bright silver shape in middle panel!)
      const doorSkinGeo = createBeveledPolygon(
        [
          [-0.08, 0.25],
          [-0.78, 0.26],
          [-0.88, 0.45],
          [-0.82, 0.78],
          [-0.06, 0.73],
        ],
        0.045,
        { bevelSize: 0.008, bevelThickness: 0.008 },
      );
      doorSkinGeo.rotateY(-Math.PI / 2);
      const doorSkin = makeMesh(doorSkinGeo, materials.doorSilver);
      doorSkin.position.set(side * 0.722, 0, 0);
      doorsGroup.add(doorSkin);

      // Crisp panel separation seam around door
      const seamGeo = new THREE.BoxGeometry(0.012, 0.68, 0.012);
      const seamFront = makeMesh(seamGeo, materials.panelSeam);
      seamFront.position.set(side * 0.73, 0.54, 0.21);
      doorsGroup.add(seamFront);

      // Vertical Door Front Intake Scoop + Horizontal Louvers (right behind A-pillar!)
      const scoopRecessGeo = createBeveledPolygon(
        [
          [0.08, 0.30],
          [-0.03, 0.30],
          [-0.03, 0.74],
          [0.10, 0.78],
        ],
        0.04,
        { bevelSize: 0.004, bevelThickness: 0.004 },
      );
      scoopRecessGeo.rotateY(-Math.PI / 2);
      const scoopRecess = makeMesh(scoopRecessGeo, materials.panelSeam);
      scoopRecess.position.set(side * 0.718, 0, 0);
      doorsGroup.add(scoopRecess);

      for (let s = 0; s < 6; s++) {
        const louverGeo = new THREE.BoxGeometry(0.032, 0.014, 0.09);
        const louver = makeMesh(louverGeo, materials.machinedAluminum);
        louver.position.set(side * 0.726, 0.36 + s * 0.062, 0.03);
        louver.rotation.x = 0.22;
        doorsGroup.add(louver);
      }

      // Upper door beltline silver sill & flush door handle pocket
      const beltSillGeo = new THREE.BoxGeometry(0.075, 0.065, 0.96);
      const beltSill = makeMesh(beltSillGeo, materials.bodyPaint);
      beltSill.position.set(side * 0.685, 0.865, -0.32);
      doorsGroup.add(beltSill);

      const handleGeo = new THREE.BoxGeometry(0.02, 0.028, 0.13);
      const handle = makeMesh(handleGeo, materials.panelSeam);
      handle.position.set(side * 0.735, 0.795, -0.58);
      doorsGroup.add(handle);

      // Cantilevered Angular Side Mirrors (mounted at front upper door corner)
      const stalkGeo = new THREE.BoxGeometry(0.20, 0.022, 0.036);
      const stalk = makeMesh(stalkGeo, materials.machinedAluminum);
      stalk.position.set(side * 0.80, 0.895, 0.16);
      stalk.rotation.y = side * -0.18;
      stalk.rotation.z = side * 0.08;
      doorsGroup.add(stalk);

      const mirrorHousingGeo = createBeveledPolygon(
        [
          [0, 0],
          [0.14, 0.015],
          [0.12, 0.055],
          [0.01, 0.048],
        ],
        0.065,
        { bevelSize: 0.004, bevelThickness: 0.004 },
      );
      const mirrorHousing = makeMesh(mirrorHousingGeo, materials.carbonFiber);
      mirrorHousing.position.set(side * 0.83, 0.89, 0.18);
      if (side === -1) {
        mirrorHousing.scale.x = -1;
      }
      mirrorHousing.rotation.y = side * -0.22;
      doorsGroup.add(mirrorHousing);
    }

    tagPart(
      doorsGroup,
      'Sculpted Doors, Intake Louvers & Mirrors',
      'Light satin-silver door skins armored in carbon-fiber bolsters with front louvered intakes and cantilevered side mirrors.',
    );
  }

  // =========================================================================
  // 6. REAR QUARTER HAUNCHES, FACETED FASCIA, TAILLIGHTS & 5-FIN DIFFUSER
  // =========================================================================
  {
    // Inner rear cabin structural shell connecting around the rear wheels
    const rearCoreSections: LoftPoint[][] = [
      [
        { x: -0.52, y: 0.16, z: -0.92 },
        { x: 0.52, y: 0.16, z: -0.92 },
        { x: 0.58, y: 0.92, z: -0.92 },
        { x: -0.58, y: 0.92, z: -0.92 },
      ],
      [
        { x: -0.52, y: 0.18, z: -1.82 },
        { x: 0.52, y: 0.18, z: -1.82 },
        { x: 0.54, y: 0.91, z: -1.82 },
        { x: -0.54, y: 0.91, z: -1.82 },
      ],
    ];
    const rearCoreGeo = createLoftedGeometry(rearCoreSections, { closedLoop: true });
    rearGroup.add(makeMesh(rearCoreGeo, materials.matteTrim));

    // Carbon-fiber stepped rear quarter fender shoulders curving over the massive rear tires
    for (const side of [-1, 1]) {
      const haunchSections: LoftPoint[][] = [
        // Front shoulder behind door
        [
          { x: side * 0.58, y: 0.72, z: -0.84 },
          { x: side * 0.78, y: 0.68, z: -0.84 },
          { x: side * 0.72, y: 0.92, z: -0.86 },
          { x: side * 0.58, y: 0.94, z: -0.86 },
        ],
        // Arch peak over rear axle (z = -1.42)
        [
          { x: side * 0.56, y: 0.94, z: -1.42 },
          { x: side * 0.76, y: 0.93, z: -1.42 },
          { x: side * 0.68, y: 1.00, z: -1.42 },
          { x: side * 0.56, y: 1.00, z: -1.42 },
        ],
        // Trailing rear quarter dropping down behind rear wheel
        [
          { x: side * 0.54, y: 0.84, z: -1.78 },
          { x: side * 0.72, y: 0.80, z: -1.76 },
          { x: side * 0.63, y: 0.93, z: -1.76 },
          { x: side * 0.54, y: 0.94, z: -1.76 },
        ],
      ];
      if (side === -1) haunchSections.forEach((r) => r.reverse());
      const haunchGeo = createLoftedGeometry(haunchSections, { closedLoop: true });
      rearGroup.add(makeMesh(haunchGeo, materials.carbonFiber));

      // Rear-most angled silver flank behind the rear tire (seen in bottom 3/4 view)
      const rearFlankSections: LoftPoint[][] = [
        [
          { x: side * 0.54, y: 0.20, z: -1.78 },
          { x: side * 0.67, y: 0.22, z: -1.76 },
          { x: side * 0.64, y: 0.88, z: -1.76 },
          { x: side * 0.54, y: 0.91, z: -1.76 },
        ],
        [
          { x: side * 0.50, y: 0.24, z: -1.90 },
          { x: side * 0.57, y: 0.27, z: -1.87 },
          { x: side * 0.56, y: 0.90, z: -1.84 },
          { x: side * 0.48, y: 0.92, z: -1.85 },
        ],
      ];
      if (side === -1) rearFlankSections.forEach((r) => r.reverse());
      const rearFlankGeo = createLoftedGeometry(rearFlankSections, { closedLoop: true });
      rearGroup.add(makeMesh(rearFlankGeo, materials.bodyPaint));
    }

    // Tall Faceted Satin-Silver Rear Fascia with Upper & Lower V-Creases (matches bottom view!)
    const fasciaSections: LoftPoint[][] = [
      // Base attachment plane
      [
        { x: -0.52, y: 0.22, z: -1.82 },
        { x: -0.24, y: 0.19, z: -1.82 },
        { x: 0.0, y: 0.15, z: -1.82 },
        { x: 0.24, y: 0.19, z: -1.82 },
        { x: 0.52, y: 0.22, z: -1.82 },
        { x: 0.53, y: 0.90, z: -1.80 },
        { x: 0.25, y: 0.91, z: -1.80 },
        { x: 0.0, y: 0.915, z: -1.80 },
        { x: -0.25, y: 0.91, z: -1.80 },
        { x: -0.53, y: 0.90, z: -1.80 },
      ],
      // Sculpted proud V-creased outer tail plane
      [
        { x: -0.49, y: 0.25, z: -1.87 },
        { x: -0.21, y: 0.20, z: -1.91 },
        { x: 0.0, y: 0.16, z: -1.95 }, // Lower V-tip
        { x: 0.21, y: 0.20, z: -1.91 },
        { x: 0.49, y: 0.25, z: -1.87 },
        { x: 0.50, y: 0.90, z: -1.84 },
        { x: 0.23, y: 0.895, z: -1.87 },
        { x: 0.0, y: 0.885, z: -1.90 }, // Upper V-ridge
        { x: -0.23, y: 0.895, z: -1.87 },
        { x: -0.50, y: 0.90, z: -1.84 },
      ],
    ];
    const fasciaGeo = createLoftedGeometry(fasciaSections, { closedLoop: true });
    rearGroup.add(makeMesh(fasciaGeo, materials.bodyPaint));

    // Central Recessed Hexagonal/Shield Rear Grille Vent (z = -1.91)
    const rearVentFrameGeo = createBeveledPolygon(
      [
        [-0.24, 0.78],
        [0.0, 0.73],
        [0.24, 0.78],
        [0.21, 0.52],
        [0.0, 0.44],
        [-0.21, 0.52],
      ],
      0.045,
      { bevelSize: 0.008, bevelThickness: 0.008 },
    );
    const rearVentFrame = makeMesh(rearVentFrameGeo, materials.carbonFiber);
    rearVentFrame.position.set(0, 0, -1.905);
    rearGroup.add(rearVentFrame);

    const rearVentCoreGeo = createBeveledPolygon(
      [
        [-0.19, 0.74],
        [0.0, 0.70],
        [0.19, 0.74],
        [0.17, 0.54],
        [0.0, 0.48],
        [-0.17, 0.54],
      ],
      0.05,
      { bevelSize: 0.002, bevelThickness: 0.002 },
    );
    const rearVentCore = makeMesh(rearVentCoreGeo, materials.panelSeam);
    rearVentCore.position.set(0, 0, -1.915);
    rearGroup.add(rearVentCore);

    // 3D Carbon Hex Honeycomb inside rear vent
    const rearHexGeo = createHexCellGeometry(0.048, 0.036, 0.035, Math.PI / 6);
    trackGeo(rearHexGeo);
    const rearHexPositions: [number, number][] = [
      [0, 0.63],
      [0, 0.55],
      [-0.075, 0.66],
      [0.075, 0.66],
      [-0.075, 0.58],
      [0.075, 0.58],
      [-0.145, 0.63],
      [0.145, 0.63],
    ];
    for (const [rx, ry] of rearHexPositions) {
      const cell = new THREE.Mesh(rearHexGeo, materials.carbonFiber);
      cell.position.set(rx, ry, -1.925);
      rearGroup.add(cell);
    }

    // Iconic Full-Height Vertical Blade Red-Orange Taillights (hooking at bottom!)
    for (const side of [-1, 1]) {
      // Main vertical blade angling slightly inward as it descends
      const tailPoints = [
        new THREE.Vector3(side * 0.535, 0.905, -1.835),
        new THREE.Vector3(side * 0.505, 0.60, -1.865),
        new THREE.Vector3(side * 0.465, 0.275, -1.885),
        new THREE.Vector3(side * 0.365, 0.205, -1.905), // Lower hook!
      ];
      const tailCurve = new THREE.CatmullRomCurve3(tailPoints);
      const tailTubeGeo = new THREE.TubeGeometry(tailCurve, 20, 0.014, 8, false);
      const tailTube = makeMesh(tailTubeGeo, materials.taillightLed, false, false);
      rearGroup.add(tailTube);

      // Thin amber outer edge accent strip alongside the red LED blade
      const amberPoints = [
        new THREE.Vector3(side * 0.552, 0.905, -1.828),
        new THREE.Vector3(side * 0.522, 0.60, -1.856),
        new THREE.Vector3(side * 0.482, 0.275, -1.876),
      ];
      const amberCurve = new THREE.CatmullRomCurve3(amberPoints);
      const amberTubeGeo = new THREE.TubeGeometry(amberCurve, 14, 0.007, 6, false);
      const amberTube = makeMesh(amberTubeGeo, materials.amberHexGlow, false, false);
      rearGroup.add(amberTube);

      // Carbon housing channel around taillight blade
      const tailBezelGeo = new THREE.TubeGeometry(tailCurve, 18, 0.024, 6, false);
      const tailBezel = makeMesh(tailBezelGeo, materials.carbonFiber);
      tailBezel.position.z = 0.012;
      rearGroup.add(tailBezel);
    }

    // Aggressive Carbon Lower Rear Diffuser & 5 Sharp Vertical Strakes
    const diffuserTrayGeo = new THREE.BoxGeometry(1.06, 0.06, 0.26);
    const diffuserTray = makeMesh(diffuserTrayGeo, materials.carbonFiber);
    diffuserTray.position.set(0, 0.14, -1.80);
    diffuserTray.rotation.x = 0.28;
    rearGroup.add(diffuserTray);

    const finXPositions = [-0.36, -0.18, 0, 0.18, 0.36];
    for (const fx of finXPositions) {
      const dFinGeo = createBeveledPolygon(
        [
          [-1.68, 0.09],
          [-1.93, 0.125],
          [-1.90, 0.23],
          [-1.68, 0.21],
        ],
        0.016,
        { bevelSize: 0.002, bevelThickness: 0.002 },
      );
      dFinGeo.rotateY(-Math.PI / 2);
      const dFin = makeMesh(dFinGeo, materials.carbonFiber);
      dFin.position.set(fx, 0, 0);
      rearGroup.add(dFin);
    }

    tagPart(
      rearGroup,
      'Rear Fascia, Blade Taillights & Diffuser',
      'Stepped carbon rear haunches, V-creased silver tail, central hex vent, full-height LED blade taillights, and 5-fin diffuser.',
    );
  }

  root.add(chassisGroup, frontNoseGroup, hoodGroup, cabinGroup, doorsGroup, rearGroup);

  return {
    root,
    chassisGroup,
    frontNoseGroup,
    hoodGroup,
    cabinGroup,
    doorsGroup,
    rearGroup,
    geometries,
  };
}
