// Temporary stand-ins. Package 02 replaces player movement in app.ts (PlayerRoster kept for compatibility), 03 replaces the world, 10 the clock.
import { WORLD } from '../core/config.ts';
import type { ClockAndWeather, GameSystem, PlayerState, SaveSection, Vec3, WorldQuery } from '../core/contracts.ts';
import type { Game } from '../core/game.ts';

export const flatWorld: WorldQuery = {
  heightAt: () => 0,
  isWater: (x, z) => Math.hypot(x, z) > WORLD.islandRadius,
  nearby: () => [],
  hasLineOfSight: () => true,
};

export const noonClock: ClockAndWeather = { timeOfDay: 12, rain: 0, wind: 0 };

const isVec3 = (v: unknown): v is Vec3 => {
  const p = v as Vec3 | null;
  return !!p && [p.x, p.y, p.z].every(Number.isFinite);
};

/** Keeps the player list and its save data. Players are a list for later multiplayer. */
export class PlayerRoster implements GameSystem, SaveSection {
  readonly id = 'player.roster';
  readonly version = 1;
  readonly saveSection: SaveSection = this;
  readonly players: PlayerState[] = [];
  private game: Game;

  constructor(game: Game) {
    this.game = game;
  }

  /** Call after game.start(), so a loaded player is not duplicated. */
  ensureLocalPlayer(): PlayerState {
    let player = this.players[0];
    if (!player) {
      player = {
        id: this.game.ids.create('player'),
        position: { x: 0, y: 0, z: 0 },
        velocity: { x: 0, y: 0, z: 0 },
        yaw: 0,
        moveState: 'idle',
      };
      this.players.push(player);
      this.game.events.emit('player:spawned', { player: player.id });
    }
    return player;
  }

  update(): void {}

  save(): unknown {
    return this.players.map((p) => ({ id: p.id, position: { ...p.position }, yaw: p.yaw }));
  }

  load(data: unknown): void {
    if (!Array.isArray(data)) throw new Error('Bad player data');
    const loaded = data.map((p): PlayerState => {
      if (typeof p?.id !== 'string' || !isVec3(p.position) || !Number.isFinite(p.yaw)) {
        throw new Error('Bad player data');
      }
      return { id: p.id, position: { ...p.position }, yaw: p.yaw, velocity: { x: 0, y: 0, z: 0 }, moveState: 'idle' };
    });
    this.players.splice(0, this.players.length, ...loaded);
  }
}
