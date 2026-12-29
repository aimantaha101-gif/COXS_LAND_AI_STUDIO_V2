import test from 'node:test';
import assert from 'node:assert/strict';
import { findWeapon, WEAPON_CATALOG, createWeaponState } from '../src/systems/gameplay/weaponCatalog.ts';
import { STARTER_LOADOUT_WEAPON_IDS } from '../src/systems/gameplay/gameplayManager.ts';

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


test('first playable starter loadout contains twelve distinct firearms across all core ranges', () => {
  assert.equal(STARTER_LOADOUT_WEAPON_IDS.length, 12);
  assert.equal(new Set(STARTER_LOADOUT_WEAPON_IDS).size, 12);
  for (const id of STARTER_LOADOUT_WEAPON_IDS) {
    const weapon = findWeapon(id);
    assert.ok(weapon, id);
    assert.ok(weapon.magazineSize > 0, id);
  }
  const classes = new Set(STARTER_LOADOUT_WEAPON_IDS.map((id) => findWeapon(id)!.weaponClass));
  assert.ok(classes.has('pistol'));
  assert.ok(classes.has('rifle'));
  assert.ok(classes.has('sniper'));
  assert.ok(classes.has('shotgun'));
  assert.ok(classes.has('support'));
  assert.ok(classes.has('closeRange'));
});
