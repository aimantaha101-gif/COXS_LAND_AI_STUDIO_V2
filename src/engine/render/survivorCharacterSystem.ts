import * as THREE from 'three';
import type { PlayerState } from '../../core/contracts.ts';
import {
  createHighDetailSurvivor,
  SURVIVOR_FORWARD_YAW_OFFSET,
  type HighDetailSurvivor,
  type SurvivorSex,
} from './highDetailSurvivor.ts';

export type SurvivorMotion = 'idle' | 'walk' | 'run' | 'aim' | 'jump' | 'fall' | 'land' | 'swim' | 'climb';

export interface SurvivorVisualOptions {
  sex: SurvivorSex;
  castShadow?: boolean;
  receiveShadow?: boolean;
  scale?: number;
}

type CharacterEntry = {
  visual: HighDetailSurvivor;
  motion: SurvivorMotion;
  locomotion: number;
};

/**
 * Owns the Three.js visual instances for player and NPC survivors.
 *
 * Keep this class in the render layer. PlayerSystem remains pure TypeScript and
 * continues to own simulation, movement, collision, and save data.
 */
export class SurvivorCharacterSystem {
  private readonly scene: THREE.Scene;
  private readonly entries = new Map<string, CharacterEntry>();
  private disposed = false;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  /** Create a visual once, then keep it synchronized with simulation state. */
  syncPlayer(player: PlayerState, options: SurvivorVisualOptions): THREE.Group {
    this.assertAlive();
    const group = this.ensure(player.id, options);
    const entry = this.entries.get(player.id)!;

    group.position.set(player.position.x, player.position.y, player.position.z);
    group.rotation.set(0, player.yaw + SURVIVOR_FORWARD_YAW_OFFSET, 0);

    const nextMotion: SurvivorMotion =
      player.moveState === 'run' ? 'run' :
      player.moveState === 'walk' ? 'walk' :
      player.moveState === 'jump' ? 'jump' :
      player.moveState === 'fall' ? 'fall' :
      player.moveState === 'land' ? 'land' :
      player.moveState === 'swim' ? 'swim' :
      player.moveState === 'climb' ? 'climb' : 'idle';

    if (entry.motion !== nextMotion) {
      entry.motion = nextMotion;
      entry.visual.setPose(nextMotion);
    }

    entry.locomotion = nextMotion === 'run' ? 1 : nextMotion === 'walk' || nextMotion === 'swim' || nextMotion === 'climb' ? 0.58 : 0;
    return group;
  }

  /** Create or update an NPC at a world transform. */
  syncNpc(
    id: string,
    position: THREE.Vector3,
    yaw: number,
    motion: SurvivorMotion,
    options: SurvivorVisualOptions,
  ): THREE.Group {
    this.assertAlive();
    const group = this.ensure(id, options);
    const entry = this.entries.get(id)!;

    group.position.copy(position);
    group.rotation.set(0, yaw + SURVIVOR_FORWARD_YAW_OFFSET, 0);
    if (entry.motion !== motion) {
      entry.motion = motion;
      entry.visual.setPose(motion);
    }
    entry.locomotion = motion === 'run' ? 1 : motion === 'walk' || motion === 'swim' || motion === 'climb' ? 0.58 : 0;
    return group;
  }

  /** Advance procedural gait and subtle idle motion once per render frame. */
  update(deltaSeconds: number): void {
    if (this.disposed) return;
    const dt = Number.isFinite(deltaSeconds) ? Math.min(Math.max(deltaSeconds, 0), 0.05) : 0;
    for (const entry of this.entries.values()) {
      entry.visual.update(dt, entry.locomotion);
    }
  }

  /** Remove one player/NPC visual and release its owned geometry/materials. */
  remove(id: string): void {
    const entry = this.entries.get(id);
    if (!entry) return;
    this.scene.remove(entry.visual.group);
    entry.visual.dispose();
    this.entries.delete(id);
  }

  /** Release all visual resources when the owning game renderer is destroyed. */
  dispose(): void {
    if (this.disposed) return;
    for (const id of [...this.entries.keys()]) this.remove(id);
    this.disposed = true;
  }

  get size(): number {
    return this.entries.size;
  }

  private ensure(id: string, options: SurvivorVisualOptions): THREE.Group {
    const existing = this.entries.get(id);
    if (existing) {
      const currentSex = existing.visual.group.userData.characterType as SurvivorSex;
      if (currentSex !== options.sex) {
        this.remove(id);
      } else {
        return existing.visual.group;
      }
    }

    const visual = createHighDetailSurvivor(options.sex);
    const scale = options.scale ?? 1;
    visual.group.scale.setScalar(scale);
    visual.group.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.castShadow = options.castShadow ?? true;
        object.receiveShadow = options.receiveShadow ?? true;
        // Avoid expensive per-frame ray casting for a character that never moves
        // its own shadow mesh geometry.
        object.frustumCulled = true;
      }
    });

    this.scene.add(visual.group);
    this.entries.set(id, { visual, motion: 'idle', locomotion: 0 });
    return visual.group;
  }

  private assertAlive(): void {
    if (this.disposed) {
      throw new Error('SurvivorCharacterSystem has been disposed.');
    }
  }
}
