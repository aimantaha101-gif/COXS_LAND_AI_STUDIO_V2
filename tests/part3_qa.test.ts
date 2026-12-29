import test from 'node:test';
import assert from 'node:assert/strict';
import { GameplayManager } from '../src/systems/gameplay/gameplayManager.ts';

function createTestGameplay() {
  return new GameplayManager(
    {
      isWater: () => false,
      isRiverWater: () => false,
      isRoad: () => false,
      fishingZoneAt: () => null,
      armyCampCenter: { x: 56, z: -120 },
    },
    15,
    () => [],
    () => ({ pos: { x: 0, y: 1, z: 0 }, moveState: 'idle' }),
  );
}

test('Part 3: player health, armor mitigation, healing, defeat, and respawn behave cleanly', () => {
  const gm = createTestGameplay();
  assert.equal(gm.vitals.health, 100);
  assert.equal(gm.vitals.alive, true);

  // Armor absorbs 40% of incoming damage while present.
  gm.vitals.armor = 50;
  const r1 = gm.applyPlayerDamage(25);
  assert.equal(r1.armorAfter, 40);
  assert.equal(r1.healthAfter, 85);
  assert.equal(r1.lethal, false);

  gm.healPlayer(10);
  assert.equal(gm.vitals.health, 95);

  // Lethal hit transitions alive -> false.
  const r2 = gm.applyPlayerDamage(500);
  assert.equal(r2.lethal, true);
  assert.equal(gm.vitals.health, 0);
  assert.equal(gm.vitals.alive, false);

  // Healing while defeated does not revive player.
  gm.healPlayer(50);
  assert.equal(gm.vitals.health, 0);
  assert.equal(gm.vitals.alive, false);

  // Explicit respawn restores HP/stamina/alive.
  gm.respawnPlayer();
  assert.equal(gm.vitals.health, 100);
  assert.equal(gm.vitals.stamina, 100);
  assert.equal(gm.vitals.alive, true);
});

test('Part 3: starvation and dehydration gently drain player health over time', () => {
  const gm = createTestGameplay();
  gm.vitals.hunger = 0;
  gm.vitals.thirst = 0;
  gm.update(2.0);
  assert.ok(gm.vitals.health < 100);
  assert.equal(gm.vitals.alive, true);
});

test('Part 3: health, armor, and alive state persist across GameplayManager save/load', () => {
  const gm1 = createTestGameplay();
  gm1.vitals.armor = 35;
  gm1.applyPlayerDamage(40);
  const snap = gm1.save();

  const gm2 = createTestGameplay();
  gm2.load(snap);
  assert.equal(gm2.vitals.armor, gm1.vitals.armor);
  assert.equal(gm2.vitals.health, gm1.vitals.health);
  assert.equal(gm2.vitals.alive, true);
});
