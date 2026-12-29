// Centralized runtime audio event registry mapped to expected public/audio/ folders.
// Every entry is honestly marked 'missing' until the real audio files from
// Part 1.zip .. Part 4.zip are extracted and verified.
// Pure TypeScript only: no Three.js, React, or DOM.
import type { SoundBus } from '../core/contracts.ts';

export type AudioFolder =
  | 'player'
  | 'footsteps'
  | 'water'
  | 'combat'
  | 'explosions'
  | 'vehicles'
  | 'environment';

export type SurfaceAudioType =
  | 'grass'
  | 'drySand'
  | 'wetSand'
  | 'mud'
  | 'gravel'
  | 'road'
  | 'rock'
  | 'water';

export type AudioEventKey =
  // Player & movement
  | 'player.walk'
  | 'player.run'
  | 'player.crouch'
  | 'player.prone'
  | 'player.bodyMove'
  | 'player.jump'
  | 'player.land'
  | 'player.standUp'
  // Surface footsteps
  | 'footstep.grass'
  | 'footstep.drySand'
  | 'footstep.wetSand'
  | 'footstep.mud'
  | 'footstep.gravel'
  | 'footstep.road'
  | 'footstep.rock'
  | 'footstep.water'
  // Water & environment
  | 'water.riverFlow'
  | 'water.strongCurrent'
  | 'water.smallStream'
  | 'water.overStones'
  | 'water.oceanWaves'
  | 'water.beachWaves'
  | 'water.swim'
  | 'water.underwater'
  | 'water.enter'
  | 'water.exit'
  | 'env.jungleAmbience'
  | 'env.birdsInsects'
  | 'env.dayNight'
  | 'env.rainStorm'
  | 'env.rainHeavy'
  | 'env.windAmbience'
  | 'env.rainRoofLeaves'
  | 'env.waterDrip'
  | 'env.thunder'
  | 'env.campfire'
  // Combat & explosions
  | 'combat.rifleFire'
  | 'combat.rifleBurst'
  | 'combat.pistolFire'
  | 'combat.shotgunFire'
  | 'combat.reload'
  | 'combat.emptyClick'
  | 'combat.punch'
  | 'combat.knifeSwing'
  | 'combat.grenadeThrow'
  | 'explosion.default'
  // Vehicles
  | 'vehicle.jeep'
  | 'vehicle.car'
  | 'vehicle.truck'
  | 'vehicle.motorcycle'
  | 'vehicle.bicycle'
  // Music & UI
  | 'music.menu'
  | 'music.match'
  | 'music.victory'
  | 'music.defeat'
  | 'interact.loot';

export type AudioRegistryEntry = {
  readonly key: AudioEventKey;
  readonly folder: AudioFolder;
  readonly bus: SoundBus;
  readonly loop: boolean;
  readonly positional: boolean;
  readonly maxDistance: number;
  readonly cooldownMs: number;
  readonly status: 'missing' | 'loaded';
  readonly expectedDir: string;
};

const mk = (
  key: AudioEventKey,
  folder: AudioFolder,
  bus: SoundBus,
  loop: boolean,
  positional: boolean,
  maxDistance: number,
  cooldownMs: number,
): AudioRegistryEntry => ({
  key,
  folder,
  bus,
  loop,
  positional,
  maxDistance,
  cooldownMs,
  status: 'missing',
  expectedDir: `public/audio/${folder}/`,
});

export const AUDIO_REGISTRY: readonly AudioRegistryEntry[] = [
  // Player movement (loop flags match Audio Direction List)
  mk('player.walk', 'player', 'sfx', true, false, 18, 360),
  mk('player.run', 'player', 'sfx', true, false, 24, 240),
  mk('player.crouch', 'player', 'sfx', true, false, 10, 420),
  mk('player.prone', 'player', 'sfx', true, false, 8, 520),
  mk('player.bodyMove', 'player', 'sfx', false, false, 10, 350),
  mk('player.jump', 'player', 'sfx', false, true, 22, 220),
  mk('player.land', 'player', 'sfx', false, true, 26, 200),
  mk('player.standUp', 'player', 'sfx', false, false, 12, 300),

  // Surface footsteps (Loop: Yes for cataloged surfaces)
  mk('footstep.grass', 'footsteps', 'sfx', true, true, 22, 240),
  mk('footstep.drySand', 'footsteps', 'sfx', true, true, 20, 240),
  mk('footstep.wetSand', 'footsteps', 'sfx', true, true, 22, 240),
  mk('footstep.mud', 'footsteps', 'sfx', true, true, 22, 260),
  mk('footstep.gravel', 'footsteps', 'sfx', true, true, 24, 240),
  mk('footstep.road', 'footsteps', 'sfx', false, true, 24, 240),
  mk('footstep.rock', 'footsteps', 'sfx', false, true, 24, 240),
  mk('footstep.water', 'footsteps', 'sfx', false, true, 26, 280),

  // Water & environment
  mk('water.riverFlow', 'water', 'ambience', true, true, 68, 800),
  mk('water.strongCurrent', 'water', 'ambience', true, true, 54, 800),
  mk('water.smallStream', 'water', 'ambience', true, true, 36, 800),
  mk('water.overStones', 'water', 'ambience', true, true, 42, 800),
  mk('water.oceanWaves', 'water', 'ambience', true, true, 125, 800),
  mk('water.beachWaves', 'water', 'ambience', true, true, 88, 800),
  mk('water.swim', 'water', 'sfx', false, true, 28, 420),
  mk('water.underwater', 'water', 'ambience', true, false, 0, 500),
  mk('water.enter', 'water', 'sfx', false, true, 32, 350),
  mk('water.exit', 'water', 'sfx', false, true, 28, 350),
  mk('env.jungleAmbience', 'environment', 'ambience', true, false, 0, 1000),
  mk('env.birdsInsects', 'environment', 'ambience', true, false, 0, 1000),
  mk('env.dayNight', 'environment', 'ambience', true, false, 0, 1000),
  mk('env.rainStorm', 'environment', 'ambience', true, false, 0, 800),
  mk('env.rainHeavy', 'environment', 'ambience', true, false, 0, 800),
  mk('env.windAmbience', 'environment', 'ambience', true, false, 0, 800),
  mk('env.rainRoofLeaves', 'environment', 'ambience', true, false, 0, 800),
  mk('env.waterDrip', 'environment', 'ambience', false, true, 18, 900),
  mk('env.thunder', 'environment', 'sfx', false, false, 0, 3200),
  mk('env.campfire', 'environment', 'ambience', true, true, 24, 600),

  // Combat & explosions
  mk('combat.rifleFire', 'combat', 'sfx', false, true, 110, 75),
  mk('combat.rifleBurst', 'combat', 'sfx', false, true, 115, 160),
  mk('combat.pistolFire', 'combat', 'sfx', false, true, 85, 95),
  mk('combat.shotgunFire', 'combat', 'sfx', false, true, 105, 320),
  mk('combat.reload', 'combat', 'sfx', false, true, 18, 400),
  mk('combat.emptyClick', 'combat', 'sfx', false, true, 14, 180),
  mk('combat.punch', 'combat', 'sfx', false, true, 16, 220),
  mk('combat.knifeSwing', 'combat', 'sfx', false, true, 18, 220),
  mk('combat.grenadeThrow', 'combat', 'sfx', false, true, 28, 450),
  mk('explosion.default', 'explosions', 'sfx', false, true, 160, 250),

  // Vehicles
  mk('vehicle.jeep', 'vehicles', 'sfx', true, true, 72, 400),
  mk('vehicle.car', 'vehicles', 'sfx', true, true, 64, 400),
  mk('vehicle.truck', 'vehicles', 'sfx', true, true, 86, 400),
  mk('vehicle.motorcycle', 'vehicles', 'sfx', true, true, 76, 400),
  mk('vehicle.bicycle', 'vehicles', 'sfx', true, true, 24, 300),

  // Music & interaction
  mk('music.menu', 'environment', 'music', true, false, 0, 500),
  mk('music.match', 'environment', 'music', true, false, 0, 500),
  mk('music.victory', 'environment', 'music', false, false, 0, 500),
  mk('music.defeat', 'environment', 'music', false, false, 0, 500),
  mk('interact.loot', 'player', 'sfx', false, true, 16, 140),
];

export function getAudioRegistryEntry(key: AudioEventKey): AudioRegistryEntry | undefined {
  return AUDIO_REGISTRY.find((e) => e.key === key);
}

export function footstepKeyForSurface(surface: SurfaceAudioType): AudioEventKey {
  switch (surface) {
    case 'drySand':
      return 'footstep.drySand';
    case 'wetSand':
      return 'footstep.wetSand';
    case 'mud':
      return 'footstep.mud';
    case 'gravel':
      return 'footstep.gravel';
    case 'road':
      return 'footstep.road';
    case 'rock':
      return 'footstep.rock';
    case 'water':
      return 'footstep.water';
    default:
      return 'footstep.grass';
  }
}
