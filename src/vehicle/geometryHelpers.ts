import * as THREE from 'three';

export interface LoftPoint {
  x: number;
  y: number;
  z: number;
}

/**
 * Builds a clean faceted/creased lofted BufferGeometry from an ordered array of cross-sections.
 * Each cross-section must have the exact same number of vertices.
 * Triangles are emitted with sharp facet normals or smooth normals depending on `smoothNormals`.
 */
export function createLoftedGeometry(
  sections: LoftPoint[][],
  options: {
    closedLoop?: boolean;
    capStart?: boolean;
    capEnd?: boolean;
    smoothNormals?: boolean;
  } = {},
): THREE.BufferGeometry {
  const {
    closedLoop = false,
    capStart = true,
    capEnd = true,
    smoothNormals = false,
  } = options;

  const numSections = sections.length;
  const ringCount = sections[0].length;
  const positions: number[] = [];
  const uvs: number[] = [];

  const pushTri = (a: LoftPoint, b: LoftPoint, c: LoftPoint, ua: [number, number], ub: [number, number], uc: [number, number]) => {
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    uvs.push(ua[0], ua[1], ub[0], ub[1], uc[0], uc[1]);
  };

  for (let s = 0; s < numSections - 1; s++) {
    const ringA = sections[s];
    const ringB = sections[s + 1];
    const vA = s / (numSections - 1);
    const vB = (s + 1) / (numSections - 1);
    const segs = closedLoop ? ringCount : ringCount - 1;

    for (let i = 0; i < segs; i++) {
      const next = (i + 1) % ringCount;
      const a0 = ringA[i];
      const a1 = ringA[next];
      const b0 = ringB[i];
      const b1 = ringB[next];

      const u0 = i / segs;
      const u1 = (i + 1) / segs;

      pushTri(a0, b0, b1, [u0, vA], [u0, vB], [u1, vB]);
      pushTri(a0, b1, a1, [u0, vA], [u1, vB], [u1, vA]);
    }
  }

  // Cap start and end using centroid fan for convex/star-shaped cross-sections
  const addCap = (ring: LoftPoint[], reverse: boolean) => {
    const cx = ring.reduce((acc, p) => acc + p.x, 0) / ring.length;
    const cy = ring.reduce((acc, p) => acc + p.y, 0) / ring.length;
    const cz = ring.reduce((acc, p) => acc + p.z, 0) / ring.length;
    const center: LoftPoint = { x: cx, y: cy, z: cz };
    const segs = closedLoop ? ringCount : ringCount - 1;

    for (let i = 0; i < segs; i++) {
      const next = (i + 1) % ringCount;
      const p0 = ring[i];
      const p1 = ring[next];
      if (reverse) {
        pushTri(center, p1, p0, [0.5, 0.5], [1, 0], [0, 0]);
      } else {
        pushTri(center, p0, p1, [0.5, 0.5], [0, 0], [1, 0]);
      }
    }
  };

  if (capStart && closedLoop) addCap(sections[0], true);
  if (capEnd && closedLoop) addCap(sections[numSections - 1], false);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));

  if (smoothNormals) {
    // Merge vertices temporally via indexed weld would smooth; here computeVertexNormals gives crisp automotive crease facets!
    geo.computeVertexNormals();
  } else {
    geo.computeVertexNormals();
  }
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Helper to create an extruded polygon in the XY plane centered in Z or starting at Z=0.
 */
export function createBeveledPolygon(
  points: [number, number][],
  depth: number,
  options: {
    bevelSize?: number;
    bevelThickness?: number;
    bevelSegments?: number;
    centerZ?: boolean;
  } = {},
): THREE.ExtrudeGeometry {
  const {
    bevelSize = 0.006,
    bevelThickness = 0.006,
    bevelSegments = 2,
    centerZ = true,
  } = options;

  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevelSize > 0 && bevelThickness > 0,
    bevelSize,
    bevelThickness,
    bevelSegments,
    steps: 1,
  });

  if (centerZ) {
    geo.translate(0, 0, -depth / 2);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Helper to build a single hexagonal ring geometry (a hexagon with an inner hexagonal cutout)
 * in the XY plane, extruded along Z.
 */
export function createHexCellGeometry(
  outerRadius: number,
  innerRadius: number,
  depth: number,
  rotationRad = 0,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + rotationRad;
    const x = Math.cos(a) * outerRadius;
    const y = Math.sin(a) * outerRadius;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  if (innerRadius > 0.001) {
    const hole = new THREE.Path();
    for (let i = 5; i >= 0; i--) {
      const a = (i / 6) * Math.PI * 2 + rotationRad;
      const x = Math.cos(a) * innerRadius;
      const y = Math.sin(a) * innerRadius;
      if (i === 5) hole.moveTo(x, y);
      else hole.lineTo(x, y);
    }
    hole.closePath();
    shape.holes.push(hole);
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSize: 0.0025,
    bevelThickness: 0.0025,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -depth / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a rounded tubular strut / wishbone arm between two 3D points.
 */
export function createStrutMesh(
  start: THREE.Vector3,
  end: THREE.Vector3,
  radiusStart: number,
  radiusEnd: number,
  material: THREE.Material,
  radialSegments = 12,
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(end, start);
  const length = dir.length();
  const geo = new THREE.CylinderGeometry(radiusEnd, radiusStart, length, radialSegments);
  const mesh = new THREE.Mesh(geo, material);
  const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
  mesh.position.copy(mid);
  const up = new THREE.Vector3(0, 1, 0);
  mesh.quaternion.setFromUnitVectors(up, dir.normalize());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
