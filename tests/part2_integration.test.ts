import test from 'node:test';
import assert from 'node:assert/strict';
import { WORLD } from '../src/core/config.ts';
import { CombatEventDispatcher } from '../src/systems/combat/combatEventDispatcher.ts';
import {
  computeEffectiveMoveSpeed,
  damageKindForWeapon,
  resolveAndDispatchShot,
  resolveWeaponShot,
} from '../src/systems/combat/combatResolver.ts';
import { GameplayManager } from '../src/systems/gameplay/gameplayManager.ts';
import { computeFalloffDamage, WEAPON_CATALOG } from '../src/systems/gameplay/weaponCatalog.ts';
import { ARMY_CAMP_POI, EXPANDED_ISLAND_RADIUS, IslandWorld } from '../src/systems/world/islandWorld.ts';

test('Part 2: WORLD.islandRadius aligns with EXPANDED_ISLAND_RADIUS', () => {
  assert.equal(WORLD.islandRadius, EXPANDED_ISLAND_RADIUS);
});

test('Part 2: GameplayManager unifies ArmyCampRaidSystem guards with worldStructures.armyGuards', () => {
  const world = new IslandWorld();
  const gm = new GameplayManager(
    {
      isWater: (x, z) => world.isWater(x, z),
      isRiverWater: (x, z) => world.isRiverWater(x, z),
      isRoad: (x, z) => world.isRoad(x, z),
      fishingZoneAt: (x, z) => world.fishingZoneAt(x, z),
      armyCampCenter: { x: ARMY_CAMP_POI.x, z: ARMY_CAMP_POI.z },
      armyGuards: world.structures.armyGuards,
    },
    15,
    () => [],
    () => ({ pos: { x: ARMY_CAMP_POI.x, y: 14, z: ARMY_CAMP_POI.z }, moveState: 'idle' }),
  );

  assert.equal(gm.armyCamp.guards.length, world.structures.armyGuards.length);
  const firstId = world.structures.armyGuards[0].id;
  const g0 = gm.armyCamp.getGuard(firstId);
  assert.ok(g0);
  const initialHp = g0.hp;

  // Damage escalates alert and updates canonical guard HP.
  gm.armyCamp.applyGuardDamage(firstId, 25);
  assert.equal(gm.armyCamp.getGuard(firstId)?.hp, initialHp - 25);
  assert.equal(gm.armyCamp.alertState, 'alerted');

  // Position sync updates live patrol coordinates without creating duplicates.
  gm.armyCamp.syncGuardPosition(firstId, 60, -118, true);
  assert.equal(gm.armyCamp.getGuard(firstId)?.x, 60);
  assert.equal(gm.armyCamp.getGuard(firstId)?.z, -118);

  // Defeat marks guard dead idempotently.
  assert.equal(gm.armyCamp.defeatGuard(firstId), true);
  assert.equal(gm.armyCamp.defeatGuard(firstId), false);
  assert.equal(gm.armyCamp.getGuard(firstId)?.alive, false);
});

test('Part 2: GameplayManager SaveSection round-trips state and rejects malformed payloads', () => {
  const mkGm = () =>
    new GameplayManager(
      {
        isWater: () => false,
        isRiverWater: () => false,
        isRoad: () => false,
        fishingZoneAt: () => null,
        armyCampCenter: { x: 56, z: -120 },
        armyGuards: [{ id: 'g-1', cx: 56, cz: -120, hp: 100 }],
      },
      15,
      () => [],
      () => null,
    );

  const gm1 = mkGm();
  gm1.clock.elapsedSeconds = 123.5;
  gm1.vitals.hunger = 64;
  gm1.vitals.thirst = 52;
  gm1.vitals.stamina = 41;
  gm1.activeSlot = 1;
  gm1.loadout[1].magazine = 11;
  gm1.loadout[1].reserve = 48;
  gm1.armyCamp.disableAlarm();
  gm1.armyCamp.applyGuardDamage('g-1', 40);
  gm1.tools.digHole(10, 20, { isWater: false, isRoad: false, isProtected: false });
  gm1.tools.lightCampfire('cf-1', 12, 22, 2);

  const snapshot = gm1.save();

  const gm2 = mkGm();
  gm2.load(snapshot);
  assert.equal(gm2.clock.elapsedSeconds, 123.5);
  assert.equal(gm2.vitals.hunger, 64);
  assert.equal(gm2.vitals.thirst, 52);
  assert.equal(gm2.vitals.stamina, 41);
  assert.equal(gm2.activeSlot, 1);
  assert.equal(gm2.loadout[1].magazine, 11);
  assert.equal(gm2.loadout[1].reserve, 48);
  assert.equal(gm2.armyCamp.alarmDisabled, true);
  assert.equal(gm2.armyCamp.getGuard('g-1')?.hp, 60);
  assert.equal(gm2.tools.holes.length, 1);
  assert.equal(gm2.tools.campfires.length, 1);

  assert.throws(() => gm2.load(null));
  assert.throws(() => gm2.load({ elapsedSeconds: 'bad' }));
});

test('Part 2: combatResolver applies range falloff, cover blocking, lethal events, and move penalties', () => {
  const rifle = WEAPON_CATALOG[4]; // Driftwood Carbine: range 55m, dmg 21
  const shotgun = WEAPON_CATALOG[11];
  const melee = WEAPON_CATALOG[14];
  assert.equal(damageKindForWeapon(rifle), 'bullet');
  assert.equal(damageKindForWeapon(shotgun), 'pellet');
  assert.equal(damageKindForWeapon(melee), 'melee');
  assert.ok(computeEffectiveMoveSpeed(8.0, rifle) < 8.0);
  assert.equal(computeEffectiveMoveSpeed(8.0, undefined), 8.0);

  let seq = 0;
  const nextMeta = (kind: 'hit' | 'impact') => ({
    eventId: `p2-${kind}-${++seq}`,
    sequence: seq,
    timestampMs: 1000 + seq * 10,
  });

  // Far shot inside range applies real computeFalloffDamage (less than base damage).
  const farRes = resolveWeaponShot({
    matchId: 'm-p2',
    authority: 'local_client',
    attackerId: 'p-1',
    weapon: rifle,
    shooterOrigin: { x: 0, y: 1.45, z: 0 },
    lookDirection: { x: 0, y: 0, z: -1 },
    targets: [{ id: 't-far', x: 0, y: 0, z: -48, yaw: 0, hp: 100, alive: true }],
    hasCoverBetween: () => false,
    nextMeta,
  });
  assert.equal(farRes.kind, 'hit');
  if (farRes.kind === 'hit') {
    assert.equal(farRes.damage, computeFalloffDamage(rifle, 48));
    assert.ok(farRes.damage < rifle.damage);
  }

  // Cover blocks shot cleanly and produces visualOnly impact miss.
  const blockedRes = resolveWeaponShot({
    matchId: 'm-p2',
    authority: 'local_client',
    attackerId: 'p-1',
    weapon: rifle,
    shooterOrigin: { x: 0, y: 1.45, z: 0 },
    lookDirection: { x: 0, y: 0, z: -1 },
    targets: [{ id: 't-cover', x: 0, y: 0, z: -15, yaw: 0, hp: 100, alive: true }],
    hasCoverBetween: () => true,
    nextMeta,
  });
  assert.equal(blockedRes.kind, 'miss');
  if (blockedRes.kind === 'miss') {
    assert.equal(blockedRes.event.visualOnly, true);
  }

  // Dispatcher receives hit event cleanly via resolveAndDispatchShot.
  const dispatcher = new CombatEventDispatcher();
  let authHits = 0;
  dispatcher.on(
    'hit',
    () => {
      authHits += 1;
    },
    { authoritative: true },
  );
  const dispOut = resolveAndDispatchShot(
    {
      matchId: 'm-p2',
      authority: 'local_client',
      attackerId: 'p-1',
      weapon: rifle,
      shooterOrigin: { x: 0, y: 1.45, z: 0 },
      lookDirection: { x: 0, y: 0, z: -1 },
      targets: [{ id: 't-close', x: 0, y: 0, z: -10, yaw: 0, hp: 15, alive: true }],
      hasCoverBetween: () => false,
      nextMeta,
    },
    dispatcher,
  );
  assert.equal(dispOut.result.kind, 'hit');
  assert.equal(authHits, 1);
  if (dispOut.result.kind === 'hit') {
    assert.equal(dispOut.result.event.lethal, true);
  }
  dispatcher.dispose();
});
