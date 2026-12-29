// Combat System Item 01 — Complete Combat Event Schema & Runtime Event Pipeline tests:
// - All 4 event types (hit, death, explosion, impact)
// - Schema version validation
// - Missing & malformed identifiers
// - Invalid timestamps & sequence numbers
// - NaN / Infinity vectors & zero-length direction vectors
// - Invalid damage & health values + lethal/non-lethal consistency
// - Visual-only isolation (cannot alter health or reach authoritative consumers)
// - Duplicate eventId rejection & single death transition per entity per match
// - Out-of-order sequence detection
// - Event TTL cleanup & bounded retention cap
// - Consumer error isolation (throwing listener cannot corrupt state or block other consumers)
// - Pure-TS compatibility with existing Game & weapon catalog
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  COMBAT_EVENT_SCHEMA_VERSION,
  type CombatDeathEvent,
  type CombatHitEvent,
} from '../src/core/combatContracts.ts';
import {
  classifyHitSide,
  classifyRangeBand,
  createCombatDeathEvent,
  createCombatExplosionEvent,
  createCombatHitEvent,
  createCombatImpactEvent,
  normalizeDirectionVec3,
  validateCombatEvent,
} from '../src/systems/combat/combatEventFactory.ts';
import { CombatEventDispatcher } from '../src/systems/combat/combatEventDispatcher.ts';
import { WEAPON_CATALOG } from '../src/systems/gameplay/weaponCatalog.ts';

test('Item 01: creates and validates all 4 combat event types (hit, death, explosion, impact)', () => {
  const hitRes = createCombatHitEvent({
    eventId: 'ev-hit-1',
    matchId: 'match-01',
    sequence: 1,
    timestampMs: 1000,
    authority: 'local_client',
    attackerId: 'player-1',
    targetId: 'guard-1',
    weaponId: WEAPON_CATALOG[4].id,
    damageKind: 'bullet',
    bodyPart: 'chest',
    targetYawRad: 0,
    targetMotionState: 'idle',
    hitPoint: { x: 10, y: 1.3, z: -20 },
    hitDirection: { x: 0, y: 0, z: 5 }, // normalized automatically
    distanceMeters: 18,
    damage: 25,
    healthBefore: 100,
  });
  assert.equal(hitRes.ok, true);
  if (!hitRes.ok) return;
  assert.equal(hitRes.value.schemaVersion, COMBAT_EVENT_SCHEMA_VERSION);
  assert.equal(hitRes.value.healthAfter, 75);
  assert.equal(hitRes.value.lethal, false);
  assert.equal(hitRes.value.hitSide, 'front'); // moving +Z hits target facing -Z in the front
  assert.equal(hitRes.value.rangeBand, 'close');
  assert.ok(Math.abs(hitRes.value.hitDirection.z - 1) < 1e-6);

  const deathRes = createCombatDeathEvent({
    eventId: 'ev-death-1',
    matchId: 'match-01',
    sequence: 2,
    timestampMs: 1200,
    authority: 'local_client',
    targetId: 'guard-1',
    attackerId: 'player-1',
    weaponId: WEAPON_CATALOG[4].id,
    cause: 'bullet',
    bodyPart: 'head',
    hitSide: 'front',
    deathPosition: { x: 10, y: 0, z: -20 },
    impulseDirection: { x: 0, y: 0, z: -1 },
    healthBefore: 25,
    causingHitEventId: 'ev-hit-1',
  });
  assert.equal(deathRes.ok, true);
  if (deathRes.ok) assert.equal(deathRes.value.healthAfter, 0);

  const expRes = createCombatExplosionEvent({
    eventId: 'ev-exp-1',
    matchId: 'match-01',
    sequence: 3,
    timestampMs: 1400,
    authority: 'environment',
    sourceId: 'barrel-1',
    center: { x: 15, y: 1, z: -10 },
    radiusMeters: 8,
    maxDamage: 75,
    affectedTargetIds: ['guard-2'],
  });
  assert.equal(expRes.ok, true);

  const impRes = createCombatImpactEvent({
    eventId: 'ev-imp-1',
    matchId: 'match-01',
    sequence: 4,
    timestampMs: 1500,
    attackerId: 'player-1',
    weaponId: WEAPON_CATALOG[0].id,
    material: 'concrete',
    point: { x: 12, y: 2, z: -18 },
    incomingDirection: { x: 0, y: 0, z: -1 },
    surfaceNormal: { x: 0, y: 0, z: 1 },
    distanceMeters: 22,
  });
  assert.equal(impRes.ok, true);
  if (impRes.ok) assert.equal(impRes.value.visualOnly, true);
});

test('Item 01: rejects bad schema versions, malformed IDs, invalid timestamps, bad sequences, and invalid vectors', () => {
  const baseHit: CombatHitEvent = {
    schemaVersion: 1,
    eventId: 'ev-ok',
    matchId: 'm-1',
    sequence: 1,
    timestampMs: 100,
    type: 'hit',
    authority: 'local_client',
    visualOnly: false,
    attackerId: 'p-1',
    targetId: 'g-1',
    weaponId: 'wpn-r1',
    damageKind: 'bullet',
    bodyPart: 'chest',
    hitSide: 'front',
    rangeBand: 'mid',
    targetMotionState: 'idle',
    hitPoint: { x: 0, y: 1, z: 0 },
    hitDirection: { x: 0, y: 0, z: -1 },
    distanceMeters: 30,
    damage: 20,
    healthBefore: 100,
    healthAfter: 80,
    lethal: false,
  };

  assert.equal(validateCombatEvent(baseHit).ok, true);
  assert.equal(validateCombatEvent({ ...baseHit, schemaVersion: 99 }).ok, false);
  assert.equal(validateCombatEvent({ ...baseHit, eventId: 'bad id with spaces' }).ok, false);
  assert.equal(validateCombatEvent({ ...baseHit, matchId: '' }).ok, false);
  assert.equal(validateCombatEvent({ ...baseHit, sequence: 0 }).ok, false);
  assert.equal(validateCombatEvent({ ...baseHit, sequence: 1.5 }).ok, false);
  assert.equal(validateCombatEvent({ ...baseHit, timestampMs: -1 }).ok, false);
  assert.equal(validateCombatEvent({ ...baseHit, timestampMs: Number.NaN }).ok, false);
  assert.equal(validateCombatEvent({ ...baseHit, hitPoint: { x: Number.POSITIVE_INFINITY, y: 0, z: 0 } }).ok, false);
  assert.equal(validateCombatEvent({ ...baseHit, hitDirection: { x: 0, y: 0, z: 0 } }).ok, false);
  assert.equal(validateCombatEvent({ ...baseHit, hitDirection: { x: 2, y: 0, z: 0 } }).ok, false);
  assert.equal(normalizeDirectionVec3({ x: 0, y: 0, z: 0 }), null);
  assert.equal(normalizeDirectionVec3({ x: Number.NaN, y: 1, z: 0 }), null);
});

test('Item 01: enforces damage, health, lethal consistency, and visual-only safety', () => {
  // Non-lethal flag when healthAfter is 0 must fail.
  const badLethal = createCombatHitEvent({
    eventId: 'ev-bad-lethal',
    matchId: 'm-1',
    sequence: 1,
    timestampMs: 10,
    attackerId: 'p-1',
    targetId: 'g-1',
    weaponId: 'wpn-r1',
    damageKind: 'bullet',
    bodyPart: 'head',
    hitPoint: { x: 0, y: 1.6, z: 0 },
    hitDirection: { x: 0, y: 0, z: -1 },
    distanceMeters: 10,
    damage: 100,
    healthBefore: 100,
  });
  assert.equal(badLethal.ok, true);
  if (badLethal.ok) {
    assert.equal(badLethal.value.lethal, true);
    assert.equal(validateCombatEvent({ ...badLethal.value, lethal: false }).ok, false);
    assert.equal(validateCombatEvent({ ...badLethal.value, healthAfter: 120 }).ok, false);
    assert.equal(validateCombatEvent({ ...badLethal.value, damage: -5 }).ok, false);
  }

  // Visual-only hit event must zero damage and never reach authoritative consumers.
  const dispatcher = new CombatEventDispatcher();
  let authCalls = 0;
  let fxCalls = 0;
  dispatcher.on('hit', () => { authCalls += 1; }, { authoritative: true });
  dispatcher.on('hit', () => { fxCalls += 1; }, { authoritative: false });

  const visualHit = createCombatHitEvent({
    eventId: 'ev-vis-1',
    matchId: 'm-1',
    sequence: 2,
    timestampMs: 20,
    visualOnly: true,
    attackerId: 'p-1',
    targetId: 'g-1',
    weaponId: 'wpn-r1',
    damageKind: 'bullet',
    bodyPart: 'torso',
    hitPoint: { x: 0, y: 1, z: 0 },
    hitDirection: { x: 0, y: 0, z: -1 },
    distanceMeters: 12,
    damage: 40, // must be forced to 0 for visualOnly
    healthBefore: 80,
  });
  assert.equal(visualHit.ok, true);
  if (visualHit.ok) {
    assert.equal(visualHit.value.damage, 0);
    assert.equal(visualHit.value.healthAfter, 80);
    assert.equal(visualHit.value.lethal, false);
    const res = dispatcher.dispatch(visualHit.value);
    assert.equal(res.status, 'dispatched');
    assert.equal(authCalls, 0);
    assert.equal(fxCalls, 1);
  }
});

test('Item 01: deduplicates events, guards duplicate deaths, detects out-of-order, isolates consumer errors, and cleans up TTL', () => {
  const reported: string[] = [];
  const dispatcher = new CombatEventDispatcher({
    maxRememberedEvents: 32,
    eventTtlMs: 5000,
    reportError: (where) => reported.push(where),
  });

  let healthyCount = 0;
  dispatcher.on('hit', () => {
    throw new Error('VFX particle failure');
  });
  dispatcher.on('hit', () => {
    healthyCount += 1;
  }, { authoritative: true });

  const h1 = createCombatHitEvent({
    eventId: 'ev-seq-10',
    matchId: 'm-seq',
    sequence: 10,
    timestampMs: 1000,
    attackerId: 'p-1',
    targetId: 'g-1',
    weaponId: 'wpn-p1',
    damageKind: 'bullet',
    bodyPart: 'leftArm',
    hitPoint: { x: 0, y: 1, z: 0 },
    hitDirection: { x: 1, y: 0, z: 0 },
    distanceMeters: 4,
    damage: 16,
    healthBefore: 100,
  });
  assert.equal(h1.ok, true);
  if (h1.ok) {
    const r1 = dispatcher.dispatch(h1.value);
    assert.equal(r1.status, 'dispatched');
    assert.equal(r1.outOfOrder, false);
    assert.equal(r1.consumerErrors, 1);
    assert.equal(healthyCount, 1);
    assert.equal(reported.length, 1);

    // Duplicate delivery rejected.
    const rDup = dispatcher.dispatch(h1.value);
    assert.equal(rDup.status, 'rejected_duplicate');
    assert.equal(healthyCount, 1);
  }

  // Lower sequence detected as out-of-order without breaking dispatch.
  const hOlder = createCombatHitEvent({
    eventId: 'ev-seq-5',
    matchId: 'm-seq',
    sequence: 5,
    timestampMs: 1100,
    attackerId: 'p-1',
    targetId: 'g-1',
    weaponId: 'wpn-p1',
    damageKind: 'bullet',
    bodyPart: 'rightLeg',
    hitPoint: { x: 0, y: 0.5, z: 0 },
    hitDirection: { x: -1, y: 0, z: 0 },
    distanceMeters: 6,
    damage: 10,
    healthBefore: 84,
  });
  assert.equal(hOlder.ok, true);
  if (hOlder.ok) {
    const rOld = dispatcher.dispatch(hOlder.value);
    assert.equal(rOld.status, 'dispatched');
    assert.equal(rOld.outOfOrder, true);
  }

  // Duplicate death transition blocked for the same (matchId, targetId).
  const d1 = createCombatDeathEvent({
    eventId: 'ev-d-1',
    matchId: 'm-seq',
    sequence: 11,
    timestampMs: 1500,
    targetId: 'g-1',
    attackerId: 'p-1',
    weaponId: 'wpn-p1',
    cause: 'bullet',
    bodyPart: 'head',
    hitSide: 'front',
    deathPosition: { x: 0, y: 0, z: 0 },
    impulseDirection: { x: 0, y: 0, z: -1 },
    healthBefore: 50,
  });
  assert.equal(d1.ok, true);
  if (d1.ok) {
    assert.equal(dispatcher.dispatch(d1.value).status, 'dispatched');
    assert.equal(dispatcher.hasEntityDied('m-seq', 'g-1'), true);
    const d2: CombatDeathEvent = { ...d1.value, eventId: 'ev-d-2', sequence: 12 };
    assert.equal(dispatcher.dispatch(d2).status, 'rejected_duplicate_death');
  }

  // TTL cleanup expires old event records cleanly.
  const pruned = dispatcher.cleanup(10_000);
  assert.ok(pruned >= 3);
  assert.equal(dispatcher.getStats().rememberedEvents, 0);

  // Utility classification checks.
  assert.equal(classifyHitSide({ x: 0, y: 0, z: 1 }, 0), 'front');
  assert.equal(classifyHitSide({ x: 0, y: 0, z: -1 }, 0), 'back');
  assert.equal(classifyRangeBand(3), 'pointBlank');
  assert.equal(classifyRangeBand(15), 'close');
  assert.equal(classifyRangeBand(40), 'mid');
  assert.equal(classifyRangeBand(90), 'long');
  assert.equal(classifyRangeBand(150), 'extreme');
});
