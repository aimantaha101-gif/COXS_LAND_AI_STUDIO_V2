import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CommandBus } from '../src/core/commands.ts';
import { defaultQuality } from '../src/core/config.ts';
import { EventBus } from '../src/core/events.ts';
import { Game } from '../src/core/game.ts';
import { FixedStepper, STEP } from '../src/core/loop.ts';
import { createRandom, hashSeed } from '../src/core/random.ts';
import { MemoryStore, SaveManager } from '../src/core/save.ts';
import { createStore } from '../src/core/store.ts';
import { AssetStore } from '../src/engine/assetStore.ts';
import { PerfMonitor, shouldDraw } from '../src/engine/perf.ts';
import { flatWorld, PlayerRoster } from '../src/systems/standins.ts';

const errors: string[] = [];
const report = (where: string) => void errors.push(where);
const section = (id: string, version = 1) => {
  const s = { id, version, value: 0, save: () => ({ v: s.value }), load: (d: unknown) => void (s.value = (d as { v: number }).v) };
  return s;
};

test('one failing event handler does not stop the others', () => {
  const bus = new EventBus<{ a: number }>(report);
  let seen = 0;
  bus.on('a', () => {
    throw new Error('x');
  });
  const off = bus.on('a', (n) => void (seen += n));
  bus.emit('a', 2);
  off();
  bus.emit('a', 2);
  assert.equal(seen, 2);
});

test('commands run in order on flush and have one owner', () => {
  const bus = new CommandBus(report);
  const seen: string[] = [];
  bus.handle('jump', (c) => void seen.push(c.player));
  bus.send({ type: 'jump', player: 'a' });
  bus.send({ type: 'jump', player: 'b' });
  assert.deepEqual(seen, []);
  bus.flush();
  bus.flush();
  assert.deepEqual(seen, ['a', 'b']);
  assert.throws(() => bus.handle('jump', () => {}));
});

test('fixed step counts steps and drops a long stall', () => {
  const stepper = new FixedStepper();
  assert.equal(stepper.advance(STEP * 2, () => {}), 2);
  assert.equal(stepper.advance(10, () => {}), 5);
  assert.equal(stepper.advance(STEP / 2, () => {}), 0);
  assert.equal(stepper.advance(-1, () => {}), 0);
});

test('same seed gives the same numbers', () => {
  const a = createRandom(hashSeed('island'));
  const b = createRandom(hashSeed('island'));
  for (let i = 0; i < 5; i++) assert.equal(a(), b());
  assert.notEqual(createRandom(1)(), createRandom(2)());
});

test('save keeps unknown, newer and broken sections', async () => {
  const store = new MemoryStore();
  const original = {
    format: 1,
    savedAt: 0,
    sections: {
      later: { version: 1, data: { keep: true } },
      newer: { version: 9, data: { v: 5 } },
      broken: { version: 1, data: null },
      fine: { version: 1, data: { v: 7 } },
    },
  };
  await store.write('main', JSON.stringify(original));
  const saves = new SaveManager(store, report);
  const fine = section('fine');
  const newer = section('newer');
  saves.register(fine);
  saves.register(newer);
  saves.register(section('broken'));
  await saves.load();
  assert.equal(fine.value, 7);
  assert.equal(newer.value, 0);
  fine.value = 8;
  assert.equal(await saves.save(1), true);
  const written = JSON.parse((await store.read('main'))!).sections;
  assert.deepEqual(written.later, original.sections.later);
  assert.deepEqual(written.newer, original.sections.newer);
  assert.deepEqual(written.broken, original.sections.broken);
  assert.deepEqual(written.fine, { version: 1, data: { v: 8 } });
});

test('an unreadable save file is never overwritten', async () => {
  const store = new MemoryStore();
  await store.write('main', '{half a file');
  const saves = new SaveManager(store, report);
  saves.register(section('a'));
  assert.equal(await saves.load(), false);
  assert.equal(await saves.save(), false);
  assert.equal(await store.read('main'), '{half a file');
});

test('player and IDs survive save and load', async () => {
  const store = new MemoryStore();
  const first = new Game(store, report);
  const roster = new PlayerRoster(first);
  first.add(roster);
  await first.start();
  const player = roster.ensureLocalPlayer();
  player.position.x = 12;
  await first.save();

  const second = new Game(store, report);
  const roster2 = new PlayerRoster(second);
  second.add(roster2);
  assert.equal(await second.start(), true);
  assert.equal(roster2.ensureLocalPlayer().position.x, 12);
  assert.equal(roster2.players.length, 1);
  assert.notEqual(second.ids.create('player'), player.id);
});

test('a failing system is stopped and the others keep running; pause works', async () => {
  const game = new Game(new MemoryStore(), report);
  let bad = 0;
  let good = 0;
  game.add({
    id: 'bad',
    update: () => {
      bad++;
      throw new Error('x');
    },
  });
  game.add({ id: 'good', update: () => void good++ });
  await game.start();
  game.tick(STEP);
  game.tick(STEP);
  game.setPaused(true);
  game.tick(STEP);
  assert.equal(bad, 1);
  assert.equal(good, 2);
});

test('assets are cached, fall back to a placeholder and can retry', async () => {
  let calls = 0;
  const store = new AssetStore(
    [{ id: 'm', type: 'model', url: 'u', license: 'CC0' }],
    { model: { load: async () => { if (++calls === 1) throw new Error('offline'); return 'real'; }, placeholder: () => 'box' } },
    report,
  );
  assert.equal(await store.load('m'), 'box');
  assert.equal(await store.load('m'), 'real');
  assert.equal(await store.load('m'), 'real');
  assert.equal(calls, 2);
  assert.equal(await store.load('nothing'), null);
});

test('performance, quality, store and stand-in world', () => {
  const perf = new PerfMonitor();
  for (let i = 0; i < 60; i++) perf.frame(1 / 30);
  assert.deepEqual(perf.read(), { fps: 30, worstMs: 33 });
  assert.equal(shouldDraw(16.7, 0, 30), false);
  assert.equal(shouldDraw(33.3, 0, 30), true);
  assert.equal(defaultQuality(undefined), 'medium');
  assert.equal(defaultQuality(4), 'medium');
  assert.equal(defaultQuality(8), 'high');
  const store = createStore({ a: 1 });
  let calls = 0;
  store.subscribe(() => calls++);
  store.set({ a: 2 });
  assert.equal(store.get().a, 2);
  assert.equal(calls, 1);
  assert.equal(flatWorld.isWater(0, 0), false);
  assert.equal(flatWorld.isWater(400, 0), true);
});
