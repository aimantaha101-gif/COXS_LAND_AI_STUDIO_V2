// Centralized local audio asset map for COX'S LAND.
// Maps all 37 expected WAV files and 9 explicitly missing files from docs/AUDIO_ASSET_MANIFEST.md
// using relative local paths under ./audio/ (compatible with Vite base: './' and Capacitor Android APK).
// No external or Google Drive URLs. Pure TypeScript only.
import type { AudioEventKey, AudioFolder } from './audioRegistry.ts';
import type { AssetEntry } from '../engine/assetStore.ts';

export type AudioAssetStatus = 'awaiting_file' | 'present' | 'missing';

export type LocalAudioAsset = {
  readonly id: string;
  readonly filename: string;
  readonly archive: 'Part_1.zip' | 'Part_2.zip' | 'Part_3.zip' | 'Part_4.zip' | 'COXS_LAND_generated';
  readonly folder: AudioFolder;
  readonly localPath: string;
  readonly eventKey: AudioEventKey;
  readonly action: string;
  readonly loop: boolean;
  readonly essential: boolean;
  readonly status: 'awaiting_file' | 'present';
};

export type MissingAudioAsset = {
  readonly filename: string;
  readonly archivePath: string;
  readonly eventKey: AudioEventKey;
  readonly action: string;
  readonly status: 'missing';
  readonly allowSubstitute: false;
};

const a = (
  id: string,
  filename: string,
  archive: LocalAudioAsset['archive'],
  folder: AudioFolder,
  eventKey: AudioEventKey,
  action: string,
  loop: boolean,
  essential = false,
  status: LocalAudioAsset['status'] = 'awaiting_file',
): LocalAudioAsset => ({
  id,
  filename,
  archive,
  folder,
  localPath: `./audio/${folder}/${filename}`,
  eventKey,
  action,
  loop,
  essential,
  status,
});

/** Exact 37-file inventory matching docs/AUDIO_ASSET_MANIFEST.md & Audio Direction List. */
export const LOCAL_AUDIO_ASSETS: readonly LocalAudioAsset[] = [
  // Movement (20 files)
  a('walking_normal_01', 'walking_normal_01.wav', 'Part_3.zip', 'player', 'player.walk', 'normal walking footsteps', true, true),
  a('walking_normal_02', 'walking_normal_02.wav', 'Part_4.zip', 'player', 'player.walk', 'normal walking footsteps, variation 2', true),
  a('walking_grass_01', 'walking_grass_01.wav', 'Part_2.zip', 'footsteps', 'footstep.grass', 'walking on grass', true, true),
  a('walking_dry_sand_01', 'walking_dry_sand_01.wav', 'Part_4.zip', 'footsteps', 'footstep.drySand', 'walking on dry sand', true, true),
  a('walking_wet_sand_01', 'walking_wet_sand_01.wav', 'Part_4.zip', 'footsteps', 'footstep.wetSand', 'walking on wet sand', true),
  a('walking_mud_01', 'walking_mud_01.wav', 'Part_2.zip', 'footsteps', 'footstep.mud', 'walking in mud', true),
  a('walking_gravel_01', 'walking_gravel_01.wav', 'Part_4.zip', 'footsteps', 'footstep.gravel', 'walking on gravel / small stones', true),
  a('running_normal_01', 'running_normal_01.wav', 'Part_3.zip', 'player', 'player.run', 'normal running footsteps', true, true),
  a('running_normal_02', 'running_normal_02.wav', 'Part_1.zip', 'player', 'player.run', 'normal running footsteps, variation 2', true),
  a('running_grass_01', 'running_grass_01.wav', 'Part_3.zip', 'footsteps', 'footstep.grass', 'running on grass (running only)', true),
  a('crouch_walking_01', 'crouch_walking_01.wav', 'Part_1.zip', 'player', 'player.crouch', 'crouch walking, slow and quiet', true),
  a('crouch_walking_02', 'crouch_walking_02.wav', 'Part_1.zip', 'player', 'player.crouch', 'crouch walking, variation 2', true),
  a('prone_crawling_01', 'prone_crawling_01.wav', 'Part_3.zip', 'player', 'player.prone', 'prone crawling on the ground', true),
  a('prone_crawling_02', 'prone_crawling_02.wav', 'Part_1.zip', 'player', 'player.prone', 'prone crawling, variation 2', true),
  a('prone_body_movement_01', 'prone_body_movement_01.wav', 'Part_1.zip', 'player', 'player.bodyMove', 'prone body movement / shifting while lying', false),
  a('sitting_movement_01', 'sitting_movement_01.wav', 'Part_3.zip', 'player', 'player.bodyMove', 'sitting movement', false),
  a('lying_down_01', 'lying_down_01.wav', 'Part_2.zip', 'player', 'player.bodyMove', 'lying down', false),
  a('standing_up_01', 'standing_up_01.wav', 'Part_2.zip', 'player', 'player.standUp', 'standing up', false),
  a('jump_takeoff_01', 'jump_takeoff_01.wav', 'Part_4.zip', 'player', 'player.jump', 'jump takeoff', false, true),
  a('landing_01', 'landing_01.wav', 'Part_2.zip', 'player', 'player.land', 'landing on the ground', false, true),

  // Water (4 files)
  a('river_flow_calm_01', 'river_flow_calm_01.wav', 'Part_3.zip', 'water', 'water.riverFlow', 'calm river flow ambience', true, true),
  a('river_current_strong_01', 'river_current_strong_01.wav', 'Part_4.zip', 'water', 'water.strongCurrent', 'strong river current', true),
  a('stream_flow_small_01', 'stream_flow_small_01.wav', 'Part_2.zip', 'water', 'water.smallStream', 'small stream flow', true),
  a('water_flow_over_stones_01', 'water_flow_over_stones_01.wav', 'Part_4.zip', 'water', 'water.overStones', 'water flowing over stones', true),

  // Combat (7 files)
  a('rifle_single_shot_01', 'rifle_single_shot_01.wav', 'Part_1.zip', 'combat', 'combat.rifleFire', 'rifle single shot', false, true),
  a('rifle_burst_fire_01', 'rifle_burst_fire_01.wav', 'Part_1.zip', 'combat', 'combat.rifleBurst', 'rifle burst fire', false),
  a('pistol_gunfire_01', 'pistol_gunfire_01.wav', 'COXS_LAND_generated', 'combat', 'combat.pistolFire', 'pistol gunfire', false, true, 'present'),
  a('shotgun_gunfire_01', 'shotgun_gunfire_01.wav', 'Part_3.zip', 'combat', 'combat.shotgunFire', 'shotgun gunfire', false, true),
  a('weapon_reload_01', 'weapon_reload_01.wav', 'COXS_LAND_generated', 'combat', 'combat.reload', 'weapon reload', false, true, 'present'),
  a('weapon_empty_click_01', 'weapon_empty_click_01.wav', 'Part_3.zip', 'combat', 'combat.emptyClick', 'weapon empty click, no ammo', false, true),
  a('knife_swing_01', 'knife_swing_01.wav', 'Part_2.zip', 'combat', 'combat.knifeSwing', 'knife swing through air, no hit', false),

  // Explosions (1 file)
  a('outdoor_explosion_01', 'outdoor_explosion_01.wav', 'Part_2.zip', 'explosions', 'explosion.default', 'outdoor explosion', false),

  // Vehicles (5 files)
  a('jeep_engine_01', 'jeep_engine_01.wav', 'Part_1.zip', 'vehicles', 'vehicle.jeep', 'jeep engine', true),
  a('private_car_engine_01', 'private_car_engine_01.wav', 'Part_2.zip', 'vehicles', 'vehicle.car', 'private car engine', true),
  a('heavy_truck_engine_01', 'heavy_truck_engine_01.wav', 'Part_2.zip', 'vehicles', 'vehicle.truck', 'heavy truck engine', true),
  a('motorcycle_engine_01', 'motorcycle_engine_01.wav', 'Part_3.zip', 'vehicles', 'vehicle.motorcycle', 'motorcycle engine', true),
  a('bicycle_movement_01', 'bicycle_movement_01.wav', 'Part_1.zip', 'vehicles', 'vehicle.bicycle', 'bicycle movement on dirt path', true),
];

/** Exact 9 explicitly missing recordings. Never substitute another recording for these. */
export const MISSING_AUDIO_FILES: readonly MissingAudioAsset[] = [
  { filename: 'ocean_waves_01.wav', archivePath: 'Water/ocean_waves_01.wav', eventKey: 'water.oceanWaves', action: 'ocean waves', status: 'missing', allowSubstitute: false },
  { filename: 'beach_waves_small_01.wav', archivePath: 'Water/beach_waves_small_01.wav', eventKey: 'water.beachWaves', action: 'small beach waves', status: 'missing', allowSubstitute: false },
  { filename: 'swimming_slow_01.wav', archivePath: 'Water/swimming_slow_01.wav', eventKey: 'water.swim', action: 'slow swimming', status: 'missing', allowSubstitute: false },
  { filename: 'swimming_fast_01.wav', archivePath: 'Water/swimming_fast_01.wav', eventKey: 'water.swim', action: 'fast swimming', status: 'missing', allowSubstitute: false },
  { filename: 'swimming_underwater_01.wav', archivePath: 'Water/swimming_underwater_01.wav', eventKey: 'water.underwater', action: 'underwater swimming', status: 'missing', allowSubstitute: false },
  { filename: 'entering_water_01.wav', archivePath: 'Water/entering_water_01.wav', eventKey: 'water.enter', action: 'entering water', status: 'missing', allowSubstitute: false },
  { filename: 'exiting_water_01.wav', archivePath: 'Water/exiting_water_01.wav', eventKey: 'water.exit', action: 'exiting water', status: 'missing', allowSubstitute: false },
  { filename: 'punch_impact_01.wav', archivePath: 'Combat/punch_impact_01.wav', eventKey: 'combat.punch', action: 'punch impact', status: 'missing', allowSubstitute: false },
  { filename: 'grenade_throw_01.wav', archivePath: 'Explosions/grenade_throw_01.wav', eventKey: 'combat.grenadeThrow', action: 'grenade throw', status: 'missing', allowSubstitute: false },
];

export function getLocalAssetsForEvent(eventKey: AudioEventKey): LocalAudioAsset[] {
  return LOCAL_AUDIO_ASSETS.filter((entry) => entry.eventKey === eventKey);
}

export function getEssentialAudioAssets(): LocalAudioAsset[] {
  return LOCAL_AUDIO_ASSETS.filter((entry) => entry.essential);
}

/**
 * Returns a local ./audio/... URL only when the verified file is physically marked 'present'.
 * Avoids 404 requests and prevents pretending missing recordings exist.
 */
export function getPresentAudioUrl(idOrEventKey: string): string | undefined {
  const byId = LOCAL_AUDIO_ASSETS.find((entry) => entry.id === idOrEventKey && entry.status === 'present');
  if (byId) return byId.localPath;
  const byEvent = LOCAL_AUDIO_ASSETS.find((entry) => entry.eventKey === idOrEventKey && entry.status === 'present');
  return byEvent?.localPath;
}

/** Exports only verified 'present' local WAV entries for src/data/assets.ts ASSET_MANIFEST. */
export function toAssetManifestEntries(): AssetEntry[] {
  const seen = new Set<string>();
  const out: AssetEntry[] = [];
  for (const entry of LOCAL_AUDIO_ASSETS) {
    if (entry.status !== 'present') continue;
    // Register both exact asset id and primary event key (first verified variant) for AudioManager lookups.
    const license = 'Project-supplied local WAV (record exact source/license in ASSET_LICENSES.md)';
    out.push({ id: entry.id, type: 'sound', url: entry.localPath, license });
    if (!seen.has(entry.eventKey)) {
      seen.add(entry.eventKey);
      out.push({ id: entry.eventKey, type: 'sound', url: entry.localPath, license });
    }
  }
  return out;
}
