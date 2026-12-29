import assert from 'node:assert/strict';
import test from 'node:test';

import {
  AUDIO_REGISTRY,
  footstepKeyForSurface,
  getAudioRegistryEntry,
  type AudioFolder,
  type SurfaceAudioType,
} from '../src/data/audioRegistry.ts';
import {
  LOCAL_AUDIO_ASSETS,
  MISSING_AUDIO_FILES,
  getEssentialAudioAssets,
  getPresentAudioUrl,
  toAssetManifestEntries,
} from '../src/data/audioAssetMap.ts';
import { AudioManager } from '../src/engine/audio.ts';

const VALID_FOLDERS = new Set<AudioFolder>([
  'player',
  'footsteps',
  'water',
  'combat',
  'explosions',
  'vehicles',
  'environment',
]);

test('AUDIO_REGISTRY defines 56 unique events with valid metadata and honest missing status', () => {
  assert.equal(AUDIO_REGISTRY.length, 56);
  const seen = new Set<string>();
  for (const entry of AUDIO_REGISTRY) {
    assert.ok(!seen.has(entry.key), `duplicate key: ${entry.key}`);
    seen.add(entry.key);
    assert.ok(VALID_FOLDERS.has(entry.folder), `invalid folder: ${entry.folder}`);
    assert.equal(entry.expectedDir, `public/audio/${entry.folder}/`);
    assert.ok(['music', 'sfx', 'ambience'].includes(entry.bus));
    assert.equal(entry.status, 'missing');
    assert.ok(entry.cooldownMs >= 0);
    assert.ok(entry.maxDistance >= 0);
    assert.equal(getAudioRegistryEntry(entry.key), entry);
  }
});

test('footstepKeyForSurface maps all 8 terrain surface types to registry keys', () => {
  const surfaces: SurfaceAudioType[] = [
    'grass',
    'drySand',
    'wetSand',
    'mud',
    'gravel',
    'road',
    'rock',
    'water',
  ];
  const mapped = new Set<string>();
  for (const s of surfaces) {
    const key = footstepKeyForSurface(s);
    const entry = getAudioRegistryEntry(key);
    assert.ok(entry, `missing registry entry for surface ${s} -> ${key}`);
    assert.equal(entry.folder, 'footsteps');
    mapped.add(key);
  }
  assert.equal(mapped.size, 8);
});

test('AudioManager.computePan returns left/center/right relative to listener yaw', () => {
  // Listener at origin facing forward (yaw = 0 -> right vector is +X).
  assert.equal(AudioManager.computePan(0, 0, 0, 0, 0), 0);
  assert.equal(AudioManager.computePan(10, 0, 0, 0, 0), 1);
  assert.equal(AudioManager.computePan(-10, 0, 0, 0, 0), -1);
  assert.equal(AudioManager.computePan(0, -10, 0, 0, 0), 0);

  // Turned 90° CCW (yaw = Math.PI / 2 -> right vector is -Z).
  assert.ok(Math.abs(AudioManager.computePan(0, -10, 0, 0, Math.PI / 2) - 1) < 1e-6);
  assert.ok(Math.abs(AudioManager.computePan(0, 10, 0, 0, Math.PI / 2) - -1) < 1e-6);
});

test('LOCAL_AUDIO_ASSETS maps all 37 expected WAVs with relative ./audio/ paths and honest status', () => {
  assert.equal(LOCAL_AUDIO_ASSETS.length, 37);
  const seenIds = new Set<string>();
  for (const asset of LOCAL_AUDIO_ASSETS) {
    assert.ok(!seenIds.has(asset.id), `duplicate asset id: ${asset.id}`);
    seenIds.add(asset.id);
    assert.ok(asset.localPath.startsWith('./audio/'), `expected relative ./audio/ path, got ${asset.localPath}`);
    assert.ok(!/^https?:\/\//i.test(asset.localPath), `external URL not allowed: ${asset.localPath}`);
    assert.ok(asset.filename.endsWith('.wav'));
    assert.ok(asset.status === 'awaiting_file' || asset.status === 'present');
    const reg = getAudioRegistryEntry(asset.eventKey);
    assert.ok(reg, `missing registry entry for ${asset.eventKey}`);
    assert.equal(asset.loop, reg.loop, `loop mismatch on ${asset.filename} -> ${asset.eventKey}`);
  }
  assert.ok(getEssentialAudioAssets().length > 0);
  assert.equal(LOCAL_AUDIO_ASSETS.filter((asset) => asset.status === 'present').length, 2);
  assert.equal(toAssetManifestEntries().length, 4);
  assert.equal(getPresentAudioUrl('walking_normal_01'), undefined);
  assert.equal(getPresentAudioUrl('pistol_gunfire_01'), './audio/combat/pistol_gunfire_01.wav');
  assert.equal(getPresentAudioUrl('weapon_reload_01'), './audio/combat/weapon_reload_01.wav');
});

test('MISSING_AUDIO_FILES tracks all 9 missing recordings with no substitution allowed', () => {
  assert.equal(MISSING_AUDIO_FILES.length, 9);
  for (const missing of MISSING_AUDIO_FILES) {
    assert.equal(missing.status, 'missing');
    assert.equal(missing.allowSubstitute, false);
    assert.ok(getAudioRegistryEntry(missing.eventKey));
  }
});
