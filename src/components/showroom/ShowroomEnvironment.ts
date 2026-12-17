import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';

export interface ShowroomEnvironmentHandle {
  root: THREE.Group;
  setAccentColor: (hex: string) => void;
  triggerSelectionPulse: () => void;
  update: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

function createReferenceShowroomTextures(maxAnisotropy: number): {
  tiledFloorMap: THREE.CanvasTexture;
  tiledFloorRoughness: THREE.CanvasTexture;
  stageDeckMap: THREE.CanvasTexture;
  flutedMetalMap: THREE.CanvasTexture;
  flutedBumpMap: THREE.CanvasTexture;
  woodSlatMap: THREE.CanvasTexture;
  skylineBackdropMap: THREE.CanvasTexture;
  shadowMap: THREE.CanvasTexture;
  particleTex: THREE.CanvasTexture;
} {
  // 1. Reference Polished Charcoal Concrete Square-Tile Floor (2x2 tiles per repeat)
  const fSize = 1024;
  const fCanvas = document.createElement('canvas');
  fCanvas.width = fSize;
  fCanvas.height = fSize;
  const fCtx = fCanvas.getContext('2d')!;

  fCtx.fillStyle = '#171b24';
  fCtx.fillRect(0, 0, fSize, fSize);

  // Subtle concrete troweled tonal mottling
  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * fSize;
    const y = Math.random() * fSize;
    const r = 4 + Math.random() * 22;
    const lum = 18 + Math.floor(Math.random() * 20);
    fCtx.fillStyle = `rgba(${lum}, ${lum + 3}, ${lum + 8}, 0.14)`;
    fCtx.beginPath();
    fCtx.arc(x, y, r, 0, Math.PI * 2);
    fCtx.fill();
  }

  // Crisp light-grey/slate tile expansion seams matching reference photos
  fCtx.strokeStyle = 'rgba(195, 208, 226, 0.36)';
  fCtx.lineWidth = 3;
  for (const offset of [0, fSize * 0.5]) {
    fCtx.beginPath();
    fCtx.moveTo(offset, 0);
    fCtx.lineTo(offset, fSize);
    fCtx.stroke();

    fCtx.beginPath();
    fCtx.moveTo(0, offset);
    fCtx.lineTo(fSize, offset);
    fCtx.stroke();
  }

  // Subtle secondary hairline score lines
  fCtx.strokeStyle = 'rgba(100, 116, 139, 0.14)';
  fCtx.lineWidth = 1.5;
  for (const offset of [fSize * 0.25, fSize * 0.75]) {
    fCtx.beginPath();
    fCtx.moveTo(offset, 0);
    fCtx.lineTo(offset, fSize);
    fCtx.stroke();
    fCtx.beginPath();
    fCtx.moveTo(0, offset);
    fCtx.lineTo(fSize, offset);
    fCtx.stroke();
  }

  const tiledFloorMap = new THREE.CanvasTexture(fCanvas);
  tiledFloorMap.colorSpace = THREE.SRGBColorSpace;
  tiledFloorMap.wrapS = THREE.RepeatWrapping;
  tiledFloorMap.wrapT = THREE.RepeatWrapping;
  tiledFloorMap.repeat.set(5, 5);
  tiledFloorMap.anisotropy = maxAnisotropy;

  // 2. Floor Roughness Variation Map (polished concrete micro-sheen)
  const rCanvas = document.createElement('canvas');
  rCanvas.width = 512;
  rCanvas.height = 512;
  const rCtx = rCanvas.getContext('2d')!;
  rCtx.fillStyle = '#282828';
  rCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 24 + Math.floor(Math.random() * 34);
    rCtx.fillStyle = `rgb(${v},${v},${v})`;
    rCtx.fillRect(x, y, 8 + Math.random() * 14, 3);
  }
  const tiledFloorRoughness = new THREE.CanvasTexture(rCanvas);
  tiledFloorRoughness.wrapS = THREE.RepeatWrapping;
  tiledFloorRoughness.wrapT = THREE.RepeatWrapping;
  tiledFloorRoughness.repeat.set(5, 5);
  tiledFloorRoughness.anisotropy = maxAnisotropy;

  // 3. Central Rectangular Display Stage Texture (Dark Polished Architectural Slate + Seams)
  const sSize = 1024;
  const sCanvas = document.createElement('canvas');
  sCanvas.width = sSize;
  sCanvas.height = sSize;
  const sCtx = sCanvas.getContext('2d')!;

  const stageGrad = sCtx.createRadialGradient(512, 512, 40, 512, 512, 620);
  stageGrad.addColorStop(0, '#1e2430');
  stageGrad.addColorStop(0.65, '#131722');
  stageGrad.addColorStop(1, '#0b0e15');
  sCtx.fillStyle = stageGrad;
  sCtx.fillRect(0, 0, sSize, sSize);

  // Subtle architectural tile seams across stage deck
  sCtx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
  sCtx.lineWidth = 2;
  for (const frac of [0.25, 0.5, 0.75]) {
    sCtx.beginPath();
    sCtx.moveTo(sSize * frac, 0);
    sCtx.lineTo(sSize * frac, sSize);
    sCtx.stroke();

    sCtx.beginPath();
    sCtx.moveTo(0, sSize * frac);
    sCtx.lineTo(sSize, sSize * frac);
    sCtx.stroke();
  }

  // Subtle recessed holographic center reticle on deck
  sCtx.strokeStyle = 'rgba(56, 189, 248, 0.24)';
  sCtx.lineWidth = 2;
  sCtx.beginPath();
  sCtx.arc(512, 512, 340, 0, Math.PI * 2);
  sCtx.stroke();

  const stageDeckMap = new THREE.CanvasTexture(sCanvas);
  stageDeckMap.colorSpace = THREE.SRGBColorSpace;
  stageDeckMap.anisotropy = maxAnisotropy;

  // 4. Fluted Champagne-Titanium Metallic Wall Panels (Reference Left Gallery Bays)
  const mCanvas = document.createElement('canvas');
  mCanvas.width = 512;
  mCanvas.height = 512;
  const mCtx = mCanvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = 512;
  bCanvas.height = 512;
  const bCtx = bCanvas.getContext('2d')!;

  const flutes = 32;
  const fw = 512 / flutes;
  for (let i = 0; i < flutes; i++) {
    const x = i * fw;
    const g = mCtx.createLinearGradient(x, 0, x + fw, 0);
    g.addColorStop(0, '#181518');
    g.addColorStop(0.35, '#3b3332');
    g.addColorStop(0.55, '#4c4340');
    g.addColorStop(1, '#141114');
    mCtx.fillStyle = g;
    mCtx.fillRect(x, 0, fw + 0.5, 512);

    const bg = bCtx.createLinearGradient(x, 0, x + fw, 0);
    bg.addColorStop(0, '#202020');
    bg.addColorStop(0.5, '#f0f0f0');
    bg.addColorStop(1, '#202020');
    bCtx.fillStyle = bg;
    bCtx.fillRect(x, 0, fw + 0.5, 512);
  }

  // Subtle vertical grazing light wash top & bottom
  const wash = mCtx.createLinearGradient(0, 0, 0, 512);
  wash.addColorStop(0, 'rgba(255, 224, 185, 0.14)');
  wash.addColorStop(0.25, 'rgba(255, 255, 255, 0.0)');
  wash.addColorStop(0.75, 'rgba(139, 92, 246, 0.04)');
  wash.addColorStop(1, 'rgba(217, 70, 239, 0.12)');
  mCtx.fillStyle = wash;
  mCtx.fillRect(0, 0, 512, 512);

  const flutedMetalMap = new THREE.CanvasTexture(mCanvas);
  flutedMetalMap.colorSpace = THREE.SRGBColorSpace;
  flutedMetalMap.wrapS = THREE.RepeatWrapping;
  flutedMetalMap.repeat.set(2, 1);
  flutedMetalMap.anisotropy = maxAnisotropy;

  const flutedBumpMap = new THREE.CanvasTexture(bCanvas);
  flutedBumpMap.wrapS = THREE.RepeatWrapping;
  flutedBumpMap.repeat.set(2, 1);

  // 5. Warm Dark Walnut / Bronze Timber Slat Texture (Reference Side Slats)
  const wCanvas = document.createElement('canvas');
  wCanvas.width = 256;
  wCanvas.height = 512;
  const wCtx = wCanvas.getContext('2d')!;
  wCtx.fillStyle = '#3d281c';
  wCtx.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 420; i++) {
    const gx = Math.random() * 256;
    const gw = 1 + Math.random() * 3;
    wCtx.fillStyle = i % 2 === 0 ? 'rgba(22, 12, 7, 0.35)' : 'rgba(116, 76, 48, 0.22)';
    wCtx.fillRect(gx, 0, gw, 512);
  }
  const woodSlatMap = new THREE.CanvasTexture(wCanvas);
  woodSlatMap.colorSpace = THREE.SRGBColorSpace;
  woodSlatMap.anisotropy = maxAnisotropy;

  // 6. Exterior Dusk-Neon Architectural Backdrop (seen through Rear/Front Glass Portals)
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 1024;
  skyCanvas.height = 512;
  const skyCtx = skyCanvas.getContext('2d')!;
  const sg = skyCtx.createLinearGradient(0, 0, 0, 512);
  sg.addColorStop(0, '#04060e');
  sg.addColorStop(0.55, '#0c1228');
  sg.addColorStop(0.85, '#191233');
  sg.addColorStop(1, '#090b12');
  skyCtx.fillStyle = sg;
  skyCtx.fillRect(0, 0, 1024, 512);

  // Distant lit architectural gallery piers outside glass
  for (let i = 0; i < 20; i++) {
    const bx = i * 54 + 8;
    const bh = 120 + ((i * 73) % 190);
    skyCtx.fillStyle = '#070a14';
    skyCtx.fillRect(bx, 512 - bh, 38, bh);
    skyCtx.fillStyle =
      i % 4 === 0
        ? 'rgba(0, 240, 255, 0.6)'
        : i % 4 === 1
          ? 'rgba(232, 28, 255, 0.55)'
          : i % 4 === 2
            ? 'rgba(59, 130, 246, 0.55)'
            : 'rgba(255, 36, 66, 0.5)';
    skyCtx.fillRect(bx + 2, 512 - bh, 34, 3);
  }
  const skylineBackdropMap = new THREE.CanvasTexture(skyCanvas);
  skylineBackdropMap.colorSpace = THREE.SRGBColorSpace;
  skylineBackdropMap.anisotropy = maxAnisotropy;

  // 7. Radial Contact Shadow under Vehicle
  const csCanvas = document.createElement('canvas');
  csCanvas.width = 512;
  csCanvas.height = 512;
  const csCtx = csCanvas.getContext('2d')!;
  const cg = csCtx.createRadialGradient(256, 256, 16, 256, 256, 242);
  cg.addColorStop(0, 'rgba(0, 0, 0, 0.94)');
  cg.addColorStop(0.55, 'rgba(0, 0, 0, 0.58)');
  cg.addColorStop(0.84, 'rgba(0, 0, 0, 0.16)');
  cg.addColorStop(1, 'rgba(0, 0, 0, 0)');
  csCtx.fillStyle = cg;
  csCtx.fillRect(0, 0, 512, 512);
  const shadowMap = new THREE.CanvasTexture(csCanvas);
  shadowMap.colorSpace = THREE.SRGBColorSpace;

  // 8. Soft Luminous Particle Sprite
  const pCanvas = document.createElement('canvas');
  pCanvas.width = 64;
  pCanvas.height = 64;
  const pCtx = pCanvas.getContext('2d')!;
  const pg = pCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
  pg.addColorStop(0, 'rgba(255, 255, 255, 1)');
  pg.addColorStop(0.35, 'rgba(255, 255, 255, 0.55)');
  pg.addColorStop(1, 'rgba(255, 255, 255, 0)');
  pCtx.fillStyle = pg;
  pCtx.fillRect(0, 0, 64, 64);
  const particleTex = new THREE.CanvasTexture(pCanvas);
  particleTex.colorSpace = THREE.SRGBColorSpace;

  return {
    tiledFloorMap,
    tiledFloorRoughness,
    stageDeckMap,
    flutedMetalMap,
    flutedBumpMap,
    woodSlatMap,
    skylineBackdropMap,
    shadowMap,
    particleTex,
  };
}

function createAnimatedGradientPanelMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uAccentTint: { value: new THREE.Color('#00f0ff') },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uAccentTint;
      varying vec2 vUv;

      vec3 palette(float t) {
        vec3 cBlue = vec3(0.08, 0.42, 0.98);
        vec3 cCyan = vec3(0.02, 0.88, 0.98);
        vec3 cPurple = vec3(0.54, 0.16, 0.96);
        vec3 cMagenta = vec3(0.92, 0.14, 0.88);
        vec3 cPink = vec3(0.98, 0.18, 0.56);
        vec3 cRed = vec3(0.94, 0.16, 0.28);

        float x = fract(t) * 6.0;
        if (x < 1.0) return mix(cBlue, cCyan, x);
        if (x < 2.0) return mix(cCyan, cPurple, x - 1.0);
        if (x < 3.0) return mix(cPurple, cMagenta, x - 2.0);
        if (x < 4.0) return mix(cMagenta, cPink, x - 3.0);
        if (x < 5.0) return mix(cPink, cRed, x - 4.0);
        return mix(cRed, cBlue, x - 5.0);
      }

      void main() {
        float wave = sin(vUv.x * 4.5 - uTime * 0.5) * 0.08 + cos(vUv.y * 3.0 + uTime * 0.35) * 0.06;
        vec3 gradCol = palette(vUv.x * 0.65 + vUv.y * 0.25 + uTime * 0.06 + wave);
        gradCol = mix(gradCol, uAccentTint, 0.16);

        float louvers = 0.84 + 0.16 * smoothstep(0.0, 0.28, abs(fract(vUv.x * 20.0) - 0.5));
        float edgeX = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
        float edgeY = smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.92, vUv.y);
        float mask = edgeX * edgeY;

        vec3 finalColor = gradCol * louvers * (0.3 + 0.28 * mask);
        gl_FragColor = vec4(finalColor, 0.86 * mask + 0.1);
      }
    `,
    transparent: true,
    depthWrite: false,
  });
}

export function createShowroomEnvironment(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
  initialAccentHex: string,
): ShowroomEnvironmentHandle {
  const root = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const reflectors: Reflector[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };

  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const {
    tiledFloorMap,
    tiledFloorRoughness,
    stageDeckMap,
    flutedMetalMap,
    flutedBumpMap,
    woodSlatMap,
    skylineBackdropMap,
    shadowMap,
    particleTex,
  } = createReferenceShowroomTextures(maxAniso);

  [
    tiledFloorMap,
    tiledFloorRoughness,
    stageDeckMap,
    flutedMetalMap,
    flutedBumpMap,
    woodSlatMap,
    skylineBackdropMap,
    shadowMap,
    particleTex,
  ].forEach(trackTex);

  // =========================================================================
  // SHARED ARCHITECTURAL MATERIALS (Reference Dark Steel, Timber, Titanium, Glass)
  // =========================================================================
  const blackSteelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#0c0f16'),
      metalness: 0.78,
      roughness: 0.38,
      envMapIntensity: 0.55,
    }),
  );

  const darkCharcoalSoffitMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#090b10'),
      metalness: 0.4,
      roughness: 0.68,
      envMapIntensity: 0.4,
    }),
  );

  const brushedTitaniumMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#1a202e'),
      metalness: 0.8,
      roughness: 0.3,
      envMapIntensity: 0.65,
    }),
  );

  const woodSlatMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: woodSlatMap,
      roughness: 0.52,
      metalness: 0.12,
      envMapIntensity: 0.45,
    }),
  );

  const flutedPanelMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: flutedMetalMap,
      bumpMap: flutedBumpMap,
      bumpScale: 0.04,
      metalness: 0.58,
      roughness: 0.44,
      envMapIntensity: 0.55,
    }),
  );

  const glassPaneMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#0b1628'),
      metalness: 0.12,
      roughness: 0.1,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      side: THREE.DoubleSide,
      envMapIntensity: 0.75,
    }),
  );

  // Crisp Saturated Emissive Light & Neon Materials (no HDR overdriving / no bloom washout)
  const makeNeonMat = (hex: string, intensity = 1.08) =>
    trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(hex).multiplyScalar(intensity),
      }),
    );

  const studioWhiteMat = makeNeonMat('#eaf2ff', 0.92);
  const warmWhiteMat = makeNeonMat('#ffe0b2', 0.85);
  const neonCyanMat = makeNeonMat('#00e5ff', 1.12);
  const neonBlueMat = makeNeonMat('#2563ff', 1.18);
  const neonPurpleMat = makeNeonMat('#8b5cf6', 1.12);
  const neonMagentaMat = makeNeonMat('#e81cff', 1.1);
  const neonPinkMat = makeNeonMat('#ff2a85', 1.1);
  const neonRedMat = makeNeonMat('#ff2442', 1.1);
  const neonAccentMat = makeNeonMat(initialAccentHex, 1.08);

  const targetAccentColor = new THREE.Color(initialAccentHex);
  const currentAccentColor = new THREE.Color(initialAccentHex);

  // =========================================================================
  // 1. REFERENCE POLISHED TILED FLOOR & REFLECTIVE CENTRAL DISPLAY STAGE
  // =========================================================================
  if (!isSoftwareGl) {
    const outerReflectorGeo = trackGeo(new THREE.PlaneGeometry(25.2, 27.2));
    const outerReflector = new Reflector(outerReflectorGeo, {
      clipBias: 0.003,
      textureWidth: 1024,
      textureHeight: 1024,
      color: 0x131720,
    });
    outerReflector.rotation.x = -Math.PI / 2;
    outerReflector.position.y = -0.128;
    root.add(outerReflector);
    reflectors.push(outerReflector);

    const stageReflectorGeo = trackGeo(new THREE.PlaneGeometry(6.2, 8.8));
    const stageReflector = new Reflector(stageReflectorGeo, {
      clipBias: 0.002,
      textureWidth: 1024,
      textureHeight: 1024,
      color: 0x171c26,
    });
    stageReflector.rotation.x = -Math.PI / 2;
    stageReflector.position.y = -0.005;
    root.add(stageReflector);
    reflectors.push(stageReflector);
  }

  // Main Tiled Concrete Floor (Y = -0.12m)
  const mainFloorGeo = trackGeo(new THREE.PlaneGeometry(25.4, 27.4));
  mainFloorGeo.rotateX(-Math.PI / 2);
  const mainFloorMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#202631'),
      map: tiledFloorMap,
      roughnessMap: tiledFloorRoughness,
      roughness: 0.26,
      metalness: 0.25,
      clearcoat: 0.65,
      clearcoatRoughness: 0.16,
      envMapIntensity: 0.5,
      transparent: !isSoftwareGl,
      opacity: isSoftwareGl ? 1.0 : 0.84,
    }),
  );
  const mainFloor = new THREE.Mesh(mainFloorGeo, mainFloorMat);
  mainFloor.position.y = -0.12;
  mainFloor.receiveShadow = true;
  root.add(mainFloor);

  // Hero Display Stage Deck (Top flush at Y = 0.00m, matching reference dark reflective bay)
  const stageW = 6.2;
  const stageD = 8.8;
  const stageDeckGeo = trackGeo(new THREE.PlaneGeometry(stageW, stageD));
  stageDeckGeo.rotateX(-Math.PI / 2);
  const stageDeckMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#191f2a'),
      map: stageDeckMap,
      roughnessMap: tiledFloorRoughness,
      roughness: 0.2,
      metalness: 0.26,
      clearcoat: 0.72,
      clearcoatRoughness: 0.14,
      envMapIntensity: 0.55,
      transparent: !isSoftwareGl,
      opacity: isSoftwareGl ? 1.0 : 0.82,
    }),
  );
  const stageDeck = new THREE.Mesh(stageDeckGeo, stageDeckMat);
  stageDeck.position.y = 0.0;
  stageDeck.receiveShadow = true;
  root.add(stageDeck);

  // Beveled Stage Curb Frame stepping down from Y = 0.00m to Y = -0.12m
  const stageCurbShape = new THREE.Shape();
  const cw = stageW / 2 + 0.24;
  const cd = stageD / 2 + 0.24;
  stageCurbShape.moveTo(-cw, -cd);
  stageCurbShape.lineTo(cw, -cd);
  stageCurbShape.lineTo(cw, cd);
  stageCurbShape.lineTo(-cw, cd);
  stageCurbShape.closePath();

  const innerHole = new THREE.Path();
  innerHole.moveTo(-stageW / 2, -stageD / 2);
  innerHole.lineTo(stageW / 2, -stageD / 2);
  innerHole.lineTo(stageW / 2, stageD / 2);
  innerHole.lineTo(-stageW / 2, stageD / 2);
  innerHole.closePath();
  stageCurbShape.holes.push(innerHole);

  const stageCurbGeo = trackGeo(
    new THREE.ExtrudeGeometry(stageCurbShape, {
      depth: 0.1,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.04,
      bevelSegments: 2,
    }),
  );
  stageCurbGeo.rotateX(Math.PI / 2);
  const stageCurb = new THREE.Mesh(stageCurbGeo, brushedTitaniumMat);
  stageCurb.position.y = -0.002;
  stageCurb.receiveShadow = true;
  root.add(stageCurb);

  // Signature Illuminated Stage Perimeter Strip (Matches warm/white border in reference + neon accent halo)
  const addStageEdgeStrip = (
    w: number,
    d: number,
    y: number,
    thickness: number,
    mat: THREE.Material,
  ) => {
    const north = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, thickness, thickness)), mat);
    north.position.set(0, y, -d / 2);
    const south = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, thickness, thickness)), mat);
    south.position.set(0, y, d / 2);
    const west = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(thickness, thickness, d)), mat);
    west.position.set(-w / 2, y, 0);
    const east = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(thickness, thickness, d)), mat);
    east.position.set(w / 2, y, 0);
    root.add(north, south, west, east);
  };

  // Inner reference warm-white illuminated floor kerb line + outer futuristic neon accent line
  addStageEdgeStrip(stageW + 0.1, stageD + 0.1, 0.006, 0.032, warmWhiteMat);
  addStageEdgeStrip(stageW + 0.52, stageD + 0.52, -0.112, 0.03, neonAccentMat);

  // Subtle Red Corner Anchor Accents at the 4 corners of the Stage Frame
  const cornerMarkerGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.024, 0.08));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const m1 = new THREE.Mesh(cornerMarkerGeo, neonRedMat);
      m1.position.set(sx * (stageW / 2 + 0.26), -0.105, sz * (stageD / 2 + 0.26));
      root.add(m1);
    }
  }

  // Subtle Rotating Segmented Turntable Ring embedded flush inside Stage Deck
  const ringSegCount = 24;
  const ringSegGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.006, 0.045));
  const stageOrbitRing = new THREE.InstancedMesh(ringSegGeo, neonCyanMat, ringSegCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < ringSegCount; i++) {
    const a = (i / ringSegCount) * Math.PI * 2;
    const r = 2.75;
    dummy.position.set(Math.cos(a) * r, 0.004, Math.sin(a) * r);
    dummy.rotation.set(0, -a + Math.PI / 2, 0);
    dummy.scale.set(i % 2 === 0 ? 1.1 : 0.6, 1, 1);
    dummy.updateMatrix();
    stageOrbitRing.setMatrixAt(i, dummy.matrix);
  }
  stageOrbitRing.instanceMatrix.needsUpdate = true;
  stageOrbitRing.computeBoundingSphere();
  root.add(stageOrbitRing);

  // Selection Pulse Wave expanding across Stage Deck
  const pulseWaveGeo = trackGeo(new THREE.RingGeometry(2.5, 3.05, 64));
  pulseWaveGeo.rotateX(-Math.PI / 2);
  const pulseWaveMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(initialAccentHex),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const pulseWaveMesh = new THREE.Mesh(pulseWaveGeo, pulseWaveMat);
  pulseWaveMesh.position.y = 0.01;
  root.add(pulseWaveMesh);

  // Contact Shadow directly beneath Vehicle (Y = +0.002m)
  const contactGeo = trackGeo(new THREE.PlaneGeometry(3.4, 6.0));
  contactGeo.rotateX(-Math.PI / 2);
  const contactMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: shadowMap,
      transparent: true,
      depthWrite: false,
    }),
  );
  const contactShadow = new THREE.Mesh(contactGeo, contactMat);
  contactShadow.position.y = 0.002;
  root.add(contactShadow);

  // Recessed Neon Floor Conduits radiating across Outer Tiled Concrete Floor (Y = -0.114m)
  const floorChannels: Array<{ pos: [number, number, number]; size: [number, number, number]; mat: THREE.Material }> = [
    { pos: [-7.2, -0.114, 0], size: [7.6, 0.012, 0.06], mat: neonPurpleMat },
    { pos: [7.2, -0.114, 0], size: [7.6, 0.012, 0.06], mat: neonCyanMat },
    { pos: [0, -0.114, -8.8], size: [0.06, 0.012, 8.2], mat: neonBlueMat },
    { pos: [0, -0.114, 8.8], size: [0.06, 0.012, 8.2], mat: neonPinkMat },
    { pos: [-7.6, -0.114, -7.8], size: [5.4, 0.012, 0.05], mat: neonCyanMat },
    { pos: [7.6, -0.114, -7.8], size: [5.4, 0.012, 0.05], mat: neonMagentaMat },
    { pos: [-7.6, -0.114, 7.8], size: [5.4, 0.012, 0.05], mat: neonBlueMat },
    { pos: [7.6, -0.114, 7.8], size: [5.4, 0.012, 0.05], mat: neonRedMat },
  ];
  for (const fc of floorChannels) {
    const m = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(...fc.size)), fc.mat);
    m.position.set(...fc.pos);
    root.add(m);
  }

  // =========================================================================
  // 2. REFERENCE CEILING STRUCTURE (Dark Ribbed Slats + Rectangular Light Frame + Linear Bars)
  // =========================================================================
  const ceilingGroup = new THREE.Group();
  root.add(ceilingGroup);

  // Dark Ceiling Deck Soffit (Y = 7.22m)
  const ceilingDeckGeo = trackGeo(new THREE.PlaneGeometry(25.8, 27.8));
  ceilingDeckGeo.rotateX(Math.PI / 2);
  const ceilingDeck = new THREE.Mesh(ceilingDeckGeo, darkCharcoalSoffitMat);
  ceilingDeck.position.y = 7.22;
  ceilingGroup.add(ceilingDeck);

  // Parallel Dark Industrial Ceiling Louvers/Beams (26 slats running front-to-back, matching reference ceiling)
  const slatBeamCount = 26;
  const ceilingBeamGeo = trackGeo(new THREE.BoxGeometry(0.16, 0.34, 26.8));
  const ceilingBeams = new THREE.InstancedMesh(ceilingBeamGeo, blackSteelMat, slatBeamCount);
  for (let i = 0; i < slatBeamCount; i++) {
    const bx = -11.5 + (i / (slatBeamCount - 1)) * 23.0;
    dummy.position.set(bx, 6.96, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    ceilingBeams.setMatrixAt(i, dummy.matrix);
  }
  ceilingBeams.instanceMatrix.needsUpdate = true;
  ceilingBeams.computeBoundingSphere();
  ceilingGroup.add(ceilingBeams);

  // Signature Central Rectangular Overhead Studio Light Frame (matching reflection on windshield/hood)
  const lightBoxW = 4.8;
  const lightBoxD = 7.4;
  const lightBoxY = 6.72;

  const addCeilingRectFrame = (
    w: number,
    d: number,
    y: number,
    barThick: number,
    mat: THREE.Material,
  ) => {
    const f1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, barThick, barThick)), mat);
    f1.position.set(0, y, -d / 2);
    const f2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, barThick, barThick)), mat);
    f2.position.set(0, y, d / 2);
    const f3 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(barThick, barThick, d)), mat);
    f3.position.set(-w / 2, y, 0);
    const f4 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(barThick, barThick, d)), mat);
    f4.position.set(w / 2, y, 0);
    ceilingGroup.add(f1, f2, f3, f4);
  };

  // Structural dark steel bezel + crisp white studio frame + outer neon cyan/magenta halo
  addCeilingRectFrame(lightBoxW + 0.28, lightBoxD + 0.28, lightBoxY + 0.08, 0.16, blackSteelMat);
  addCeilingRectFrame(lightBoxW, lightBoxD, lightBoxY, 0.08, studioWhiteMat);
  addCeilingRectFrame(lightBoxW + 0.65, lightBoxD + 0.65, lightBoxY + 0.02, 0.045, neonCyanMat);
  addCeilingRectFrame(lightBoxW + 1.15, lightBoxD + 1.15, lightBoxY + 0.04, 0.035, neonPurpleMat);

  // Flanking Parallel Linear Ceiling Light Tubes (matching reference upper-left/right ceiling bars)
  const sideTubeZLen = 20.5;
  const ceilingNeonRails: Array<{ x: number; mat: THREE.Material }> = [
    { x: -6.2, mat: studioWhiteMat },
    { x: -6.55, mat: neonBlueMat },
    { x: -9.4, mat: neonMagentaMat },
    { x: 6.2, mat: studioWhiteMat },
    { x: 6.55, mat: neonCyanMat },
    { x: 9.4, mat: neonPinkMat },
  ];
  for (const rail of ceilingNeonRails) {
    const m = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.06, 0.05, sideTubeZLen)),
      rail.mat,
    );
    m.position.set(rail.x, 6.74, 0);
    ceilingGroup.add(m);
  }

  // Animated Overhead Neon Light Bars sweeping subtly in brightness along Ceiling Bays
  const animCeilingBarCount = 8;
  const animCeilingBars: THREE.Mesh[] = [];
  const animCeilingBarMats: THREE.MeshBasicMaterial[] = [];
  const animBarColors = ['#00f0ff', '#2563ff', '#8b5cf6', '#e81cff', '#ff2a85', '#ff2442', '#00f0ff', '#8b5cf6'];
  for (let i = 0; i < animCeilingBarCount; i++) {
    const bz = -10.5 + (i / (animCeilingBarCount - 1)) * 21.0;
    const mat = trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(animBarColors[i]),
      }),
    );
    animCeilingBarMats.push(mat);
    const bar = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(4.2, 0.032, 0.05)),
      mat,
    );
    bar.position.set(i % 2 === 0 ? -8.0 : 8.0, 6.76, bz);
    animCeilingBars.push(bar);
    ceilingGroup.add(bar);
  }

  // =========================================================================
  // 3. EXACT REFERENCE WALLS + FUTURISTIC NEON ARCHITECTURE (4 Distinct Walls)
  // =========================================================================

  // -------------------------------------------------------------------------
  // WALL A (+X = +12.4m): Vertical Slatted Timber/Bronze Louver Wall & Glowing Light Columns
  // (Reproduces the iconic slatted background in side-profile reference views)
  // -------------------------------------------------------------------------
  const rightBacking = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(27.4, 7.4)),
    darkCharcoalSoffitMat,
  );
  rightBacking.rotation.y = -Math.PI / 2;
  rightBacking.position.set(12.45, 3.55, 0);
  root.add(rightBacking);

  // Lower architectural stone/metal plinth curb along +X wall
  const rightPlinth = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.45, 0.24, 27.2)),
    brushedTitaniumMat,
  );
  rightPlinth.position.set(12.2, 0.0, 0);
  root.add(rightPlinth);

  const rightPlinthNeon = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.05, 0.04, 26.8)),
    neonCyanMat,
  );
  rightPlinthNeon.position.set(11.96, 0.08, 0);
  root.add(rightPlinthNeon);

  // 84 Vertical Architectural Wood/Bronze Slats along +X Wall
  const slatCount = 84;
  const wallSlatGeo = trackGeo(new THREE.BoxGeometry(0.14, 6.85, 0.095));
  const wallSlats = new THREE.InstancedMesh(wallSlatGeo, woodSlatMat, slatCount);
  for (let i = 0; i < slatCount; i++) {
    const sz = -12.6 + (i / (slatCount - 1)) * 25.2;
    dummy.position.set(12.28, 3.5, sz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    wallSlats.setMatrixAt(i, dummy.matrix);
  }
  wallSlats.instanceMatrix.needsUpdate = true;
  wallSlats.computeBoundingSphere();
  root.add(wallSlats);

  // Tall Steel Column Pilasters + Bright Illuminated Vertical Light Pillars (center Z=0 matches photo!)
  const rightPillarZs = [-9.6, -4.8, 0, 4.8, 9.6];
  for (let i = 0; i < rightPillarZs.length; i++) {
    const pz = rightPillarZs[i];
    const pilaster = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.38, 7.2, 0.38)),
      blackSteelMat,
    );
    pilaster.position.set(12.14, 3.5, pz);
    root.add(pilaster);

    const lightMat = i === 2 ? studioWhiteMat : i % 2 === 0 ? neonCyanMat : neonBlueMat;
    const vertLight = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.06, 6.85, 0.11)),
      lightMat,
    );
    vertLight.position.set(11.93, 3.5, pz);
    root.add(vertLight);
  }

  // Upper Cove Grazing Light Strip along +X Wall
  const rightTopNeon = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.06, 0.05, 26.8)),
    neonPurpleMat,
  );
  rightTopNeon.position.set(12.0, 6.88, 0);
  root.add(rightTopNeon);

  // -------------------------------------------------------------------------
  // WALL B (-X = -12.4m): Fluted Metallic Gallery Bays (Z=-12..+3.5) + Illuminated Glass Vitrine (Z=+4..+11.5)
  // (Reproduces the left fluted metallic bays & right trophy vitrine from reference 3/4 views)
  // -------------------------------------------------------------------------
  const leftBacking = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(27.4, 7.4)),
    darkCharcoalSoffitMat,
  );
  leftBacking.rotation.y = Math.PI / 2;
  leftBacking.position.set(-12.45, 3.55, 0);
  root.add(leftBacking);

  // 3 Fluted Brushed-Titanium Architectural Bays framed by Black Steel Mullions
  const flutedBayZs = [-9.6, -5.2, -0.8];
  const flutedBayGeo = trackGeo(new THREE.BoxGeometry(0.12, 6.45, 3.9));
  for (let i = 0; i < flutedBayZs.length; i++) {
    const bz = flutedBayZs[i];
    const panel = new THREE.Mesh(flutedBayGeo, flutedPanelMat);
    panel.position.set(-12.28, 3.45, bz);
    root.add(panel);

    // Top & Bottom Grazing Cove Neon Bars (Purple / Magenta / Warm-White)
    const topStrip = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.06, 0.05, 3.8)),
      i === 1 ? warmWhiteMat : neonMagentaMat,
    );
    topStrip.position.set(-12.16, 6.66, bz);
    const botStrip = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.06, 0.04, 3.8)),
      neonPurpleMat,
    );
    botStrip.position.set(-12.16, 0.22, bz);
    root.add(topStrip, botStrip);
  }

  // Black Steel Mullions separating Fluted Bays
  for (const mz of [-11.8, -7.4, -3.0, 1.4]) {
    const mullion = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.36, 7.2, 0.28)),
      blackSteelMat,
    );
    mullion.position.set(-12.14, 3.5, mz);
    root.add(mullion);

    const accentStrip = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.04, 6.7, 0.06)),
      neonVioletMat(neonPurpleMat, neonPinkMat, mz),
    );
    accentStrip.position.set(-11.94, 3.5, mz);
    root.add(accentStrip);
  }

  // Illuminated Glass Display Vitrine Wall (-X = -12.1m, Z = +2.6m to +11.4m)
  const vitrineGroup = new THREE.Group();
  vitrineGroup.position.set(-12.05, 0, 7.0);
  root.add(vitrineGroup);

  const vitrineCabinet = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.62, 5.4, 8.2)),
    darkCharcoalSoffitMat,
  );
  vitrineCabinet.position.set(-0.25, 2.75, 0);
  vitrineGroup.add(vitrineCabinet);

  // Outer sleek dark steel cabinet frame
  const vitrineTopFrame = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.76, 0.16, 8.4)),
    blackSteelMat,
  );
  vitrineTopFrame.position.set(-0.18, 5.45, 0);
  const vitrineBotFrame = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.76, 0.34, 8.4)),
    blackSteelMat,
  );
  vitrineBotFrame.position.set(-0.18, 0.05, 0);
  vitrineGroup.add(vitrineTopFrame, vitrineBotFrame);

  // 4 Illuminated Display Shelves inside Glass Vitrine
  for (let s = 0; s < 4; s++) {
    const sy = 1.05 + s * 1.1;
    const shelf = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.55, 0.05, 7.8)),
      brushedTitaniumMat,
    );
    shelf.position.set(-0.12, sy, 0);
    const shelfEdge = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.03, 0.03, 7.75)),
      s % 2 === 0 ? warmWhiteMat : neonCyanMat,
    );
    shelfEdge.position.set(0.16, sy, 0);
    vitrineGroup.add(shelf, shelfEdge);

    // Stylized speedform automotive sculptures & trophies on illuminated shelves
    for (let k = 0; k < 5; k++) {
      const sz = -2.8 + k * 1.4;
      const sculpture = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.24, 0.16 + ((s + k) % 2) * 0.08, 0.52)),
        brushedTitaniumMat,
      );
      sculpture.position.set(-0.08, sy + 0.12, sz);
      vitrineGroup.add(sculpture);
    }
  }

  // Clear Glass Vitrine Front Pane
  const vitrineGlass = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(8.1, 5.15)),
    glassPaneMat,
  );
  vitrineGlass.rotation.y = Math.PI / 2;
  vitrineGlass.position.set(0.19, 2.75, 0);
  vitrineGroup.add(vitrineGlass);

  // -------------------------------------------------------------------------
  // WALL C (-Z = -13.4m): Monumental Steel & Glass Portal with Twin Diagonal Braces
  // (Reproduces the iconic symmetrical truss background in dead-on Front view!)
  // -------------------------------------------------------------------------
  const rearExterior = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(28.0, 8.2)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: skylineBackdropMap,
      }),
    ),
  );
  rearExterior.position.set(0, 3.8, -14.8);
  root.add(rearExterior);

  const rearGlassCurtain = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(24.4, 7.1)),
    glassPaneMat,
  );
  rearGlassCurtain.position.set(0, 3.45, -13.45);
  root.add(rearGlassCurtain);

  // Multi-Tier Steel Grid Portal & Twin Diagonal Tension Truss Braces
  const rearPortalCols = [-11.5, -7.8, -3.9, 3.9, 7.8, 11.5];
  for (const cx of rearPortalCols) {
    const col = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.32, 7.2, 0.36)),
      blackSteelMat,
    );
    col.position.set(cx, 3.5, -13.32);
    root.add(col);

    const colNeon = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.045, 6.9, 0.05)),
      Math.abs(cx) < 5 ? neonCyanMat : neonBlueMat,
    );
    colNeon.position.set(cx, 3.5, -13.12);
    root.add(colNeon);
  }

  for (const ry of [1.4, 3.55, 5.65, 6.85]) {
    const beam = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(24.6, 0.22, 0.32)),
      blackSteelMat,
    );
    beam.position.set(0, ry, -13.3);
    root.add(beam);
  }

  // Twin Signature Diagonal Structural Braces flanking the center bay (matching Front view photo)
  for (const side of [-1, 1]) {
    const diagBrace = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.18, 5.6, 0.22)),
      blackSteelMat,
    );
    diagBrace.position.set(side * 5.85, 4.4, -13.12);
    diagBrace.rotation.z = side * -0.58;
    root.add(diagBrace);

    const diagNeon = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.04, 5.5, 0.05)),
      side === -1 ? neonCyanMat : neonMagentaMat,
    );
    diagNeon.position.set(side * 5.85, 4.4, -12.99);
    diagNeon.rotation.z = side * -0.58;
    root.add(diagNeon);
  }

  // Top & Sill Neon Portal Framing at -Z
  const rearTopNeon = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(23.8, 0.05, 0.06)),
    neonBlueMat,
  );
  rearTopNeon.position.set(0, 6.72, -13.12);
  const rearSillNeon = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(23.8, 0.04, 0.06)),
    neonCyanMat,
  );
  rearSillNeon.position.set(0, 0.08, -13.12);
  root.add(rearTopNeon, rearSillNeon);

  // -------------------------------------------------------------------------
  // WALL D (+Z = +13.4m): Futuristic Curved Track-Exit Arch & Animated Gradient Light Wall
  // -------------------------------------------------------------------------
  const frontExterior = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(28.0, 8.2)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: skylineBackdropMap,
      }),
    ),
  );
  frontExterior.rotation.y = Math.PI;
  frontExterior.position.set(0, 3.8, 14.8);
  root.add(frontExterior);

  const frontGlassCurtain = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(24.4, 7.1)),
    glassPaneMat,
  );
  frontGlassCurtain.position.set(0, 3.45, 13.45);
  root.add(frontGlassCurtain);

  // Monumental Stepped Futuristic Exit Arch (+Z)
  for (let layer = 0; layer < 3; layer++) {
    const zPos = 13.2 - layer * 0.42;
    const span = 7.4 - layer * 0.8;
    const height = 5.6 - layer * 0.35;
    const frameNeon =
      layer === 0 ? neonBlueMat : layer === 1 ? neonMagentaMat : neonRedMat;

    const lPost = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.24, height, 0.24)),
      blackSteelMat,
    );
    lPost.position.set(-span / 2, height / 2 - 0.12, zPos);
    const rPost = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.24, height, 0.24)),
      blackSteelMat,
    );
    rPost.position.set(span / 2, height / 2 - 0.12, zPos);
    const lintel = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(span + 0.4, 0.24, 0.24)),
      blackSteelMat,
    );
    lintel.position.set(0, height - 0.12, zPos);

    const nL = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.05, height - 0.15, 0.05)),
      frameNeon,
    );
    nL.position.set(-span / 2 + 0.14, height / 2 - 0.12, zPos - 0.12);
    const nR = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.05, height - 0.15, 0.05)),
      frameNeon,
    );
    nR.position.set(span / 2 - 0.14, height / 2 - 0.12, zPos - 0.12);
    const nT = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(span - 0.1, 0.05, 0.05)),
      frameNeon,
    );
    nT.position.set(0, height - 0.24, zPos - 0.12);

    root.add(lPost, rPost, lintel, nL, nR, nT);
  }

  // Animated Gradient Neon Exhibition Panels flanking both portals & corners
  const animatedPanelMat = createAnimatedGradientPanelMaterial();
  materials.push(animatedPanelMat);

  const gradPanels: Array<{ pos: [number, number, number]; rotY: number; w: number; h: number }> = [
    { pos: [-9.6, 3.45, -13.08], rotY: 0, w: 3.1, h: 4.8 },
    { pos: [9.6, 3.45, -13.08], rotY: 0, w: 3.1, h: 4.8 },
    { pos: [-8.6, 3.45, 13.08], rotY: Math.PI, w: 4.2, h: 4.6 },
    { pos: [8.6, 3.45, 13.08], rotY: Math.PI, w: 4.2, h: 4.6 },
  ];
  for (const gp of gradPanels) {
    const pGroup = new THREE.Group();
    pGroup.position.set(...gp.pos);
    pGroup.rotation.y = gp.rotY;
    const screen = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(gp.w, gp.h)),
      animatedPanelMat,
    );
    const topBar = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(gp.w, 0.04, 0.06)),
      neonCyanMat,
    );
    topBar.position.y = gp.h / 2 + 0.04;
    const botBar = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(gp.w, 0.04, 0.06)),
      neonPinkMat,
    );
    botBar.position.y = -gp.h / 2 - 0.04;
    pGroup.add(screen, topBar, botBar);
    root.add(pGroup);
  }

  // =========================================================================
  // 4. CURVED ARCHITECTURAL CORNER COLUMNS & OVERHEAD VOLUMETRIC LIGHT CURTAINS
  // =========================================================================
  const cornerCoords: Array<[number, number, number, THREE.Material]> = [
    [-11.8, -12.8, Math.PI * 0.25, neonCyanMat],
    [11.8, -12.8, -Math.PI * 0.25, neonPurpleMat],
    [-11.8, 12.8, Math.PI * 0.75, neonMagentaMat],
    [11.8, 12.8, -Math.PI * 0.75, neonRedMat],
  ];
  for (const [cx, cz, ry, cMat] of cornerCoords) {
    const cornerFin = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.95, 0.95, 7.1, 16, 1, true, -Math.PI / 4, Math.PI / 2)),
      brushedTitaniumMat,
    );
    cornerFin.position.set(cx, 3.45, cz);
    cornerFin.rotation.y = ry + Math.PI;
    root.add(cornerFin);

    const vertNeon = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.06, 6.85, 0.06)),
      cMat,
    );
    vertNeon.position.set(cx * 0.93, 3.45, cz * 0.93);
    root.add(vertNeon);
  }

  // =========================================================================
  // 5. SUBTLE FLOATING LUMINOUS PARTICLES
  // =========================================================================
  const particleCount = 140;
  const particlePositions = new Float32Array(particleCount * 3);
  const particleColors = new Float32Array(particleCount * 3);
  const particleSeeds = new Float32Array(particleCount);
  const pPalette = [
    new THREE.Color('#00f0ff'),
    new THREE.Color('#e81cff'),
    new THREE.Color('#60a5fa'),
    new THREE.Color('#8b5cf6'),
    new THREE.Color('#f8fbff'),
  ];

  for (let i = 0; i < particleCount; i++) {
    // Distribute around the hall perimeter away from center car silhouette
    const side = i % 4;
    let px = 0;
    let pz = 0;
    if (side === 0) {
      px = -10.8 + Math.random() * 6.0;
      pz = -11.5 + Math.random() * 23.0;
    } else if (side === 1) {
      px = 4.8 + Math.random() * 6.0;
      pz = -11.5 + Math.random() * 23.0;
    } else if (side === 2) {
      px = -8.0 + Math.random() * 16.0;
      pz = -11.8 + Math.random() * 5.8;
    } else {
      px = -8.0 + Math.random() * 16.0;
      pz = 6.0 + Math.random() * 5.8;
    }
    particlePositions[i * 3] = px;
    particlePositions[i * 3 + 1] = 0.45 + Math.random() * 5.6;
    particlePositions[i * 3 + 2] = pz;
    particleSeeds[i] = Math.random() * Math.PI * 2;

    const col = pPalette[i % pPalette.length];
    particleColors[i * 3] = col.r;
    particleColors[i * 3 + 1] = col.g;
    particleColors[i * 3 + 2] = col.b;
  }

  const particleGeo = trackGeo(new THREE.BufferGeometry());
  particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
  particleGeo.setAttribute('color', new THREE.BufferAttribute(particleColors, 3));
  const particleMat = trackMat(
    new THREE.PointsMaterial({
      size: 0.12,
      map: particleTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.48,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const particles = new THREE.Points(particleGeo, particleMat);
  root.add(particles);

  let pulseProgress = 1.0;

  return {
    root,
    setAccentColor(hex: string) {
      targetAccentColor.set(hex);
    },
    triggerSelectionPulse() {
      pulseProgress = 0;
    },
    update(dt: number, elapsed: number) {
      // Smooth stage neon border transition on vehicle switch
      currentAccentColor.lerp(targetAccentColor, Math.min(1, dt * 6));
      const pulseFactor = 0.92 + 0.14 * Math.sin(elapsed * 2.2);
      neonAccentMat.color.copy(currentAccentColor).multiplyScalar(pulseFactor);

      // Update animated gradient neon wall panels
      animatedPanelMat.uniforms.uTime.value = elapsed;
      animatedPanelMat.uniforms.uAccentTint.value.copy(currentAccentColor);

      // Subtle rotation of flush turntable ring
      stageOrbitRing.rotation.y = elapsed * 0.1;

      // Smooth traveling wave along ceiling light strips
      for (let i = 0; i < animCeilingBarCount; i++) {
        const wave = 0.68 + 0.4 * Math.sin(elapsed * 2.1 - i * 0.85);
        animCeilingBarMats[i].color.set(animBarColors[i]).multiplyScalar(wave);
      }

      // Selection / switch pulse wave expanding across central stage
      if (pulseProgress < 1.0) {
        pulseProgress = Math.min(1.0, pulseProgress + dt * 1.35);
        const s = 0.85 + pulseProgress * 0.7;
        pulseWaveMesh.scale.set(s, 1, s);
        pulseWaveMat.color.copy(currentAccentColor);
        pulseWaveMat.opacity = (1.0 - pulseProgress) * 0.58;
      } else if (pulseWaveMat.opacity !== 0) {
        pulseWaveMat.opacity = 0;
      }

      // Ambient particle drift
      const posAttr = particleGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < particleCount; i++) {
        const seed = particleSeeds[i];
        let py = posAttr.getY(i) + dt * (0.07 + (i % 5) * 0.018);
        if (py > 6.2) py = 0.4;
        posAttr.setY(i, py);
        if (i % 3 === 0) {
          posAttr.setX(i, posAttr.getX(i) + Math.sin(elapsed * 0.6 + seed) * dt * 0.035);
        }
      }
      posAttr.needsUpdate = true;
    },
    dispose() {
      reflectors.forEach((r) => {
        r.dispose();
        r.getRenderTarget().dispose();
      });
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}

function neonVioletMat(a: THREE.Material, b: THREE.Material, z: number): THREE.Material {
  return z < -5 ? a : b;
}
