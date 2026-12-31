import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

/**
 * Render-layer character asset pipeline.
 *
 * The simulation remains in src/systems and never imports Three.js.
 * GLB files are loaded lazily, cloned safely (including skinned meshes),
 * and animated through named clips. If an asset is unavailable, callers
 * can keep using the existing procedural HumanoidRig as a visible fallback.
 */

export type CharacterAssetId =
  | 'civilian-man'
  | 'civilian-woman'
  | 'realistic-survivor-man'
  | 'bangladesh-army-soldier'
  | 'special-forces-operator'
  | 'npc-low-poly';

export type CharacterAnimation =
  | 'idle'
  | 'walk'
  | 'run'
  | 'sprint'
  | 'jump'
  | 'fall'
  | 'land'
  | 'aim'
  | 'fire'
  | 'reload'
  | 'death'
  | 'swim'
  | 'climb';

export type CharacterAssetDefinition = {
  id: CharacterAssetId;
  url: string;
  scale?: number;
  /** Added to simulation yaw after the source model's forward axis is inspected. */
  forwardYawOffset?: number;
  /** Optional exact source clip names; aliases are tried when omitted. */
  clips?: Partial<Record<CharacterAnimation, string>>;
};

export type AnimatedCharacterInstance = {
  group: THREE.Group;
  forwardYawOffset: number;
  hasAnimation: (name: CharacterAnimation) => boolean;
  play: (name: CharacterAnimation, fadeSeconds?: number) => boolean;
  update: (deltaSeconds: number) => void;
  dispose: () => void;
};

const CLIP_ALIASES: Record<CharacterAnimation, readonly string[]> = {
  idle: ['Idle', 'idle', 'Breathing Idle', 'Idle_01'],
  walk: ['Walk', 'Walking', 'walk', 'Walk_Forward'],
  run: ['Run', 'Running', 'run', 'Run_Forward'],
  sprint: ['Sprint', 'Sprinting', 'sprint'],
  jump: ['Jump', 'jump', 'Jump_Start'],
  fall: ['Fall', 'Falling', 'fall'],
  land: ['Land', 'Landing', 'land'],
  aim: ['Aim', 'Aiming', 'aim', 'Rifle_Aim'],
  fire: ['Fire', 'Shoot', 'Shooting', 'fire'],
  reload: ['Reload', 'Reloading', 'reload'],
  death: ['Death', 'Dying', 'death'],
  swim: ['Swim', 'Swimming', 'swim'],
  climb: ['Climb', 'Climbing', 'climb'],
};

const loader = new GLTFLoader();
const loadedAssets = new Map<string, Promise<GLTF>>();

function loadAsset(url: string): Promise<GLTF> {
  let pending = loadedAssets.get(url);
  if (!pending) {
    pending = loader.loadAsync(url);
    loadedAssets.set(url, pending);
    pending.catch(() => loadedAssets.delete(url));
  }
  return pending;
}

function findClip(
  clips: THREE.AnimationClip[],
  animation: CharacterAnimation,
  customName?: string,
): THREE.AnimationClip | undefined {
  const candidates = customName ? [customName, ...CLIP_ALIASES[animation]] : CLIP_ALIASES[animation];
  for (const candidate of candidates) {
    const exact = clips.find((clip) => clip.name.toLowerCase() === candidate.toLowerCase());
    if (exact) return exact;
  }
  return undefined;
}

/**
 * Loads one character instance. This function intentionally throws on a
 * missing/invalid asset so the caller can explicitly activate its fallback.
 */
export async function createAnimatedCharacter(
  definition: CharacterAssetDefinition,
): Promise<AnimatedCharacterInstance> {
  if (!definition.url.trim()) throw new Error(`Character asset URL is empty: ${definition.id}`);

  const gltf = await loadAsset(definition.url);
  const cloned = cloneSkinned(gltf.scene) as THREE.Group;
  const scale = definition.scale ?? 1;
  if (!Number.isFinite(scale) || scale <= 0) throw new Error(`Character asset scale must be positive and finite: ${definition.id}`);
  const forwardYawOffset = definition.forwardYawOffset ?? 0;
  if (!Number.isFinite(forwardYawOffset)) throw new Error(`Character asset forwardYawOffset must be finite: ${definition.id}`);
  cloned.scale.setScalar(scale);

  const mixer = new THREE.AnimationMixer(cloned);
  const actions = new Map<CharacterAnimation, THREE.AnimationAction>();
  for (const name of Object.keys(CLIP_ALIASES) as CharacterAnimation[]) {
    const clip = findClip(gltf.animations, name, definition.clips?.[name]);
    if (clip) actions.set(name, mixer.clipAction(clip));
  }

  let active: CharacterAnimation | null = null;
  let disposed = false;

  return {
    group: cloned,
    forwardYawOffset,
    hasAnimation: (name) => actions.has(name),
    play(name, fadeSeconds = 0.18) {
      if (disposed) return false;
      const next = actions.get(name);
      if (!next) {
        const previous = active ? actions.get(active) : undefined;
        previous?.fadeOut(Math.max(0, fadeSeconds));
        active = null;
        return false;
      }
      if (active === name && next.isRunning()) return true;
      const previous = active ? actions.get(active) : undefined;
      next.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).fadeIn(Math.max(0, fadeSeconds)).play();
      if (previous && previous !== next) previous.fadeOut(Math.max(0, fadeSeconds));
      active = name;
      return true;
    },
    update(deltaSeconds) {
      if (!disposed) mixer.update(Math.min(0.05, Math.max(0, deltaSeconds)));
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      mixer.stopAllAction();
      cloned.removeFromParent();
      // Geometry and materials are shared with the cached GLTF. Do not dispose
      // them here; another character instance may still be using the same asset.
    },
  };
}

/** Release cached source scenes when the owning render scene is destroyed. */
export function clearCharacterAssetCache(): void {
  for (const pending of loadedAssets.values()) {
    void pending.then((gltf) => {
      gltf.scene.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        object.geometry.dispose();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of materials) material.dispose();
      });
    }).catch(() => undefined);
  }
  loadedAssets.clear();
}
