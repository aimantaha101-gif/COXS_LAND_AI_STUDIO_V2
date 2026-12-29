// Phase 4–6 verification tests:
// - Realistic Bangladeshi tree diversity (coconut, Jhau, Mango, Jackfruit, Banyan, Bamboo, Broadleaf)
// - Ground vegetation height strictly capped below player height (<= 1.38m)
// - Multi-layer jungle forest-floor props (vines, ferns, leaf litter, fallen branches, exposed roots)
// - Waterfall viewing corridor & Army Camp compound sightline clearance
// - Interactive stone-throw fruit knocking physics (attached -> falling -> grounded -> collected)
// - Continuous multi-stage Sitakunda waterfall descending downhill into the central river
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  FruitInteractionSystem,
  JACKFRUIT_FRUIT_ANCHORS,
  MANGO_FRUIT_ANCHORS,
} from '../src/systems/gameplay/fruitInteraction.ts';
import { BANGLADESH_GROUND_VEGETATION } from '../src/systems/world/bangladeshGroundVegetation.ts';
import {
  ARMY_CAMP_POI,
  IslandWorld,
  WATERFALL_POI,
  WATERFALL_STAGES,
  WATERFALL_VIEWPOINT,
  getWaterfallOutflowWaypoints,
  riverCenterX,
} from '../src/systems/world/islandWorld.ts';

test('Phase 4: all Bangladesh vegetation species and new fruit trees populate cleanly', () => {
  const world = new IslandWorld();

  assert.ok(world.props.palms.length >= 40, 'coconut palms preserved');
  assert.ok(world.props.casuarinas.length >= 40, 'Jhau/Casuarina belt present');
  assert.ok(world.props.mangoes.length >= 16, 'Mango trees populate organically');
  assert.ok(world.props.jackfruits.length >= 12, 'Jackfruit trees populate organically');
  assert.ok(world.props.banyans.length >= 8, 'Banyan trees present');
  assert.ok(world.props.bamboo.length >= 10 && world.props.bamboo.length <= 20, 'Curated dense bamboo thickets present');
  assert.ok(world.props.broadleaf.length >= 160, 'Dense broadleaf canopy present');

  // Every ground vegetation entry & spawned grass blade stays realistically below player height (~1.75m).
  for (const spec of BANGLADESH_GROUND_VEGETATION) {
    assert.ok(spec.maxHeight <= 1.38, `species ${spec.scientificName} maxHeight ${spec.maxHeight} <= 1.38`);
  }
  for (const veg of world.props.vegetation) {
    assert.ok(veg.height <= 1.38, `spawned vegetation height ${veg.height} <= 1.38`);
  }
});

test('Phase 4.6: stone throw knocks Mango and Jackfruit loose with gravity/bounce and pickup restores vitals', () => {
  const world = new IslandWorld();
  assert.ok(MANGO_FRUIT_ANCHORS.length >= 6);
  assert.ok(JACKFRUIT_FRUIT_ANCHORS.length >= 4);

  const system = new FruitInteractionSystem(
    world.props.mangoes.slice(0, 3),
    world.props.jackfruits.slice(0, 2),
    (x, z) => world.terrainHeightAt(x, z),
  );

  const targetTree = system.trees[0];
  assert.ok(targetTree, 'at least one mango tree registered');
  const initialAttached = system.fruits.filter((f) => f.treeId === targetTree.id && f.state === 'attached').length;
  assert.ok(initialAttached >= 3);

  // Throw stone from 9m away aimed directly at the canopy center.
  system.throwStoneAt(
    targetTree.x + 9,
    world.terrainHeightAt(targetTree.x + 9, targetTree.z) + 1.4,
    targetTree.z,
    targetTree.x,
    targetTree.canopyCenterY,
    targetTree.z,
  );
  assert.equal(system.stones.length, 1);

  let knockedTotal = 0;
  for (let i = 0; i < 180; i++) {
    knockedTotal += system.update(1 / 30).knockedCount;
  }
  assert.ok(knockedTotal >= 1, `expected stone to knock down >= 1 fruit, got ${knockedTotal}`);

  const grounded = system.fruits.find((f) => f.treeId === targetTree.id && f.state === 'grounded');
  assert.ok(grounded, 'knocked fruit settled on terrain as grounded');
  const groundY = world.terrainHeightAt(grounded.x, grounded.z);
  assert.ok(Math.abs(grounded.y - groundY) < 0.7, 'grounded fruit rests close to terrain surface');

  const pickup = system.collectNearestFruit(grounded.x, grounded.z, 3.0);
  assert.ok(pickup, 'player can collect grounded fruit');
  assert.ok(pickup.hungerGain > 0 && pickup.thirstGain > 0);
  assert.equal(grounded.state, 'collected');
});

test('Phase 5: dense layered forest floor, clear Army Camp buffer & waterfall viewing corridor', () => {
  const world = new IslandWorld();

  assert.ok(world.props.fernClusters.length >= 100, 'dedicated understory ferns populated');
  assert.ok(world.props.hangingVines.length >= 25, 'canopy hanging vines populated');
  assert.ok(world.props.forestLitter.length >= 120, 'forest floor leaf litter populated');
  assert.ok(world.props.fallenBranches.length >= 40, 'fallen forest branches populated');
  assert.ok(world.props.exposedRoots.length >= 40, 'exposed tree roots populated');

  // Army Camp compound stays strictly clear of trees so gate & sightlines stay open.
  const campBlocked = world.props.broadleaf.some(
    (t) => Math.hypot(t.x - ARMY_CAMP_POI.x, t.z - ARMY_CAMP_POI.z) < ARMY_CAMP_POI.plateauRadius,
  );
  assert.equal(campBlocked, false, 'no broadleaf trees inside Army Camp compound');

  // Safe waterfall viewpoint terrace stays completely unobstructed by trees.
  const vpBlocked = world.props.broadleaf.some(
    (t) => Math.hypot(t.x - WATERFALL_VIEWPOINT.x, t.z - WATERFALL_VIEWPOINT.z) < 9.5,
  );
  assert.equal(vpBlocked, false, 'waterfall viewpoint terrace kept open');
});

test('Phase 6: multi-stage Sitakunda waterfall stays at confirmed coords and drains continuously to central river', () => {
  const world = new IslandWorld();
  const wf = world.structures.waterfall;

  assert.equal(wf.poolX, WATERFALL_POI.poolX);
  assert.equal(wf.poolZ, WATERFALL_POI.poolZ);

  const springH = world.terrainHeightAt(WATERFALL_STAGES.spring.x, WATERFALL_STAGES.spring.z);
  const upperLipH = world.terrainHeightAt(WATERFALL_STAGES.upperLip.x, WATERFALL_STAGES.upperLip.z);
  const mainPoolH = world.terrainHeightAt(WATERFALL_POI.poolX, WATERFALL_POI.poolZ);
  assert.ok(springH > upperLipH - 4 && upperLipH > mainPoolH + 10, `expected descending cascade profile, got spring=${springH.toFixed(1)}, upper=${upperLipH.toFixed(1)}, pool=${mainPoolH.toFixed(1)}`);

  // Outflow stream terminates right at the central river channel.
  const outflow = getWaterfallOutflowWaypoints();
  const end = outflow[outflow.length - 1];
  const distToRiver = Math.abs(end.x - riverCenterX(end.z));
  assert.ok(distToRiver < 8, `waterfall outflow joins central river (dist=${distToRiver.toFixed(1)}m)`);
  assert.equal(world.isRiverWater(WATERFALL_POI.poolX, WATERFALL_POI.poolZ), true);
});
