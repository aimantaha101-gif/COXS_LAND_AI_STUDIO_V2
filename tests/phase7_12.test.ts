import test from 'node:test';
import assert from 'node:assert/strict';
import { MatchClock } from '../src/systems/match/matchClock.ts';
import {
  ARMY_CAMP_POI,
  BRIDGE_DEF,
  EAST_CHANNEL_BRIDGE_DEF,
  IslandWorld,
  WATERFALL_POI,
  WATERFALL_VIEWPOINT,
  getWaterfallOutflowWaypoints,
} from '../src/systems/world/islandWorld.ts';
import { hasSegmentBlockedByBoxes } from '../src/systems/world/worldStructures.ts';
import { CORE_COORDS, WORLD_MAP_BOUNDS, getWorldPois } from '../src/systems/world/mapCoordinates.ts';

test('Phase 7: dynamic sunlight elevation produces long sunrise/sunset shadows and short noon shadows', () => {
  const clock = new MatchClock(15);

  clock.elapsedSeconds = clock.durationSeconds * 0.01; // sunrise
  const sunrise = clock.getLighting();
  clock.elapsedSeconds = clock.durationSeconds * 0.36; // high noon (~midday of 72% day arc)
  const noon = clock.getLighting();
  clock.elapsedSeconds = clock.durationSeconds * 0.69; // sunset
  const sunset = clock.getLighting();

  assert.equal(sunrise.sunVisible, true);
  assert.equal(noon.sunVisible, true);
  assert.equal(sunset.sunVisible, true);

  assert.ok(
    noon.sunDirection.y > sunrise.sunDirection.y * 2.5,
    `noon sun Y (${noon.sunDirection.y.toFixed(3)}) must be much higher than sunrise (${sunrise.sunDirection.y.toFixed(3)})`,
  );
  assert.ok(
    noon.sunDirection.y > sunset.sunDirection.y * 2.5,
    `noon sun Y (${noon.sunDirection.y.toFixed(3)}) must be much higher than sunset (${sunset.sunDirection.y.toFixed(3)})`,
  );

  // Verify sunset shadow horizontal direction opposes sunrise horizontal direction.
  assert.ok(
    sunrise.sunDirection.x * sunset.sunDirection.x < 0,
    'sunrise and sunset sun azimuths must sit on opposite sides of the island',
  );
});

test('Phase 8: solid building and compound walls block cover line-of-sight cleanly', () => {
  const world = new IslandWorld();
  const sampleBuilding = world.structures.buildings.find(
    (b) => b.district === 'armyCamp' && !b.enterable && b.width >= 5 && b.depth >= 5,
  );
  assert.ok(sampleBuilding, 'expected at least one solid Army Camp building for cover test');

  const y = sampleBuilding.baseY + 1.5;
  const from = { x: sampleBuilding.cx - sampleBuilding.width - 4, y, z: sampleBuilding.cz };
  const to = { x: sampleBuilding.cx + sampleBuilding.width + 4, y, z: sampleBuilding.cz };

  assert.equal(
    hasSegmentBlockedByBoxes(from.x, from.y, from.z, to.x, to.y, to.z, world.getActiveCollisionBoxes()),
    true,
    'segment passing through solid Army Camp building must be blocked',
  );
  assert.equal(
    world.hasCoverBetween(from, to),
    true,
    'IslandWorld.hasCoverBetween must report cover through solid building',
  );

  // Clear short vertical-level open air test beside Army Camp pad.
  const openA = { x: ARMY_CAMP_POI.x, y: 15.5, z: ARMY_CAMP_POI.z };
  const openB = { x: ARMY_CAMP_POI.x + 2, y: 15.5, z: ARMY_CAMP_POI.z + 2 };
  assert.equal(
    world.hasCoverBetween(openA, openB),
    false,
    'unobstructed 2.8m segment over flat Army Camp pad should not report cover',
  );
});

test('Phase 8: vegetation concealment is positive inside foliage/jungle and zero on roads & Army Camp pad', () => {
  const world = new IslandWorld();

  assert.equal(world.getConcealmentAt(ARMY_CAMP_POI.x, ARMY_CAMP_POI.z), 0, 'Army Camp concrete pad must give 0 concealment');

  const roadMid = world.structures.pavedRoads[0].points[1];
  assert.equal(world.getConcealmentAt(roadMid.x, roadMid.z), 0, 'paved road must give 0 concealment');

  const bush = world.props.bushes.find(
    (b) => !world.isRoad(b.x, b.z) && Math.hypot(b.x - ARMY_CAMP_POI.x, b.z - ARMY_CAMP_POI.z) > ARMY_CAMP_POI.plateauRadius,
  );
  assert.ok(bush, 'expected placed jungle/field bush');
  const bushScore = world.getConcealmentAt(bush.x, bush.z);
  assert.ok(bushScore >= 0.4, `expected meaningful concealment inside bush, got ${bushScore}`);
});

test('Phase 10: roads, bridges, buildings, waterfall outflow, and POIs remain synchronized within world bounds', () => {
  const world = new IslandWorld();
  const s = world.structures;

  assert.ok(s.pavedRoads.length >= 12, 'expected full road network');
  for (const road of s.pavedRoads) {
    assert.ok(road.points.length >= 2, `road ${road.id} must have >= 2 points`);
    for (const pt of road.points) {
      assert.ok(
        pt.x >= WORLD_MAP_BOUNDS.minX && pt.x <= WORLD_MAP_BOUNDS.maxX,
        `road ${road.id} point X ${pt.x} outside map bounds`,
      );
      assert.ok(
        pt.z >= WORLD_MAP_BOUNDS.minZ && pt.z <= WORLD_MAP_BOUNDS.maxZ,
        `road ${road.id} point Z ${pt.z} outside map bounds`,
      );
    }
  }

  // Every building base sits flush near terrainHeightAt (no severe floating or underground drift).
  for (const b of s.buildings) {
    const groundY = world.terrainHeightAt(b.cx, b.cz);
    const diff = Math.abs(b.baseY - groundY);
    assert.ok(
      diff < 3.6,
      `building ${b.id} (${b.district}) baseY=${b.baseY.toFixed(2)} drifted from terrain=${groundY.toFixed(2)}`,
    );
  }

  // Abandoned vehicles remain grounded near terrainHeightAt / bridge deck.
  for (const v of s.vehicles) {
    const groundY = world.heightAt(v.cx, v.cz);
    assert.ok(
      Math.abs(v.baseY - groundY) < 4.0,
      `vehicle ${v.id} (${v.kind}) baseY=${v.baseY.toFixed(2)} drifted from heightAt=${groundY.toFixed(2)}`,
    );
  }

  // Waterfall outflow connects plunge pool cleanly toward central river without crossing Army Camp pad.
  const outflow = getWaterfallOutflowWaypoints();
  assert.ok(outflow.length >= 4);
  assert.ok(Math.hypot(outflow[0].x - WATERFALL_POI.poolX, outflow[0].z - WATERFALL_POI.poolZ) < 12);
  for (const pt of outflow) {
    const campDist = Math.hypot(pt.x - ARMY_CAMP_POI.x, pt.z - ARMY_CAMP_POI.z);
    assert.ok(
      campDist >= ARMY_CAMP_POI.plateauRadius - 1,
      `waterfall outflow point (${pt.x}, ${pt.z}) encroached on Army Camp plateau (dist=${campDist.toFixed(1)})`,
    );
  }

  // Viewpoint and POIs match core coordinates.
  assert.ok(world.terrainHeightAt(WATERFALL_VIEWPOINT.x, WATERFALL_VIEWPOINT.z) > 1.5);
  const pois = getWorldPois(0);
  const ids = new Set(pois.map((p) => p.id));
  assert.ok(ids.has('poi-army-camp'));
  assert.ok(ids.has('poi-waterfall'));
  assert.ok(ids.has('poi-airport'));
  assert.ok(ids.has('poi-dolphin-mor'));
  assert.ok(ids.has('poi-crash'));
  assert.equal(BRIDGE_DEF.centerZ, CORE_COORDS.centralBridge.centerZ);
  assert.equal(EAST_CHANNEL_BRIDGE_DEF.centerX, CORE_COORDS.eastChannelBridge.centerX);
});
