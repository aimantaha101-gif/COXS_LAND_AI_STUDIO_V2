import assert from 'node:assert/strict';
import test from 'node:test';

import { AutoRunController } from '../src/ui/autoRunController.ts';
import { DAY_FRACTION, MatchClock, MATCH_DURATION, formatMatchTime } from '../src/systems/match/matchClock.ts';
import { evaluateTeamVictory, MIN_MATCH_END_SECONDS, type TeamStandingInput } from '../src/systems/match/teamVictory.ts';
import { WEAPON_CATALOG, computeFalloffDamage, createWeaponState, findWeapon } from '../src/systems/gameplay/weaponCatalog.ts';
import { SurvivalToolsSystem, MAX_HOLE_DEPTH, MAX_TERRAIN_HOLES } from '../src/systems/gameplay/survivalTools.ts';
import { ArmyCampRaidSystem } from '../src/systems/gameplay/armyCampRaid.ts';
import { PLAYER_CONFIG, resolveBoxCollisions } from '../src/systems/player/playerSystem.ts';
import { BANGLADESH_GROUND_VEGETATION } from '../src/systems/world/bangladeshGroundVegetation.ts';
import { getAudioRegistryEntry } from '../src/data/audioRegistry.ts';
import {
  ARMY_CAMP_POI,
  BRIDGE_DEF,
  GRASS_MACRO_COVERAGE_THRESHOLD,
  IslandWorld,
  OFFSHORE_ISLET,
  RIVER_LEVEL,
  grassMacroCoverageAt,
  measureGrassCoverage,
  riverCenterX,
} from '../src/systems/world/islandWorld.ts';

test('AutoRunController (independent Auto-Run): all 6 RUN and joystick cancel transition behaviors', () => {
  const ctrl = new AutoRunController();

  // Initial idle state: stationary
  const idle = ctrl.resolve({ x: 0, z: 0 }, { x: 0, z: 0 }, false);
  assert.equal(idle.autoRunActive, false);
  assert.equal(idle.run, false);
  assert.equal(idle.x, 0);
  assert.equal(idle.z, 0);

  // 1. Pressing RUN automatically runs forward without joystick input
  assert.equal(ctrl.toggle(), true);
  const autoForward = ctrl.resolve({ x: 0, z: 0 }, { x: 0, z: 0 }, false);
  assert.equal(autoForward.autoRunActive, true);
  assert.equal(autoForward.run, true);
  assert.equal(autoForward.x, 0);
  assert.equal(autoForward.z, -1);

  // 2 & 3. Using joystick immediately cancels Auto-Run and moves manually at normal WALK speed (run: false)
  const stickMove = ctrl.resolve({ x: 0.6, z: -0.8 }, { x: 0, z: 0 }, false);
  assert.equal(stickMove.autoRunActive, false);
  assert.equal(ctrl.isActive(), false);
  assert.equal(stickMove.run, false);
  assert.ok(Math.abs(stickMove.x - 0.6) < 1e-6);
  assert.ok(Math.abs(stickMove.z - -0.8) < 1e-6);

  // 4 & 5. Releasing joystick stops the character and does NOT automatically restart Auto-Run
  const released = ctrl.resolve({ x: 0, z: 0 }, { x: 0, z: 0 }, false);
  assert.equal(released.autoRunActive, false);
  assert.equal(ctrl.isActive(), false);
  assert.equal(released.run, false);
  assert.equal(released.x, 0);
  assert.equal(released.z, 0);

  // 6. Pressing RUN again restarts automatic forward running
  assert.equal(ctrl.toggle(), true);
  const restarted = ctrl.resolve({ x: 0, z: 0 }, { x: 0, z: 0 }, false);
  assert.equal(restarted.autoRunActive, true);
  assert.equal(restarted.run, true);
  assert.equal(restarted.x, 0);
  assert.equal(restarted.z, -1);

  // Touching joystick dead-center (cancel() before drag leaves deadzone) also cancels Auto-Run immediately
  assert.equal(ctrl.cancel(), true);
  const afterCenterTouch = ctrl.resolve({ x: 0, z: 0 }, { x: 0, z: 0 }, false);
  assert.equal(afterCenterTouch.autoRunActive, false);
  assert.equal(afterCenterTouch.run, false);
  assert.equal(afterCenterTouch.z, 0);

  // Joystick walking stays walk speed even if Shift happens to be held; keyboard Shift sprints only when moving
  const stickWithShift = ctrl.resolve({ x: 0.8, z: 0 }, { x: 0, z: 0 }, true);
  assert.equal(stickWithShift.run, false);

  const keyWalk = ctrl.resolve({ x: 0, z: 0 }, { x: 0, z: -1 }, false);
  assert.equal(keyWalk.run, false);
  assert.equal(keyWalk.z, -1);

  const keyShiftSprint = ctrl.resolve({ x: 0, z: 0 }, { x: 1, z: -1 }, true);
  assert.equal(keyShiftSprint.run, true);
  assert.ok(Math.hypot(keyShiftSprint.x, keyShiftSprint.z) <= 1.00001);

  // Holding Shift alone with zero directional input never moves the character
  const shiftIdle = ctrl.resolve({ x: 0, z: 0 }, { x: 0, z: 0 }, true);
  assert.equal(shiftIdle.run, false);
  assert.equal(shiftIdle.x, 0);
  assert.equal(shiftIdle.z, 0);

  // Pressing RUN while active toggles it cleanly back off
  assert.equal(ctrl.toggle(), true);
  assert.equal(ctrl.toggle(), false);
  const stopped = ctrl.resolve({ x: 0, z: 0 }, { x: 0, z: 0 }, false);
  assert.equal(stopped.autoRunActive, false);
  assert.equal(stopped.run, false);
  assert.equal(stopped.z, 0);

  ctrl.toggle();
  ctrl.reset();
  assert.equal(ctrl.isActive(), false);
});

test('Island grass macro coverage targets ~40-45% separately from blade-footprint coverage', () => {
  const world = new IslandWorld();
  const metrics = measureGrassCoverage(world, 6);
  assert.ok(
    metrics.macroMaskPctOfTotalLand >= 40 && metrics.macroMaskPctOfTotalLand <= 46,
    `macro grass coverage should target ~43% (40-45%), got ${metrics.macroMaskPctOfTotalLand.toFixed(2)}%`,
  );
  assert.ok(metrics.tuftCount >= 7000, `expected denser island-wide 3D tufts >= 7000, got ${metrics.tuftCount}`);
  assert.ok(
    metrics.bladeFootprintPctOfTotalLand > 0 && metrics.bladeFootprintPctOfTotalLand < metrics.macroMaskPctOfTotalLand,
    'rendered blade-footprint coverage must be tracked separately from macro placement mask',
  );
  // Every sampled plains/mountain tuft honors the height cap and non-road/water constraints
  for (const v of world.props.vegetation) {
    assert.ok(v.height <= 1.38, `grass height ${v.height} <= 1.38`);
    assert.equal(world.isRoad(v.x, v.z), false);
    assert.equal(world.isRiverWater(v.x, v.z), false);
    assert.equal(world.isInsideStructureFootprint(v.x, v.z), false);
  }
  assert.ok(grassMacroCoverageAt(0, 0) >= 0 && grassMacroCoverageAt(0, 0) <= 1);
  assert.equal(GRASS_MACRO_COVERAGE_THRESHOLD, 0.5);
});

test('MatchClock: clamps 10-20 min, keeps 72% day / 28% night, starts at sunrise with weather states', () => {
  assert.equal(new MatchClock(5).durationSeconds, MATCH_DURATION.minMinutes * 60);
  assert.equal(new MatchClock(35).durationSeconds, MATCH_DURATION.maxMinutes * 60);

  // 20-minute match: 14.4 min day / 5.6 min night (within 14-15m day / 5-6m night requirement)
  const clock20 = new MatchClock(20);
  const dayMinutes = (clock20.durationSeconds * DAY_FRACTION) / 60;
  const nightMinutes = (clock20.durationSeconds * (1 - DAY_FRACTION)) / 60;
  assert.ok(dayMinutes >= 14 && dayMinutes <= 15, `expected 14-15m day, got ${dayMinutes}`);
  assert.ok(nightMinutes >= 5 && nightMinutes <= 6, `expected 5-6m night, got ${nightMinutes}`);

  // Start bright at sunrise instead of dark night
  const start = clock20.getLighting();
  assert.equal(start.phase, 'sunrise');
  assert.ok(start.sunDirection.y > 0);
  assert.equal(start.sunVisible, true);

  // Bright midday
  clock20.advance(clock20.durationSeconds * 0.25);
  const morning = clock20.getLighting();
  assert.equal(morning.phase, 'day');
  assert.equal(morning.dayRatio, 1);

  // Cloudy & Rain windows exist deterministically inside daytime
  clock20.reset();
  clock20.advance(clock20.durationSeconds * 0.35);
  assert.equal(clock20.getLighting().weather, 'cloudy');
  clock20.reset();
  clock20.advance(clock20.durationSeconds * 0.445);
  assert.equal(clock20.getLighting().weather, 'rain');
  assert.ok(clock20.getLighting().rainIntensity > 0.5);

  // Warm sunset approaching 72%
  clock20.reset();
  clock20.advance(clock20.durationSeconds * 0.67);
  assert.equal(clock20.getLighting().phase, 'sunset');

  // Night occupies final 28% (72%..100%)
  clock20.reset();
  clock20.advance(clock20.durationSeconds * 0.86);
  const night = clock20.getLighting();
  assert.equal(night.phase, 'night');
  assert.ok(night.sunDirection.y < 0);

  clock20.advance(clock20.durationSeconds * 0.14);
  assert.equal(clock20.isTimeUp(), true);
  assert.equal(formatMatchTime(clock20.remainingSeconds()), '00:00');
});

test('TeamVictory: enforces minute-10 floor, duo winners, draw handling, and tiebreakers', () => {
  const twoAlive: TeamStandingInput[] = [
    {
      teamId: 'team-1',
      teamName: 'Coral Squad',
      livingMembers: [
        { id: 'p1', displayName: 'Player' },
        { id: 'p2', displayName: 'Ally' },
      ],
      objectiveProgress: 1,
      foodReserve: 40,
      waterReserve: 40,
    },
    {
      teamId: 'team-2',
      teamName: 'Reef Guard',
      livingMembers: [],
      objectiveProgress: 0,
      foodReserve: 10,
      waterReserve: 10,
    },
  ];

  // Cannot end before 600s even with 1 surviving team
  const early = evaluateTeamVictory(twoAlive, 420, 900);
  assert.equal(early.ended, false);

  // Ends after 600s and names full living duo
  const won = evaluateTeamVictory(twoAlive, MIN_MATCH_END_SECONDS, 900);
  assert.equal(won.ended, true);
  assert.equal(won.isDraw, false);
  assert.equal(won.winnerTeamId, 'team-1');
  assert.equal(won.winningMembers.length, 2);

  // Draw when all teams eliminated after 600s
  const allDead = twoAlive.map((t) => ({ ...t, livingMembers: [] }));
  const draw = evaluateTeamVictory(allDead, 650, 900);
  assert.equal(draw.ended, true);
  assert.equal(draw.isDraw, true);

  // Tiebreakers at time limit: living -> objectives -> food+water
  const tiedAtEnd: TeamStandingInput[] = [
    {
      teamId: 'team-a',
      teamName: 'Alpha',
      livingMembers: [{ id: 'a1', displayName: 'A1' }],
      objectiveProgress: 1,
      foodReserve: 50,
      waterReserve: 50,
    },
    {
      teamId: 'team-b',
      teamName: 'Bravo',
      livingMembers: [{ id: 'b1', displayName: 'B1' }],
      objectiveProgress: 3,
      foodReserve: 20,
      waterReserve: 20,
    },
  ];
  const byObjective = evaluateTeamVictory(tiedAtEnd, 900, 900);
  assert.equal(byObjective.ended, true);
  assert.equal(byObjective.winnerTeamId, 'team-b');
  assert.equal(byObjective.reason, 'Won on objective progress');

  const sameObjectives = tiedAtEnd.map((t) => ({ ...t, objectiveProgress: 2 }));
  const byReserves = evaluateTeamVictory(sameObjectives, 900, 900);
  assert.equal(byReserves.winnerTeamId, 'team-a');
  assert.equal(byReserves.reason, 'Won on combined food and water reserves');
});

test('Expanded IslandWorld: bridge, river, offshore islet, Army Camp plateau, and fishing zones', () => {
  const world = new IslandWorld();
  const bridgeCenterX = riverCenterX(BRIDGE_DEF.centerZ);

  // Bridge is walkable and dry above river water
  assert.equal(world.isOnBridge(bridgeCenterX, BRIDGE_DEF.centerZ), true);
  assert.equal(world.isWater(bridgeCenterX, BRIDGE_DEF.centerZ), false);
  assert.ok(world.heightAt(bridgeCenterX, BRIDGE_DEF.centerZ) >= BRIDGE_DEF.deckY);
  assert.ok(BRIDGE_DEF.deckY > RIVER_LEVEL);

  // River just north of the bridge is freshwater below river surface
  const riverZ = BRIDGE_DEF.centerZ - 16;
  const rx = riverCenterX(riverZ);
  assert.equal(world.isRiverWater(rx, riverZ), true);
  assert.equal(world.isWater(rx, riverZ), true);
  assert.ok(world.terrainHeightAt(rx, riverZ) < RIVER_LEVEL);

  // Offshore islet rises above sea level
  assert.ok(world.terrainHeightAt(OFFSHORE_ISLET.x, OFFSHORE_ISLET.z) > 1.5);
  assert.equal(world.fishingZoneAt(OFFSHORE_ISLET.x + OFFSHORE_ISLET.radius + 12, OFFSHORE_ISLET.z), 'islet');

  // Army Camp plateau is flat at the requested elevation
  assert.ok(Math.abs(world.terrainHeightAt(ARMY_CAMP_POI.x, ARMY_CAMP_POI.z) - ARMY_CAMP_POI.elevation) < 0.1);
  assert.equal(world.surfaceAt(ARMY_CAMP_POI.x, ARMY_CAMP_POI.z), 'campPad');

  // Outer deep sea fishing zone exists outside the expanded mainland
  assert.equal(world.fishingZoneAt(700, 0), 'deepSea');
});

test('Weapon catalog: 24 fictional weapons across 6 classes with accurate range falloff', () => {
  assert.equal(WEAPON_CATALOG.length, 24);
  const byClass = new Map<string, number>();
  for (const w of WEAPON_CATALOG) {
    byClass.set(w.weaponClass, (byClass.get(w.weaponClass) ?? 0) + 1);
    const state = createWeaponState(w);
    assert.equal(state.magazine, w.magazineSize);
  }
  assert.equal(byClass.get('pistol'), 4);
  assert.equal(byClass.get('rifle'), 4);
  assert.equal(byClass.get('sniper'), 3);
  assert.equal(byClass.get('shotgun'), 3);
  assert.equal(byClass.get('closeRange'), 6);
  assert.equal(byClass.get('support'), 4);

  const rifle = findWeapon('wpn-r1')!;
  assert.equal(computeFalloffDamage(rifle, rifle.rangeMeters * 0.25), rifle.damage);
  assert.ok(computeFalloffDamage(rifle, rifle.rangeMeters) < rifle.damage);
  assert.equal(computeFalloffDamage(rifle, rifle.rangeMeters + 5), 0);
});

test('SurvivalToolsSystem: harvesting, bounded digging/filling, campfire, fishing, burial, and hyena AI', () => {
  const tools = new SurvivalToolsSystem();

  const chopped = tools.chopTree(1);
  assert.ok(chopped && chopped.wood >= 4);
  assert.equal(tools.chopTree(1), null); // cannot double-harvest same tree

  const cut = tools.cutGrass(3);
  assert.deepEqual(cut, { fiber: 2 });

  // Digging guards
  assert.equal(tools.digHole(0, 0, { isWater: true, isRoad: false, isProtected: false }).ok, false);
  assert.equal(tools.digHole(0, 0, { isWater: false, isRoad: true, isProtected: false }).ok, false);
  assert.equal(tools.digHole(0, 0, { isWater: false, isRoad: false, isProtected: true }).ok, false);

  // Depth cap and filling
  for (let i = 0; i < 5; i++) {
    tools.digHole(10, 10, { isWater: false, isRoad: false, isProtected: false });
  }
  assert.equal(tools.holes.length, 1);
  assert.equal(tools.holes[0].depth, MAX_HOLE_DEPTH);
  assert.ok(tools.depthOffsetAt(10, 10) < 0);
  assert.equal(tools.fillHole(10, 10), true);
  assert.equal(tools.depthOffsetAt(10, 10), 0);
  assert.ok(MAX_TERRAIN_HOLES >= 40);

  // Campfire + fishing
  assert.equal(tools.lightCampfire('cf-1', 2, 2, 0), false);
  assert.equal(tools.lightCampfire('cf-1', 2, 2, 2), true);
  const catchResult = tools.catchFish('deepSea', true);
  assert.ok(catchResult.foodValue > 0);

  // Non-graphic burial stops hyena scavenging, and hyena flees living player
  tools.recordEliminatedRemains('rem-1', 40, 40);
  tools.hyenas.push({ id: 'h-1', x: 40, z: 40, state: 'hidden', targetRemainsId: null });

  tools.update(0.5, true, { x: 0, z: 0 });
  assert.equal(tools.hyenas[0].state, 'scavenging');

  assert.equal(tools.buryRemains('rem-1', 1.0), false);
  assert.equal(tools.buryRemains('rem-1', 2.0), true);
  tools.update(0.5, true, { x: 0, z: 0 });
  assert.equal(tools.hyenas[0].state, 'prowling');

  // Living player nearby triggers flee
  tools.update(0.5, true, { x: 42, z: 42 });
  assert.equal(tools.hyenas[0].state, 'fleeing');
});

test('ArmyCampRaidSystem: alert progression, ONE finite reinforcement wave, armory lock, extraction, tank bay', () => {
  const center = { x: ARMY_CAMP_POI.x, z: ARMY_CAMP_POI.z };
  const raid = new ArmyCampRaidSystem(center);
  const initialGuards = raid.guards.length;

  // Locked armory cannot be looted before unlock
  assert.equal(raid.lootCrate('crate-armory-1'), null);
  assert.equal(raid.unlockArmory(false), false);
  assert.equal(raid.unlockArmory(true), true);
  assert.ok(raid.lootCrate('crate-armory-1'));

  // Extraction requires at least one looted crate and proximity to extraction point
  assert.equal(raid.completeExtraction(center.x, center.z), false);
  assert.equal(raid.completeExtraction(raid.extractionPoint.x, raid.extractionPoint.z), true);

  // Alert state machine & strictly ONE finite reinforcement wave
  raid.update(0.5, center.x + 28, center.z);
  assert.equal(raid.alertState, 'suspicious');
  raid.update(0.5, center.x + 10, center.z);
  assert.equal(raid.alertState, 'alerted');
  raid.update(16, center.x + 10, center.z);
  assert.equal(raid.reinforcementSpawned, true);
  assert.equal(raid.alertState, 'reinforcementCall');
  assert.equal(raid.guards.length, initialGuards + 3);

  // Subsequent ticks must not spawn more reinforcements
  raid.triggerAlarm();
  raid.update(30, center.x + 10, center.z);
  assert.equal(raid.guards.length, initialGuards + 3);

  // Tank bay starts locked with limited fuel
  assert.equal(raid.tankBay.unlocked, false);
  assert.ok(raid.tankBay.fuel > 0 && raid.tankBay.fuel < raid.tankBay.maxFuel);
  assert.equal(raid.unlockTankBay(true), true);
});

test('Bangladesh vegetation catalog, Army Camp flat foundation, 5.6m wall/gate collisions, and enterable doorways', () => {
  assert.equal(BANGLADESH_GROUND_VEGETATION.length, 54);
  const world = new IslandWorld();
  assert.ok(world.props.vegetation.length > 200);
  assert.ok(world.props.casuarinas.length > 10);
  assert.ok(world.props.banyans.length > 0);
  assert.ok(world.props.bamboo.length > 0);
  assert.ok(world.props.keya.length > 0);

  // Every corner of the Army Camp compound sits on the flat foundation plateau (zero floating!).
  for (const [ox, oz] of [[-36, -34], [36, -34], [-36, 34], [36, 34]]) {
    const h = world.terrainHeightAt(ARMY_CAMP_POI.x + ox, ARMY_CAMP_POI.z + oz);
    assert.ok(Math.abs(h - ARMY_CAMP_POI.elevation) < 0.05, `corner (${ox},${oz}) height ${h} != ${ARMY_CAMP_POI.elevation}`);
  }

  // Army Camp perimeter wall height > 5m and closed gate blocks passage.
  const gate = world.structures.armyGate;
  const wallAttempt = { x: ARMY_CAMP_POI.x - 18, y: ARMY_CAMP_POI.elevation, z: gate.cz };
  resolveBoxCollisions(wallAttempt, PLAYER_CONFIG.radius, PLAYER_CONFIG.height, world.getActiveCollisionBoxes());
  assert.ok(Math.abs(wallAttempt.z - gate.cz) >= 0.7, 'perimeter wall must push player out');

  // Even jumping cannot clear the tall perimeter wall!
  const jumpWall = { x: ARMY_CAMP_POI.x - 18, y: ARMY_CAMP_POI.elevation + 2.5, z: gate.cz };
  resolveBoxCollisions(jumpWall, PLAYER_CONFIG.radius, PLAYER_CONFIG.height, world.getActiveCollisionBoxes());
  assert.ok(Math.abs(jumpWall.z - gate.cz) >= 0.7, 'jumping must not clear Army Camp perimeter wall');

  // Main gate starts open by default (guarded by 3 armed soldiers); closing blocks entry.
  assert.equal(world.isGateOpen(gate.id), true, 'main gate must start open by default');
  const defaultOpenAttempt = { x: gate.cx, y: gate.baseY, z: gate.cz };
  resolveBoxCollisions(defaultOpenAttempt, PLAYER_CONFIG.radius, PLAYER_CONFIG.height, world.getActiveCollisionBoxes());
  assert.equal(defaultOpenAttempt.z, gate.cz, 'default open gate must allow player entry');

  world.setGateOpen(gate.id, false);
  const closedGateAttempt = { x: gate.cx, y: gate.baseY, z: gate.cz };
  resolveBoxCollisions(closedGateAttempt, PLAYER_CONFIG.radius, PLAYER_CONFIG.height, world.getActiveCollisionBoxes());
  assert.ok(Math.abs(closedGateAttempt.z - gate.cz) >= 0.4, 'closed gate must block entry');

  world.setGateOpen(gate.id, true);
  const openGateAttempt = { x: gate.cx, y: gate.baseY, z: gate.cz };
  resolveBoxCollisions(openGateAttempt, PLAYER_CONFIG.radius, PLAYER_CONFIG.height, world.getActiveCollisionBoxes());
  assert.equal(openGateAttempt.z, gate.cz, 'unlocked gate must allow player entry');

  // Enterable Barracks: south doorway is open while east/west/north walls block clipping.
  const barracks = world.structures.buildings.find((b) => b.id === 'ac-barracks')!;
  const doorwayPos = { x: barracks.cx, y: barracks.baseY, z: barracks.cz + barracks.depth * 0.5 };
  resolveBoxCollisions(doorwayPos, PLAYER_CONFIG.radius, PLAYER_CONFIG.height, world.getActiveCollisionBoxes());
  assert.equal(doorwayPos.z, barracks.cz + barracks.depth * 0.5, 'barracks doorway must stay open');

  const sideWallPos = { x: barracks.cx + barracks.width * 0.5, y: barracks.baseY, z: barracks.cz };
  resolveBoxCollisions(sideWallPos, PLAYER_CONFIG.radius, PLAYER_CONFIG.height, world.getActiveCollisionBoxes());
  assert.ok(sideWallPos.x !== barracks.cx + barracks.width * 0.5, 'barracks side wall must block clipping');
});

test('Complete Bangladeshi road network: all 7 required links, categories, signage, and provisional flags', () => {
  const world = new IslandWorld();
  const byId = new Map(world.structures.pavedRoads.map((r) => [r.id, r]));

  for (const requiredId of [
    'road-airport-railway',
    'road-railway-army',
    'road-airport-dolphin-mor',
    'road-kolatoli-main',
    'road-marine-drive',
    'road-army-access',
    'road-sea-bridge-approach',
  ]) {
    assert.ok(byId.has(requiredId), `missing required road ${requiredId}`);
  }

  // Distinct widths & categories (highways wider than rural tracks).
  assert.equal(byId.get('road-airport-dolphin-mor')!.category, 'highway');
  assert.ok(byId.get('road-airport-dolphin-mor')!.width >= 9.0);
  assert.equal(byId.get('road-east-jungle-trail')!.category, 'rural');
  assert.ok(byId.get('road-east-jungle-trail')!.width <= 5.0);

  // Provisional Railway Station & Sea Bridge links remain explicitly flagged awaiting owner approval.
  assert.equal(byId.get('road-airport-railway')!.provisional, true);
  assert.equal(byId.get('road-railway-army')!.provisional, true);
  assert.equal(byId.get('road-sea-bridge-approach')!.provisional, true);
  assert.equal(world.structures.largeIslandBridge.provisional, true);
  assert.equal(world.structures.railwayStation.provisional, true);

  // Directional/warning road signs exist at junctions.
  assert.ok(world.structures.roadSigns.length >= 8);
});

test('Monsoon weather progression, differential drying, visibility fog, lightning, and audio registry keys', () => {
  const clock = new MatchClock(20);
  const sampleAt = (p: number) => {
    clock.reset();
    clock.advance(clock.durationSeconds * p);
    return clock.getLighting();
  };

  assert.equal(sampleAt(0.34).detailedWeather, 'cloudy');
  assert.equal(sampleAt(0.39).detailedWeather, 'lightRain');
  assert.equal(sampleAt(0.43).detailedWeather, 'heavyRain');
  assert.equal(sampleAt(0.465).detailedWeather, 'thunderstorm');
  assert.equal(sampleAt(0.51).detailedWeather, 'postRainDamp');
  assert.equal(sampleAt(0.57).detailedWeather, 'drying');

  // Heavy rain drops visibility and raises wetness + puddles.
  const clear = sampleAt(0.2);
  const storm = sampleAt(0.44);
  assert.ok(storm.visibilityFactor < clear.visibilityFactor - 0.3);
  assert.ok(storm.groundWetness > 0.8);
  assert.ok(storm.roadWetness > 0.9);
  assert.ok(storm.puddleLevel > 0.5);

  // Differential drying: asphalt dries fastest, soil medium, shaded forest floor longest.
  const drying = sampleAt(0.56);
  assert.ok(drying.rainIntensity === 0);
  assert.ok(drying.roadWetness < drying.groundWetness);
  assert.ok(drying.groundWetness < drying.forestWetness);

  // Lightning flash occurs deterministically inside thunderstorm window.
  let maxFlash = 0;
  for (let p = 0.45; p <= 0.48; p += 0.0005) {
    maxFlash = Math.max(maxFlash, sampleAt(p).lightningFlash);
  }
  assert.ok(maxFlash > 0.5);

  // Required monsoon audio keys exist in shared registry.
  for (const key of ['env.rainStorm', 'env.rainHeavy', 'env.windAmbience', 'env.rainRoofLeaves', 'env.waterDrip', 'env.thunder'] as const) {
    assert.ok(getAudioRegistryEntry(key), `missing audio registry entry ${key}`);
  }
});
