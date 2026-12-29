// Shared contracts for all 12 packages. A change here needs the owner's approval.
// Plain TypeScript only: no React, no Three.js, no DOM objects.

export type EntityId = string;
export type Vec3 = { x: number; y: number; z: number };

export type MoveState = 'idle' | 'walk' | 'run' | 'jump' | 'fall' | 'land' | 'swim' | 'climb';
export type PlayerState = {
  id: EntityId;
  position: Vec3;
  velocity: Vec3;
  yaw: number;
  moveState: MoveState;
};

/** Implemented by every package that has logic. */
export interface GameSystem {
  readonly id: string;
  update(dtSeconds: number): void;
  readonly saveSection?: SaveSection;
  dispose?(): void;
}

/** One system's part of the save file. save() must return JSON-safe data. */
export interface SaveSection {
  readonly id: string;
  readonly version: number;
  save(): unknown;
  /** Throw if the data cannot be read. Migrate older versions here. */
  load(data: unknown, version: number): void;
}

/** Player requests. Systems never read input devices directly. */
export type Command =
  | { type: 'move'; player: EntityId; x: number; z: number; run: boolean }
  | { type: 'jump'; player: EntityId }
  | { type: 'interact'; player: EntityId; target: EntityId }
  | { type: 'attack'; player: EntityId }
  | { type: 'craft'; player: EntityId; recipeId: string }
  | { type: 'place'; player: EntityId; itemId: string; position: Vec3; yaw: number };

export type DamageSource = 'animal' | 'weapon' | 'fall' | 'starvation' | 'dehydration' | 'drowning' | 'weather';
export type DamageEvent = { target: EntityId; amount: number; source: DamageSource; attacker?: EntityId };

/** Implemented by 06 (players), 08 (animals), 09 (buildings). */
export interface Damageable {
  applyDamage(event: DamageEvent): void;
}

// Events that cross package borders.
export type GameEvents = {
  'player:spawned': { player: EntityId };
  'player:moveState': { player: EntityId; state: MoveState };
  damage: DamageEvent;
  'entity:died': { entity: EntityId };
  'inventory:changed': { player: EntityId };
  'item:collected': { player: EntityId; itemId: string; count: number };
  'game:saved': { at: number };
};

/** Owner: 03. Package 01 ships a flat stand-in. */
export interface WorldQuery {
  heightAt(x: number, z: number): number;
  isWater(x: number, z: number): boolean;
  nearby(position: Vec3, radius: number): EntityId[];
  hasLineOfSight(from: Vec3, to: Vec3): boolean;
}

/** Owner: 03. */
export type ChunkCoord = { cx: number; cz: number };
export interface ChunkListener {
  onChunkLoaded(chunk: ChunkCoord): void;
  onChunkUnloaded(chunk: ChunkCoord): void;
}
export interface ChunkProvider {
  subscribe(listener: ChunkListener): () => void;
}

/** Owner: 05. */
export type ItemDef = { id: string; name: string; maxStack: number; tags: string[] };
export type ItemStack = { itemId: string; count: number };
export interface Inventory {
  /** Returns how many items did NOT fit. */
  add(player: EntityId, stack: ItemStack): number;
  /** All or nothing. */
  remove(player: EntityId, stack: ItemStack): boolean;
  count(player: EntityId, itemId: string): number;
  equip(player: EntityId, itemId: string | null): boolean;
}

/** Owner: 05. */
export interface Interactable {
  readonly id: EntityId;
  readonly position: Vec3;
  prompt(player: EntityId): string | null;
  interact(player: EntityId): void;
}

/** Owner: 06. Values run from 0 to 100. */
export type VitalValues = { health: number; hunger: number; thirst: number; stamina: number };
export interface Vitals {
  read(player: EntityId): Readonly<VitalValues>;
  consume(player: EntityId, itemId: string): boolean;
}

/** Owner: 07, extended by 09. */
export interface Placeable {
  readonly itemId: string;
  readonly footprintRadius: number;
  canPlace(position: Vec3): boolean;
  place(position: Vec3, yaw: number): EntityId;
}

/** Owner: 10. Package 01 ships a fixed-noon stand-in. */
export interface ClockAndWeather {
  /** 0 to 24. */
  readonly timeOfDay: number;
  /** 0 to 1. */
  readonly rain: number;
  /** 0 to 1. */
  readonly wind: number;
}

export type SoundBus = 'music' | 'sfx' | 'ambience';
export interface AudioApi {
  play(soundId: string, bus: SoundBus, loop?: boolean): void;
  setVolume(bus: SoundBus, volume: number): void;
}
