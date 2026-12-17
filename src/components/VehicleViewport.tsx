import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { createVehicleMaterials, VehicleMaterials } from '../vehicle/materials';
import {
  CAMERA_PRESETS,
  CameraPresetId,
  PaintFinish,
} from '../vehicle/specs';
import { createVehicleModel, VehicleModel } from '../vehicle/VehicleAssembly';

export interface HoveredPartInfo {
  name: string;
  description: string;
}

export interface VehicleViewportProps {
  cameraPreset: CameraPresetId;
  cameraTrigger: number;
  explodeTarget: number;
  steerAngleDeg: number;
  wheelSpinActive: boolean;
  turntableActive: boolean;
  lightsEnabled: boolean;
  paintFinish: PaintFinish;
  onHoverPart: (part: HoveredPartInfo | null) => void;
  onContextLostChange?: (lost: boolean) => void;
}

// Reusable math objects outside render loop to guarantee zero GC allocations
const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _ndc = new THREE.Vector2();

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

function createStudioFloorTextures(maxAnisotropy: number): {
  floorMap: THREE.CanvasTexture;
  shadowMap: THREE.CanvasTexture;
} {
  // Subtle dark polished concrete studio floor
  const fSize = 512;
  const fCanvas = document.createElement('canvas');
  fCanvas.width = fSize;
  fCanvas.height = fSize;
  const fCtx = fCanvas.getContext('2d')!;
  fCtx.fillStyle = '#1b1e23';
  fCtx.fillRect(0, 0, fSize, fSize);

  // Subtle concrete mottling
  for (let i = 0; i < 4500; i++) {
    const x = Math.random() * fSize;
    const y = Math.random() * fSize;
    const r = 1 + Math.random() * 5;
    const v = 22 + Math.floor(Math.random() * 18);
    fCtx.fillStyle = `rgba(${v}, ${v + 2}, ${v + 5}, 0.14)`;
    fCtx.beginPath();
    fCtx.arc(x, y, r, 0, Math.PI * 2);
    fCtx.fill();
  }

  // Subtle circular turntable ring marker
  fCtx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
  fCtx.lineWidth = 2;
  fCtx.beginPath();
  fCtx.arc(fSize / 2, fSize / 2, fSize * 0.42, 0, Math.PI * 2);
  fCtx.stroke();

  const floorMap = new THREE.CanvasTexture(fCanvas);
  floorMap.colorSpace = THREE.SRGBColorSpace;
  floorMap.wrapS = THREE.RepeatWrapping;
  floorMap.wrapT = THREE.RepeatWrapping;
  floorMap.repeat.set(4, 4);
  floorMap.anisotropy = maxAnisotropy;

  // Soft elongated radial contact shadow under chassis & wheels
  const sCanvas = document.createElement('canvas');
  sCanvas.width = 512;
  sCanvas.height = 512;
  const sCtx = sCanvas.getContext('2d')!;
  sCtx.clearRect(0, 0, 512, 512);

  const grad = sCtx.createRadialGradient(256, 256, 20, 256, 256, 240);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.88)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.56)');
  grad.addColorStop(0.85, 'rgba(0, 0, 0, 0.16)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  sCtx.fillStyle = grad;
  sCtx.fillRect(0, 0, 512, 512);

  const shadowMap = new THREE.CanvasTexture(sCanvas);
  shadowMap.colorSpace = THREE.SRGBColorSpace;
  return { floorMap, shadowMap };
}

export const VehicleViewport: React.FC<VehicleViewportProps> = ({
  cameraPreset,
  cameraTrigger,
  explodeTarget,
  steerAngleDeg,
  wheelSpinActive,
  turntableActive,
  lightsEnabled,
  paintFinish,
  onHoverPart,
  onContextLostChange,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  // Mutable state refs synced to the Three.js loop without tearing down WebGL
  const stateRef = useRef({
    explodeTarget,
    steerAngleDeg,
    wheelSpinActive,
    turntableActive,
    lightsEnabled,
    paintFinish,
    onHoverPart,
    onContextLostChange,
  });

  stateRef.current = {
    explodeTarget,
    steerAngleDeg,
    wheelSpinActive,
    turntableActive,
    lightsEnabled,
    paintFinish,
    onHoverPart,
    onContextLostChange,
  };

  const controlsApiRef = useRef<{
    goToPreset: (id: CameraPresetId) => void;
    requestWake: () => void;
    materials: VehicleMaterials | null;
  }>({
    goToPreset: () => {},
    requestWake: () => {},
    materials: null,
  });

  // Trigger camera preset animation when preset or trigger changes
  useEffect(() => {
    controlsApiRef.current.goToPreset(cameraPreset);
  }, [cameraPreset, cameraTrigger]);

  // Wake render loop when interactive props change
  useEffect(() => {
    if (controlsApiRef.current.materials) {
      controlsApiRef.current.materials.setPaintFinish(paintFinish);
      controlsApiRef.current.materials.setLightsEnabled(lightsEnabled);
    }
    controlsApiRef.current.requestWake();
  }, [explodeTarget, steerAngleDeg, wheelSpinActive, turntableActive, lightsEnabled, paintFinish]);

  useEffect(() => {
    const mount = containerRef.current;
    if (!mount) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const width = mount.clientWidth || window.innerWidth;
    const height = mount.clientHeight || window.innerHeight;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const bgColor = new THREE.Color('#14161a');
    scene.background = bgColor;
    scene.fog = new THREE.FogExp2('#14161a', 0.042);

    // Zero-dependency procedural Studio Environment Map (RoomEnvironment)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
    const initialPreset = CAMERA_PRESETS[0];
    camera.position.set(...initialPreset.position);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...initialPreset.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.065;
    controls.enablePan = true;
    controls.minDistance = 2.0;
    controls.maxDistance = 10.5;
    controls.minPolarAngle = 0.04;
    controls.maxPolarAngle = Math.PI * 0.88; // Allows underside inspection!
    controls.update();

    // =========================================================================
    // STUDIO LIGHTING RIG (Warm/Cool Key-Fill-Rim + Softboxes)
    // =========================================================================
    const hemiLight = new THREE.HemisphereLight('#c4d4e8', '#1f2329', 0.72);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#fff5e8', 2.4);
    keyLight.position.set(4.5, 6.2, 4.8);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 20;
    keyLight.shadow.camera.left = -3.4;
    keyLight.shadow.camera.right = 3.4;
    keyLight.shadow.camera.top = 3.4;
    keyLight.shadow.camera.bottom = -3.4;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#bcd0e8', 1.15);
    fillLight.position.set(-5.0, 2.8, 3.2);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight('#e2eaf4', 1.65);
    rimLight.position.set(-1.8, 4.2, -5.5);
    scene.add(rimLight);

    // Subtle underbody inspection fill so underside mechanical rails & diffuser are clearly readable
    const underLight = new THREE.DirectionalLight('#9aa8ba', 0.85);
    underLight.position.set(0, -4.0, 0.5);
    scene.add(underLight);

    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const topSoftbox = new THREE.RectAreaLight('#f8fafc', 3.4, 5.2, 2.4);
      topSoftbox.position.set(0, 3.6, 0);
      topSoftbox.lookAt(0, 0.5, 0);
      scene.add(topSoftbox);

      const sideSoftbox = new THREE.RectAreaLight('#e2e8f0', 1.9, 4.4, 1.4);
      sideSoftbox.position.set(4.2, 1.5, 0);
      sideSoftbox.lookAt(0, 0.6, 0);
      scene.add(sideSoftbox);
    }

    // =========================================================================
    // STUDIO FLOOR & CONTACT SHADOW GROUNDING
    // =========================================================================
    const { floorMap, shadowMap } = createStudioFloorTextures(
      renderer.capabilities.getMaxAnisotropy(),
    );

    const floorGeo = new THREE.CircleGeometry(18, 64);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#272b32'),
      map: floorMap,
      roughness: 0.42,
      metalness: 0.16,
      envMapIntensity: 0.75,
      side: THREE.FrontSide, // Automatically invisible from below Y=0 for underside view!
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.position.y = 0;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    const contactGeo = new THREE.PlaneGeometry(2.85, 5.15);
    contactGeo.rotateX(-Math.PI / 2);
    const contactMat = new THREE.MeshBasicMaterial({
      map: shadowMap,
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
      side: THREE.FrontSide,
    });
    const contactMesh = new THREE.Mesh(contactGeo, contactMat);
    contactMesh.position.set(0, 0.002, 0.03);
    scene.add(contactMesh);

    // =========================================================================
    // VEHICLE MODEL ASSEMBLY
    // =========================================================================
    const materials = createVehicleMaterials(renderer, isSoftwareGl);
    materials.setPaintFinish(stateRef.current.paintFinish);
    materials.setLightsEnabled(stateRef.current.lightsEnabled);

    const vehicle: VehicleModel = createVehicleModel(materials);
    scene.add(vehicle.root);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // =========================================================================
    // CAMERA TRANSITIONS, INTERACTIVE STATE & RENDER SCHEDULING
    // =========================================================================
    let currentExplode = stateRef.current.explodeTarget;
    let currentSteerRad = THREE.MathUtils.degToRad(stateRef.current.steerAngleDeg);
    let cameraTransitioning = false;
    _targetPos.set(...initialPreset.position);
    _targetLook.set(...initialPreset.target);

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
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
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

        const st = stateRef.current;
        let needsAnotherFrame = false;

        // Smooth camera preset transition
        if (cameraTransitioning) {
          const lambda = isSoftwareGl ? 18 : 7.5;
          camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetPos.x, lambda, delta);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetPos.y, lambda, delta);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetPos.z, lambda, delta);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLook.x, lambda, delta);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLook.y, lambda, delta);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLook.z, lambda, delta);

          const distPos = camera.position.distanceTo(_targetPos);
          const distTgt = controls.target.distanceTo(_targetLook);
          if (distPos < 0.015 && distTgt < 0.015) {
            camera.position.copy(_targetPos);
            controls.target.copy(_targetLook);
            cameraTransitioning = false;
          } else {
            needsAnotherFrame = true;
          }
        }

        // Smooth Exploded View separation
        if (Math.abs(currentExplode - st.explodeTarget) > 0.001) {
          currentExplode = THREE.MathUtils.damp(currentExplode, st.explodeTarget, 8, delta);
          vehicle.setExplodeProgress(currentExplode);
          needsAnotherFrame = true;
        } else if (currentExplode !== st.explodeTarget) {
          currentExplode = st.explodeTarget;
          vehicle.setExplodeProgress(currentExplode);
        }

        // Smooth Steering angle
        const targetSteerRad = THREE.MathUtils.degToRad(st.steerAngleDeg);
        if (Math.abs(currentSteerRad - targetSteerRad) > 0.001) {
          currentSteerRad = THREE.MathUtils.damp(currentSteerRad, targetSteerRad, 10, delta);
          vehicle.setSteerAngle(currentSteerRad);
          needsAnotherFrame = true;
        } else if (currentSteerRad !== targetSteerRad) {
          currentSteerRad = targetSteerRad;
          vehicle.setSteerAngle(currentSteerRad);
        }

        // Wheel spin & Turntable rotation
        if (st.wheelSpinActive) {
          vehicle.advanceWheelSpin(delta * 2.8);
          needsAnotherFrame = true;
        }
        if (st.turntableActive) {
          vehicle.root.rotation.y += delta * 0.35;
          needsAnotherFrame = true;
        }

        // Hide contact shadow & fade floor cleanly when camera dips below Y = 0 for underside view
        contactMesh.visible = camera.position.y > 0.02;

        controls.update();
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty || needsAnotherFrame) {
            requestRender();
          }
        };

        if (isSoftwareGl) {
          afterDraw(done);
        } else {
          done();
        }
      });
    };

    controlsApiRef.current = {
      goToPreset(id: CameraPresetId) {
        const preset = CAMERA_PRESETS.find((p) => p.id === id) ?? CAMERA_PRESETS[0];
        _targetPos.set(...preset.position);
        _targetLook.set(...preset.target);
        cameraTransitioning = true;
        lastTime = performance.now();
        requestRender();
      },
      requestWake() {
        lastTime = performance.now();
        requestRender();
      },
      materials,
    };

    const handleControlsStart = () => {
      // Never fight manual user dragging/zooming
      cameraTransitioning = false;
    };
    const handleControlsChange = () => {
      requestRender();
    };
    controls.addEventListener('start', handleControlsStart);
    controls.addEventListener('change', handleControlsChange);

    // Throttled CAD part inspection raycasting on pointermove
    const raycaster = new THREE.Raycaster();
    let lastRaycastMs = 0;
    let lastReportedPart = '';

    const handlePointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastRaycastMs < 60) return;
      lastRaycastMs = now;

      const rect = renderer.domElement.getBoundingClientRect();
      _ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(_ndc, camera);
      const hits = raycaster.intersectObjects(vehicle.root.children, true);
      if (hits.length > 0) {
        const obj = hits[0].object;
        const name = String(obj.userData.partName || '');
        const desc = String(obj.userData.partDescription || '');
        if (name && name !== lastReportedPart) {
          lastReportedPart = name;
          stateRef.current.onHoverPart({ name, description: desc });
        }
      } else if (lastReportedPart !== '') {
        lastReportedPart = '';
        stateRef.current.onHoverPart(null);
      }
    };
    const handlePointerLeave = () => {
      if (lastReportedPart !== '') {
        lastReportedPart = '';
        stateRef.current.onHoverPart(null);
      }
    };

    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerleave', handlePointerLeave);

    // WebGL context loss/restoration resilience
    const handleContextLost = (e: Event) => {
      e.preventDefault();
      stateRef.current.onContextLostChange?.(true);
    };
    const handleContextRestored = () => {
      stateRef.current.onContextLostChange?.(false);
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const handleResize = () => {
      if (!mount || disposed) return;
      const w = mount.clientWidth || window.innerWidth;
      const h = mount.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
      requestRender();
    };
    window.addEventListener('resize', handleResize);

    // Initial render
    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);

      window.removeEventListener('resize', handleResize);
      controls.removeEventListener('start', handleControlsStart);
      controls.removeEventListener('change', handleControlsChange);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerleave', handlePointerLeave);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      controls.dispose();
      vehicle.dispose();
      materials.dispose();
      floorGeo.dispose();
      floorMat.dispose();
      floorMap.dispose();
      contactGeo.dispose();
      contactMat.dispose();
      shadowMap.dispose();
      envTarget.dispose();
      renderer.dispose();

      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full cursor-grab active:cursor-grabbing"
      aria-label="Interactive 3D Vehicle Studio Viewport"
    />
  );
};
