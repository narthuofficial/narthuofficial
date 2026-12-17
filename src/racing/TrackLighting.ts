import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export interface TrackLightingRig {
  sunLight: THREE.DirectionalLight;
  updateForVehicle: (pos: THREE.Vector3, heading: number) => void;
  dispose: () => void;
}

export function setupTrackLighting(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
): TrackLightingRig {
  // Deep Obsidian Cyber-Void Background & Atmospheric Distance Fog
  const voidColor = new THREE.Color('#040609');
  scene.background = voidColor;
  scene.fog = new THREE.FogExp2('#040609', 0.0028);

  // Studio-grade PMREM reflection map so wet metal road & satin-silver Hot Rod gleam
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
  scene.environment = envTarget.texture;
  roomEnv.dispose();
  pmremGenerator.dispose();

  // Balanced Cyber-Circuit Lighting:
  // Cool sky-cyan fill + dark navy ground bounce so car bodywork & rims stay crisp
  const hemiLight = new THREE.HemisphereLight('#7dd3fc', '#0d1420', 0.95);
  scene.add(hemiLight);

  // Primary Overhead Key Light (tracks player car for crisp shadow casting on wet deck)
  const sunLight = new THREE.DirectionalLight('#e2f1ff', 2.25);
  sunLight.position.set(24, 38, 18);
  sunLight.castShadow = !isSoftwareGl;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 110;
  sunLight.shadow.camera.left = -26;
  sunLight.shadow.camera.right = 26;
  sunLight.shadow.camera.top = 26;
  sunLight.shadow.camera.bottom = -26;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.02;
  scene.add(sunLight);
  scene.add(sunLight.target);

  // Cool Cyan Edge Rim Light (matches arch & guardrail glow on silver metal)
  const cyanRim = new THREE.DirectionalLight('#38bdf8', 1.15);
  cyanRim.position.set(-32, 22, -26);
  scene.add(cyanRim);

  // Warm Amber Accent Fill (matches bridge fascia & HUD arch amber highlights)
  const amberAccent = new THREE.DirectionalLight('#fb923c', 0.65);
  amberAccent.position.set(34, 14, -30);
  scene.add(amberAccent);

  // Subtle moving local cyan+amber road pool light near vehicle for wet specular sheen
  const vehiclePoolLight = new THREE.PointLight('#38bdf8', 4.5, 28, 1.5);
  scene.add(vehiclePoolLight);

  const updateForVehicle = (pos: THREE.Vector3, heading: number) => {
    sunLight.position.set(pos.x + 24, pos.y + 38, pos.z + 18);
    sunLight.target.position.copy(pos);

    const sinH = Math.sin(heading);
    const cosH = Math.cos(heading);
    vehiclePoolLight.position.set(
      pos.x + sinH * 9.5,
      pos.y + 3.2,
      pos.z + cosH * 9.5,
    );
  };

  return {
    sunLight,
    updateForVehicle,
    dispose: () => {
      envTarget.dispose();
    },
  };
}
