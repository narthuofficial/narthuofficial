import * as THREE from 'three';
import { GantryLightState } from './TrackCheckpoints';
import { VehiclePhysicsState } from './physics';
import { TrackData } from './trackData';

const BEST_LAP_STORAGE_KEY = 'slapins_hotrod_best_lap_ms';

export interface RaceTelemetry {
  countdownLabel: string | null; // "3" | "2" | "1" | "GO!" | null
  gantryState: GantryLightState;
  controlsLocked: boolean;
  lap: number;
  totalLaps: number;
  checkpointIndex: number;
  totalCheckpoints: number;
  lapTimeMs: number;
  bestLapMs: number | null;
  lastLapMs: number | null;
  totalTimeMs: number;
  position: number;
  totalCars: number;
  raceFinished: boolean;
  speedKmh: number;
  gear: VehiclePhysicsState['gear'];
  rpm: number;
  boostEnergy: number;
  isBoosting: boolean;
  isDrifting: boolean;
}

export interface AiRacer {
  group: THREE.Group;
  wheelMeshes: THREE.Mesh[];
  s: number;
  lap: number;
  lateralOffset: number;
  targetLateralOffset: number;
  speed: number;
  basePace: number;
  worldX: number;
  worldY: number;
  worldZ: number;
  heading: number;
}

export interface AiPackController {
  root: THREE.Group;
  racers: AiRacer[];
  resetGrid: () => void;
  update: (
    dt: number,
    started: boolean,
    playerPhysics: VehiclePhysicsState,
  ) => { aiImpactIntensity: number; aiImpactPan: number };
  dispose: () => void;
}

export function createAiPack(track: TrackData): AiPackController {
  const root = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // Shared open-wheel cyber GT concept geometries for rival racers
  const hullGeo = trackGeo(new THREE.BoxGeometry(1.42, 0.54, 4.15));
  const noseGeo = trackGeo(new THREE.BoxGeometry(0.68, 0.48, 1.35));
  const canopyGeo = trackGeo(new THREE.BoxGeometry(1.12, 0.34, 1.75));
  const wingGeo = trackGeo(new THREE.BoxGeometry(1.78, 0.1, 0.36));
  const wheelGeo = trackGeo(new THREE.CylinderGeometry(0.41, 0.41, 0.32, 18));
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = trackGeo(new THREE.CylinderGeometry(0.27, 0.27, 0.34, 12));
  rimGeo.rotateZ(Math.PI / 2);
  const tailGeo = trackGeo(new THREE.BoxGeometry(1.32, 0.1, 0.08));

  const darkMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#181b20', roughness: 0.65, metalness: 0.2 }),
  );
  const canopyMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.12, metalness: 0.8 }),
  );
  const rimMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.25, metalness: 0.88 }),
  );
  const tailMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#ff2200', emissiveIntensity: 1.75 }),
  );

  const liveries = [
    { color: '#0284c7', gridZ: -6.5, lat: -3.2, pace: 56.5 }, // P1 Cyber Cyan-Blue
    { color: '#dc2626', gridZ: -11.5, lat: 3.2, pace: 53.5 }, // P2 Crimson Red
    { color: '#f59e0b', gridZ: -16.5, lat: -3.2, pace: 50.5 }, // P3 Amber Gold
  ];

  const racers: AiRacer[] = liveries.map((cfg) => {
    const group = new THREE.Group();
    const paintMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: cfg.color,
        metalness: 0.72,
        roughness: 0.24,
        clearcoat: 0.75,
      }),
    );

    const hull = new THREE.Mesh(hullGeo, paintMat);
    hull.position.set(0, 0.44, -0.35);
    hull.castShadow = true;
    group.add(hull);

    const nose = new THREE.Mesh(noseGeo, paintMat);
    nose.position.set(0, 0.4, 1.35);
    nose.castShadow = true;
    group.add(nose);

    const canopy = new THREE.Mesh(canopyGeo, canopyMat);
    canopy.position.set(0, 0.84, -0.45);
    group.add(canopy);

    const wing = new THREE.Mesh(wingGeo, darkMat);
    wing.position.set(0, 0.94, -2.05);
    group.add(wing);

    const tail = new THREE.Mesh(tailGeo, tailMat);
    tail.position.set(0, 0.56, -2.42);
    group.add(tail);

    const wheelMeshes: THREE.Mesh[] = [];
    const wheelOffsets: [number, number, number][] = [
      [0.92, 0.41, 1.45],
      [-0.92, 0.41, 1.45],
      [0.92, 0.41, -1.42],
      [-0.92, 0.41, -1.42],
    ];
    for (const [wx, wy, wz] of wheelOffsets) {
      const tire = new THREE.Mesh(wheelGeo, darkMat);
      tire.position.set(wx, wy, wz);
      tire.castShadow = true;
      const rim = new THREE.Mesh(rimGeo, rimMat);
      tire.add(rim);
      group.add(tire);
      wheelMeshes.push(tire);
    }

    root.add(group);
    return {
      group,
      wheelMeshes,
      s: track.totalLength + cfg.gridZ,
      lap: 0,
      lateralOffset: cfg.lat,
      targetLateralOffset: cfg.lat,
      speed: 0,
      basePace: cfg.pace,
      worldX: cfg.lat,
      worldY: 12,
      worldZ: cfg.gridZ,
      heading: 0,
    };
  });

  const basisMat = new THREE.Matrix4();
  const leftVec = new THREE.Vector3();

  const syncTransform = (r: AiRacer) => {
    const sample = track.getInterpolatedSampleAtS(r.s);
    r.worldX = sample.point.x + sample.right.x * r.lateralOffset;
    r.worldY = sample.point.y + sample.right.y * r.lateralOffset;
    r.worldZ = sample.point.z + sample.right.z * r.lateralOffset;
    r.heading = Math.atan2(sample.tangent.x, sample.tangent.z);

    r.group.position.set(r.worldX, r.worldY, r.worldZ);
    leftVec.crossVectors(sample.up, sample.tangent).normalize();
    basisMat.makeBasis(leftVec, sample.up, sample.tangent);
    r.group.quaternion.setFromRotationMatrix(basisMat);
  };

  const resetGrid = () => {
    racers.forEach((r, idx) => {
      const cfg = liveries[idx];
      r.s = track.totalLength + cfg.gridZ;
      r.lap = 0;
      r.lateralOffset = cfg.lat;
      r.targetLateralOffset = cfg.lat;
      r.speed = 0;
      syncTransform(r);
    });
  };

  resetGrid();

  const update = (dt: number, started: boolean, playerPhysics: VehiclePhysicsState) => {
    const clampedDt = Math.min(dt, 0.05);
    let aiImpactIntensity = 0;
    let aiImpactPan = 0;

    for (let i = 0; i < racers.length; i++) {
      const r = racers[i];
      if (!started) {
        syncTransform(r);
        continue;
      }

      const lookAheadSample = track.getInterpolatedSampleAtS(r.s + 26);
      const absCurv = Math.abs(lookAheadSample.curvature);
      const cornerCap = absCurv > 0.008 ? Math.max(24, 58 - absCurv * 1450) : r.basePace;
      const targetSpeed = Math.min(r.basePace, cornerCap);

      const accel = targetSpeed > r.speed ? 18 : 26;
      r.speed = THREE.MathUtils.damp(r.speed, targetSpeed, accel * 0.14, clampedDt);

      const prevS = r.s;
      r.s = (r.s + r.speed * clampedDt) % track.totalLength;
      if (prevS > track.totalLength * 0.85 && r.s < track.totalLength * 0.15) {
        r.lap += 1;
      }

      r.targetLateralOffset = THREE.MathUtils.clamp(-lookAheadSample.curvature * 140, -4.5, 4.5);
      r.lateralOffset = THREE.MathUtils.damp(r.lateralOffset, r.targetLateralOffset, 1.8, clampedDt);

      syncTransform(r);

      const spinDelta = (r.speed * clampedDt) / 0.41;
      for (const w of r.wheelMeshes) {
        w.rotation.x += spinDelta;
      }

      // Soft wheel-to-wheel collision impulse with Player (also verifies elevation match)
      const dy = Math.abs(playerPhysics.position.y - r.worldY);
      if (dy < 2.2) {
        const dx = playerPhysics.position.x - r.worldX;
        const dz = playerPhysics.position.z - r.worldZ;
        const distSq = dx * dx + dz * dz;
        const minSep = 2.45;
        if (distSq < minSep * minSep && distSq > 0.0001) {
          const dist = Math.sqrt(distSq);
          const nx = dx / dist;
          const nz = dz / dist;
          const overlap = minSep - dist;
          playerPhysics.position.x += nx * overlap * 0.65;
          playerPhysics.position.z += nz * overlap * 0.65;

          const relVx = playerPhysics.vx - Math.sin(r.heading) * r.speed;
          const relVz = playerPhysics.vz - Math.cos(r.heading) * r.speed;
          const relDotN = relVx * nx + relVz * nz;
          if (relDotN < 0) {
            const hitMag = Math.min(1, Math.max(0.16, -relDotN / 16));
            if (hitMag > aiImpactIntensity) {
              aiImpactIntensity = hitMag;
              const rightX = -Math.cos(playerPhysics.heading);
              const rightZ = Math.sin(playerPhysics.heading);
              aiImpactPan = THREE.MathUtils.clamp(-(nx * rightX + nz * rightZ), -0.8, 0.8);
            }
            playerPhysics.vx -= 1.15 * relDotN * nx;
            playerPhysics.vz -= 1.15 * relDotN * nz;
            r.speed *= 0.96;
          }
        }
      }
    }

    return { aiImpactIntensity, aiImpactPan };
  };

  const dispose = () => {
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
  };

  return {
    root,
    racers,
    resetGrid,
    update,
    dispose,
  };
}

export class RaceManager {
  public readonly totalLaps = 3;
  private countdownTimer = 3.8;
  private goDisplayTimer = 0;
  private lap = 0;
  private checkpointIndex = 0;
  private lapTimeMs = 0;
  private totalTimeMs = 0;
  private lastLapMs: number | null = null;
  private bestLapMs: number | null = null;
  private raceFinished = false;
  private prevS = 0;

  constructor(private readonly track: TrackData) {
    try {
      const saved = localStorage.getItem(BEST_LAP_STORAGE_KEY);
      if (saved) {
        const parsed = parseFloat(saved);
        if (Number.isFinite(parsed) && parsed > 1000) {
          this.bestLapMs = parsed;
        }
      }
    } catch {
      // Ignore storage errors
    }
    this.reset(track.totalLength - 21.5);
  }

  public reset(initialS: number): void {
    this.countdownTimer = 3.8;
    this.goDisplayTimer = 0;
    this.lap = 0;
    this.checkpointIndex = 0;
    this.lapTimeMs = 0;
    this.totalTimeMs = 0;
    this.lastLapMs = null;
    this.raceFinished = false;
    this.prevS = initialS;
  }

  public update(
    dt: number,
    physics: VehiclePhysicsState,
    aiPack: AiPackController,
  ): RaceTelemetry {
    const clampedDt = Math.min(dt, 0.05);
    let countdownLabel: string | null = null;
    let gantryState: GantryLightState = 'off';
    let controlsLocked = false;

    if (this.countdownTimer > 0) {
      this.countdownTimer = Math.max(0, this.countdownTimer - clampedDt);
      controlsLocked = true;
      if (this.countdownTimer > 2.6) {
        countdownLabel = '3';
        gantryState = 'red1';
      } else if (this.countdownTimer > 1.5) {
        countdownLabel = '2';
        gantryState = 'red2';
      } else if (this.countdownTimer > 0.4) {
        countdownLabel = '1';
        gantryState = 'red3';
      } else {
        countdownLabel = 'GO!';
        gantryState = 'green';
        controlsLocked = false;
        if (this.countdownTimer === 0) {
          this.goDisplayTimer = 0.9;
        }
      }
    } else if (this.goDisplayTimer > 0) {
      this.goDisplayTimer = Math.max(0, this.goDisplayTimer - clampedDt);
      countdownLabel = 'GO!';
      gantryState = 'green';
    } else {
      gantryState = 'green';
    }

    if (!controlsLocked && !this.raceFinished) {
      const dtMs = clampedDt * 1000;
      this.totalTimeMs += dtMs;
      if (this.lap >= 1) {
        this.lapTimeMs += dtMs;
      }

      const currS = physics.trackS;

      if (this.prevS > this.track.totalLength * 0.82 && currS < this.track.totalLength * 0.18) {
        if (this.lap === 0) {
          this.lap = 1;
          this.lapTimeMs = 0;
          this.checkpointIndex = 0;
        } else if (this.checkpointIndex >= this.track.checkpointCount) {
          this.lastLapMs = this.lapTimeMs;
          if (this.bestLapMs === null || this.lapTimeMs < this.bestLapMs) {
            this.bestLapMs = this.lapTimeMs;
            try {
              localStorage.setItem(BEST_LAP_STORAGE_KEY, String(Math.round(this.bestLapMs)));
            } catch {
              // Ignore storage errors
            }
          }
          if (this.lap >= this.totalLaps) {
            this.raceFinished = true;
          } else {
            this.lap += 1;
            this.lapTimeMs = 0;
            this.checkpointIndex = 0;
          }
        }
      }

      if (this.lap >= 1 && this.checkpointIndex < this.track.checkpointCount) {
        const targetCpS = this.track.checkpointDistances[this.checkpointIndex];
        if (currS >= targetCpS - 12 && currS <= targetCpS + 75) {
          this.checkpointIndex += 1;
        }
      }

      this.prevS = currS;
    }

    const progressOf = (lapVal: number, sVal: number) => {
      if (lapVal === 0 && sVal > this.track.totalLength * 0.5) {
        return sVal - this.track.totalLength;
      }
      return lapVal * this.track.totalLength + sVal;
    };

    const playerProgress = progressOf(this.lap, physics.trackS);
    let position = 1;
    for (const r of aiPack.racers) {
      if (progressOf(r.lap, r.s) > playerProgress) {
        position += 1;
      }
    }

    return {
      countdownLabel,
      gantryState,
      controlsLocked,
      lap: Math.max(1, this.lap),
      totalLaps: this.totalLaps,
      checkpointIndex: this.checkpointIndex,
      totalCheckpoints: this.track.checkpointCount,
      lapTimeMs: this.lapTimeMs,
      bestLapMs: this.bestLapMs,
      lastLapMs: this.lastLapMs,
      totalTimeMs: this.totalTimeMs,
      position,
      totalCars: aiPack.racers.length + 1,
      raceFinished: this.raceFinished,
      speedKmh: physics.speedKmh,
      gear: physics.gear,
      rpm: physics.rpm,
      boostEnergy: physics.boostEnergy,
      isBoosting: physics.isBoosting,
      isDrifting: physics.isDrifting,
    };
  }
}
