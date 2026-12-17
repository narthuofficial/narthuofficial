import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';

export interface ShowroomLightingRig {
  setAccentColor: (hex: string) => void;
  setLightsEnabled: (enabled: boolean) => void;
  triggerSelectFlash: () => void;
  update: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

export function createShowroomLighting(
  scene: THREE.Scene,
  isSoftwareGl: boolean,
  initialAccentHex: string,
): ShowroomLightingRig {
  const rigGroup = new THREE.Group();
  scene.add(rigGroup);

  // Balanced Dark-Luxury Ambient Fill
  const hemi = new THREE.HemisphereLight('#8fb8e6', '#140c24', 0.42);
  rigGroup.add(hemi);

  // Primary Clean-White Studio Key Light with crisp soft shadows on hero vehicle
  const key = new THREE.DirectionalLight('#fff5ea', 1.32);
  key.position.set(5.2, 6.8, 5.4);
  key.castShadow = !isSoftwareGl;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 24;
  key.shadow.camera.left = -4.2;
  key.shadow.camera.right = 4.2;
  key.shadow.camera.top = 4.2;
  key.shadow.camera.bottom = -4.2;
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.02;
  rigGroup.add(key);

  // Dedicated Overhead Hero Spotlight focused softly onto the displayed vehicle
  const heroSpot = new THREE.SpotLight('#f8fbff', 9.0, 20, Math.PI / 4, 0.92, 1.4);
  heroSpot.position.set(0.35, 6.5, 1.15);
  heroSpot.target.position.set(0, 0.55, 0);
  rigGroup.add(heroSpot);
  rigGroup.add(heroSpot.target);

  // Subtle Neon Rim & Accent Directional Lights (avoid washing out vehicle paint)
  const cyanRim = new THREE.DirectionalLight('#00e5ff', 0.52);
  cyanRim.position.set(-6.0, 3.2, 3.8);
  rigGroup.add(cyanRim);

  const magentaRim = new THREE.DirectionalLight('#e81cff', 0.48);
  magentaRim.position.set(5.8, 3.4, -5.0);
  rigGroup.add(magentaRim);

  const redAccent = new THREE.DirectionalLight('#ef233c', 0.28);
  redAccent.position.set(-2.8, 2.0, 6.2);
  rigGroup.add(redAccent);

  // Calibrated Perimeter Point Lights illuminating walls locally without overexposing center car
  const rearPortalBlueLight = new THREE.PointLight('#2563ff', 5.5, 13, 2);
  rearPortalBlueLight.position.set(0, 3.4, -11.4);
  rigGroup.add(rearPortalBlueLight);

  const exitRedVioletLight = new THREE.PointLight('#ff2a85', 4.8, 13, 2);
  exitRedVioletLight.position.set(0, 3.2, 11.4);
  rigGroup.add(exitRedVioletLight);

  const leftFlutedMagentaLight = new THREE.PointLight('#c026d3', 5.2, 12, 2);
  leftFlutedMagentaLight.position.set(-10.4, 3.3, -4.0);
  rigGroup.add(leftFlutedMagentaLight);

  const leftVitrineWarmCyan = new THREE.PointLight('#ffe8cc', 4.0, 10, 2);
  leftVitrineWarmCyan.position.set(-10.4, 2.8, 7.0);
  rigGroup.add(leftVitrineWarmCyan);

  const rightSlatCyanLight = new THREE.PointLight('#00e5ff', 5.2, 12, 2);
  rightSlatCyanLight.position.set(10.4, 3.3, 0);
  rigGroup.add(rightSlatCyanLight);

  // Dynamic Stage Accent Point Light positioned overhead to avoid nose/floor hotspots
  const targetAccent = new THREE.Color(initialAccentHex);
  const dynamicPool = new THREE.PointLight(initialAccentHex, 0.9, 11, 2);
  dynamicPool.position.set(0, 4.4, 0.4);
  rigGroup.add(dynamicPool);

  // Controlled Studio Overhead & Side Softboxes (GPU only)
  if (!isSoftwareGl) {
    RectAreaLightUniformsLib.init();

    const topSoftbox = new THREE.RectAreaLight('#f8fbff', 0.72, 4.6, 6.8);
    topSoftbox.position.set(0, 6.25, 0);
    topSoftbox.lookAt(0, 0.5, 0);
    rigGroup.add(topSoftbox);

    const leftPurplePanel = new THREE.RectAreaLight('#a855f7', 0.52, 4.8, 1.4);
    leftPurplePanel.position.set(-5.6, 2.2, -1.6);
    leftPurplePanel.lookAt(0, 0.6, 0);
    rigGroup.add(leftPurplePanel);

    const rightCyanPanel = new THREE.RectAreaLight('#00e5ff', 0.52, 4.8, 1.4);
    rightCyanPanel.position.set(5.6, 2.2, -1.6);
    rightCyanPanel.lookAt(0, 0.6, 0);
    rigGroup.add(rightCyanPanel);
  }

  let lightsActive = true;
  let flashBoost = 0;

  return {
    setAccentColor(hex: string) {
      targetAccent.set(hex);
    },
    setLightsEnabled(enabled: boolean) {
      lightsActive = enabled;
    },
    triggerSelectFlash() {
      flashBoost = 1.0;
    },
    update(dt: number, elapsed: number) {
      dynamicPool.color.lerp(targetAccent, Math.min(1, dt * 6));
      if (flashBoost > 0) {
        flashBoost = Math.max(0, flashBoost - dt * 2.4);
      }

      const mult = lightsActive ? 1.0 : 0.42;
      const breath = 1.0 + Math.sin(elapsed * 1.8) * 0.08;
      heroSpot.intensity = (9.0 + flashBoost * 4.5) * mult;
      dynamicPool.intensity = (0.9 * breath + flashBoost * 1.3) * mult;
      cyanRim.intensity = 0.52 * (0.94 + 0.08 * Math.sin(elapsed * 1.3)) * mult;
      magentaRim.intensity = 0.48 * (0.94 + 0.08 * Math.cos(elapsed * 1.1)) * mult;
      rearPortalBlueLight.intensity = 5.5 * (0.92 + 0.1 * Math.sin(elapsed * 1.1)) * mult;
      exitRedVioletLight.intensity = 4.8 * (0.92 + 0.1 * Math.cos(elapsed * 1.25)) * mult;
      leftFlutedMagentaLight.intensity = 5.2 * (0.93 + 0.09 * Math.sin(elapsed * 0.9 + 1.2)) * mult;
      leftVitrineWarmCyan.intensity = 4.0 * mult;
      rightSlatCyanLight.intensity = 5.2 * (0.93 + 0.09 * Math.cos(elapsed * 0.95 + 0.7)) * mult;
    },
    dispose() {
      scene.remove(rigGroup);
    },
  };
}
