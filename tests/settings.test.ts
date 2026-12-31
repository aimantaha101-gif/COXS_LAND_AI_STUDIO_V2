import assert from 'node:assert/strict';
import test from 'node:test';

import {
  AUDIO_CATEGORIES,
  DEFAULT_CAMERA_SETTINGS,
  createDefaultSettings,
  resolveControlOverlap,
  sanitizeGameSettings,
} from '../src/systems/settings/gameSettings.ts';
import {
  loadGameSettings,
  saveGameSettings,
  type KeyValueStorageLike,
} from '../src/systems/settings/settingsStorage.ts';

function memoryStorage(): KeyValueStorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
  };
}

test('default camera settings match current baseline and 14 audio categories exist', () => {
  const d = createDefaultSettings();
  assert.deepEqual(d.camera, DEFAULT_CAMERA_SETTINGS);
  assert.equal(d.camera.followDistance, 10.6);
  assert.equal(d.camera.heightOffset, 1.65);
  assert.equal(d.camera.verticalAngle, 0.48);
  assert.equal(AUDIO_CATEGORIES.length, 14);
});

test('sanitizeGameSettings clamps extreme values and rejects invalid ids safely', () => {
  const clean = sanitizeGameSettings({
    camera: { zoom: 99, followDistance: -5, heightOffset: 100, verticalAngle: 3, shoulderOffset: -20 },
    controls: {
      opacity: 0.01,
      layout: {
        joystick: { xPct: -1, yPct: 2, scale: 5 },
      },
    },
    audio: { masterVolume: 5, musicVolume: -2, sfxVolume: 0.4, ambienceVolume: 0.8, musicEnabled: false },
    character: { suitId: 'invalid' as never, visorId: 'bad' as never, visualScale: 3.0 },
  });

  assert.equal(clean.camera.zoom, 1.35);
  assert.equal(clean.camera.followDistance, 6.0);
  assert.equal(clean.camera.heightOffset, 3.4);
  assert.equal(clean.camera.verticalAngle, 1.38);
  assert.equal(clean.camera.shoulderOffset, -1.4);
  assert.equal(clean.controls.opacity, 0.35);
  assert.equal(clean.controls.layout.joystick.xPct, 0.08);
  assert.equal(clean.controls.layout.joystick.yPct, 0.90);
  assert.equal(clean.controls.layout.joystick.scale, 1.38);
  assert.equal(clean.audio.masterVolume, 1);
  assert.equal(clean.audio.musicVolume, 0);
  assert.equal(clean.audio.musicEnabled, false);
  assert.equal(clean.character.sex, 'male');
  assert.equal(clean.character.suitId, 'jungle');
  assert.equal(clean.character.visorId, 'obsidian');
  assert.equal(clean.character.visualScale, 1.06);
});

test('resolveControlOverlap nudges dragged button away from overlapping controls', () => {
  const d = createDefaultSettings();
  const overlapping = {
    ...d.controls.layout,
    fire: { ...d.controls.layout.jump },
  };
  const resolved = resolveControlOverlap(overlapping, 'fire');
  const dist = Math.hypot(
    resolved.fire.xPct - resolved.jump.xPct,
    resolved.fire.yPct - resolved.jump.yPct,
  );
  assert.ok(dist >= 0.084, `expected overlap nudge >= 0.084, got ${dist}`);
});

test('settings storage persists round-trip and recovers cleanly from corrupted JSON', () => {
  const store = memoryStorage();
  const custom = createDefaultSettings();
  custom.camera.followDistance = 12.4;
  custom.character.sex = 'female';
  custom.character.suitId = 'coastal';
  custom.audio.ambienceEnabled = false;
  custom.controls.opacity = 0.7;

  assert.equal(saveGameSettings(custom, store), true);
  const loaded = loadGameSettings(store);
  assert.equal(loaded.camera.followDistance, 12.4);
  assert.equal(loaded.character.sex, 'female');
  assert.equal(loaded.character.suitId, 'coastal');
  assert.equal(loaded.audio.ambienceEnabled, false);
  assert.equal(loaded.controls.opacity, 0.7);

  // Corrupt data safely falls back to defaults.
  store.setItem('coxs-land:settings:v1', '{not valid json!!!');
  const recovered = loadGameSettings(store);
  assert.deepEqual(recovered.camera, DEFAULT_CAMERA_SETTINGS);
});


test('character sex selection is sanitized and defaults safely for old saves', () => {
  const defaults = sanitizeGameSettings({ character: { suitId: 'jungle', visorId: 'obsidian', visualScale: 1 } });
  assert.equal(defaults.character.sex, 'male');

  const female = sanitizeGameSettings({
    character: { sex: 'female', suitId: 'sand', visorId: 'amber', visualScale: 1 },
  });
  assert.equal(female.character.sex, 'female');

  const invalid = sanitizeGameSettings({
    character: { sex: 'other' as never, suitId: 'jungle', visorId: 'obsidian', visualScale: 1 },
  });
  assert.equal(invalid.character.sex, 'male');
});
