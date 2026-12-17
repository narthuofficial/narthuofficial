import React, { useEffect, useImperativeHandle, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { PaintFinish } from '../../vehicle/specs';
import {
  getVehicleById,
  PlayableVehicleInstance,
  ShowroomCameraId,
  VehicleId,
} from '../../vehicle/VehicleRegistry';
import { createShowroomEnvironment } from './ShowroomEnvironment';
import { createShowroomLighting } from './ShowroomLighting';

export interface VehicleDisplayHandle {
  zoomStep: (factor: number) => void;
  resetView: () => void;
  triggerSelectEffect: () => void;
}

export interface VehicleDisplayProps {
  vehicleId: VehicleId;
  transitionDirection: 1 | -1;
  cameraPresetId: ShowroomCameraId;
  cameraTrigger: number;
  turntableActive: boolean;
  lightsEnabled: boolean;
  paintFinish: PaintFinish;
  onUserInteract?: () => void;
  onContextLostChange?: (lost: boolean) => void;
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

export const VehicleDisplay = React.forwardRef<VehicleDisplayHandle, VehicleDisplayProps>(
  (
    {
      vehicleId,
      transitionDirection,
      cameraPresetId,
      cameraTrigger,
      turntableActive,
      lightsEnabled,
      paintFinish,
      onUserInteract,
      onContextLostChange,
    },
    ref,
  ) => {
    const mountRef = useRef<HTMLDivElement>(null);

    const stateRef = useRef({
      vehicleId,
      transitionDirection,
      turntableActive,
      lightsEnabled,
      paintFinish,
      onUserInteract,
      onContextLostChange,
    });
    stateRef.current = {
      vehicleId,
      transitionDirection,
      turntableActive,
      lightsEnabled,
      paintFinish,
      onUserInteract,
      onContextLostChange,
    };

    const apiRef = useRef<{
      swapVehicle: (id: VehicleId, dir: 1 | -1) => void;
      goToCamera: (presetId: ShowroomCameraId, id: VehicleId) => void;
      zoomStep: (factor: number) => void;
      applyMaterialState: (finish: PaintFinish, lights: boolean) => void;
      triggerSelectEffect: () => void;
    }>({
      swapVehicle: () => {},
      goToCamera: () => {},
      zoomStep: () => {},
      applyMaterialState: () => {},
      triggerSelectEffect: () => {},
    });

    useImperativeHandle(
      ref,
      () => ({
        zoomStep(factor: number) {
          apiRef.current.zoomStep(factor);
        },
        resetView() {
          apiRef.current.goToCamera('threeQuarter', stateRef.current.vehicleId);
        },
        triggerSelectEffect() {
          apiRef.current.triggerSelectEffect();
        },
      }),
      [],
    );

    useEffect(() => {
      const mount = mountRef.current;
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
      renderer.toneMappingExposure = 0.96;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
      renderer.setSize(width, height);
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      mount.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color('#050812');
      scene.fog = new THREE.FogExp2('#050812', 0.016);
      scene.environmentIntensity = 0.56;

      const pmrem = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      const envTarget = pmrem.fromScene(roomEnv, 0.04);
      scene.environment = envTarget.texture;
      roomEnv.dispose();
      pmrem.dispose();

      const initialDef = getVehicleById(stateRef.current.vehicleId);
      const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 140);
      camera.position.set(...initialDef.previewCamera.position);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.target.set(...initialDef.previewCamera.target);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.065;
      controls.enablePan = false;
      controls.minDistance = 2.6;
      controls.maxDistance = 10.2;
      controls.minPolarAngle = 0.14;
      controls.maxPolarAngle = Math.PI * 0.48;
      controls.update();

      // Futuristic Neon Exhibition Hall & Lighting Rig
      const environment = createShowroomEnvironment(
        renderer,
        isSoftwareGl,
        initialDef.accentHex,
      );
      scene.add(environment.root);

      const lighting = createShowroomLighting(
        scene,
        isSoftwareGl,
        initialDef.accentHex,
      );
      lighting.setLightsEnabled(stateRef.current.lightsEnabled);

      // Vehicle stage group (keeps exact 1:1 vehicle dimensions!)
      const stageGroup = new THREE.Group();
      scene.add(stageGroup);

      let activeVehicle: PlayableVehicleInstance | null = null;
      let slideOffsetZ = 0;

      const mountVehicle = (id: VehicleId, dir: 1 | -1, animateSlide: boolean) => {
        if (activeVehicle) {
          stageGroup.remove(activeVehicle.root);
          activeVehicle.dispose();
          activeVehicle = null;
        }
        const def = getVehicleById(id);
        const instance = def.createInstance(
          renderer,
          isSoftwareGl,
          stateRef.current.paintFinish,
        );
        instance.setLightsEnabled(stateRef.current.lightsEnabled);
        // Preserve exact 1:1 scale
        instance.root.scale.set(def.scale, def.scale, def.scale);
        stageGroup.rotation.y = 0;
        stageGroup.add(instance.root);
        activeVehicle = instance;

        environment.setAccentColor(def.accentHex);
        lighting.setAccentColor(def.accentHex);
        if (animateSlide) {
          environment.triggerSelectionPulse();
        }
        slideOffsetZ = animateSlide ? dir * 0.65 : 0;
        stageGroup.position.z = slideOffsetZ;

        if (!isSoftwareGl) {
          renderer.compile(scene, camera);
        }
      };

      mountVehicle(stateRef.current.vehicleId, 1, false);

      let transitioning = false;
      _targetPos.set(...initialDef.previewCamera.position);
      _targetLook.set(...initialDef.previewCamera.target);

      let frameId = 0;
      let disposed = false;
      let lastTime = performance.now();
      let elapsed = 0;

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

      const clampCameraWithinHall = () => {
        camera.position.y = THREE.MathUtils.clamp(camera.position.y, 0.32, 5.75);
        camera.position.x = THREE.MathUtils.clamp(camera.position.x, -10.8, 10.8);
        camera.position.z = THREE.MathUtils.clamp(camera.position.z, -11.8, 11.8);
      };

      const tick = () => {
        if (disposed) return;

        const now = performance.now();
        const delta = Math.min((now - lastTime) / 1000, 0.06);
        lastTime = now;
        elapsed += delta;

        // Smooth vehicle switch slide settle
        if (Math.abs(slideOffsetZ) > 0.002) {
          slideOffsetZ = THREE.MathUtils.damp(slideOffsetZ, 0, isSoftwareGl ? 18 : 10, delta);
          stageGroup.position.z = slideOffsetZ;
        } else if (stageGroup.position.z !== 0) {
          slideOffsetZ = 0;
          stageGroup.position.z = 0;
        }

        // Smooth camera preset / vehicle framing transition
        if (transitioning) {
          const lambda = isSoftwareGl ? 18 : 7.0;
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
          }
        }

        // Gentle showcase turntable rotation
        if (stateRef.current.turntableActive) {
          stageGroup.rotation.y += delta * 0.2;
        }

        environment.update(delta, elapsed);
        lighting.update(delta, elapsed);

        controls.update();
        clampCameraWithinHall();

        renderer.render(scene, camera);

        if (isSoftwareGl) {
          afterDraw(tick);
        } else {
          frameId = requestAnimationFrame(tick);
        }
      };

      apiRef.current = {
        swapVehicle(id: VehicleId, dir: 1 | -1) {
          mountVehicle(id, dir, true);
          const def = getVehicleById(id);
          _targetPos.set(...def.previewCamera.position);
          _targetLook.set(...def.previewCamera.target);
          transitioning = true;
        },
        goToCamera(presetId: ShowroomCameraId, id: VehicleId) {
          const def = getVehicleById(id);
          const found =
            def.cameraPresets.find((c) => c.id === presetId) ?? def.cameraPresets[0];
          _targetPos.set(...found.position);
          _targetLook.set(...found.target);
          transitioning = true;
        },
        zoomStep(factor: number) {
          _zoomDir.subVectors(camera.position, controls.target);
          const currDist = _zoomDir.length();
          const nextDist = THREE.MathUtils.clamp(currDist * factor, 2.6, 10.2);
          _zoomDir.normalize().multiplyScalar(nextDist);
          _targetPos.copy(controls.target).add(_zoomDir);
          _targetLook.copy(controls.target);
          transitioning = true;
        },
        applyMaterialState(finish: PaintFinish, lights: boolean) {
          lighting.setLightsEnabled(lights);
          if (!activeVehicle) return;
          activeVehicle.setPaintFinish(finish);
          activeVehicle.setLightsEnabled(lights);
        },
        triggerSelectEffect() {
          environment.triggerSelectionPulse();
          lighting.triggerSelectFlash();
        },
      };

      const onControlsStart = () => {
        transitioning = false;
        stateRef.current.onUserInteract?.();
      };
      controls.addEventListener('start', onControlsStart);

      const handleContextLost = (e: Event) => {
        e.preventDefault();
        stateRef.current.onContextLostChange?.(true);
      };
      const handleContextRestored = () => {
        stateRef.current.onContextLostChange?.(false);
      };
      renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

      const handleResize = () => {
        if (!mount || disposed) return;
        const w = mount.clientWidth || window.innerWidth;
        const h = mount.clientHeight || window.innerHeight;
        const pr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setPixelRatio(pr);
        renderer.setSize(w, h);
      };
      window.addEventListener('resize', handleResize);

      frameId = requestAnimationFrame(tick);

      return () => {
        disposed = true;
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        window.removeEventListener('resize', handleResize);
        controls.removeEventListener('start', onControlsStart);
        renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
        renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
        controls.dispose();
        activeVehicle?.dispose();
        environment.dispose();
        lighting.dispose();
        envTarget.dispose();
        renderer.dispose();
        if (renderer.domElement.parentNode === mount) {
          mount.removeChild(renderer.domElement);
        }
      };
    }, []);

    const prevVehicleIdRef = useRef<VehicleId>(vehicleId);
    useEffect(() => {
      if (prevVehicleIdRef.current !== vehicleId) {
        prevVehicleIdRef.current = vehicleId;
        apiRef.current.swapVehicle(vehicleId, transitionDirection);
      }
    }, [vehicleId, transitionDirection]);

    useEffect(() => {
      apiRef.current.goToCamera(cameraPresetId, vehicleId);
    }, [cameraPresetId, cameraTrigger, vehicleId]);

    useEffect(() => {
      apiRef.current.applyMaterialState(paintFinish, lightsEnabled);
    }, [paintFinish, lightsEnabled]);

    return (
      <div
        ref={mountRef}
        className="w-full h-full cursor-grab active:cursor-grabbing"
        aria-label="Interactive Futuristic Neon 3D Vehicle Showroom"
      />
    );
  },
);

VehicleDisplay.displayName = 'VehicleDisplay';
