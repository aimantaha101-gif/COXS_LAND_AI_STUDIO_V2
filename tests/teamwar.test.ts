import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Game } from '../src/core/game.ts';
import { MemoryStore } from '../src/core/save.ts';
import { TeamSurvivalSystem } from '../src/systems/teamwar/teamSurvivalSystem.ts';
import type { MatchConfig } from '../src/systems/teamwar/types.ts';
import { flatWorld } from '../src/systems/standins.ts';

const noopReport = () => {};

function makeMatch(humanDistribution: number[], botFill = true): MatchConfig {
  return {
    teams: humanDistribution.map((humans, idx) => ({
      id: `team-${idx + 1}`,
      name: `Team ${idx + 1}`,
      humanSlots: humans,
      botFill,
    })),
  };
}

test('team roster supports 2H+8B, 4H+6B, 6H+4B, 8H+2B, 10H+0B and smaller configs', async () => {
  const configs: Array<[number[], number, number]> = [
    [[2, 0, 0, 0, 0], 2, 8],
    [[2, 2, 0, 0, 0], 4, 6],
    [[2, 2, 2, 0, 0], 6, 4],
    [[2, 2, 2, 2, 0], 8, 2],
    [[2, 2, 2, 2, 2], 10, 0],
    [[1, 1, 0], 2, 4],
  ];

  for (const [dist, expectedHumans, expectedBots] of configs) {
    const game = new Game(new MemoryStore(), noopReport);
    const sys = new TeamSurvivalSystem(game, flatWorld, 250, makeMatch(dist));
    await game.start();
    const all = sys.teams.getAllParticipants();
    assert.equal(all.filter((p) => p.control === 'human').length, expectedHumans);
    assert.equal(all.filter((p) => p.control === 'bot').length, expectedBots);
    assert.ok(all.length <= 10);
    assert.ok(sys.teams.getAllTeams().length <= 5);
  }

  // Independent teamId and campId reassignment.
  const game = new Game(new MemoryStore(), noopReport);
  const sys = new TeamSurvivalSystem(game, flatWorld, 250, makeMatch([1, 1]));
  assert.equal(sys.camps.getCamp('camp-1')?.ownerTeamId, 'team-1');
  sys.camps.setCampOwner('camp-1', 'team-2');
  sys.teams.assignTeamCamp('team-2', 'camp-1');
  assert.equal(sys.camps.getCamp('camp-1')?.ownerTeamId, 'team-2');
  assert.equal(sys.teams.getTeam('team-2')?.campId, 'camp-1');
});

test('friendly fire is disabled by default and camp defenses mitigate damage', () => {
  const game = new Game(new MemoryStore(), noopReport);
  const sys = new TeamSurvivalSystem(game, flatWorld, 250, makeMatch([2, 2]));
  const [t1a, t1b] = sys.teams.getTeamMembers('team-1');
  const [t2a] = sys.teams.getTeamMembers('team-2');

  const allyHit = sys.combat.applyAttack({
    attackerId: t1a.id,
    targetId: t1b.id,
    baseDamage: 25,
    weaponType: 'melee',
  });
  assert.equal(allyHit.result.allowed, false);
  assert.equal(t1b.health, 100);

  const enemyHit = sys.combat.applyAttack({
    attackerId: t1a.id,
    targetId: t2a.id,
    baseDamage: 25,
    weaponType: 'melee',
  });
  assert.equal(enemyHit.result.allowed, true);
  assert.ok(enemyHit.result.appliedDamage < 25); // Wall defense near home camp.
  assert.ok(t2a.health < 100);
});

test('shared resource economy enforces permissions, capacity, scarcity, and finite upkeep', () => {
  const game = new Game(new MemoryStore(), noopReport);
  const sys = new TeamSurvivalSystem(game, flatWorld, 250, makeMatch([1, 1]));
  const camp1 = sys.camps.getCamp('camp-1')!;
  const [p1] = sys.teams.getTeamMembers('team-1');
  const [p2] = sys.teams.getTeamMembers('team-2');

  // Cannot withdraw from enemy camp.
  assert.equal(sys.resources.validateTransfer(p2, camp1, 'food', 2, 'withdraw').allowed, false);
  // Cannot deposit into enemy camp.
  p2.carrying.wood = 5;
  assert.equal(sys.resources.validateTransfer(p2, camp1, 'wood', 5, 'deposit').allowed, false);
  // Cannot steal while protected.
  assert.equal(sys.resources.validateTransfer(p2, camp1, 'food', 2, 'steal').allowed, false);

  // Own team withdraw + deposit respects carry capacity.
  const withdrawn = sys.resources.withdraw(p1, camp1, 'wood', 15);
  assert.equal(withdrawn, 15);
  assert.equal(camp1.storage.wood, 5);
  assert.equal(sys.resources.deposit(p1, camp1, 'wood', 15), 15);
  assert.equal(camp1.storage.wood, 20);

  // Upkeep drains finite food and water.
  const beforeFood = camp1.storage.food;
  sys.resources.consumeUpkeep(camp1, 2, 45);
  assert.ok(camp1.storage.food < beforeFood);

  // Depleting food triggers scarcity priority.
  camp1.storage.food = 0;
  assert.ok(sys.resources.getPriorityNeeds(camp1).includes('food'));
});

test('balanced raid lifecycle steals resources, protects weakened teams, and recovers dropped loot', () => {
  const game = new Game(new MemoryStore(), noopReport);
  const sys = new TeamSurvivalSystem(game, flatWorld, 250, makeMatch([0, 0]));
  const camp1 = sys.camps.getCamp('camp-1')!;
  const camp2 = sys.camps.getCamp('camp-2')!;
  camp1.protectionSeconds = 0;
  camp2.protectionSeconds = 0;

  // Abundant camp does not raid randomly.
  const abundantDecision = sys.raidDecisions.evaluateRaid('team-1', 100, false);
  assert.equal(abundantDecision.shouldRaid, false);

  // Make team 1 scarce on food/water and verify fair target selection.
  camp1.storage.food = 1;
  camp1.storage.water = 1;
  camp1.storage.weapons = 3;
  camp1.storage.ammo = 30;
  camp2.storage.food = 25;
  camp2.storage.water = 25;

  const scarceDecision = sys.raidDecisions.evaluateRaid('team-1', 100, false);
  assert.equal(scarceDecision.shouldRaid, true);
  assert.equal(scarceDecision.targetCampId, 'camp-2');

  const raid = sys.raids.startRaid('team-1', 'camp-2', scarceDecision.priorityResources, 100, scarceDecision.reason);
  assert.ok(raid);

  // Walk raiders to camp 2, loot, then return home.
  const raiders = raid.raiderIds.map((id) => sys.teams.getParticipant(id)!);
  for (const r of raiders) r.position = { ...camp2.position };

  for (let i = 0; i < 12; i++) sys.raids.update(1, 100 + i); // scouting -> preparing -> approaching -> engaging
  for (let i = 0; i < 14; i++) sys.raids.update(1, 112 + i); // looting -> returning
  assert.ok(Object.values(raid.stolen).reduce((a, b) => a + (b ?? 0), 0) > 0);

  // Bring raiders home to deposit stolen loot and finish raid.
  for (const r of raiders) r.position = { ...camp1.position };
  sys.raids.update(1, 130);
  assert.equal(raid.phase, 'completed');
  assert.ok(camp2.protectionSeconds > 0); // Weakened defender is now protected from endless attacks.

  // Verify loot recovery when a defender downs a raider carrying goods.
  const [defender] = sys.teams.getTeamMembers('team-2');
  const raider = raiders[0];
  raider.carrying = { food: 4 };
  raider.health = 5;
  camp2.protectionSeconds = 0;
  const hit = sys.combat.applyAttack({
    attackerId: defender.id,
    targetId: raider.id,
    baseDamage: 20,
    weaponType: 'melee',
  });
  assert.equal(hit.targetDowned, true);
  const foodBeforeRecover = camp2.storage.food;
  sys.raids.recoverLoot('camp-2', hit.droppedLoot!);
  assert.equal(camp2.storage.food, foodBeforeRecover + 4);
});

test('teamwar save/load preserves roster and camps and rejects invalid data', async () => {
  const store = new MemoryStore();
  const g1 = new Game(store, noopReport);
  const s1 = new TeamSurvivalSystem(g1, flatWorld, 250, makeMatch([1, 1]));
  g1.add(s1);
  await g1.start();
  s1.camps.getCamp('camp-1')!.storage.wood = 77;
  await g1.save();

  const g2 = new Game(store, noopReport);
  const s2 = new TeamSurvivalSystem(g2, flatWorld, 250, makeMatch([1, 1]));
  g2.add(s2);
  assert.equal(await g2.start(), true);
  assert.equal(s2.camps.getCamp('camp-1')?.storage.wood, 77);
  assert.throws(() => s2.load({ bad: true }));
  assert.equal(s2.camps.getCamp('camp-1')?.storage.wood, 77);
});
