// Package 02: Player movement, physics, and lightweight collision.
// Pure TypeScript only: no React, DOM, or Three.js.
import { WORLD } from '../../core/config.ts';
import type { GameSystem, MoveState, PlayerState, SaveSection, Vec3, WorldQuery } from '../../core/contracts.ts';
import type { Game } from '../../core/game.ts';
import type { CollisionBox } from '../world/worldStructures.ts';

export type CollisionCircle = { x: number; z: number; radius: number };

export const PLAYER_CONFIG = {
  radius: 0.4,
  height: 1.8,
  walkSpeed: 4.5,
  runSpeed: 8.0,
  swimSpeed: 3.0,
  accel: 18,
  decel: 16,
  airAccel: 6,
  turnSpeed: 10,
  jumpSpeed: 6.5,
  gravity: 18,
  landDuration: 0.14,
  worldBound: WORLD.islandRadius + 15,
  swimDepthOffset: -0.35,
  maxWalkableSlope: 0.72,
  downhillSnap: 0.55,
} as const;

type MoveIntent = { x: number; z: number; run: boolean };

type PlayerRuntime = {
  grounded: boolean;
  landTimer: number;
  jumpRequested: boolean;
  swimPhase: number;
  intent: MoveIntent;
};

const isVec3 = (v: unknown): v is Vec3 => {
  const p = v as Vec3 | null;
  return !!p && [p.x, p.y, p.z].every(Number.isFinite);
};

function wrapAngle(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function approach(current: number, target: number, maxDelta: number): number {
  if (current < target) return Math.min(current + maxDelta, target);
  if (current > target) return Math.max(current - maxDelta, target);
  return target;
}

/** Smoothly rotates currentYaw toward targetYaw using the shortest arc. */
export function turnToward(currentYaw: number, targetYaw: number, maxStep: number): number {
  const diff = wrapAngle(targetYaw - currentYaw);
  if (Math.abs(diff) <= maxStep) return wrapAngle(targetYaw);
  return wrapAngle(currentYaw + Math.sign(diff) * maxStep);
}

/**
 * 5-point conservative foot contact height sampler (center, front, back, left, right)
 * at PLAYER_CONFIG.radius * 0.72 offset so feet do not sink into uneven terrain slopes.
 */
export function sampleFootContactHeight(
  world: Pick<WorldQuery, 'heightAt'>,
  x: number,
  z: number,
  radius: number = PLAYER_CONFIG.radius,
): number {
  const d = radius * 0.72;
  const center = world.heightAt(x, z);
  const front = world.heightAt(x, z - d);
  const back = world.heightAt(x, z + d);
  const left = world.heightAt(x - d, z);
  const right = world.heightAt(x + d, z);
  return Math.max(center, front, back, left, right);
}

/** Lightweight horizontal circle-vs-circle push-out without a physics engine. */
export function resolveCircleCollisions(
  position: Vec3,
  playerRadius: number,
  obstacles: readonly CollisionCircle[],
): void {
  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    const dx = position.x - obs.x;
    const dz = position.z - obs.z;
    const minDist = playerRadius + obs.radius;
    const distSq = dx * dx + dz * dz;
    if (distSq >= minDist * minDist) continue;
    if (distSq > 1e-8) {
      const dist = Math.sqrt(distSq);
      const push = minDist - dist;
      position.x += (dx / dist) * push;
      position.z += (dz / dist) * push;
    } else {
      position.x += minDist;
    }
  }
}

/**
 * Lightweight horizontal circle-vs-AABB push-out for solid walls, buildings, closed gates,
 * vehicles, and bridge guard rails. Enforces vertical bounds so tall walls cannot be jumped over
 * or clipped underneath.
 */
export function resolveBoxCollisions(
  position: Vec3,
  playerRadius: number,
  playerHeight: number,
  boxes: readonly CollisionBox[],
): void {
  const rSq = playerRadius * playerRadius;
  const pMinY = position.y;
  const pMaxY = position.y + playerHeight;

  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      if (pMaxY <= b.minY || pMinY >= b.maxY) continue;

      const closestX = Math.max(b.minX, Math.min(position.x, b.maxX));
      const closestZ = Math.max(b.minZ, Math.min(position.z, b.maxZ));
      const dx = position.x - closestX;
      const dz = position.z - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq >= rSq) continue;
      if (distSq > 1e-8) {
        const dist = Math.sqrt(distSq);
        const push = playerRadius - dist;
        position.x += (dx / dist) * push;
        position.z += (dz / dist) * push;
      } else {
        // Center is inside box: push out along nearest face.
        const toLeft = position.x - b.minX;
        const toRight = b.maxX - position.x;
        const toFront = position.z - b.minZ;
        const toBack = b.maxZ - position.z;
        const minPen = Math.min(toLeft, toRight, toFront, toBack);
        if (minPen === toLeft) position.x = b.minX - playerRadius;
        else if (minPen === toRight) position.x = b.maxX + playerRadius;
        else if (minPen === toFront) position.z = b.minZ - playerRadius;
        else position.z = b.maxZ + playerRadius;
      }
    }
  }
}

/**
 * Replaces the Package 01 PlayerRoster stand-in.
 * Keeps saveSection id "player.roster" and version 1 for full save compatibility.
 */
export class PlayerSystem implements GameSystem, SaveSection {
  readonly id = 'player.roster';
  readonly version = 1;
  readonly saveSection: SaveSection = this;
  readonly players: PlayerState[] = [];
  private game: Game;
  private world: WorldQuery;
  private obstacles: readonly CollisionCircle[];
  private collisionBoxesProvider: () => readonly CollisionBox[];
  private spawnPoint: Vec3;
  private spawnYaw: number;
  private worldBound: number;
  private waterSurfaceAt: (x: number, z: number) => number;
  private runtime = new Map<string, PlayerRuntime>();

  constructor(
    game: Game,
    world: WorldQuery,
    obstacles: readonly CollisionCircle[] = [],
    spawn?: {
      position: Vec3;
      yaw?: number;
      worldBound?: number;
      waterSurfaceAt?: (x: number, z: number) => number;
      collisionBoxesProvider?: () => readonly CollisionBox[];
    },
  ) {
    this.game = game;
    this.world = world;
    this.obstacles = obstacles;
    this.collisionBoxesProvider = spawn?.collisionBoxesProvider ?? (() => []);
    this.spawnPoint = spawn?.position ?? { x: 0, y: world.heightAt(0, 0), z: 0 };
    this.spawnYaw = spawn?.yaw ?? 0;
    this.worldBound = spawn?.worldBound ?? PLAYER_CONFIG.worldBound;
    this.waterSurfaceAt = spawn?.waterSurfaceAt ?? (() => 0);

    this.game.commands.handle('move', (cmd) => {
      const rt = this.runtime.get(cmd.player);
      if (!rt) return;
      if (!Number.isFinite(cmd.x) || !Number.isFinite(cmd.z)) return;
      let mx = cmd.x;
      let mz = cmd.z;
      const len = Math.hypot(mx, mz);
      if (len > 1) {
        mx /= len;
        mz /= len;
      }
      rt.intent.x = mx;
      rt.intent.z = mz;
      rt.intent.run = Boolean(cmd.run);
    });

    this.game.commands.handle('jump', (cmd) => {
      const rt = this.runtime.get(cmd.player);
      if (!rt) return;
      rt.jumpRequested = true;
    });
  }

  /** Call after game.start(), so a loaded player is not duplicated. */
  ensureLocalPlayer(): PlayerState {
    let player = this.players[0];
    if (!player) {
      player = {
        id: this.game.ids.create('player'),
        position: { x: this.spawnPoint.x, y: this.spawnPoint.y, z: this.spawnPoint.z },
        velocity: { x: 0, y: 0, z: 0 },
        yaw: this.spawnYaw,
        moveState: 'idle',
      };
      this.players.push(player);
      this.runtime.set(player.id, this.createRuntime());
      this.game.events.emit('player:spawned', { player: player.id });
    } else if (!this.runtime.has(player.id)) {
      this.runtime.set(player.id, this.createRuntime());
    }
    return player;
  }

  /** Stops all active movement intents (e.g. on pause or focus loss). */
  clearInputs(): void {
    for (const rt of this.runtime.values()) {
      rt.intent.x = 0;
      rt.intent.z = 0;
      rt.intent.run = false;
      rt.jumpRequested = false;
    }
  }

  setObstacles(obstacles: readonly CollisionCircle[]): void {
    this.obstacles = obstacles;
  }

  update(dtSeconds: number): void {
    if (!(dtSeconds > 0)) return;
    for (let i = 0; i < this.players.length; i++) {
      const player = this.players[i];
      let rt = this.runtime.get(player.id);
      if (!rt) {
        rt = this.createRuntime();
        this.runtime.set(player.id, rt);
      }
      this.stepPlayer(player, rt, dtSeconds);
    }
  }

  private createRuntime(): PlayerRuntime {
    return {
      grounded: true,
      landTimer: 0,
      jumpRequested: false,
      swimPhase: 0,
      intent: { x: 0, z: 0, run: false },
    };
  }

  private stepPlayer(player: PlayerState, rt: PlayerRuntime, dt: number): void {
    const pos = player.position;
    const vel = player.velocity;
    const inWater = this.world.isWater(pos.x, pos.z);
    const inputMag = Math.hypot(rt.intent.x, rt.intent.z);
    const moving = inputMag > 0.01;
    const running = moving && rt.intent.run && !inWater;

    const maxSpeed = inWater
      ? PLAYER_CONFIG.swimSpeed
      : running
        ? PLAYER_CONFIG.runSpeed
        : PLAYER_CONFIG.walkSpeed;

    const targetVx = moving ? rt.intent.x * maxSpeed : 0;
    const targetVz = moving ? rt.intent.z * maxSpeed : 0;

    const rate = inWater
      ? (moving ? PLAYER_CONFIG.accel * 0.48 : PLAYER_CONFIG.decel * 0.32)
      : !rt.grounded
        ? PLAYER_CONFIG.airAccel
        : moving
          ? PLAYER_CONFIG.accel
          : PLAYER_CONFIG.decel;

    const dx = targetVx - vel.x;
    const dz = targetVz - vel.z;
    const deltaLen = Math.hypot(dx, dz);
    const maxDelta = rate * dt;
    if (deltaLen <= maxDelta || deltaLen < 1e-6) {
      vel.x = targetVx;
      vel.z = targetVz;
    } else {
      const s = maxDelta / deltaLen;
      vel.x += dx * s;
      vel.z += dz * s;
    }

    // Rotate smoothly toward movement direction when moving.
    const horizSpeed = Math.hypot(vel.x, vel.z);
    if (moving && horizSpeed > 0.1) {
      // Three.js forward is -Z; rotate (0, 0, -1) by yaw around +Y => (-sin(yaw), 0, -cos(yaw)).
      const targetYaw = Math.atan2(-rt.intent.x, -rt.intent.z);
      player.yaw = turnToward(player.yaw, targetYaw, PLAYER_CONFIG.turnSpeed * dt);
    }

    // Jumping & vertical motion (smooth buoyant bobbing in ocean waves while swimming).
    if (inWater) {
      rt.jumpRequested = false;
      rt.grounded = false;
      rt.landTimer = 0;
      rt.swimPhase += dt * (moving ? 3.8 : 2.1);
      const bob = Math.sin(rt.swimPhase) * (moving ? 0.08 : 0.05);
      const surfaceY = Math.max(this.waterSurfaceAt(pos.x, pos.z), this.world.heightAt(pos.x, pos.z)) + PLAYER_CONFIG.swimDepthOffset + bob;
      vel.y = approach(vel.y, (surfaceY - pos.y) * 5.2, PLAYER_CONFIG.gravity * dt);
    } else {
      if (rt.jumpRequested && rt.grounded) {
        vel.y = PLAYER_CONFIG.jumpSpeed;
        rt.grounded = false;
        rt.landTimer = 0;
      }
      rt.jumpRequested = false;

      if (!rt.grounded) {
        vel.y -= PLAYER_CONFIG.gravity * dt;
      }
    }

    const prevX = pos.x;
    const prevZ = pos.z;
    const prevCenterY = this.world.heightAt(prevX, prevZ);
    const prevGroundY = Math.min(
      sampleFootContactHeight(this.world, prevX, prevZ, PLAYER_CONFIG.radius),
      prevCenterY + PLAYER_CONFIG.radius * 0.72 * PLAYER_CONFIG.maxWalkableSlope + 0.02,
    );

    pos.x += vel.x * dt;
    pos.y += vel.y * dt;
    pos.z += vel.z * dt;

    // Slope-aware mountain climbing guard: prevent penetrating or teleport-climbing overly steep cliffs.
    if (!inWater) {
      const nextCenterY = this.world.heightAt(pos.x, pos.z);
      const nextGroundY = Math.min(
        sampleFootContactHeight(this.world, pos.x, pos.z, PLAYER_CONFIG.radius),
        nextCenterY + PLAYER_CONFIG.radius * 0.72 * PLAYER_CONFIG.maxWalkableSlope + 0.02,
      );
      const stepDist = Math.hypot(pos.x - prevX, pos.z - prevZ);
      if (stepDist > 1e-4 && nextGroundY > prevGroundY) {
        const moveSlope = (nextGroundY - prevGroundY) / stepDist;
        const clearingLedge = pos.y >= nextGroundY - 0.15;
        if (moveSlope > PLAYER_CONFIG.maxWalkableSlope && !clearingLedge) {
          // Sample terrain gradient to slide smoothly along the cliff face instead of clipping into it.
          const eps = 0.6;
          const gx = this.world.heightAt(prevX + eps, prevZ) - this.world.heightAt(prevX - eps, prevZ);
          const gz = this.world.heightAt(prevX, prevZ + eps) - this.world.heightAt(prevX, prevZ - eps);
          const gLen = Math.hypot(gx, gz);
          if (gLen > 1e-5) {
            const nx = gx / gLen;
            const nz = gz / gLen;
            const dxStep = pos.x - prevX;
            const dzStep = pos.z - prevZ;
            const uphillDot = dxStep * nx + dzStep * nz;
            if (uphillDot > 0) {
              pos.x = prevX + (dxStep - nx * uphillDot);
              pos.z = prevZ + (dzStep - nz * uphillDot);
              const vDot = vel.x * nx + vel.z * nz;
              if (vDot > 0) {
                vel.x -= nx * vDot;
                vel.z -= nz * vDot;
              }
            }
          } else {
            pos.x = prevX;
            pos.z = prevZ;
            vel.x = 0;
            vel.z = 0;
          }
        }
      }
    }

    // Lightweight circle obstacles.
    if (this.obstacles.length > 0) {
      resolveCircleCollisions(pos, PLAYER_CONFIG.radius, this.obstacles);
    }

    // Solid AABB wall, building, closed gate, vehicle & bridge rail collisions.
    const boxes = this.collisionBoxesProvider();
    if (boxes.length > 0) {
      resolveBoxCollisions(pos, PLAYER_CONFIG.radius, PLAYER_CONFIG.height, boxes);
    }

    // Keep player inside playable expanded ocean bounds.
    const distFromOrigin = Math.hypot(pos.x, pos.z);
    if (distFromOrigin > this.worldBound) {
      const scale = this.worldBound / distFromOrigin;
      pos.x *= scale;
      pos.z *= scale;
      vel.x *= 0.5;
      vel.z *= 0.5;
    }

    // Robust 5-point foot contact grounding + smooth downhill adherence (prevents penetration & cliff floating).
    const nowInWater = this.world.isWater(pos.x, pos.z);
    if (!nowInWater) {
      const centerGroundY = this.world.heightAt(pos.x, pos.z);
      const footMaxY = sampleFootContactHeight(this.world, pos.x, pos.z, PLAYER_CONFIG.radius);
      // On walkable slopes (<= maxWalkableSlope), exact 5-point max is used; on sheer cliff edges,
      // clamp lift so the player stays grounded without hovering abnormally above the drop.
      const maxLift = PLAYER_CONFIG.radius * 0.72 * PLAYER_CONFIG.maxWalkableSlope + 0.02;
      const groundY = Math.min(footMaxY, centerGroundY + maxLift);
      const gap = pos.y - groundY;
      if (gap <= 0) {
        if (!rt.grounded && vel.y < -1.0) {
          rt.landTimer = PLAYER_CONFIG.landDuration;
        }
        pos.y = groundY;
        vel.y = 0;
        rt.grounded = true;
      } else if (rt.grounded && vel.y <= 0 && gap <= PLAYER_CONFIG.downhillSnap) {
        // Stay glued cleanly while walking or running downhill over walkable slopes.
        pos.y = groundY;
        vel.y = 0;
        rt.grounded = true;
      } else if (gap > 0.08) {
        rt.grounded = false;
      }
    }

    if (rt.landTimer > 0) {
      rt.landTimer = Math.max(0, rt.landTimer - dt);
    }

    const nextState = this.resolveMoveState(nowInWater, rt, vel, horizSpeed);
    if (nextState !== player.moveState) {
      player.moveState = nextState;
      this.game.events.emit('player:moveState', { player: player.id, state: nextState });
    }
  }

  private resolveMoveState(inWater: boolean, rt: PlayerRuntime, vel: Vec3, horizSpeed: number): MoveState {
    if (inWater) return 'swim';
    if (!rt.grounded) return vel.y > 0.15 ? 'jump' : 'fall';
    if (rt.landTimer > 0) return 'land';
    if (horizSpeed > PLAYER_CONFIG.walkSpeed + 0.5) return 'run';
    if (horizSpeed > 0.15) return 'walk';
    return 'idle';
  }

  save(): unknown {
    return this.players.map((p) => ({
      id: p.id,
      position: { x: p.position.x, y: p.position.y, z: p.position.z },
      yaw: p.yaw,
    }));
  }

  load(data: unknown): void {
    if (!Array.isArray(data)) throw new Error('Bad player data');
    const loaded = data.map((p): PlayerState => {
      if (typeof p?.id !== 'string' || !isVec3(p.position) || !Number.isFinite(p.yaw)) {
        throw new Error('Bad player data');
      }
      return {
        id: p.id,
        position: { x: p.position.x, y: p.position.y, z: p.position.z },
        yaw: p.yaw,
        velocity: { x: 0, y: 0, z: 0 },
        moveState: 'idle',
      };
    });
    this.players.splice(0, this.players.length, ...loaded);
    this.runtime.clear();
    for (const p of this.players) {
      this.runtime.set(p.id, this.createRuntime());
    }
  }
}
