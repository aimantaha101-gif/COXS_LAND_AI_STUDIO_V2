import assert from 'node:assert/strict';
import test from 'node:test';
import { WEAPON_CATALOG } from '../src/systems/gameplay/weaponCatalog.ts';
import {
  PISTOL_ATTACHMENTS, PISTOL_PROFILES, advancePistolAnimation, beginPistolReload,
  createPistolAnimationState, getPistolMagazineCapacity, getPistolProfile,
  isPistolWeapon, triggerPistolShot,
} from '../src/systems/gameplay/pistolSystem.ts';
import { createPistolModel } from '../src/engine/render/pistolModel.ts';

test('all four catalogued pistols have dedicated profiles', () => {
  const pistols = WEAPON_CATALOG.filter((weapon) => weapon.weaponClass === 'pistol');
  assert.equal(pistols.length, 4); assert.equal(PISTOL_PROFILES.length, 4);
  for (const pistol of pistols) {
    assert.ok(isPistolWeapon(pistol)); assert.ok(getPistolProfile(pistol.id));
    assert.ok(pistol.magazineSize > 0); assert.ok(pistol.reloadSec > 0); assert.ok(pistol.rangeMeters > 0);
  }
  assert.equal(isPistolWeapon(WEAPON_CATALOG.find((weapon) => weapon.weaponClass === 'rifle')), false);
});
test('pistol attachments extend magazine capacity only when equipped', () => {
  assert.equal(PISTOL_ATTACHMENTS.length, 4);
  assert.equal(getPistolMagazineCapacity('wpn-p1'), 12);
  assert.equal(getPistolMagazineCapacity('wpn-p1', ['pistol-extended-mag']), 18);
  assert.equal(getPistolMagazineCapacity('wpn-p2', ['pistol-extended-mag']), 21);
  assert.equal(getPistolMagazineCapacity('unknown'), 0);
});
test('shot and reload animation transitions remain deterministic and bounded', () => {
  const idle = createPistolAnimationState(); const fired = triggerPistolShot(idle);
  assert.equal(fired.recoil, 1); assert.equal(fired.slide, 1);
  const reload = beginPistolReload(idle); assert.equal(reload.reloading, true);
  assert.equal(triggerPistolShot(reload), reload);
  let state = reload; for (let i = 0; i < 20; i++) state = advancePistolAnimation(state, 0.1);
  assert.equal(state.reloading, false); assert.equal(state.reloadProgress, 0);
  assert.ok(state.recoil >= 0 && state.recoil <= 1);
});
test('procedural pistol models include slide, frame, magazine and muzzle flash', () => {
  for (const id of ['wpn-p1', 'wpn-p2', 'wpn-p3', 'wpn-p4']) {
    const model = createPistolModel(id);
    assert.equal(model.group.name, 'coxs-pistol-' + id);
    assert.ok(model.group.getObjectByName('slide')); assert.ok(model.group.getObjectByName('frame'));
    assert.ok(model.group.getObjectByName('magazine'));
    model.setRecoil(1); model.setReloadProgress(0.5); model.setMuzzleFlash(true);
    assert.equal(model.muzzleFlash.visible, true); model.dispose();
  }
});

import { createHumanoidRig } from '../src/engine/render/humanoidMesh.ts';

test('player rig switches between rifle and all four pistol variants', () => {
  const rig = createHumanoidRig({
    suitHex: 0x2f6f4e, vestHex: 0x3b4436, skinHex: 0xc2936d,
    helmetHex: 0x2d3a2c, visorHex: 0x1e293b, withRifle: true, withBackpack: true,
  });
  rig.setWeapon('wpn-p3');
  assert.equal(rig.rightArm.children.some((child) => child.name === 'coxs-pistol-wpn-p3' && child.visible), true);
  assert.equal(rig.rightArm.children.some((child) => child.name === 'coxs-pistol-wpn-p1' && child.visible), false);
  rig.updateWeaponAnimation(1 / 60, true, 0);
  rig.setMuzzleFlash(true);
  rig.setWeapon('wpn-r1');
  assert.equal(rig.rightArm.children.some((child) => child.name === 'coxs-pistol-wpn-p3' && child.visible), false);
  rig.dispose();
});

test('supported pistol attachments create their own visual components', () => {
  const model = createPistolModel('wpn-p1', [
    'pistol-red-dot', 'pistol-threaded-suppressor', 'pistol-extended-mag', 'pistol-rubber-grip',
  ]);
  assert.ok(model.group.getObjectByName('attachment-pistol-red-dot'));
  assert.ok(model.group.getObjectByName('attachment-pistol-threaded-suppressor'));
  assert.ok(model.group.getObjectByName('attachment-pistol-extended-mag'));
  assert.ok(model.group.getObjectByName('attachment-pistol-rubber-grip'));
  model.dispose();
});
