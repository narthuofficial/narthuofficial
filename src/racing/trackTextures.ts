import * as THREE from 'three';

export interface SciFiTrackTextures {
  roadAlbedo: THREE.CanvasTexture;
  roadRoughness: THREE.CanvasTexture;
  roadEmissive: THREE.CanvasTexture;
  kerbAlbedo: THREE.CanvasTexture;
  kerbEmissive: THREE.CanvasTexture;
  barrierAlbedo: THREE.CanvasTexture;
  barrierEmissive: THREE.CanvasTexture;
  fasciaAlbedo: THREE.CanvasTexture;
  fasciaEmissive: THREE.CanvasTexture;
  archHudAlbedo: THREE.CanvasTexture;
  archHudEmissive: THREE.CanvasTexture;
  archHexMap: THREE.CanvasTexture;
  waveformScreen: THREE.CanvasTexture;
  emblemYMap: THREE.CanvasTexture;
  sidePodDialMap: THREE.CanvasTexture;
  hexTriEmblemMap: THREE.CanvasTexture;
  pylonLatticeMap: THREE.CanvasTexture;
  startFinishMap: THREE.CanvasTexture;
  louverPodMap: THREE.CanvasTexture;
  dispose: () => void;
}

function drawHexagon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
): void {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i;
    const px = cx + r * Math.cos(a);
    const py = cy + r * Math.sin(a);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawChevron(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  dir: 1 | -1,
): void {
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.5, cy - dir * h * 0.5);
  ctx.lineTo(cx, cy + dir * h * 0.12);
  ctx.lineTo(cx + w * 0.5, cy - dir * h * 0.5);
  ctx.lineTo(cx + w * 0.5, cy - dir * h * 0.05);
  ctx.lineTo(cx, cy + dir * h * 0.55);
  ctx.lineTo(cx - w * 0.5, cy - dir * h * 0.05);
  ctx.closePath();
  ctx.fill();
}

export function createSciFiTrackTextures(maxAnisotropy: number): SciFiTrackTextures {
  const allTextures: THREE.Texture[] = [];
  const register = <T extends THREE.Texture>(tex: T, srgb = true): T => {
    tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.anisotropy = maxAnisotropy;
    allTextures.push(tex);
    return tex;
  };

  // =========================================================================
  // 1. WET METALLIC HEX & CHEVRON ROAD TEXTURE (Albedo, Roughness, Emissive)
  // =========================================================================
  const rw = 1024;
  const rh = 1024;

  const roadCanvas = document.createElement('canvas');
  roadCanvas.width = rw;
  roadCanvas.height = rh;
  const rCtx = roadCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = rw;
  roughCanvas.height = rh;
  const gCtx = roughCanvas.getContext('2d')!;

  const emitCanvas = document.createElement('canvas');
  emitCanvas.width = rw;
  emitCanvas.height = rh;
  const eCtx = emitCanvas.getContext('2d')!;

  // Base wet dark metallic deck
  rCtx.fillStyle = '#151921';
  rCtx.fillRect(0, 0, rw, rh);
  gCtx.fillStyle = '#2d2d2d'; // Wet glossy reflection (roughness ~0.18)
  gCtx.fillRect(0, 0, rw, rh);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, rw, rh);

  // Subtle wet surface micro-speckles & longitudinal brushed polish
  for (let i = 0; i < 40; i++) {
    const x = Math.random() * rw;
    const wBand = 6 + Math.random() * 28;
    const shade = 16 + Math.floor(Math.random() * 16);
    rCtx.fillStyle = `rgba(${shade}, ${shade + 4}, ${shade + 10}, 0.35)`;
    rCtx.fillRect(x, 0, wBand, rh);

    const rShade = 32 + Math.floor(Math.random() * 44);
    gCtx.fillStyle = `rgba(${rShade}, ${rShade}, ${rShade}, 0.4)`;
    gCtx.fillRect(x, 0, wBand, rh);
  }
  for (let i = 0; i < 12000; i++) {
    const x = Math.random() * rw;
    const y = Math.random() * rh;
    const v = 22 + Math.floor(Math.random() * 30);
    rCtx.fillStyle = `rgba(${v}, ${v + 3}, ${v + 7}, 0.25)`;
    rCtx.fillRect(x, y, 2, 3);
  }

  // Symmetric Hex-Grate Bands (matching reference lanes)
  const hexBands: [number, number][] = [
    [32, 130],
    [186, 260],
    [360, 444],
    [580, 664],
    [764, 838],
    [894, 992],
  ];
  const hexR = 9;
  const dx = hexR * 1.65;
  const dy = hexR * 1.78;
  for (const [bx0, bx1] of hexBands) {
    rCtx.save();
    rCtx.beginPath();
    rCtx.rect(bx0, 0, bx1 - bx0, rh);
    rCtx.clip();

    rCtx.fillStyle = '#1b2029';
    rCtx.fillRect(bx0, 0, bx1 - bx0, rh);
    rCtx.strokeStyle = 'rgba(130, 155, 180, 0.34)';
    rCtx.lineWidth = 1.4;

    gCtx.save();
    gCtx.beginPath();
    gCtx.rect(bx0, 0, bx1 - bx0, rh);
    gCtx.clip();
    gCtx.fillStyle = '#585858';
    gCtx.fillRect(bx0, 0, bx1 - bx0, rh);
    gCtx.strokeStyle = '#909090';
    gCtx.lineWidth = 1.4;

    let col = 0;
    for (let x = bx0 - hexR; x <= bx1 + hexR; x += dx) {
      const yOffset = col % 2 === 0 ? 0 : dy * 0.5;
      for (let y = -dy + yOffset; y <= rh + dy; y += dy) {
        drawHexagon(rCtx, x, y, hexR * 0.88);
        rCtx.stroke();
        drawHexagon(gCtx, x, y, hexR * 0.88);
        gCtx.stroke();
      }
      col++;
    }
    rCtx.restore();
    gCtx.restore();
  }

  // Dark Matte Embossed Directional Chevrons along symmetric strips
  const chevronColumns: { x: number; w: number; dir: 1 | -1; step: number }[] = [
    { x: 102, w: 48, dir: 1, step: 42 },
    { x: 248, w: 44, dir: -1, step: 56 },
    { x: 398, w: 50, dir: 1, step: 42 },
    { x: 626, w: 50, dir: 1, step: 42 },
    { x: 776, w: 44, dir: -1, step: 56 },
    { x: 922, w: 48, dir: 1, step: 42 },
  ];
  for (const col of chevronColumns) {
    for (let y = 0; y < rh; y += col.step) {
      rCtx.fillStyle = '#2d333d';
      drawChevron(rCtx, col.x, y + col.step * 0.5, col.w, 26, col.dir);
      gCtx.fillStyle = '#8e8e8e'; // Matte chevron contrast against wet metal!
      drawChevron(gCtx, col.x, y + col.step * 0.5, col.w, 26, col.dir);
    }
  }

  // Longitudinal Crisp Metallic Trim Lines + Faint Grid Seams
  const linePositions = [18, 168, 286, 354, 464, 512, 560, 670, 738, 856, 1006];
  for (const lx of linePositions) {
    const isEdge = lx < 30 || lx > 990;
    const isCenter = lx === 512;
    rCtx.fillStyle = isEdge
      ? '#64748b'
      : isCenter
        ? 'rgba(148, 163, 184, 0.25)'
        : 'rgba(148, 163, 184, 0.35)';
    rCtx.fillRect(lx - 1.5, 0, 3, rh);
    gCtx.fillStyle = '#202020';
    gCtx.fillRect(lx - 1.5, 0, 3, rh);
  }

  // Transverse CAD grid lines every 128px
  for (let y = 0; y < rh; y += 128) {
    rCtx.fillStyle = 'rgba(120, 140, 165, 0.16)';
    rCtx.fillRect(0, y, rw, 2);
  }

  // Subtle recessed dark oval capsules along inner lanes (illuminated pads are layered/built cleanly)
  const padLaneXs = [248, 776];
  for (const px of padLaneXs) {
    for (let y = 128; y < rh; y += 256) {
      rCtx.fillStyle = '#090c12';
      rCtx.beginPath();
      rCtx.roundRect(px - 10, y - 34, 20, 68, 10);
      rCtx.fill();

      eCtx.fillStyle = px < 512 ? '#b7ebff' : '#ffd8b4';
      for (let k = -20; k <= 20; k += 13) {
        drawChevron(eCtx, px, y + k, 12, 8, 1);
      }
    }
  }

  const roadAlbedo = register(new THREE.CanvasTexture(roadCanvas), true);
  roadAlbedo.wrapS = THREE.ClampToEdgeWrapping;
  roadAlbedo.wrapT = THREE.RepeatWrapping;

  const roadRoughness = register(new THREE.CanvasTexture(roughCanvas), false);
  roadRoughness.wrapS = THREE.ClampToEdgeWrapping;
  roadRoughness.wrapT = THREE.RepeatWrapping;

  const roadEmissive = register(new THREE.CanvasTexture(emitCanvas), true);
  roadEmissive.wrapS = THREE.ClampToEdgeWrapping;
  roadEmissive.wrapT = THREE.RepeatWrapping;

  // =========================================================================
  // 2. CYBER-KERB STRIP (Dark brushed trim + glowing cyan inner edge line)
  // =========================================================================
  const kw = 128;
  const kh = 256;
  const kerbCanvas = document.createElement('canvas');
  kerbCanvas.width = kw;
  kerbCanvas.height = kh;
  const kCtx = kerbCanvas.getContext('2d')!;

  const kerbEmitCanvas = document.createElement('canvas');
  kerbEmitCanvas.width = kw;
  kerbEmitCanvas.height = kh;
  const keCtx = kerbEmitCanvas.getContext('2d')!;

  kCtx.fillStyle = '#171c24';
  kCtx.fillRect(0, 0, kw, kh);
  keCtx.fillStyle = '#000000';
  keCtx.fillRect(0, 0, kw, kh);

  // Subtle ribbed metallic kerb ticks
  for (let y = 0; y < kh; y += 32) {
    kCtx.fillStyle = '#252d3a';
    kCtx.fillRect(18, y + 4, kw - 36, 14);
  }
  // Crisp cyan road-edge hairline
  kCtx.fillStyle = '#5eead4';
  kCtx.fillRect(4, 0, 8, kh);
  kCtx.fillRect(kw - 12, 0, 8, kh);

  keCtx.fillStyle = '#38bdf8';
  keCtx.fillRect(4, 0, 7, kh);
  keCtx.fillStyle = '#22d3ee';
  keCtx.fillRect(kw - 11, 0, 7, kh);

  const kerbAlbedo = register(new THREE.CanvasTexture(kerbCanvas), true);
  kerbAlbedo.wrapS = THREE.ClampToEdgeWrapping;
  kerbAlbedo.wrapT = THREE.RepeatWrapping;

  const kerbEmissive = register(new THREE.CanvasTexture(kerbEmitCanvas), true);
  kerbEmissive.wrapS = THREE.ClampToEdgeWrapping;
  kerbEmissive.wrapT = THREE.RepeatWrapping;

  // =========================================================================
  // 3. SCI-FI BARRIER WALL HUD GLYPH TEXTURE (Cyan + Amber tech decals)
  // =========================================================================
  const bw = 512;
  const bh = 128;
  const bCanvas = document.createElement('canvas');
  bCanvas.width = bw;
  bCanvas.height = bh;
  const bCtx = bCanvas.getContext('2d')!;

  const beCanvas = document.createElement('canvas');
  beCanvas.width = bw;
  beCanvas.height = bh;
  const beCtx = beCanvas.getContext('2d')!;

  bCtx.fillStyle = '#12161f';
  bCtx.fillRect(0, 0, bw, bh);
  beCtx.fillStyle = '#000000';
  beCtx.fillRect(0, 0, bw, bh);

  // Horizontal upper/lower tech bands with cyan + amber-orange HUD icons
  const drawGlyphSet = (ctx: CanvasRenderingContext2D, yBase: number) => {
    // Long cyan bar
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(14, yBase, 52, 12);
    // Amber triangle + chevrons
    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.moveTo(82, yBase + 12);
    ctx.lineTo(94, yBase);
    ctx.lineTo(106, yBase + 12);
    ctx.closePath();
    ctx.fill();

    // Cyan triangle pointing down
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(120, yBase);
    ctx.lineTo(136, yBase);
    ctx.lineTo(128, yBase + 13);
    ctx.closePath();
    ctx.fill();

    // Dotted telemetry scale
    ctx.fillStyle = '#7dd3fc';
    for (let x = 152; x < 214; x += 7) {
      ctx.fillRect(x, yBase + 3, 3, 8);
    }

    // Dual horizontal bars + hexagon icon
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(228, yBase + 1, 36, 4);
    ctx.fillRect(228, yBase + 8, 22, 4);

    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 2;
    drawHexagon(ctx, 286, yBase + 7, 8);
    ctx.stroke();

    // Segmented cyan blocks
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(308, yBase, 46, 12);
    ctx.fillStyle = '#bae6fd';
    ctx.fillRect(364, yBase + 2, 12, 8);

    // Waveform ticks
    ctx.fillStyle = '#38bdf8';
    for (let i = 0; i < 8; i++) {
      const h = i % 2 === 0 ? 13 : 7;
      ctx.fillRect(390 + i * 7, yBase + (13 - h) / 2, 3, h);
    }

    // Amber end bracket
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(462, yBase + 1, 34, 10);
  };

  drawGlyphSet(bCtx, 20);
  drawGlyphSet(beCtx, 20);
  drawGlyphSet(bCtx, 82);
  drawGlyphSet(beCtx, 82);

  // Dark metallic divider rail line in middle
  bCtx.fillStyle = '#1f2937';
  bCtx.fillRect(0, 52, bw, 18);

  const barrierAlbedo = register(new THREE.CanvasTexture(bCanvas), true);
  barrierAlbedo.wrapS = THREE.RepeatWrapping;
  barrierAlbedo.wrapT = THREE.ClampToEdgeWrapping;

  const barrierEmissive = register(new THREE.CanvasTexture(beCanvas), true);
  barrierEmissive.wrapS = THREE.RepeatWrapping;
  barrierEmissive.wrapT = THREE.ClampToEdgeWrapping;

  // =========================================================================
  // 4. OUTER BRIDGE FASCIA TEXTURE (Amber Dots + White/Cyan Lower LED Strip)
  // =========================================================================
  const fw = 512;
  const fh = 128;
  const fCanvas = document.createElement('canvas');
  fCanvas.width = fw;
  fCanvas.height = fh;
  const fCtx = fCanvas.getContext('2d')!;

  const feCanvas = document.createElement('canvas');
  feCanvas.width = fw;
  feCanvas.height = fh;
  const feCtx = feCanvas.getContext('2d')!;

  fCtx.fillStyle = '#0e131b';
  fCtx.fillRect(0, 0, fw, fh);
  feCtx.fillStyle = '#000000';
  feCtx.fillRect(0, 0, fw, fh);

  // Top glowing cyan hairline along deck outer rim
  fCtx.fillStyle = '#38bdf8';
  fCtx.fillRect(0, 4, fw, 5);
  feCtx.fillStyle = '#38bdf8';
  feCtx.fillRect(0, 4, fw, 5);

  // Row of glowing amber-orange dots (exactly as seen in ref images 3 & 5)
  for (let x = 14; x < fw; x += 24) {
    fCtx.fillStyle = '#ffb347';
    fCtx.beginPath();
    fCtx.arc(x, 38, 6.5, 0, Math.PI * 2);
    fCtx.fill();

    feCtx.fillStyle = '#ff981a';
    feCtx.beginPath();
    feCtx.arc(x, 38, 7, 0, Math.PI * 2);
    feCtx.fill();
  }

  // Lower bright white-cyan segmented LED strip
  for (let x = 0; x < fw; x += 128) {
    fCtx.fillStyle = '#e0f7ff';
    fCtx.fillRect(x + 10, 92, 96, 10);
    feCtx.fillStyle = '#a5f3fc';
    feCtx.fillRect(x + 10, 92, 96, 10);
  }

  const fasciaAlbedo = register(new THREE.CanvasTexture(fCanvas), true);
  fasciaAlbedo.wrapS = THREE.RepeatWrapping;
  fasciaAlbedo.wrapT = THREE.ClampToEdgeWrapping;

  const fasciaEmissive = register(new THREE.CanvasTexture(feCanvas), true);
  fasciaEmissive.wrapS = THREE.RepeatWrapping;
  fasciaEmissive.wrapT = THREE.ClampToEdgeWrapping;

  // =========================================================================
  // 5. SOLID HUD ARCH TEXTURE (Cyan + Amber geometric HUD telemetry along ring)
  // =========================================================================
  const aw = 1024;
  const ah = 128;
  const aCanvas = document.createElement('canvas');
  aCanvas.width = aw;
  aCanvas.height = ah;
  const aCtx = aCanvas.getContext('2d')!;

  const aeCanvas = document.createElement('canvas');
  aeCanvas.width = aw;
  aeCanvas.height = ah;
  const aeCtx = aeCanvas.getContext('2d')!;

  aCtx.fillStyle = '#0d1118';
  aCtx.fillRect(0, 0, aw, ah);
  aeCtx.fillStyle = '#000000';
  aeCtx.fillRect(0, 0, aw, ah);

  // Border frame lines
  aCtx.strokeStyle = '#38bdf8';
  aCtx.lineWidth = 3;
  aCtx.strokeRect(2, 4, aw - 4, ah - 8);
  aeCtx.strokeStyle = '#0ea5e9';
  aeCtx.lineWidth = 2;
  aeCtx.strokeRect(2, 4, aw - 4, ah - 8);

  const drawHudModules = (ctx: CanvasRenderingContext2D) => {
    for (let x = 24; x < aw - 40; x += 128) {
      // Amber triangle or hex cluster
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 3;
      drawHexagon(ctx, x + 22, 64, 22);
      ctx.stroke();

      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(x + 22, 64, 8, 0, Math.PI * 2);
      ctx.fill();

      // Cyan rectangular block + inner circle
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(x + 56, 30, 38, 68);
      ctx.fillStyle = '#0d1118';
      ctx.beginPath();
      ctx.arc(x + 75, 64, 12, 0, Math.PI * 2);
      ctx.fill();

      // Tick ladder
      ctx.fillStyle = '#7dd3fc';
      for (let t = 0; t < 6; t++) {
        ctx.fillRect(x + 102, 24 + t * 14, 16, 6);
      }
    }
  };
  drawHudModules(aCtx);
  drawHudModules(aeCtx);

  const archHudAlbedo = register(new THREE.CanvasTexture(aCanvas), true);
  archHudAlbedo.wrapS = THREE.RepeatWrapping;
  archHudAlbedo.wrapT = THREE.ClampToEdgeWrapping;

  const archHudEmissive = register(new THREE.CanvasTexture(aeCanvas), true);
  archHudEmissive.wrapS = THREE.RepeatWrapping;
  archHudEmissive.wrapT = THREE.ClampToEdgeWrapping;

  // =========================================================================
  // 6. HOLOGRAPHIC CYAN HEX CANOPY ARCH TEXTURE (Alpha + Emissive)
  // =========================================================================
  const hxW = 512;
  const hxH = 256;
  const hxCanvas = document.createElement('canvas');
  hxCanvas.width = hxW;
  hxCanvas.height = hxH;
  const hxCtx = hxCanvas.getContext('2d')!;

  hxCtx.clearRect(0, 0, hxW, hxH);
  const hRad = 22;
  const hStepX = hRad * 1.5;
  const hStepY = hRad * Math.sqrt(3);

  let hCol = 0;
  for (let x = 0; x <= hxW + hRad; x += hStepX) {
    const yOff = hCol % 2 === 0 ? 0 : hStepY * 0.5;
    for (let y = -hStepY + yOff; y <= hxH + hStepY; y += hStepY) {
      hxCtx.strokeStyle = '#38e8ff';
      hxCtx.lineWidth = 3.2;
      drawHexagon(hxCtx, x, y, hRad * 0.9);
      hxCtx.stroke();

      // Occasional glowing filled hex / ring node (just like ref image 2 & 6!)
      const seed = ((hCol * 31 + Math.round(y)) % 11 + 11) % 11;
      if (seed === 2) {
        hxCtx.fillStyle = 'rgba(56, 232, 255, 0.72)';
        drawHexagon(hxCtx, x, y, hRad * 0.55);
        hxCtx.fill();
      } else if (seed === 6) {
        hxCtx.strokeStyle = '#bae6fd';
        hxCtx.lineWidth = 4;
        hxCtx.beginPath();
        hxCtx.arc(x, y, hRad * 0.42, 0, Math.PI * 2);
        hxCtx.stroke();
      }
    }
    hCol++;
  }

  const archHexMap = register(new THREE.CanvasTexture(hxCanvas), true);
  archHexMap.wrapS = THREE.RepeatWrapping;
  archHexMap.wrapT = THREE.RepeatWrapping;

  // =========================================================================
  // 7. ARCH CROWN WAVEFORM MONITOR, CENTRAL AMBER Y-EMBLEM & SIDE POD DIALS
  // =========================================================================
  const wfCanvas = document.createElement('canvas');
  wfCanvas.width = 256;
  wfCanvas.height = 128;
  const wfCtx = wfCanvas.getContext('2d')!;
  wfCtx.fillStyle = '#0c1622';
  wfCtx.fillRect(0, 0, 256, 128);
  wfCtx.fillStyle = '#bae6fd';
  wfCtx.fillRect(10, 10, 236, 108);
  wfCtx.fillStyle = '#0b1520';
  for (let i = 0; i < 16; i++) {
    const x = 22 + i * 13.5;
    const barH = 12 + Math.abs(Math.sin(i * 0.65)) * 68;
    wfCtx.fillRect(x, 64 - barH / 2, 7, barH);
  }
  wfCtx.fillStyle = '#0284c7';
  wfCtx.fillRect(14, 62, 228, 4);
  const waveformScreen = register(new THREE.CanvasTexture(wfCanvas), true);

  // Central Amber Y-Triangle Emblem (▼ with side arrows)
  const yCanvas = document.createElement('canvas');
  yCanvas.width = 256;
  yCanvas.height = 256;
  const yCtx = yCanvas.getContext('2d')!;
  yCtx.fillStyle = '#12151c';
  yCtx.fillRect(0, 0, 256, 256);
  yCtx.strokeStyle = '#fbbf24';
  yCtx.lineWidth = 8;
  yCtx.strokeRect(10, 10, 236, 236);
  // 3 amber wedges forming Y-triangle
  yCtx.fillStyle = '#fde68a';
  yCtx.beginPath();
  yCtx.moveTo(46, 52);
  yCtx.lineTo(122, 52);
  yCtx.lineTo(106, 118);
  yCtx.lineTo(74, 118);
  yCtx.closePath();
  yCtx.fill();

  yCtx.beginPath();
  yCtx.moveTo(134, 52);
  yCtx.lineTo(210, 52);
  yCtx.lineTo(182, 118);
  yCtx.lineTo(150, 118);
  yCtx.closePath();
  yCtx.fill();

  yCtx.beginPath();
  yCtx.moveTo(92, 134);
  yCtx.lineTo(164, 134);
  yCtx.lineTo(128, 206);
  yCtx.closePath();
  yCtx.fill();
  // Bottom left/right arrows
  yCtx.fillStyle = '#f59e0b';
  yCtx.fillRect(36, 184, 34, 12);
  yCtx.fillRect(186, 184, 34, 12);
  const emblemYMap = register(new THREE.CanvasTexture(yCanvas), true);

  // Side Chevron Billboard Pod
  const podCanvas = document.createElement('canvas');
  podCanvas.width = 256;
  podCanvas.height = 512;
  const pCtx = podCanvas.getContext('2d')!;
  pCtx.fillStyle = '#cce7f5';
  pCtx.fillRect(0, 0, 256, 512);
  pCtx.strokeStyle = '#0f172a';
  pCtx.lineWidth = 10;
  pCtx.strokeRect(10, 10, 236, 492);
  // Circular gauge rings
  for (const cy of [120, 388]) {
    pCtx.strokeStyle = '#334155';
    pCtx.lineWidth = 6;
    pCtx.beginPath();
    pCtx.arc(128, cy, 82, 0, Math.PI * 2);
    pCtx.stroke();
  }
  // 3 stacked bold dark chevrons pointing up
  pCtx.fillStyle = '#111827';
  for (const cy of [130, 256, 382]) {
    drawChevron(pCtx, 128, cy, 118, 62, 1);
  }
  const sidePodDialMap = register(new THREE.CanvasTexture(podCanvas), true);

  // 3-Hexagon Amber Plaque
  const h3Canvas = document.createElement('canvas');
  h3Canvas.width = 256;
  h3Canvas.height = 256;
  const h3Ctx = h3Canvas.getContext('2d')!;
  h3Ctx.fillStyle = '#14171f';
  h3Ctx.fillRect(0, 0, 256, 256);
  h3Ctx.strokeStyle = '#fbbf24';
  h3Ctx.lineWidth = 6;
  h3Ctx.strokeRect(8, 8, 240, 240);
  h3Ctx.fillStyle = '#fde68a';
  for (const [hx, hy] of [
    [88, 92],
    [168, 92],
    [128, 162],
  ]) {
    drawHexagon(h3Ctx, hx, hy, 38);
    h3Ctx.fill();
  }
  const hexTriEmblemMap = register(new THREE.CanvasTexture(h3Canvas), true);

  // =========================================================================
  // 8. PINK-PEACH LOUVER PILASTER WINDOW + CYAN LATTICE BRIDGE PYLON
  // =========================================================================
  const lvCanvas = document.createElement('canvas');
  lvCanvas.width = 128;
  lvCanvas.height = 256;
  const lCtx = lvCanvas.getContext('2d')!;
  lCtx.fillStyle = '#090b10';
  lCtx.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 5; i++) {
    const grad = lCtx.createLinearGradient(16, 0, 112, 0);
    grad.addColorStop(0, '#f472b6');
    grad.addColorStop(0.5, '#fbcfe8');
    grad.addColorStop(1, '#fdba74');
    lCtx.fillStyle = grad;
    lCtx.beginPath();
    lCtx.roundRect(18, 20 + i * 44, 92, 26, 6);
    lCtx.fill();
  }
  const louverPodMap = register(new THREE.CanvasTexture(lvCanvas), true);

  // Pylon Cyan Lattice Truss Texture
  const pyCanvas = document.createElement('canvas');
  pyCanvas.width = 128;
  pyCanvas.height = 512;
  const pyCtx = pyCanvas.getContext('2d')!;
  pyCtx.fillStyle = '#060c14';
  pyCtx.fillRect(0, 0, 128, 512);
  pyCtx.fillStyle = '#38bdf8';
  pyCtx.fillRect(8, 0, 10, 512);
  pyCtx.fillRect(110, 0, 10, 512);
  for (let y = 16; y < 512; y += 48) {
    pyCtx.fillStyle = '#22d3ee';
    pyCtx.fillRect(8, y, 112, 8);
    pyCtx.strokeStyle = '#0ea5e9';
    pyCtx.lineWidth = 4;
    pyCtx.beginPath();
    pyCtx.moveTo(14, y);
    pyCtx.lineTo(114, y + 48);
    pyCtx.moveTo(114, y);
    pyCtx.lineTo(14, y + 48);
    pyCtx.stroke();
  }
  const pylonLatticeMap = register(new THREE.CanvasTexture(pyCanvas), true);
  pylonLatticeMap.wrapS = THREE.ClampToEdgeWrapping;
  pylonLatticeMap.wrapT = THREE.RepeatWrapping;

  // =========================================================================
  // 9. START / FINISH CYBER GATE ROAD LINE
  // =========================================================================
  const sfCanvas = document.createElement('canvas');
  sfCanvas.width = 512;
  sfCanvas.height = 128;
  const sfCtx = sfCanvas.getContext('2d')!;
  const cols = 16;
  const rows = 4;
  const cw = 512 / cols;
  const ch = 128 / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      sfCtx.fillStyle = (r + c) % 2 === 0 ? '#67e8f9' : '#0f172a';
      sfCtx.fillRect(c * cw, r * ch, cw, ch);
    }
  }
  sfCtx.fillStyle = '#fb923c';
  sfCtx.fillRect(0, 0, 512, 8);
  sfCtx.fillRect(0, 120, 512, 8);
  const startFinishMap = register(new THREE.CanvasTexture(sfCanvas), true);

  return {
    roadAlbedo,
    roadRoughness,
    roadEmissive,
    kerbAlbedo,
    kerbEmissive,
    barrierAlbedo,
    barrierEmissive,
    fasciaAlbedo,
    fasciaEmissive,
    archHudAlbedo,
    archHudEmissive,
    archHexMap,
    waveformScreen,
    emblemYMap,
    sidePodDialMap,
    hexTriEmblemMap,
    pylonLatticeMap,
    startFinishMap,
    louverPodMap,
    dispose: () => {
      allTextures.forEach((t) => t.dispose());
    },
  };
}
