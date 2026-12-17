import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { RotateCw, X, ZoomIn, ZoomOut } from 'lucide-react';
import { createArmyVehicleMaterials } from '../vehicle/armyMaterials';
import { buildArmyVehicle } from '../vehicle/buildArmyVehicle';

type PreviewCameraId = 'threeQuarter' | 'front' | 'left' | 'right' | 'rear' | 'top';

const PREVIEW_CAMERAS: {
  id: PreviewCameraId;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}[] = [
  {
    id: 'threeQuarter',
    label: '3D View',
    position: [4.65, 1.48, 4.15],
    target: [0, 0.52, 0],
  },
  {
    id: 'front',
    label: 'Front',
    position: [0, 0.82, 6.2],
    target: [0, 0.52, 0.2],
  },
  {
    id: 'left',
    label: 'Left',
    position: [6.4, 0.92, 0],
    target: [0, 0.55, 0],
  },
  {
    id: 'right',
    label: 'Right',
    position: [-6.4, 0.92, 0],
    target: [0, 0.55, 0],
  },
  {
    id: 'rear',
    label: 'Rear',
    position: [0, 1.02, -6.2],
    target: [0, 0.58, -0.2],
  },
  {
    id: 'top',
    label: 'Top',
    position: [0, 6.8, 0.01],
    target: [0, 0.45, 0],
  },
];

export interface ArmyVehiclePreviewModalProps {
  open: boolean;
  onClose: () => void;
}

const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _zoomDir = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export const ArmyVehiclePreviewModal: React.FC<ArmyVehiclePreviewModalProps> = ({
  open,
  onClose,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [activeCam, setActiveCam] = useState<PreviewCameraId>('threeQuarter');
  const [autoSpin, setAutoSpin] = useState(false);

  const apiRef = useRef<{
    goToCam: (id: PreviewCameraId) => void;
    zoomStep: (factor: number) => void;
    setAutoSpin: (enabled: boolean) => void;
  }>({
    goToCam: () => {},
    zoomStep: () => {},
    setAutoSpin: () => {},
  });

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    apiRef.current.setAutoSpin(autoSpin);
  }, [autoSpin]);

  const handleSelectCam = useCallback((id: PreviewCameraId) => {
    setActiveCam(id);
    apiRef.current.goToCam(id);
  }, []);

  useEffect(() => {
    if (!open) return;
    const mount = mountRef.current;
    if (!mount) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const width = mount.clientWidth || 960;
    const height = mount.clientHeight || 540;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#191b1e');
    scene.fog = new THREE.FogExp2('#191b1e', 0.036);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
    const initial = PREVIEW_CAMERAS[0];
    camera.position.set(...initial.position);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...initial.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 3.2;
    controls.maxDistance = 11.5;
    controls.minPolarAngle = 0.05;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.update();

    // 3-Point Studio Lighting + Overhead Softbox
    const hemi = new THREE.HemisphereLight('#d6e0ec', '#1d1f23', 0.85);
    scene.add(hemi);

    const key = new THREE.DirectionalLight('#fff4e4', 2.45);
    key.position.set(5, 7, 5);
    key.castShadow = !isSoftwareGl;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 22;
    key.shadow.camera.left = -4;
    key.shadow.camera.right = 4;
    key.shadow.camera.top = 4;
    key.shadow.camera.bottom = -4;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.02;
    scene.add(key);

    const fill = new THREE.DirectionalLight('#c4d4e8', 1.25);
    fill.position.set(-5.5, 3, 3.5);
    scene.add(fill);

    const rim = new THREE.DirectionalLight('#e2e8f0', 1.65);
    rim.position.set(-2, 4.5, -5.5);
    scene.add(rim);

    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const topPanel = new THREE.RectAreaLight('#f8fafc', 3.2, 6, 2.8);
      topPanel.position.set(0, 4, 0);
      topPanel.lookAt(0, 0.5, 0);
      scene.add(topPanel);
    }

    // Studio Floor & Radial Shadow Grounding
    const floorGeo = new THREE.CircleGeometry(18, 64);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#25282e'),
      roughness: 0.45,
      metalness: 0.18,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 256;
    shadowCanvas.height = 256;
    const sCtx = shadowCanvas.getContext('2d')!;
    const sGrad = sCtx.createRadialGradient(128, 128, 14, 128, 128, 122);
    sGrad.addColorStop(0, 'rgba(0,0,0,0.85)');
    sGrad.addColorStop(0.65, 'rgba(0,0,0,0.42)');
    sGrad.addColorStop(1, 'rgba(0,0,0,0)');
    sCtx.fillStyle = sGrad;
    sCtx.fillRect(0, 0, 256, 256);
    const shadowTex = new THREE.CanvasTexture(shadowCanvas);
    shadowTex.colorSpace = THREE.SRGBColorSpace;

    const shadowPlaneGeo = new THREE.PlaneGeometry(3.2, 5.8);
    shadowPlaneGeo.rotateX(-Math.PI / 2);
    const shadowPlaneMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
    });
    const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
    shadowPlane.position.set(0, 0.003, 0);
    scene.add(shadowPlane);

    // 1:1 UNSCALED U.S. ARMY #22 COMBAT BUGGY MODEL
    const armyMaterials = createArmyVehicleMaterials(renderer, isSoftwareGl);
    const armyVehicle = buildArmyVehicle(armyMaterials);
    // Keep exact scale (1, 1, 1) — never reduce dimensions!
    scene.add(armyVehicle.root);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let transitioning = false;
    let spinEnabled = false;
    _targetPos.set(...initial.position);
    _targetLook.set(...initial.target);

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;
    let lastTime = performance.now();

    const afterDraw = (cb: () => void) => {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;

        const now = performance.now();
        const delta = Math.min((now - lastTime) / 1000, 0.1);
        lastTime = now;

        let keepLooping = false;
        if (transitioning) {
          const lambda = isSoftwareGl ? 18 : 8;
          camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetPos.x, lambda, delta);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetPos.y, lambda, delta);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetPos.z, lambda, delta);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLook.x, lambda, delta);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLook.y, lambda, delta);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLook.z, lambda, delta);
          if (
            camera.position.distanceTo(_targetPos) < 0.02 &&
            controls.target.distanceTo(_targetLook) < 0.02
          ) {
            camera.position.copy(_targetPos);
            controls.target.copy(_targetLook);
            transitioning = false;
          } else {
            keepLooping = true;
          }
        }

        if (spinEnabled) {
          armyVehicle.root.rotation.y += delta * 0.35;
          keepLooping = true;
        }

        controls.update();
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty || keepLooping) {
            requestRender();
          }
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    apiRef.current = {
      goToCam(id: PreviewCameraId) {
        const found = PREVIEW_CAMERAS.find((c) => c.id === id) ?? PREVIEW_CAMERAS[0];
        _targetPos.set(...found.position);
        _targetLook.set(...found.target);
        transitioning = true;
        lastTime = performance.now();
        requestRender();
      },
      zoomStep(factor: number) {
        _zoomDir.subVectors(camera.position, controls.target);
        const currDist = _zoomDir.length();
        const nextDist = THREE.MathUtils.clamp(currDist * factor, 3.2, 11.5);
        _zoomDir.normalize().multiplyScalar(nextDist);
        _targetPos.copy(controls.target).add(_zoomDir);
        _targetLook.copy(controls.target);
        transitioning = true;
        lastTime = performance.now();
        requestRender();
      },
      setAutoSpin(enabled: boolean) {
        spinEnabled = enabled;
        lastTime = performance.now();
        requestRender();
      },
    };

    const onControlsStart = () => {
      transitioning = false;
    };
    const onControlsChange = () => {
      requestRender();
    };
    controls.addEventListener('start', onControlsStart);
    controls.addEventListener('change', onControlsChange);

    const onResize = () => {
      if (!mount || disposed) return;
      const w = mount.clientWidth || 960;
      const h = mount.clientHeight || 540;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
      requestRender();
    };
    window.addEventListener('resize', onResize);

    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      controls.removeEventListener('start', onControlsStart);
      controls.removeEventListener('change', onControlsChange);
      controls.dispose();
      armyVehicle.dispose();
      armyMaterials.dispose();
      floorGeo.dispose();
      floorMat.dispose();
      shadowPlaneGeo.dispose();
      shadowPlaneMat.dispose();
      shadowTex.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6 bg-black/80 transition-opacity duration-200"
      role="dialog"
      aria-modal="true"
      aria-label="U.S. Army #22 3D Vehicle Preview"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-6xl h-[88vh] bg-[#16181c] border border-white/15 rounded-2xl shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Preview Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-white/10 bg-[#121418]">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-semibold text-slate-50 leading-tight">
              U.S. Army #22 Combat Rat-Rod
            </h2>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-400">
              <span>1:1 Full Scale</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">4,850 × 2,320 × 1,340 mm</span>
              <span aria-hidden="true">·</span>
              <span>Drag to Rotate 360° · Scroll to Zoom</span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close 3D vehicle preview"
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-white/8 hover:bg-white/15 text-slate-200 hover:text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Large 3D Interactive Canvas Area */}
        <div className="relative flex-1 min-h-0">
          <div
            ref={mountRef}
            className="w-full h-full cursor-grab active:cursor-grabbing"
          />

          {/* Compact Vehicle Specifications Overlay (Bottom-Left) */}
          <div className="pointer-events-none hidden md:flex items-center gap-5 absolute bottom-4 left-5 bg-[#121418]/90 border border-white/10 rounded-xl px-4 py-2.5 text-xs">
            <div>
              <div className="text-[10px] text-slate-400">Powertrain</div>
              <div className="font-medium text-slate-100">Supercharged V8</div>
            </div>
            <div className="w-px h-7 bg-white/10" />
            <div>
              <div className="text-[10px] text-slate-400">Wheelbase</div>
              <div className="font-mono tabular-nums font-medium text-slate-100">3,300 mm</div>
            </div>
            <div className="w-px h-7 bg-white/10" />
            <div>
              <div className="text-[10px] text-slate-400">Tires</div>
              <div className="font-medium text-slate-100">Goodyear Eagle #1</div>
            </div>
            <div className="w-px h-7 bg-white/10" />
            <div>
              <div className="text-[10px] text-slate-400">Armament</div>
              <div className="font-medium text-slate-100">Twin Side Autocannons</div>
            </div>
          </div>
        </div>

        {/* Preview Controls Footer: Camera Views + Zoom + Turntable */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-t border-white/10 bg-[#121418]">
          <div
            className="flex flex-wrap items-center gap-1"
            role="group"
            aria-label="Preview Camera Angles"
          >
            {PREVIEW_CAMERAS.map((cam) => {
              const active = activeCam === cam.id;
              return (
                <button
                  key={cam.id}
                  type="button"
                  onClick={() => handleSelectCam(cam.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                    active
                      ? 'bg-amber-500 text-slate-950 font-semibold'
                      : 'bg-white/6 text-slate-300 hover:bg-white/12 hover:text-white'
                  }`}
                >
                  {cam.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => apiRef.current.zoomStep(0.82)}
              aria-label="Zoom In"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-white/6 hover:bg-white/12 text-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ZoomIn className="w-3.5 h-3.5" />
              <span>Zoom In</span>
            </button>

            <button
              type="button"
              onClick={() => apiRef.current.zoomStep(1.22)}
              aria-label="Zoom Out"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-white/6 hover:bg-white/12 text-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ZoomOut className="w-3.5 h-3.5" />
              <span>Zoom Out</span>
            </button>

            <button
              type="button"
              onClick={() => setAutoSpin((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                autoSpin
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                  : 'bg-white/6 text-slate-300 hover:bg-white/12 border border-transparent'
              }`}
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>Turntable</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
