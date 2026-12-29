import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Game } from '../src/core/game.ts';
import { STEP } from '../src/core/loop.ts';
import { MemoryStore } from '../src/core/save.ts';
import { PLAYER_CONFIG, PlayerSystem, sampleFootContactHeight } from '../src/systems/player/playerSystem.ts';
import {
  AIRPORT_POI,
  CRASHED_AIRCRAFT_POI,
  EAST_CHANNEL_BRIDGE_DEF,
  IslandWorld,
  OFFSHORE_ISLET,
  SEA_LEVEL,
  WATERFALL_POI,
  riverCenterX,
} from '../src/systems/world/islandWorld.ts';
import {
  BRIDGE_ALIGNMENT_CANDIDATES,
  CORE_COORDS,
  LARGE_ISLAND_CANDIDATES,
  PROVISIONAL_SELECTIONS,
  RAILWAY_STATION_CANDIDATES,
  getActiveBridgeCandidate,
  getActiveLargeIslandCandidate,
  getWorldPois,
  mapNormToWorld,
  worldToMapNorm,
} from '../src/systems/world/mapCoordinates.ts';

const noopReport = () => {};

test('island generation is deterministic for the same seed', () => {
  const a = new IslandWorld('coxs-land');
  const b = new IslandWorld('coxs-land');
  assert.deepEqual(a.spawnPoint, b.spawnPoint);
  assert.equal(a.heightAt(0, 0), b.heightAt(0, 0));
  assert.equal(a.heightAt(50, -40), b.heightAt(50, -40));
  assert.equal(a.props.palms.length, b.props.palms.length);
  assert.equal(a.obstacles.length, b.obstacles.length);
});

test('island has surrounding ocean, dry beach spawn, hills, and rocky high ground', () => {
  const world = new IslandWorld('coxs-land');
  // Outer ocean is submerged outside the expanded 2x mainland.
  assert.equal(world.isWater(700, 0), true);
  assert.equal(world.isWater(0, -680), true);
  assert.ok(world.heightAt(700, 0) < SEA_LEVEL);

  // Spawn is dry, on gentle terrain, and clear of obstacles.
  assert.equal(world.isWater(world.spawnPoint.x, world.spawnPoint.z), false);
  assert.ok(world.spawnPoint.y >= 0.9 && world.spawnPoint.y <= 2.3);
  for (const obs of world.obstacles) {
    const dist = Math.hypot(world.spawnPoint.x - obs.x, world.spawnPoint.z - obs.z);
    assert.ok(dist > obs.radius + 1.0);
  }

  // Interior rises above beach into hills/high ground.
  let maxH = -Infinity;
  for (let z = -180; z <= 180; z += 15) {
    for (let x = -180; x <= 180; x += 15) {
      const h = world.heightAt(x, z);
      if (h > maxH) maxH = h;
    }
  }
  assert.ok(maxH > 18, `expected highland peak > 18m, got ${maxH}`);
  assert.ok(world.props.palms.length > 20);
  assert.ok(world.props.trees.length > 40);
  assert.ok(world.props.rocks.length > 20);
  assert.ok(world.props.grass.length > 100);
});

test('player spawns safely on island beach and floats at ocean surface when swimming', async () => {
  const world = new IslandWorld('coxs-land');
  const game = new Game(new MemoryStore(), noopReport);
  const playerSystem = new PlayerSystem(game, world, world.obstacles, {
    position: world.spawnPoint,
    yaw: world.spawnYaw,
    worldBound: world.oceanBound,
  });
  game.add(world);
  game.add(playerSystem);
  await game.start();
  const player = playerSystem.ensureLocalPlayer();
  assert.equal(player.position.y, world.spawnPoint.y);

  // Place player into deep ocean inside world bounds and confirm they float near sea level.
  player.position.x = 700;
  player.position.z = 0;
  player.position.y = 0;
  for (let i = 0; i < 60; i++) game.tick(STEP);
  assert.equal(player.moveState, 'swim');
  assert.ok(
    Math.abs(player.position.y - (SEA_LEVEL + PLAYER_CONFIG.swimDepthOffset)) < 0.25,
    `expected swim Y near ${SEA_LEVEL + PLAYER_CONFIG.swimDepthOffset}, got ${player.position.y}`,
  );
});

test('chunk provider emits load and unload notifications as player moves', () => {
  const world = new IslandWorld('coxs-land');
  let pos = { x: 0, y: 0, z: 0 };
  world.setPlayerPositionReader(() => pos);
  let loaded = 0;
  let unloaded = 0;
  world.subscribe({
    onChunkLoaded: () => void loaded++,
    onChunkUnloaded: () => void unloaded++,
  });
  world.update(STEP);
  assert.equal(loaded, 49); // 7x7 grid
  pos = { x: 200, y: 0, z: 0 };
  world.update(STEP);
  assert.ok(unloaded > 0);
});

test('overhaul features: estuary river mouth, beach rocks, Sitakunda peak, Dolphin Mor, and 3 guards', () => {
  const world = new IslandWorld('coxs-land');
  // River estuary extends straight into the southern sea (z = 320).
  assert.equal(world.isRiverWater(riverCenterX(320), 320), true);
  // Coastal & intertidal beach rocks present.
  assert.ok(world.props.beachRocks.length > 20, `expected beachRocks > 20, got ${world.props.beachRocks.length}`);
  // Dolphin Mor roundabout & paved roads defined.
  assert.ok(world.structures.dolphinMor.outerRadius > world.structures.dolphinMor.innerRadius);
  assert.ok(world.structures.pavedRoads.length >= 4);
  // Army Camp main gate open by default with 3 armed guards.
  assert.equal(world.isGateOpen(world.structures.armyGate.id), true);
  assert.equal(world.structures.armyGuards.length, 3);
  // Integrated Sitakunda-inspired massif reaches high elevation directly on terrain.
  let maxPeak = -Infinity;
  for (let z = -230; z <= -175; z += 5) {
    for (let x = 75; x <= 145; x += 5) {
      const h = world.terrainHeightAt(x, z);
      if (h > maxPeak) maxPeak = h;
    }
  }
  assert.ok(maxPeak > 30, `expected Sitakunda peak > 30m, got ${maxPeak}`);
});

test('swimming allows reaching Saint Martin offshore islet unobstructed with buoyant bobbing', async () => {
  const world = new IslandWorld('coxs-land');
  const isletCenterDist = Math.hypot(OFFSHORE_ISLET.x, OFFSHORE_ISLET.z);
  assert.ok(
    world.oceanBound > isletCenterDist + OFFSHORE_ISLET.radius,
    `oceanBound ${world.oceanBound} must enclose offshore islet outer edge (${isletCenterDist + OFFSHORE_ISLET.radius})`,
  );

  const game = new Game(new MemoryStore(), noopReport);
  const playerSystem = new PlayerSystem(game, world, [], {
    position: { x: 220, y: 0, z: 180 },
    worldBound: world.oceanBound,
  });
  game.add(world);
  game.add(playerSystem);
  await game.start();
  const player = playerSystem.ensureLocalPlayer();
  const dx = OFFSHORE_ISLET.x - player.position.x;
  const dz = OFFSHORE_ISLET.z - player.position.z;
  const len = Math.hypot(dx, dz);
  game.commands.send({ type: 'move', player: player.id, x: dx / len, z: dz / len, run: false });
  let sawSwim = false;
  let reachedIsletOnFoot = false;
  for (let i = 0; i < 60 * 35; i++) {
    game.tick(STEP);
    const dist = Math.hypot(player.position.x - OFFSHORE_ISLET.x, player.position.z - OFFSHORE_ISLET.z);
    if (player.moveState === 'swim') sawSwim = true;
    if (sawSwim && dist < OFFSHORE_ISLET.radius && !world.isWater(player.position.x, player.position.z)) {
      reachedIsletOnFoot = true;
      break;
    }
  }
  assert.ok(sawSwim, 'expected player to swim across open ocean channel');
  assert.ok(reachedIsletOnFoot, 'expected player to exit ocean and walk onto Saint Martin offshore islet');
});

test('expanded world hits ~2x mainland area, 5-7% large island, new landmarks, and shared map coordinates', () => {
  const world = new IslandWorld('coxs-land');
  const li = getActiveLargeIslandCandidate();
  const si = CORE_COORDS.smallIslet;
  const br = getActiveBridgeCandidate();

  // Measure dry land area on an 8m grid for fast deterministic test execution.
  const step = 8;
  let mainSqM = 0;
  let largeIslandSqM = 0;
  let smallIsletSqM = 0;
  for (let z = -760; z <= 760; z += step) {
    for (let x = -840; x <= 760; x += step) {
      if (world.isWater(x, z)) continue;
      const dSi = Math.hypot(x - si.x, z - si.z);
      const dxL = x - li.cx;
      const dzL = z - li.cz;
      const c = Math.cos(li.rotationRad);
      const s = Math.sin(li.rotationRad);
      const lx = (dxL * c + dzL * s) / li.rx;
      const lz = (-dxL * s + dzL * c) / li.rz;
      if (dSi < 75) smallIsletSqM += step * step;
      else if (lx * lx + lz * lz < 1.35) largeIslandSqM += step * step;
      else mainSqM += step * step;
    }
  }
  assert.ok(mainSqM >= 710_000 && mainSqM <= 860_000, `expected expanded mainland ~2x (710k-860k m²), got ${mainSqM}`);
  const liPct = (largeIslandSqM / mainSqM) * 100;
  assert.ok(liPct >= 5.0 && liPct <= 7.0, `expected large island 5-7% of mainland, got ${liPct.toFixed(2)}%`);
  assert.ok(smallIsletSqM >= 4_000, `expected small islet >= 4000 m², got ${smallIsletSqM}`);

  // All 3 bridges are walkable and dry.
  assert.equal(world.isOnEastBridge(EAST_CHANNEL_BRIDGE_DEF.centerX, EAST_CHANNEL_BRIDGE_DEF.centerZ), true);
  assert.equal(world.isWater(EAST_CHANNEL_BRIDGE_DEF.centerX, EAST_CHANNEL_BRIDGE_DEF.centerZ), false);
  const brMidX = (br.from.x + br.to.x) * 0.5;
  const brMidZ = (br.from.z + br.to.z) * 0.5;
  assert.equal(world.isOnLargeIslandBridge(brMidX, brMidZ), true);
  assert.equal(world.isWater(brMidX, brMidZ), false);

  // Airport plateau flatness, Sitakunda waterfall drop, Khagrachhari peak, crashed aircraft.
  assert.ok(Math.abs(world.terrainHeightAt(AIRPORT_POI.cx, AIRPORT_POI.cz) - AIRPORT_POI.elevation) < 0.05);
  assert.ok(world.terrainHeightAt(WATERFALL_POI.x, WATERFALL_POI.z) > 25);
  assert.equal(world.isRiverWater(WATERFALL_POI.poolX, WATERFALL_POI.poolZ), true);
  assert.ok(world.terrainHeightAt(CORE_COORDS.khagrachhariMountain.x, CORE_COORDS.khagrachhariMountain.z) > 45);
  assert.equal(world.isWater(CRASHED_AIRCRAFT_POI.x, CRASHED_AIRCRAFT_POI.z), false);

  // Shared coordinate round-trip & candidate approval gate.
  const norm = worldToMapNorm(-145, 162);
  const back = mapNormToWorld(norm.u, norm.v);
  assert.ok(Math.abs(back.x - -145) < 0.001 && Math.abs(back.z - 162) < 0.001);
  assert.equal(PROVISIONAL_SELECTIONS.approved, false);
  assert.equal(RAILWAY_STATION_CANDIDATES.length, 3);
  assert.equal(LARGE_ISLAND_CANDIDATES.length, 3);
  assert.equal(BRIDGE_ALIGNMENT_CANDIDATES.length, 3);
  assert.ok(getWorldPois(riverCenterX(88)).length >= 18);
});

test('deterministic multi-scale terrain relief produces identical heights for the same seed', () => {
  const a = new IslandWorld('coxs-land');
  const b = new IslandWorld('coxs-land');
  const samples: Array<[number, number]> = [
    [-120, -40],
    [-48, 12],
    [14, -75],
    [140, -195],
    [390, -85],
    [-380, -110],
  ];
  for (const [x, z] of samples) {
    assert.equal(a.terrainHeightAt(x, z), b.terrainHeightAt(x, z));
    assert.equal(a.slopeAt(x, z), b.slopeAt(x, z));
  }
});

test('terrain elevation variation shows real multi-scale relief across inland ground', () => {
  const world = new IslandWorld('coxs-land');
  let minH = Infinity;
  let maxH = -Infinity;
  const distinct = new Set<number>();
  for (let z = -120; z <= 40; z += 8) {
    for (let x = -180; x <= -20; x += 8) {
      if (world.isWater(x, z)) continue;
      const h = world.terrainHeightAt(x, z);
      minH = Math.min(minH, h);
      maxH = Math.max(maxH, h);
      distinct.add(Math.round(h * 100));
    }
  }
  assert.ok(maxH - minH > 4.0, `expected inland elevation variation > 4m, got ${(maxH - minH).toFixed(2)}m`);
  assert.ok(distinct.size > 40, `expected rich elevation diversity (>40 distinct cm bands), got ${distinct.size}`);
});

test('height and slope calculations remain finite across expanded world bounds', () => {
  const world = new IslandWorld('coxs-land');
  for (let z = -700; z <= 700; z += 70) {
    for (let x = -780; x <= 700; x += 70) {
      const th = world.terrainHeightAt(x, z);
      const wh = world.heightAt(x, z);
      const sl = world.slopeAt(x, z);
      assert.ok(Number.isFinite(th), `non-finite terrainHeightAt(${x}, ${z})`);
      assert.ok(Number.isFinite(wh), `non-finite heightAt(${x}, ${z})`);
      assert.ok(Number.isFinite(sl) && sl >= 0, `invalid slopeAt(${x}, ${z}): ${sl}`);
    }
  }
});

test('sampleFootContactHeight samples 5 points at radius*0.72 and returns conservative maximum', () => {
  const d = PLAYER_CONFIG.radius * 0.72;
  const visited: Array<[number, number]> = [];
  const mockWorld = {
    heightAt(x: number, z: number): number {
      visited.push([x, z]);
      if (Math.abs(x - (10 + d)) < 1e-6 && Math.abs(z - 20) < 1e-6) return 4.65;
      if (Math.abs(x - 10) < 1e-6 && Math.abs(z - (20 - d)) < 1e-6) return 4.35;
      return 4.2;
    },
  };
  const contact = sampleFootContactHeight(mockWorld, 10, 20, PLAYER_CONFIG.radius);
  assert.equal(visited.length, 5);
  assert.equal(contact, 4.65);

  const realWorld = new IslandWorld('coxs-land');
  const cx = -135;
  const cz = -40;
  const centerH = realWorld.heightAt(cx, cz);
  const footH = sampleFootContactHeight(realWorld, cx, cz, PLAYER_CONFIG.radius);
  assert.ok(footH >= centerH, `expected conservative foot contact ${footH} >= center ${centerH}`);
  assert.ok(Number.isFinite(footH));
});


