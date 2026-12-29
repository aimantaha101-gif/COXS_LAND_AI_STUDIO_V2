// Versioned Combat Event Schema & Contracts for COX'S LAND (Combat System Item 01).
// Pure TypeScript only: no React, no DOM, no Three.js dependencies.
//
// Authority note: the current project does not yet include an authoritative multiplayer
// transport. Use 'local_client' for single-player/local simulation events and keep
// 'server_authoritative' reserved for future networked server integration.

import type { EntityId } from './contracts.ts';

export const COMBAT_EVENT_SCHEMA_VERSION = 1 as const;

export type CombatEventType = 'hit' | 'death' | 'explosion' | 'impact';

export type CombatVec3 = {
  readonly x: number;
  readonly y: number;
  readonly z: number;
};

export type CombatBodyPart =
  | 'head'
  | 'neck'
  | 'torso'
  | 'chest'
  | 'stomach'
  | 'leftArm'
  | 'rightArm'
  | 'leftLeg'
  | 'rightLeg'
  | 'unknown';

export type CombatHitSide = 'front' | 'back' | 'left' | 'right' | 'top' | 'bottom' | 'unknown';

export type CombatRangeBand = 'pointBlank' | 'close' | 'mid' | 'long' | 'extreme';

export type CombatAuthority =
  | 'local_client'
  | 'bot_ai'
  | 'environment'
  | 'server_authoritative'
  | 'visual_only';

export type CombatTargetMotionState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'crouch'
  | 'jump'
  | 'fall'
  | 'swim'
  | 'inVehicle'
  | 'unknown';

export type CombatImpactMaterial =
  | 'flesh'
  | 'armor'
  | 'wood'
  | 'metal'
  | 'stone'
  | 'concrete'
  | 'dirt'
  | 'sand'
  | 'water'
  | 'glass'
  | 'foliage'
  | 'unknown';

export type CombatDamageKind =
  | 'bullet'
  | 'pellet'
  | 'melee'
  | 'explosion'
  | 'fall'
  | 'environment';

export type CombatEventBase = {
  readonly schemaVersion: typeof COMBAT_EVENT_SCHEMA_VERSION;
  readonly eventId: string;
  readonly matchId: string;
  /** Strictly positive monotonic integer within a match/producer stream. */
  readonly sequence: number;
  /** Non-negative finite timestamp in milliseconds (monotonic or epoch ms). */
  readonly timestampMs: number;
  readonly type: CombatEventType;
  readonly authority: CombatAuthority;
  /**
   * When true, the event is strictly presentation-only (VFX/audio/camera shake)
   * and MUST NEVER modify authoritative health, armor, or inventory state.
   */
  readonly visualOnly: boolean;
};

export type CombatHitEvent = CombatEventBase & {
  readonly type: 'hit';
  readonly attackerId: EntityId;
  readonly targetId: EntityId;
  readonly weaponId: string;
  readonly damageKind: CombatDamageKind;
  readonly bodyPart: CombatBodyPart;
  readonly hitSide: CombatHitSide;
  readonly rangeBand: CombatRangeBand;
  readonly targetMotionState: CombatTargetMotionState;
  readonly hitPoint: CombatVec3;
  /** Unit-length direction vector traveling from attacker toward impact point. */
  readonly hitDirection: CombatVec3;
  readonly distanceMeters: number;
  /** Applied damage (must be 0 when visualOnly === true). */
  readonly damage: number;
  readonly healthBefore: number;
  readonly healthAfter: number;
  readonly lethal: boolean;
};

export type CombatDeathEvent = CombatEventBase & {
  readonly type: 'death';
  readonly targetId: EntityId;
  readonly attackerId: EntityId | null;
  readonly weaponId: string | null;
  readonly cause: CombatDamageKind;
  readonly bodyPart: CombatBodyPart;
  readonly hitSide: CombatHitSide;
  readonly deathPosition: CombatVec3;
  readonly impulseDirection: CombatVec3;
  readonly healthBefore: number;
  readonly healthAfter: 0;
  readonly causingHitEventId: string | null;
};

export type CombatExplosionEvent = CombatEventBase & {
  readonly type: 'explosion';
  readonly sourceId: EntityId;
  readonly attackerId: EntityId | null;
  readonly weaponId: string | null;
  readonly center: CombatVec3;
  readonly radiusMeters: number;
  readonly maxDamage: number;
  readonly affectedTargetIds: readonly EntityId[];
};

export type CombatImpactEvent = CombatEventBase & {
  readonly type: 'impact';
  readonly attackerId: EntityId | null;
  readonly targetId: EntityId | null;
  readonly weaponId: string | null;
  readonly material: CombatImpactMaterial;
  readonly point: CombatVec3;
  /** Unit-length incoming projectile direction. */
  readonly incomingDirection: CombatVec3;
  /** Unit-length outward surface normal at the impact point. */
  readonly surfaceNormal: CombatVec3;
  readonly distanceMeters: number;
};

export type CombatEvent =
  | CombatHitEvent
  | CombatDeathEvent
  | CombatExplosionEvent
  | CombatImpactEvent;

export type CombatEventMap = {
  hit: CombatHitEvent;
  death: CombatDeathEvent;
  explosion: CombatExplosionEvent;
  impact: CombatImpactEvent;
};

export type CombatValidationError = {
  readonly field: string;
  readonly message: string;
};

export type CombatValidationResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly errors: readonly CombatValidationError[] };

export type CombatDispatchStatus =
  | 'dispatched'
  | 'rejected_invalid'
  | 'rejected_duplicate'
  | 'rejected_duplicate_death';

export type CombatDispatchResult = {
  readonly status: CombatDispatchStatus;
  readonly eventId: string;
  readonly sequence: number;
  readonly outOfOrder: boolean;
  readonly errors: readonly CombatValidationError[];
  readonly consumerErrors: number;
};
