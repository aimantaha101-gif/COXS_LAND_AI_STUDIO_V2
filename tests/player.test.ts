import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { MoveState, WorldQuery } from '../src/core/contracts.ts';
import { Game } from '../src/core/game.ts';
import { STEP } from '../src/core/loop.ts';
import { MemoryStore } from '../src/core/save.ts';
import {
  PLAYER_CONFIG,
  PlayerSystem,
  resolveCircleCollisions,
  turnToward,
} from '../src/systems/player/playerSystem.ts';
import { flatWorld } from '../src/systems/standins.ts';
import { normalizeStick, rotateInputByYaw } from '../src/ui/input.ts';

const noopReport = () => {};

test('joystick normalization applies deadzone and clamps magnitude to 1', () => {
  assert.deepEqual(normalizeStick(0, 0, 50), { x: 0, z: 0 });
  assert.deepEqual(normalizeStick(3, 0, 50), { x: 0, z: 0 });
  const full = normalizeStick(100, 0, 50);
  assert.ok(Math.abs(full.x - 1) < 1e-6);
  assert.ok(Math.abs(full.z) < 1e-6);
  const diag = normalizeStick(50, 50, 50);
  assert.ok(Math.abs(Math.hypot(diag.x, diag.z) - 1) < 1e-6);
});

test('camera-relative input rotates screen directions by camera yaw', () => {
  const fwd0 = rotateInputByYaw(0, -1, 0);
  assert.ok(Math.abs(fwd0.x) < 1e-6 && Math.abs(fwd0.z + 1) < 1e-6);

  const right0 = rotateInputByYaw(1, 0, 0);
  assert.ok(Math.abs(right0.x - 1) < 1e-6 && Math.abs(right0.z) < 1e-6);

  const fwd90 = rotateInputByYaw(0, -1, Math.PI / 2);
  assert.ok(Math.abs(fwd90.x + 1) < 1e-6 && Math.abs(fwd90.z) < 1e-6);

  const right90 = rotateInputByYaw(1, 0, Math.PI / 2);
  assert.ok(Math.abs(right90.x) < 1e-6 && Math.abs(right90.z + 1) < 1e-6);
});

test('turnToward chooses shortest angle across the PI boundary', () => {
  const next = turnToward(Math.PI - 0.1, -Math.PI + 0.1, 0.3);
  assert.ok(Math.abs(Math.abs(next) - (Math.PI - 0.1)) < 1e-6);
  const snapped = turnToward(0.1, 0.2, 0.5);
  assert.ok(Math.abs(snapped - 0.2) < 1e-6);
});

test('player walks, runs, decelerates to idle, and emits moveState events', async () => {
  const game = new Game(new MemoryStore(), noopReport);
  const system = new PlayerSystem(game, flatWorld);
  game.add(system);
  const states: MoveState[] = [];
  game.events.on('player:moveState', ({ state }) => void states.push(state));

  await game.start();
  const player = system.ensureLocalPlayer();

  // Walk forward (-Z) for 1 second.
  game.commands.send({ type: 'move', player: player.id, x: 0, z: -1, run: false });
  for (let i = 0; i < 30; i++) game.tick(STEP);
  assert.equal(player.moveState, 'walk');
  assert.ok(player.position.z < -2.5);
  assert.ok(Math.abs(player.velocity.z + PLAYER_CONFIG.walkSpeed) < 0.05);

  // Switch to run.
  game.commands.send({ type: 'move', player: player.id, x: 0, z: -1, run: true });
  for (let i = 0; i < 30; i++) game.tick(STEP);
  assert.equal(player.moveState, 'run');
  assert.ok(Math.abs(player.velocity.z + PLAYER_CONFIG.runSpeed) < 0.05);

  // Release input and decelerate to idle.
  game.commands.send({ type: 'move', player: player.id, x: 0, z: 0, run: false });
  for (let i = 0; i < 30; i++) game.tick(STEP);
  assert.equal(player.moveState, 'idle');
  assert.ok(Math.hypot(player.velocity.x, player.velocity.z) < 0.05);

  assert.ok(states.includes('walk'));
  assert.ok(states.includes('run'));
  assert.ok(states.includes('idle'));
});

test('player jumps, falls, lands on world height, and swims in water', async () => {
  const terrain: WorldQuery = {
    heightAt: () => 2,
    isWater: (x) => x > 10,
    nearby: () => [],
    hasLineOfSight: () => true,
  };
  const game = new Game(new MemoryStore(), noopReport);
  const system = new PlayerSystem(game, terrain);
  game.add(system);
  await game.start();
  const player = system.ensureLocalPlayer();
  assert.equal(player.position.y, 2);

  game.commands.send({ type: 'jump', player: player.id });
  game.tick(STEP);
  assert.equal(player.moveState, 'jump');
  assert.ok(player.position.y > 2);

  // Let gravity bring player back down.
  let sawFall = false;
  let sawLand = false;
  for (let i = 0; i < 45; i++) {
    game.tick(STEP);
    if (player.moveState === 'fall') sawFall = true;
    if (player.moveState === 'land') sawLand = true;
  }
  assert.equal(sawFall, true);
  assert.equal(sawLand, true);
  assert.equal(player.position.y, 2);
  assert.equal(player.moveState, 'idle');

  // Move into water region.
  player.position.x = 15;
  game.tick(STEP);
  assert.equal(player.moveState, 'swim');
});

test('lightweight circle collision pushes player out and bounds clamp distance', async () => {
  const pos = { x: 0.5, y: 0, z: 0 };
  resolveCircleCollisions(pos, PLAYER_CONFIG.radius, [{ x: 0, z: 0, radius: 1.0 }]);
  assert.ok(Math.hypot(pos.x, pos.z) >= PLAYER_CONFIG.radius + 1.0 - 1e-6);

  const game = new Game(new MemoryStore(), noopReport);
  const system = new PlayerSystem(game, flatWorld);
  game.add(system);
  await game.start();
  const player = system.ensureLocalPlayer();
  player.position.x = 500;
  player.position.z = 0;
  game.tick(STEP);
  assert.ok(Math.hypot(player.position.x, player.position.z) <= PLAYER_CONFIG.worldBound + 1e-6);
});

test('player save format stays compatible and rejects invalid data safely', async () => {
  const store = new MemoryStore();
  const first = new Game(store, noopReport);
  const sys1 = new PlayerSystem(first, flatWorld);
  first.add(sys1);
  await first.start();
  const p = sys1.ensureLocalPlayer();
  p.position.x = 7.5;
  p.position.z = -4.25;
  p.yaw = 1.2;
  await first.save();

  const second = new Game(store, noopReport);
  const sys2 = new PlayerSystem(second, flatWorld);
  second.add(sys2);
  assert.equal(await second.start(), true);
  const loaded = sys2.ensureLocalPlayer();
  assert.equal(loaded.position.x, 7.5);
  assert.equal(loaded.position.z, -4.25);
  assert.equal(loaded.yaw, 1.2);

  assert.throws(() => sys2.load('bad'));
  assert.equal(sys2.players[0].position.x, 7.5);
});
