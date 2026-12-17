import * as THREE from 'three';
import { createTrackBarriers } from './TrackBarriers';
import { createTrackCheckpoints, GantryLightState } from './TrackCheckpoints';
import { createTrackEnvironment } from './TrackEnvironment';
import { createTrackKerbs } from './TrackKerbs';
import { createTrackSurface } from './TrackSurface';
import { TrackData } from './trackData';
import { createSciFiTrackTextures } from './trackTextures';

export type { GantryLightState };

export interface RaceTrackAssembly {
  root: THREE.Group;
  setGantryLightState: (state: GantryLightState) => void;
  setCheckpointProgress: (nextCheckpointIndex: number) => void;
  dispose: () => void;
}

export function createRaceTrack(
  track: TrackData,
  renderer: THREE.WebGLRenderer,
): RaceTrackAssembly {
  const root = new THREE.Group();
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  const textures = createSciFiTrackTextures(maxAniso);
  const surface = createTrackSurface(track, textures);
  const kerbs = createTrackKerbs(track, textures);
  const barriers = createTrackBarriers(track, textures);
  const environment = createTrackEnvironment(track, textures);
  const checkpoints = createTrackCheckpoints(track);

  root.add(
    surface.group,
    kerbs.group,
    barriers.group,
    environment.group,
    checkpoints.group,
  );

  return {
    root,
    setGantryLightState: checkpoints.setGantryLightState,
    setCheckpointProgress: checkpoints.setCheckpointProgress,
    dispose: () => {
      surface.dispose();
      kerbs.dispose();
      barriers.dispose();
      environment.dispose();
      checkpoints.dispose();
      textures.dispose();
    },
  };
}
