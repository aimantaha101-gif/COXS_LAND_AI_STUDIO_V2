import assert from 'node:assert/strict';
import { test } from 'node:test';
import { QUALITY } from '../src/core/config.ts';
import { IslandWorld, SEA_LEVEL } from '../src/systems/world/islandWorld.ts';
import {
  CRAB_SPECIES,
  FISH_SPECIES,
  MarineEcosystemSystem,
  splitMarineAnimalBudget,
} from '../src/systems/world/marineEcosystem.ts';

test('MarineEcosystemSystem generates deterministic submerged habitats and locally plausible species', () => {
  const world = new IslandWorld('coxs-land');
  const a = new MarineEcosystemSystem(world, 'coxs-marine-v1', QUALITY.ultra.maxActiveAnimals);
  const b = new MarineEcosystemSystem(world, 'coxs-marine-v1', QUALITY.ultra.maxActiveAnimals);

  assert.equal(a.seabedProps.length, b.seabedProps.length);
  assert.ok(a.seabedProps.length > 100, 'Expected rich coral, pebble, seagrass, and algae habitat');
  assert.equal(a.fish.length, b.fish.length);
  assert.equal(a.crabs.length, b.crabs.length);

  for (const p of a.seabedProps) {
    const bedY = world.terrainHeightAt(p.x, p.z);
    assert.ok(
      bedY <= SEA_LEVEL - 0.34,
      `Seabed prop ${p.id} (${p.kind}) must sit submerged, got bedY=${bedY.toFixed(2)}`,
    );
  }

  for (const f of a.fish) {
    const spec = FISH_SPECIES[f.species];
    assert.ok(spec.scientificName.length > 3);
    assert.ok(spec.bodyLength > 0 && spec.bodyHeight > 0 && spec.bodyWidth > 0);
  }
  for (const c of a.crabs) {
    const spec = CRAB_SPECIES[c.species];
    assert.ok(spec.scientificName.length > 3);
  }
});

test('Fish remain strictly submerged between seabed and sea surface over 10s of schooling simulation', () => {
  const world = new IslandWorld('coxs-land');
  const eco = new MarineEcosystemSystem(world, 'coxs-marine-v1', QUALITY.ultra.maxActiveAnimals);
  assert.ok(eco.fish.length >= 8);

  const initialTail = eco.fish.map((f) => f.tailPhase);

  for (let tick = 0; tick < 200; tick++) {
    eco.update(0.05);
    for (const f of eco.fish) {
      const spec = FISH_SPECIES[f.species];
      const bedY = world.terrainHeightAt(f.x, f.z);
      assert.ok(Number.isFinite(f.x) && Number.isFinite(f.y) && Number.isFinite(f.z));
      assert.ok(
        f.y >= bedY + spec.floorMargin - 0.02,
        `Fish ${f.id} dipped into seabed: y=${f.y.toFixed(2)}, bedY=${bedY.toFixed(2)}`,
      );
      assert.ok(
        f.y <= SEA_LEVEL - spec.surfaceMargin + 0.02,
        `Fish ${f.id} breached surface: y=${f.y.toFixed(2)}`,
      );
    }
  }

  assert.ok(
    eco.fish.some((f, i) => f.tailPhase > initialTail[i] + 5),
    'Expected active fish tail swim phase to advance smoothly',
  );
});

test('Intertidal crabs stay grounded on terrainHeightAt, wave claws independently, and flee when approached', () => {
  const world = new IslandWorld('coxs-land');
  const eco = new MarineEcosystemSystem(world, 'coxs-marine-v1', QUALITY.ultra.maxActiveAnimals);
  assert.ok(eco.crabs.length >= 4);

  const target = eco.crabs[0];
  const initLeft = target.leftClawWave;
  const initRight = target.rightClawWave;

  // Approach crab directly to trigger flee behavior.
  for (let tick = 0; tick < 20; tick++) {
    eco.update(0.05, { x: target.x + 1.0, z: target.z + 1.0 });
  }
  assert.equal(target.state, 'flee');
  assert.notEqual(target.leftClawWave - initLeft, target.rightClawWave - initRight);

  // Move player far away so crab transitions toward hide / settle.
  for (let tick = 0; tick < 30; tick++) {
    eco.update(0.05, { x: 0, z: 0 });
  }
  for (const c of eco.crabs) {
    const groundY = world.terrainHeightAt(c.x, c.z);
    const spec = CRAB_SPECIES[c.species];
    assert.ok(Math.abs(c.y - groundY) < 0.001, `Crab ${c.id} must stay strictly grounded`);
    assert.ok(c.y >= spec.minElev - 0.05 && c.y <= spec.maxElev + 0.05);
  }
});

test('Marine animal budgets strictly respect existing medium/high/ultra QualityProfile caps', () => {
  const med = splitMarineAnimalBudget(QUALITY.medium.maxActiveAnimals);
  const high = splitMarineAnimalBudget(QUALITY.high.maxActiveAnimals);
  const ultra = splitMarineAnimalBudget(QUALITY.ultra.maxActiveAnimals);

  assert.equal(med.maxActiveFish + med.maxActiveCrabs, QUALITY.medium.maxActiveAnimals);
  assert.equal(high.maxActiveFish + high.maxActiveCrabs, QUALITY.high.maxActiveAnimals);
  assert.equal(ultra.maxActiveFish + ultra.maxActiveCrabs, QUALITY.ultra.maxActiveAnimals);
  assert.ok(med.maxActiveFish >= 2 && med.maxActiveCrabs >= 2);
});
