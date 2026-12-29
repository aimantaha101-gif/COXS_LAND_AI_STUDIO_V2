// Regression tests for Mountain, Dense Jungle, Grass, Bamboo, River/Sea & Waterfall Realism:
// 1. Extremely dense mountain jungle canopy & layered understory
// 2. Exactly two architectural dome-topped summit buildings (Sitakunda + Khagrachhari), grounded without floating/sinking
// 3. Smooth mountain terrain geometry across front, rear, and side transects (no NaN, no sudden starburst holes/spikes)
// 4. Doubled mountain grass density strictly below player height (<= 1.38m)
// 5. Limited curated bamboo clumps (10–20) with 30–40 segmented stems per cluster
// 6. Continuous terrain-following waterfall draining directly into the central river channel
// 7. Army Camp flat plateau corners preserved at 14.0m
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ARMY_CAMP_POI,
  IslandWorld,
  KHAGRACHHARI_POI,
  WATERFALL_POI,
  WATERFALL_STAGES,
  WATERFALL_VIEWPOINT,
  getWaterfallOutflowWaypoints,
  riverCenterX,
} from '../src/systems/world/islandWorld.ts';
import { BAMBOO_STEMS_PER_CLUSTER } from '../src/engine/render/realisticVegetation.ts';

test('Summit dome buildings: exactly two, one on Sitakunda and one on Khagrachhari, grounded without floating or sinking', () => {
  const world = new IslandWorld();
  assert.equal(world.summitBuildings.length, 2, 'exactly 2 dome-topped summit buildings');

  const mountains = new Set(world.summitBuildings.map((b) => b.mountain));
  assert.equal(mountains.has('sitakunda'), true, 'one building on Sitakunda Mountain');
  assert.equal(mountains.has('khagrachhari'), true, 'one building on Khagrachhari Mountain');

  for (const b of world.summitBuildings) {
    assert.ok(b.domeRadius >= 2.0, `${b.id} has clearly visible roof dome`);
    assert.ok(b.baseY >= b.maxGroundY - 0.2, `${b.id} baseY (${b.baseY.toFixed(2)}) sits at or above maxGroundY (${b.maxGroundY.toFixed(2)})`);
    assert.ok(
      b.baseY - b.skirtDepth < b.minGroundY - 1.2,
      `${b.id} retaining foundation skirt (${(b.baseY - b.skirtDepth).toFixed(2)}) anchors deeply below minGroundY (${b.minGroundY.toFixed(2)})`,
    );
    // Verify footprint elevation at center & all 4 corners is finite and close to baseY.
    for (const [ox, oz] of [
      [0, 0],
      [-b.width * 0.5, -b.depth * 0.5],
      [b.width * 0.5, -b.depth * 0.5],
      [-b.width * 0.5, b.depth * 0.5],
      [b.width * 0.5, b.depth * 0.5],
    ]) {
      const h = world.terrainHeightAt(b.cx + ox, b.cz + oz);
      assert.ok(Number.isFinite(h), `${b.id} corner height finite`);
      assert.ok(h <= b.baseY + 0.35, `${b.id} corner (${h.toFixed(2)}) does not swallow building floor (${b.baseY.toFixed(2)})`);
    }
  }
});

test('Mountain geometry: smooth continuous slopes on front, rear, and sides without holes or spikes', () => {
  const world = new IslandWorld();
  const centers: Array<{ name: string; x: number; z: number; span: number }> = [
    { name: 'Sitakunda', x: 112, z: -242, span: 78 },
    { name: 'Khagrachhari', x: KHAGRACHHARI_POI.x, z: KHAGRACHHARI_POI.z, span: 68 },
  ];

  for (const m of centers) {
    let minH = Infinity;
    let maxH = -Infinity;
    const step = 4;
    for (let dx = -m.span; dx <= m.span; dx += step) {
      let prev = world.terrainHeightAt(m.x + dx, m.z - m.span);
      for (let dz = -m.span; dz <= m.span; dz += step) {
        const wx = m.x + dx;
        const wz = m.z + dz;
        const h = world.terrainHeightAt(wx, wz);
        assert.ok(Number.isFinite(h), `${m.name} finite height at (${wx},${wz})`);
        if (h < minH) minH = h;
        if (h > maxH) maxH = h;
        const onWaterfallFace =
          Math.hypot(wx - WATERFALL_POI.x, wz - WATERFALL_POI.z) < 16 ||
          Math.hypot(wx - WATERFALL_STAGES.midShelfPool.x, wz - WATERFALL_STAGES.midShelfPool.z) < 16;
        // No abrupt vertical cliff jump / pinwheel tear between adjacent 4m samples outside the waterfall rock face.
        if (!onWaterfallFace) {
          assert.ok(
            Math.abs(h - prev) < 12.0,
            `${m.name} unexpected jump ${Math.abs(h - prev).toFixed(2)}m at (${wx},${wz})`,
          );
        }
        prev = h;
      }
    }
    assert.ok(maxH - minH > 26, `${m.name} keeps strong readable peak-to-valley relief (${(maxH - minH).toFixed(1)}m)`);
  }
});

test('Dense mountain jungle, doubled mountain grass (<= 1.38m), and limited 30-40 stem bamboo thickets', () => {
  const world = new IslandWorld();

  assert.ok(world.props.broadleaf.length >= 750, `dense broadleaf canopy >= 750, got ${world.props.broadleaf.length}`);
  assert.ok(world.props.bushes.length >= 750, `dense understory shrubs >= 750, got ${world.props.bushes.length}`);
  assert.ok(world.props.fernClusters.length >= 380, `dense ferns >= 380, got ${world.props.fernClusters.length}`);
  assert.ok(world.props.hangingVines.length >= 140, `dense hanging vines >= 140, got ${world.props.hangingVines.length}`);
  assert.ok(world.props.forestLitter.length >= 400, `dense forest litter >= 400, got ${world.props.forestLitter.length}`);

  // ~2x mountain grass density, all strictly below player height.
  assert.ok(world.props.vegetation.length >= 2600, `doubled grass coverage >= 2600, got ${world.props.vegetation.length}`);
  for (const v of world.props.vegetation) {
    assert.ok(v.height <= 1.38, `grass height ${v.height} <= 1.38m`);
  }

  // Fewer curated bamboo thickets, each packing 30–40 individual segmented bamboo stems.
  assert.ok(
    world.props.bamboo.length >= 10 && world.props.bamboo.length <= 20,
    `bamboo clusters curated (10..20), got ${world.props.bamboo.length}`,
  );
  assert.ok(
    BAMBOO_STEMS_PER_CLUSTER >= 30 && BAMBOO_STEMS_PER_CLUSTER <= 40,
    `bamboo stems per cluster in 30..40, got ${BAMBOO_STEMS_PER_CLUSTER}`,
  );
});

test('Continuous waterfall outflow connects into central river and Army Camp plateau stays flat at 14.0m', () => {
  const world = new IslandWorld();

  // Outflow stream terminates directly inside the central river channel (no gap).
  const outflow = getWaterfallOutflowWaypoints();
  const end = outflow[outflow.length - 1];
  const distToRiver = Math.abs(end.x - riverCenterX(end.z));
  assert.ok(distToRiver < 5.0, `waterfall outflow enters central river (dist=${distToRiver.toFixed(2)}m)`);
  assert.equal(world.isRiverWater(WATERFALL_POI.poolX, WATERFALL_POI.poolZ), true);

  // Descending elevation stages from upper spring -> middle shelf -> main plunge pool.
  const springY = world.terrainHeightAt(WATERFALL_STAGES.spring.x, WATERFALL_STAGES.spring.z);
  const midY = world.terrainHeightAt(WATERFALL_STAGES.midShelfPool.x, WATERFALL_STAGES.midShelfPool.z);
  const poolY = world.terrainHeightAt(WATERFALL_POI.poolX, WATERFALL_POI.poolZ);
  assert.ok(springY > midY && midY > poolY, `waterfall descends continuously: spring=${springY.toFixed(1)}, mid=${midY.toFixed(1)}, pool=${poolY.toFixed(1)}`);

  // Overlook corridor stays unobstructed.
  const vpBlocked = world.props.broadleaf.some(
    (t) => Math.hypot(t.x - WATERFALL_VIEWPOINT.x, t.z - WATERFALL_VIEWPOINT.z) < 9.0,
  );
  assert.equal(vpBlocked, false, 'waterfall viewpoint unobstructed');

  // Army Camp plateau corners preserved completely flat.
  for (const [ox, oz] of [
    [-34, -32],
    [34, -32],
    [-34, 32],
    [34, 32],
  ]) {
    const h = world.terrainHeightAt(ARMY_CAMP_POI.x + ox, ARMY_CAMP_POI.z + oz);
    assert.ok(Math.abs(h - ARMY_CAMP_POI.elevation) < 0.05, `Army Camp corner height ${h.toFixed(3)} == ${ARMY_CAMP_POI.elevation}`);
  }
});

test('Mountain rock fields: dense, terrain-grounded and deterministic boulders on both mountain ranges', () => {
  const worldA = new IslandWorld();
  const worldB = new IslandWorld();
  const rocks = worldA.props.rocks;

  assert.ok(rocks.length >= 180, `dense mountain rock placement >= 180, got ${rocks.length}`);
  assert.ok(rocks.length <= 420, `mountain rock instance ceiling <= 420, got ${rocks.length}`);

  const sitakunda = rocks.filter((r) =>
    Math.hypot((r.x - 108) / 142, (r.z + 238) / 112) <= 1,
  );
  const khagrachhari = rocks.filter((r) =>
    Math.hypot((r.x + 145) / 176, (r.z + 468) / 118) <= 1,
  );
  assert.ok(sitakunda.length >= 35, `Sitakunda flank has dense rock coverage, got ${sitakunda.length}`);
  assert.ok(khagrachhari.length >= 35, `Khagrachhari flank has dense rock coverage, got ${khagrachhari.length}`);

  for (let i = 0; i < rocks.length; i++) {
    const rock = rocks[i];
    assert.ok(Number.isFinite(rock.x) && Number.isFinite(rock.y) && Number.isFinite(rock.z), `rock ${i} has finite transform`);
    assert.ok(rock.scale >= 0.56 && rock.scale <= 2.38, `rock ${i} uses natural size range`);
    assert.ok(Math.abs(rock.y - (worldA.terrainHeightAt(rock.x, rock.z) - (rock.scale > 1.7 ? 0.46 : 0.24))) < 0.02,
      `rock ${i} is embedded against terrain, not floating`);
    assert.equal(rock.x, worldB.props.rocks[i].x, `rock ${i} placement is deterministic`);
    assert.equal(rock.z, worldB.props.rocks[i].z, `rock ${i} placement is deterministic`);
  }
});
