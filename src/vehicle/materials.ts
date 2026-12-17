import * as THREE from 'three';
import { PAINT_FINISHES, PaintFinish } from './specs';

export interface VehicleMaterials {
  bodyPaint: THREE.MeshPhysicalMaterial;
  doorSilver: THREE.MeshPhysicalMaterial;
  carbonFiber: THREE.MeshPhysicalMaterial;
  matteTrim: THREE.MeshStandardMaterial;
  panelSeam: THREE.MeshStandardMaterial;
  machinedAluminum: THREE.MeshPhysicalMaterial;
  darkChrome: THREE.MeshStandardMaterial;
  tireRubber: THREE.MeshStandardMaterial;
  tireSidewall: THREE.MeshStandardMaterial;
  glass: THREE.MeshPhysicalMaterial;
  interiorDark: THREE.MeshStandardMaterial;
  headlightLed: THREE.MeshStandardMaterial;
  amberHexGlow: THREE.MeshStandardMaterial;
  taillightLed: THREE.MeshStandardMaterial;
  caliperRed: THREE.MeshPhysicalMaterial;
  brakeRotor: THREE.MeshStandardMaterial;
  copperAccent: THREE.MeshStandardMaterial;
  textures: THREE.Texture[];
  setPaintFinish: (finish: PaintFinish) => void;
  setLightsEnabled: (enabled: boolean) => void;
  dispose: () => void;
}

function createCarbonFiberTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 128;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  const cell = 16; // 8x8 cells per tile -> 2x2 twill pattern
  const count = size / cell;

  for (let y = 0; y < count; y++) {
    for (let x = 0; x < count; x++) {
      // 2x2 twill shift
      const phase = (x + y) % 4;
      const isWarp = phase < 2;

      const px = x * cell;
      const py = y * cell;

      // Color weave gradient
      const grad = isWarp
        ? cCtx.createLinearGradient(px, py, px + cell, py)
        : cCtx.createLinearGradient(px, py, px, py + cell);

      if (isWarp) {
        grad.addColorStop(0, '#14171c');
        grad.addColorStop(0.5, '#303640');
        grad.addColorStop(1, '#14171c');
      } else {
        grad.addColorStop(0, '#101216');
        grad.addColorStop(0.5, '#242931');
        grad.addColorStop(1, '#101216');
      }
      cCtx.fillStyle = grad;
      cCtx.fillRect(px, py, cell, cell);

      // Subtle thread micro-lines
      cCtx.fillStyle = 'rgba(255,255,255,0.03)';
      if (isWarp) {
        cCtx.fillRect(px, py + cell * 0.25, cell, 1);
        cCtx.fillRect(px, py + cell * 0.65, cell, 1);
      } else {
        cCtx.fillRect(px + cell * 0.25, py, 1, cell);
        cCtx.fillRect(px + cell * 0.65, py, 1, cell);
      }

      // Bump height
      const bGrad = isWarp
        ? bCtx.createLinearGradient(px, py, px + cell, py)
        : bCtx.createLinearGradient(px, py, px, py + cell);
      bGrad.addColorStop(0, '#404040');
      bGrad.addColorStop(0.5, isWarp ? '#e6e6e6' : '#b8b8b8');
      bGrad.addColorStop(1, '#404040');
      bCtx.fillStyle = bGrad;
      bCtx.fillRect(px, py, cell, cell);
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(16, 16);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(16, 16);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

function drawArcText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  radius: number,
  centerAngle: number,
  letterSpacingRad: number,
  inward = false,
): void {
  const chars = text.split('');
  const totalAngle = (chars.length - 1) * letterSpacingRad;
  let angle = inward ? centerAngle + totalAngle / 2 : centerAngle - totalAngle / 2;

  ctx.save();
  for (const ch of chars) {
    ctx.save();
    ctx.translate(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
    ctx.rotate(inward ? angle - Math.PI / 2 : angle + Math.PI / 2);
    ctx.fillText(ch, 0, 0);
    ctx.restore();
    angle += inward ? -letterSpacingRad : letterSpacingRad;
  }
  ctx.restore();
}

function createTireSidewallTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  // Base dark racing rubber
  ctx.fillStyle = '#181a1e';
  ctx.fillRect(0, 0, size, size);

  // Concentric sidewall molding rings
  const rings = [0.47, 0.455, 0.43, 0.39, 0.36];
  for (const rFrac of rings) {
    ctx.beginPath();
    ctx.arc(cx, cy, size * rFrac, 0, Math.PI * 2);
    ctx.strokeStyle = rFrac === 0.43 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  // Crisp stenciled white lettering matching reference ("FIRESTONE" top, "WIDE OVAL" bottom)
  ctx.fillStyle = '#e6e8ec';
  ctx.font = '700 42px "Outfit", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Top arc: FIRESTONE
  drawArcText(ctx, 'FIRESTONE', cx, cy, size * 0.422, -Math.PI / 2, 0.088, false);

  // Bottom arc: WIDE [O] OVAL
  ctx.font = '700 36px "Outfit", sans-serif';
  drawArcText(ctx, 'WIDE   OVAL', cx, cy, size * 0.424, Math.PI / 2, 0.075, true);

  // Small racing oval crest at bottom center
  ctx.save();
  ctx.translate(cx, cy + size * 0.424);
  ctx.strokeStyle = '#e6e8ec';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(0, 0, 14, 9, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

function createBrakeRotorTexture(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = size;
  cCanvas.height = size;
  const ctx = cCanvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext('2d')!;

  const cx = size / 2;
  const cy = size / 2;

  ctx.fillStyle = '#aeb5bd';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#d0d0d0';
  bCtx.fillRect(0, 0, size, size);

  // Radial lathe turning grooves
  for (let r = 80; r < 250; r += 3) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = r % 6 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(30,34,40,0.16)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  // Cross-drilled rotor cooling holes in swept spiral pattern
  const spokes = 24;
  for (let s = 0; s < spokes; s++) {
    const baseAngle = (s / spokes) * Math.PI * 2;
    for (let h = 0; h < 4; h++) {
      const r = 132 + h * 26;
      const a = baseAngle + h * 0.085;
      const hx = cx + Math.cos(a) * r;
      const hy = cy + Math.sin(a) * r;

      ctx.beginPath();
      ctx.arc(hx, hy, 4.2, 0, Math.PI * 2);
      ctx.fillStyle = '#181a1f';
      ctx.fill();

      bCtx.beginPath();
      bCtx.arc(hx, hy, 4.8, 0, Math.PI * 2);
      bCtx.fillStyle = '#101010';
      bCtx.fill();
    }
  }

  const map = new THREE.CanvasTexture(cCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

export function createVehicleMaterials(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
): VehicleMaterials {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const initialFinish = PAINT_FINISHES[0];

  const carbonTex = createCarbonFiberTextures(maxAniso);
  const sidewallTex = createTireSidewallTexture(maxAniso);
  const rotorTex = createBrakeRotorTexture(maxAniso);

  const bodyPaint = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(initialFinish.bodyHex),
    metalness: initialFinish.metalness,
    roughness: initialFinish.roughness,
    clearcoat: initialFinish.clearcoat,
    clearcoatRoughness: 0.16,
    envMapIntensity: 1.25,
  });

  const doorSilver = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(initialFinish.doorHex),
    metalness: Math.max(0.65, initialFinish.metalness - 0.05),
    roughness: Math.max(0.18, initialFinish.roughness - 0.03),
    clearcoat: initialFinish.clearcoat + 0.05,
    clearcoatRoughness: 0.14,
    envMapIntensity: 1.3,
  });

  const carbonFiber = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#c8cdd4'),
    map: carbonTex.map,
    bumpMap: carbonTex.bumpMap,
    bumpScale: 0.004,
    metalness: 0.18,
    roughness: 0.34,
    clearcoat: 0.82,
    clearcoatRoughness: 0.18,
    envMapIntensity: 1.15,
  });

  const matteTrim = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#14161a'),
    metalness: 0.18,
    roughness: 0.68,
    envMapIntensity: 0.7,
  });

  const panelSeam = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#090a0c'),
    metalness: 0.05,
    roughness: 0.9,
  });

  const machinedAluminum = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#d4dae0'),
    metalness: 0.94,
    roughness: 0.15,
    anisotropy: 0.65,
    clearcoat: 0.3,
    clearcoatRoughness: 0.1,
    envMapIntensity: 1.35,
  });

  const darkChrome = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#5a626b'),
    metalness: 0.92,
    roughness: 0.22,
    envMapIntensity: 1.25,
  });

  const tireRubber = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#191b1f'),
    metalness: 0.04,
    roughness: 0.82,
    envMapIntensity: 0.55,
  });

  const tireSidewall = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ffffff'),
    map: sidewallTex,
    metalness: 0.04,
    roughness: 0.78,
    envMapIntensity: 0.6,
  });

  const glass = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#12171d'),
    metalness: 0.05,
    roughness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    ior: 1.52,
    thickness: 0.02,
    transmission: isSoftwareGl ? 0 : 0.62,
    transparent: true,
    opacity: isSoftwareGl ? 0.52 : 0.92,
    depthWrite: false,
    envMapIntensity: 1.5,
  });

  const interiorDark = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#1b1d22'),
    metalness: 0.12,
    roughness: 0.78,
  });

  const headlightLed = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#f1f5f9'),
    emissive: new THREE.Color('#dbeafe'),
    emissiveIntensity: 2.0,
    metalness: 0.1,
    roughness: 0.12,
  });

  const amberHexGlow = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#f59e0b'),
    emissive: new THREE.Color('#ff8800'),
    emissiveIntensity: 1.35,
    metalness: 0.25,
    roughness: 0.3,
  });

  const taillightLed = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ff3014'),
    emissive: new THREE.Color('#ff2206'),
    emissiveIntensity: 2.2,
    metalness: 0.1,
    roughness: 0.16,
  });

  const caliperRed = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#df2914'),
    metalness: 0.32,
    roughness: 0.26,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
  });

  const brakeRotor = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#d2d7dd'),
    map: rotorTex.map,
    bumpMap: rotorTex.bumpMap,
    bumpScale: 0.004,
    metalness: 0.88,
    roughness: 0.32,
    envMapIntensity: 1.1,
  });

  const copperAccent = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#c47b2c'),
    metalness: 0.86,
    roughness: 0.28,
    envMapIntensity: 1.15,
  });

  const textures = [
    carbonTex.map,
    carbonTex.bumpMap,
    sidewallTex,
    rotorTex.map,
    rotorTex.bumpMap,
  ];

  const allMaterials: THREE.Material[] = [
    bodyPaint,
    doorSilver,
    carbonFiber,
    matteTrim,
    panelSeam,
    machinedAluminum,
    darkChrome,
    tireRubber,
    tireSidewall,
    glass,
    interiorDark,
    headlightLed,
    amberHexGlow,
    taillightLed,
    caliperRed,
    brakeRotor,
    copperAccent,
  ];

  return {
    bodyPaint,
    doorSilver,
    carbonFiber,
    matteTrim,
    panelSeam,
    machinedAluminum,
    darkChrome,
    tireRubber,
    tireSidewall,
    glass,
    interiorDark,
    headlightLed,
    amberHexGlow,
    taillightLed,
    caliperRed,
    brakeRotor,
    copperAccent,
    textures,
    setPaintFinish(finish: PaintFinish) {
      bodyPaint.color.set(finish.bodyHex);
      bodyPaint.metalness = finish.metalness;
      bodyPaint.roughness = finish.roughness;
      bodyPaint.clearcoat = finish.clearcoat;

      doorSilver.color.set(finish.doorHex);
      doorSilver.metalness = Math.max(0.65, finish.metalness - 0.05);
      doorSilver.roughness = Math.max(0.18, finish.roughness - 0.03);
      doorSilver.clearcoat = Math.min(1, finish.clearcoat + 0.05);
    },
    setLightsEnabled(enabled: boolean) {
      headlightLed.emissiveIntensity = enabled ? 2.0 : 0.15;
      amberHexGlow.emissiveIntensity = enabled ? 1.35 : 0.1;
      taillightLed.emissiveIntensity = enabled ? 2.2 : 0.18;
    },
    dispose() {
      textures.forEach((t) => t.dispose());
      allMaterials.forEach((m) => m.dispose());
    },
  };
}
