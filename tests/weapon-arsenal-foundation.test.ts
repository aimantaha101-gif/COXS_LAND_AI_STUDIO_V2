import test from 'node:test';
import assert from 'node:assert/strict';
import { findWeapon, WEAPON_CATALOG, createWeaponState } from '../src/systems/gameplay/weaponCatalog.ts';

test('UMP-style SMG and SKS-style marksman profiles are available', () => {
  const ump = findWeapon('wpn-ump1');
  const sks = findWeapon('wpn-sks1');
  assert.ok(ump);
  assert.ok(sks);
  assert.equal(ump.weaponClass, 'closeRange');
  assert.equal(sks.weaponClass, 'sniper');
  assert.equal(ump.magazineSize, 25);
  assert.equal(sks.magazineSize, 10);
  assert.ok(sks.rangeMeters > ump.rangeMeters);
});

test('all catalog entries have valid playable ammunition and timing values', () => {
  assert.ok(WEAPON_CATALOG.length >= 26);
  for (const weapon of WEAPON_CATALOG) {
    assert.ok(weapon.damage > 0, weapon.id);
    assert.ok(weapon.fireRatePerSec > 0, weapon.id);
    assert.ok(weapon.rangeMeters > 0, weapon.id);
    assert.ok(weapon.reloadSec >= 0, weapon.id);
    assert.ok(weapon.magazineSize >= 0, weapon.id);
    const state = createWeaponState(weapon);
    assert.equal(state.defId, weapon.id);
    assert.equal(state.magazine, weapon.magazineSize);
  }
});
