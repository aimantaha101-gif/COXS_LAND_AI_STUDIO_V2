// Central strongly-typed player settings schema, safe defaults, clamps,
// audio category registry, and supported character cosmetic palettes.
// Pure TypeScript only: no React, DOM, or Three.js.

export const SETTINGS_VERSION = 1;

export type CameraSettings = {
  /** Multiplier applied to base camera FOV (60 / zoom). */
  zoom: number; // 0.8 .. 1.35
  followDistance: number; // 6.0 .. 16.0 meters
  heightOffset: number; // 1.1 .. 3.4 meters above player feet
  verticalAngle: number; // -0.88 (sky) .. 1.38 (overhead) radians
  shoulderOffset: number; // -1.4 .. +1.4 meters (left/right)
};

export type ControlId = 'joystick' | 'run' | 'jump' | 'use' | 'fire';

export type ControlPlacement = {
  /** Horizontal center as percentage of viewport width (0.06 .. 0.94). */
  xPct: number;
  /** Vertical center as percentage of viewport height (0.10 .. 0.92). */
  yPct: number;
  /** Individual size multiplier (0.72 .. 1.38). */
  scale: number;
};

export type MobileControlsSettings = {
  opacity: number; // 0.35 .. 1.0
  layout: Record<ControlId, ControlPlacement>;
};

export type AudioSettings = {
  masterVolume: number; // 0 .. 1
  musicVolume: number; // 0 .. 1
  sfxVolume: number; // 0 .. 1
  ambienceVolume: number; // 0 .. 1
  musicEnabled: boolean;
  sfxEnabled: boolean;
  ambienceEnabled: boolean;
};

export type CharacterSuitId = 'jungle' | 'coastal' | 'sand' | 'night' | 'crimson' | 'olive';
export type CharacterVisorId = 'obsidian' | 'amber' | 'cyan' | 'orange';

export type CharacterSex = 'male' | 'female';

export type CharacterSettings = {
  sex: CharacterSex;
  suitId: CharacterSuitId;
  visorId: CharacterVisorId;
  /** Subtle safe cosmetic scale; never alters collision hitbox or physics. */
  visualScale: number; // 0.94 .. 1.06
};

export type GameSettings = {
  version: number;
  camera: CameraSettings;
  controls: MobileControlsSettings;
  audio: AudioSettings;
  character: CharacterSettings;
};

export const CHARACTER_SUITS: readonly { id: CharacterSuitId; label: string; colorHex: number }[] = [
  { id: 'jungle', label: 'Jungle Green', colorHex: 0x2f6f4e },
  { id: 'coastal', label: 'Coastal Blue', colorHex: 0x2c6e8f },
  { id: 'sand', label: 'Sand Tan', colorHex: 0xb89c6f },
  { id: 'night', label: 'Night Slate', colorHex: 0x3b4656 },
  { id: 'crimson', label: 'Crimson Guard', colorHex: 0x8f3838 },
  { id: 'olive', label: 'Olive Drab', colorHex: 0x5c6642 },
];

export const CHARACTER_VISORS: readonly { id: CharacterVisorId; label: string; colorHex: number }[] = [
  { id: 'obsidian', label: 'Obsidian', colorHex: 0x1e293b },
  { id: 'amber', label: 'Amber', colorHex: 0xd99b26 },
  { id: 'cyan', label: 'Ice Cyan', colorHex: 0x38bdf8 },
  { id: 'orange', label: 'Signal Orange', colorHex: 0xf97316 },
];

export type AudioCategoryId =
  | 'musicMenu'
  | 'musicMatch'
  | 'musicVictory'
  | 'musicDefeat'
  | 'ambJungle'
  | 'ambBirdsInsects'
  | 'ambRiverOcean'
  | 'ambDayNight'
  | 'ambRainStorm'
  | 'sfxFootstep'
  | 'sfxWeapon'
  | 'sfxVehicle'
  | 'sfxInteractLoot'
  | 'sfxCampfireCook';

export type AudioCategoryDef = {
  readonly id: AudioCategoryId;
  readonly bus: 'music' | 'sfx' | 'ambience';
  readonly label: string;
  readonly loop: boolean;
  readonly maxDistance: number;
  readonly cooldownMs: number;
  readonly hasExternalAsset: boolean;
};

/** Full 14-category audio integration registry. External licensed files drop into ASSET_MANIFEST. */
export const AUDIO_CATEGORIES: readonly AudioCategoryDef[] = [
  { id: 'musicMenu', bus: 'music', label: 'Main Menu Music', loop: true, maxDistance: 0, cooldownMs: 500, hasExternalAsset: false },
  { id: 'musicMatch', bus: 'music', label: 'Match Background Music', loop: true, maxDistance: 0, cooldownMs: 500, hasExternalAsset: false },
  { id: 'musicVictory', bus: 'music', label: 'Victory Music', loop: false, maxDistance: 0, cooldownMs: 500, hasExternalAsset: false },
  { id: 'musicDefeat', bus: 'music', label: 'Defeat Music', loop: false, maxDistance: 0, cooldownMs: 500, hasExternalAsset: false },
  { id: 'ambJungle', bus: 'ambience', label: 'Jungle Ambience', loop: true, maxDistance: 120, cooldownMs: 800, hasExternalAsset: false },
  { id: 'ambBirdsInsects', bus: 'ambience', label: 'Birds and Insects', loop: true, maxDistance: 90, cooldownMs: 800, hasExternalAsset: false },
  { id: 'ambRiverOcean', bus: 'ambience', label: 'River and Ocean', loop: true, maxDistance: 110, cooldownMs: 600, hasExternalAsset: false },
  { id: 'ambDayNight', bus: 'ambience', label: 'Day/Night Ambience', loop: true, maxDistance: 0, cooldownMs: 1000, hasExternalAsset: false },
  { id: 'ambRainStorm', bus: 'ambience', label: 'Rain and Storm', loop: true, maxDistance: 0, cooldownMs: 600, hasExternalAsset: false },
  { id: 'sfxFootstep', bus: 'sfx', label: 'Footsteps by Surface', loop: false, maxDistance: 24, cooldownMs: 260, hasExternalAsset: false },
  { id: 'sfxWeapon', bus: 'sfx', label: 'Weapon and Combat Sounds', loop: false, maxDistance: 95, cooldownMs: 90, hasExternalAsset: false },
  { id: 'sfxVehicle', bus: 'sfx', label: 'Vehicle Engine Sounds', loop: true, maxDistance: 65, cooldownMs: 400, hasExternalAsset: false },
  { id: 'sfxInteractLoot', bus: 'sfx', label: 'Interaction and Loot Sounds', loop: false, maxDistance: 18, cooldownMs: 140, hasExternalAsset: false },
  { id: 'sfxCampfireCook', bus: 'sfx', label: 'Campfire and Cooking Sounds', loop: true, maxDistance: 22, cooldownMs: 500, hasExternalAsset: false },
];

export const CONTROL_IDS: readonly ControlId[] = ['joystick', 'run', 'jump', 'use', 'fire'];

export const DEFAULT_CAMERA_SETTINGS: CameraSettings = {
  zoom: 1.0,
  followDistance: 10.6,
  heightOffset: 1.65,
  verticalAngle: 0.48,
  shoulderOffset: 0.0,
};

export const DEFAULT_CONTROLS_SETTINGS: MobileControlsSettings = {
  opacity: 0.92,
  layout: {
    joystick: { xPct: 0.14, yPct: 0.78, scale: 1.0 },
    use: { xPct: 0.70, yPct: 0.84, scale: 0.95 },
    fire: { xPct: 0.79, yPct: 0.72, scale: 0.95 },
    jump: { xPct: 0.82, yPct: 0.84, scale: 1.0 },
    run: { xPct: 0.92, yPct: 0.82, scale: 1.0 },
  },
};

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  masterVolume: 0.85,
  musicVolume: 0.55,
  sfxVolume: 0.9,
  ambienceVolume: 0.65,
  musicEnabled: true,
  sfxEnabled: true,
  ambienceEnabled: true,
};

export const DEFAULT_CHARACTER_SETTINGS: CharacterSettings = {
  sex: 'male',
  suitId: 'jungle',
  visorId: 'obsidian',
  visualScale: 1.0,
};

export function createDefaultSettings(): GameSettings {
  return {
    version: SETTINGS_VERSION,
    camera: { ...DEFAULT_CAMERA_SETTINGS },
    controls: {
      opacity: DEFAULT_CONTROLS_SETTINGS.opacity,
      layout: {
        joystick: { ...DEFAULT_CONTROLS_SETTINGS.layout.joystick },
        run: { ...DEFAULT_CONTROLS_SETTINGS.layout.run },
        jump: { ...DEFAULT_CONTROLS_SETTINGS.layout.jump },
        use: { ...DEFAULT_CONTROLS_SETTINGS.layout.use },
        fire: { ...DEFAULT_CONTROLS_SETTINGS.layout.fire },
      },
    },
    audio: { ...DEFAULT_AUDIO_SETTINGS },
    character: { ...DEFAULT_CHARACTER_SETTINGS },
  };
}

function clamp(v: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(v)) return fallback;
  return v < min ? min : v > max ? max : v;
}

export function sanitizeCameraSettings(input?: Partial<CameraSettings>): CameraSettings {
  const d = DEFAULT_CAMERA_SETTINGS;
  return {
    zoom: clamp(input?.zoom ?? d.zoom, 0.8, 1.35, d.zoom),
    followDistance: clamp(input?.followDistance ?? d.followDistance, 6.0, 16.0, d.followDistance),
    heightOffset: clamp(input?.heightOffset ?? d.heightOffset, 1.1, 3.4, d.heightOffset),
    verticalAngle: clamp(input?.verticalAngle ?? d.verticalAngle, -0.88, 1.38, d.verticalAngle),
    shoulderOffset: clamp(input?.shoulderOffset ?? d.shoulderOffset, -1.4, 1.4, d.shoulderOffset),
  };
}

export function sanitizeControlPlacement(id: ControlId, input?: Partial<ControlPlacement>): ControlPlacement {
  const d = DEFAULT_CONTROLS_SETTINGS.layout[id];
  return {
    xPct: clamp(input?.xPct ?? d.xPct, 0.08, 0.93, d.xPct),
    yPct: clamp(input?.yPct ?? d.yPct, 0.14, 0.90, d.yPct),
    scale: clamp(input?.scale ?? d.scale, 0.72, 1.38, d.scale),
  };
}

export function sanitizeControlsSettings(input?: Partial<MobileControlsSettings>): MobileControlsSettings {
  const layout = {} as Record<ControlId, ControlPlacement>;
  for (const id of CONTROL_IDS) {
    layout[id] = sanitizeControlPlacement(id, input?.layout?.[id]);
  }
  return {
    opacity: clamp(input?.opacity ?? DEFAULT_CONTROLS_SETTINGS.opacity, 0.35, 1.0, DEFAULT_CONTROLS_SETTINGS.opacity),
    layout,
  };
}

/** Prevents important dragged buttons from overlapping excessively (normalized viewport space). */
export function resolveControlOverlap(
  layout: Record<ControlId, ControlPlacement>,
  movedId: ControlId,
): Record<ControlId, ControlPlacement> {
  const next: Record<ControlId, ControlPlacement> = {
    joystick: { ...layout.joystick },
    run: { ...layout.run },
    jump: { ...layout.jump },
    use: { ...layout.use },
    fire: { ...layout.fire },
  };
  const moved = next[movedId];
  const minGap = movedId === 'joystick' ? 0.14 : 0.085;

  for (const otherId of CONTROL_IDS) {
    if (otherId === movedId) continue;
    const other = next[otherId];
    const reqGap = otherId === 'joystick' ? 0.14 : minGap;
    const dx = moved.xPct - other.xPct;
    const dy = moved.yPct - other.yPct;
    const dist = Math.hypot(dx, dy);
    if (dist < reqGap) {
      const nx = dist > 1e-4 ? dx / dist : 1;
      const ny = dist > 1e-4 ? dy / dist : 0;
      moved.xPct = clamp(other.xPct + nx * reqGap, 0.08, 0.93, moved.xPct);
      moved.yPct = clamp(other.yPct + ny * reqGap, 0.14, 0.90, moved.yPct);
    }
  }
  return next;
}

export function sanitizeAudioSettings(input?: Partial<AudioSettings>): AudioSettings {
  const d = DEFAULT_AUDIO_SETTINGS;
  return {
    masterVolume: clamp(input?.masterVolume ?? d.masterVolume, 0, 1, d.masterVolume),
    musicVolume: clamp(input?.musicVolume ?? d.musicVolume, 0, 1, d.musicVolume),
    sfxVolume: clamp(input?.sfxVolume ?? d.sfxVolume, 0, 1, d.sfxVolume),
    ambienceVolume: clamp(input?.ambienceVolume ?? d.ambienceVolume, 0, 1, d.ambienceVolume),
    musicEnabled: typeof input?.musicEnabled === 'boolean' ? input.musicEnabled : d.musicEnabled,
    sfxEnabled: typeof input?.sfxEnabled === 'boolean' ? input.sfxEnabled : d.sfxEnabled,
    ambienceEnabled: typeof input?.ambienceEnabled === 'boolean' ? input.ambienceEnabled : d.ambienceEnabled,
  };
}

export function sanitizeCharacterSettings(input?: Partial<CharacterSettings>): CharacterSettings {
  const validSuit = CHARACTER_SUITS.some((s) => s.id === input?.suitId)
    ? (input!.suitId as CharacterSuitId)
    : DEFAULT_CHARACTER_SETTINGS.suitId;
  const validVisor = CHARACTER_VISORS.some((v) => v.id === input?.visorId)
    ? (input!.visorId as CharacterVisorId)
    : DEFAULT_CHARACTER_SETTINGS.visorId;
  return {
    sex: input?.sex === 'female' ? 'female' : 'male',
    suitId: validSuit,
    visorId: validVisor,
    visualScale: clamp(input?.visualScale ?? DEFAULT_CHARACTER_SETTINGS.visualScale, 0.94, 1.06, 1.0),
  };
}

export function sanitizeGameSettings(raw: unknown): GameSettings {
  if (!raw || typeof raw !== 'object') return createDefaultSettings();
  const obj = raw as Partial<GameSettings>;
  return {
    version: SETTINGS_VERSION,
    camera: sanitizeCameraSettings(obj.camera),
    controls: sanitizeControlsSettings(obj.controls),
    audio: sanitizeAudioSettings(obj.audio),
    character: sanitizeCharacterSettings(obj.character),
  };
}

export function getSuitColorHex(suitId: CharacterSuitId): number {
  return CHARACTER_SUITS.find((s) => s.id === suitId)?.colorHex ?? CHARACTER_SUITS[0].colorHex;
}

export function getVisorColorHex(visorId: CharacterVisorId): number {
  return CHARACTER_VISORS.find((v) => v.id === visorId)?.colorHex ?? CHARACTER_VISORS[0].colorHex;
}
