import * as THREE from 'three';

export interface ArmyVehicleMaterials {
  armorMatte: THREE.MeshPhysicalMaterial;
  armorDark: THREE.MeshStandardMaterial;
  armorStripeSilver: THREE.MeshStandardMaterial;
  fenderDecal: THREE.MeshStandardMaterial;
  wingEndplateDecal: THREE.MeshStandardMaterial;
  whiteTrimRing: THREE.MeshStandardMaterial;
  machinedMetal: THREE.MeshPhysicalMaterial;
  gunmetalChrome: THREE.MeshStandardMaterial;
  tireRubber: THREE.MeshStandardMaterial;
  tireSidewall: THREE.MeshStandardMaterial;
  headlightLed: THREE.MeshStandardMaterial;
  taillightLed: THREE.MeshStandardMaterial;
  visorGlass: THREE.MeshPhysicalMaterial;
  textures: THREE.Texture[];
  dispose: () => void;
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

function createGoodyearSidewallTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  ctx.fillStyle = '#1b1c1f';
  ctx.fillRect(0, 0, size, size);

  // Subtle concentric sidewall ribs
  for (const rFrac of [0.46, 0.435, 0.37, 0.34]) {
    ctx.beginPath();
    ctx.arc(cx, cy, size * rFrac, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 4;
    ctx.stroke();
  }

  ctx.fillStyle = '#e5e7eb';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Top-left NASCAR + EAGLE #1
  ctx.font = '700 28px "Outfit", sans-serif';
  drawArcText(ctx, 'NASCAR', cx, cy, size * 0.405, -Math.PI * 0.55, 0.068, false);

  ctx.font = '700 38px "Outfit", sans-serif';
  drawArcText(ctx, 'EAGLE #1', cx, cy, size * 0.405, 0.12, 0.088, false);

  // Bottom GOODYEAR
  ctx.font = '700 42px "Outfit", sans-serif';
  drawArcText(ctx, 'GOODYEAR', cx, cy, size * 0.408, Math.PI * 0.62, 0.095, true);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createFrontFenderDecalTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Matte dark tactical charcoal-olive base
  ctx.fillStyle = '#2b2d2b';
  ctx.fillRect(0, 0, w, h);

  // Subtle brushed armor grain
  for (let i = 0; i < 4000; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const v = 36 + Math.floor(Math.random() * 18);
    ctx.fillStyle = `rgba(${v}, ${v + 1}, ${v}, 0.25)`;
    ctx.fillRect(x, y, 3, 1);
  }

  // Diagonal tactical grey stripes (matching left-front fender shroud)
  ctx.save();
  ctx.translate(w * 0.28, h * 0.35);
  ctx.rotate(-0.48);
  ctx.fillStyle = 'rgba(205, 210, 215, 0.24)';
  ctx.fillRect(-160, -28, 360, 44);
  ctx.fillStyle = 'rgba(205, 210, 215, 0.14)';
  ctx.fillRect(-160, 28, 360, 18);
  ctx.restore();

  // "U.S. ARMY" stencil near upper edge
  ctx.fillStyle = '#d4d8dc';
  ctx.font = '700 38px "Outfit", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('U.S. ARMY', w * 0.52, h * 0.19);

  // "22" stencil near lower rear corner
  ctx.font = '700 44px "Outfit", sans-serif';
  ctx.fillText('22', w * 0.72, h * 0.78);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function drawFivePointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}

function createWingEndplateTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#2a2c2b';
  ctx.fillRect(0, 0, w, h);

  // Subtle surface scuffing
  for (let i = 0; i < 3000; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    ctx.fillStyle = 'rgba(255,255,255,0.025)';
    ctx.fillRect(x, y, 2, 2);
  }

  // "22" in upper-front corner
  ctx.fillStyle = '#d1d5db';
  ctx.font = '700 48px "Outfit", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('22', 36, 36);

  // Iconic U.S. Army White Star inside Circle
  const sx = w * 0.54;
  const sy = h * 0.56;
  const ringR = 136;

  ctx.strokeStyle = '#d6dade';
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.arc(sx, sy, ringR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#d6dade';
  drawFivePointStar(ctx, sx, sy, 122, 47);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createArmyVehicleMaterials(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
): ArmyVehicleMaterials {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  const sidewallTex = createGoodyearSidewallTexture(maxAniso);
  const fenderTex = createFrontFenderDecalTexture(maxAniso);
  const wingTex = createWingEndplateTexture(maxAniso);

  // Matte tactical dark gunmetal-olive armor paint
  const armorMatte = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#303230'),
    metalness: 0.42,
    roughness: 0.48,
    clearcoat: 0.18,
    clearcoatRoughness: 0.45,
    envMapIntensity: 0.95,
  });

  const armorDark = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#1d1f21'),
    metalness: 0.35,
    roughness: 0.58,
    envMapIntensity: 0.8,
  });

  const armorStripeSilver = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#9ea4aa'),
    metalness: 0.72,
    roughness: 0.32,
    envMapIntensity: 1.1,
  });

  const fenderDecal = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ffffff'),
    map: fenderTex,
    metalness: 0.35,
    roughness: 0.52,
    envMapIntensity: 0.9,
  });

  const wingEndplateDecal = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ffffff'),
    map: wingTex,
    metalness: 0.32,
    roughness: 0.54,
    envMapIntensity: 0.9,
  });

  const whiteTrimRing = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#edf0f3'),
    metalness: 0.15,
    roughness: 0.32,
  });

  const machinedMetal = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#b8bfc7'),
    metalness: 0.92,
    roughness: 0.22,
    anisotropy: 0.5,
    envMapIntensity: 1.3,
  });

  const gunmetalChrome = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#4f555c'),
    metalness: 0.88,
    roughness: 0.24,
    envMapIntensity: 1.25,
  });

  const tireRubber = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#18191c'),
    metalness: 0.04,
    roughness: 0.82,
    envMapIntensity: 0.45,
  });

  const tireSidewall = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ffffff'),
    map: sidewallTex,
    metalness: 0.05,
    roughness: 0.76,
    envMapIntensity: 0.55,
  });

  const headlightLed = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#f8fafc'),
    emissive: new THREE.Color('#e2e8f0'),
    emissiveIntensity: 2.1,
    roughness: 0.15,
  });

  const taillightLed = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ef4444'),
    emissive: new THREE.Color('#dc2626'),
    emissiveIntensity: 2.0,
    roughness: 0.2,
  });

  const visorGlass = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#1e242b'),
    metalness: 0.2,
    roughness: 0.08,
    clearcoat: 1.0,
    transmission: isSoftwareGl ? 0 : 0.45,
    transparent: true,
    opacity: isSoftwareGl ? 0.65 : 0.9,
  });

  const textures = [sidewallTex, fenderTex, wingTex];
  const allMats: THREE.Material[] = [
    armorMatte,
    armorDark,
    armorStripeSilver,
    fenderDecal,
    wingEndplateDecal,
    whiteTrimRing,
    machinedMetal,
    gunmetalChrome,
    tireRubber,
    tireSidewall,
    headlightLed,
    taillightLed,
    visorGlass,
  ];

  return {
    armorMatte,
    armorDark,
    armorStripeSilver,
    fenderDecal,
    wingEndplateDecal,
    whiteTrimRing,
    machinedMetal,
    gunmetalChrome,
    tireRubber,
    tireSidewall,
    headlightLed,
    taillightLed,
    visorGlass,
    textures,
    dispose() {
      textures.forEach((t) => t.dispose());
      allMats.forEach((m) => m.dispose());
    },
  };
}
