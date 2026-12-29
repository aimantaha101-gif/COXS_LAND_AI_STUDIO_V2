// Combat Event Factory & Strict Validator (Combat System Item 01).
// Pure TypeScript only: zero React, DOM, or Three.js dependencies.
import {
  COMBAT_EVENT_SCHEMA_VERSION,
  type CombatAuthority,
  type CombatBodyPart,
  type CombatDamageKind,
  type CombatDeathEvent,
  type CombatEvent,
  type CombatExplosionEvent,
  type CombatHitEvent,
  type CombatHitSide,
  type CombatImpactEvent,
  type CombatImpactMaterial,
  type CombatRangeBand,
  type CombatTargetMotionState,
  type CombatValidationError,
  type CombatValidationResult,
  type CombatVec3,
} from '../../core/combatContracts.ts';
import type { EntityId } from '../../core/contracts.ts';

const VALID_BODY_PARTS = new Set<CombatBodyPart>([
  'head',
  'neck',
  'torso',
  'chest',
  'stomach',
  'leftArm',
  'rightArm',
  'leftLeg',
  'rightLeg',
  'unknown',
]);

const VALID_HIT_SIDES = new Set<CombatHitSide>([
  'front',
  'back',
  'left',
  'right',
  'top',
  'bottom',
  'unknown',
]);

const VALID_RANGE_BANDS = new Set<CombatRangeBand>([
  'pointBlank',
  'close',
  'mid',
  'long',
  'extreme',
]);

const VALID_AUTHORITIES = new Set<CombatAuthority>([
  'local_client',
  'bot_ai',
  'environment',
  'server_authoritative',
  'visual_only',
]);

const VALID_MOTION_STATES = new Set<CombatTargetMotionState>([
  'idle',
  'walk',
  'run',
  'crouch',
  'jump',
  'fall',
  'swim',
  'inVehicle',
  'unknown',
]);

const VALID_IMPACT_MATERIALS = new Set<CombatImpactMaterial>([
  'flesh',
  'armor',
  'wood',
  'metal',
  'stone',
  'concrete',
  'dirt',
  'sand',
  'water',
  'glass',
  'foliage',
  'unknown',
]);

const VALID_DAMAGE_KINDS = new Set<CombatDamageKind>([
  'bullet',
  'pellet',
  'melee',
  'explosion',
  'fall',
  'environment',
]);

const UNIT_TOLERANCE = 0.02;

function isNonEmptyId(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= 128 && !/\s/.test(value);
}

export function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function isFiniteVec3(value: unknown): value is CombatVec3 {
  if (!value || typeof value !== 'object') return false;
  const v = value as Partial<CombatVec3>;
  return isFiniteNumber(v.x) && isFiniteNumber(v.y) && isFiniteNumber(v.z);
}

export function vec3Length(v: CombatVec3): number {
  return Math.hypot(v.x, v.y, v.z);
}

export function isUnitVec3(value: unknown, tolerance = UNIT_TOLERANCE): value is CombatVec3 {
  if (!isFiniteVec3(value)) return false;
  const len = vec3Length(value);
  return Math.abs(len - 1) <= tolerance;
}

/** Normalizes a finite non-zero direction vector, returning null on invalid or zero-length input. */
export function normalizeDirectionVec3(v: CombatVec3): CombatVec3 | null {
  if (!isFiniteVec3(v)) return null;
  const len = vec3Length(v);
  if (!(len > 1e-6)) return null;
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

/** Classifies which side of a target (facing -Z at yaw=0) was struck by incomingDirection. */
export function classifyHitSide(incomingDirection: CombatVec3, targetYawRad: number): CombatHitSide {
  const dir = normalizeDirectionVec3(incomingDirection);
  if (!dir) return 'unknown';

  // Forward direction in COX'S LAND humanoid coordinates (yaw=0 faces -Z).
  const fwdX = -Math.sin(targetYawRad);
  const fwdZ = -Math.cos(targetYawRad);
  const rightX = Math.cos(targetYawRad);
  const rightZ = -Math.sin(targetYawRad);

  if (Math.abs(dir.y) > 0.85) {
    return dir.y < 0 ? 'top' : 'bottom';
  }

  // Incoming projectile travels toward the target, so dot(incoming, targetForward):
  // < 0 means hitting the target's front chest/face; > 0 means hitting from behind.
  const horizLen = Math.hypot(dir.x, dir.z);
  if (horizLen < 1e-5) return 'unknown';
  const nx = dir.x / horizLen;
  const nz = dir.z / horizLen;
  const dotFwd = nx * fwdX + nz * fwdZ;
  const dotRight = nx * rightX + nz * rightZ;

  if (Math.abs(dotFwd) >= Math.abs(dotRight)) {
    return dotFwd < 0 ? 'front' : 'back';
  }
  return dotRight < 0 ? 'right' : 'left';
}

export function classifyRangeBand(distanceMeters: number): CombatRangeBand {
  if (!isFiniteNumber(distanceMeters) || distanceMeters <= 5) return 'pointBlank';
  if (distanceMeters <= 20) return 'close';
  if (distanceMeters <= 55) return 'mid';
  if (distanceMeters <= 110) return 'long';
  return 'extreme';
}

function validateBaseFields(event: Partial<CombatEvent>, errors: CombatValidationError[]): void {
  if (event.schemaVersion !== COMBAT_EVENT_SCHEMA_VERSION) {
    errors.push({ field: 'schemaVersion', message: `Expected schemaVersion ${COMBAT_EVENT_SCHEMA_VERSION}` });
  }
  if (!isNonEmptyId(event.eventId)) {
    errors.push({ field: 'eventId', message: 'eventId must be a non-empty whitespace-free string' });
  }
  if (!isNonEmptyId(event.matchId)) {
    errors.push({ field: 'matchId', message: 'matchId must be a non-empty whitespace-free string' });
  }
  if (typeof event.sequence !== 'number' || !Number.isSafeInteger(event.sequence) || event.sequence < 1) {
    errors.push({ field: 'sequence', message: 'sequence must be a safe positive integer (>= 1)' });
  }
  if (!isFiniteNumber(event.timestampMs) || event.timestampMs < 0) {
    errors.push({ field: 'timestampMs', message: 'timestampMs must be a finite non-negative number' });
  }
  if (!event.authority || !VALID_AUTHORITIES.has(event.authority)) {
    errors.push({ field: 'authority', message: 'Invalid combat authority value' });
  }
  if (typeof event.visualOnly !== 'boolean') {
    errors.push({ field: 'visualOnly', message: 'visualOnly must be a boolean' });
  }
  if (event.authority === 'visual_only' && event.visualOnly === false) {
    errors.push({ field: 'visualOnly', message: 'visual_only authority requires visualOnly=true' });
  }
}

/** Validates any CombatEvent against the v1 schema and invariants. */
export function validateCombatEvent(input: unknown): CombatValidationResult<CombatEvent> {
  const errors: CombatValidationError[] = [];
  if (!input || typeof input !== 'object') {
    return { ok: false, errors: [{ field: 'event', message: 'Event must be a non-null object' }] };
  }
  const ev = input as Partial<CombatEvent>;
  validateBaseFields(ev, errors);

  if (ev.type === 'hit') {
    const h = ev as Partial<CombatHitEvent>;
    if (!isNonEmptyId(h.attackerId)) errors.push({ field: 'attackerId', message: 'Invalid attackerId' });
    if (!isNonEmptyId(h.targetId)) errors.push({ field: 'targetId', message: 'Invalid targetId' });
    if (!isNonEmptyId(h.weaponId)) errors.push({ field: 'weaponId', message: 'Invalid weaponId' });
    if (!h.damageKind || !VALID_DAMAGE_KINDS.has(h.damageKind)) {
      errors.push({ field: 'damageKind', message: 'Invalid damageKind' });
    }
    if (!h.bodyPart || !VALID_BODY_PARTS.has(h.bodyPart)) {
      errors.push({ field: 'bodyPart', message: 'Invalid bodyPart' });
    }
    if (!h.hitSide || !VALID_HIT_SIDES.has(h.hitSide)) {
      errors.push({ field: 'hitSide', message: 'Invalid hitSide' });
    }
    if (!h.rangeBand || !VALID_RANGE_BANDS.has(h.rangeBand)) {
      errors.push({ field: 'rangeBand', message: 'Invalid rangeBand' });
    }
    if (!h.targetMotionState || !VALID_MOTION_STATES.has(h.targetMotionState)) {
      errors.push({ field: 'targetMotionState', message: 'Invalid targetMotionState' });
    }
    if (!isFiniteVec3(h.hitPoint)) errors.push({ field: 'hitPoint', message: 'hitPoint must be finite' });
    if (!isUnitVec3(h.hitDirection)) {
      errors.push({ field: 'hitDirection', message: 'hitDirection must be a finite unit vector' });
    }
    if (!isFiniteNumber(h.distanceMeters) || h.distanceMeters < 0) {
      errors.push({ field: 'distanceMeters', message: 'distanceMeters must be finite and >= 0' });
    }
    if (!isFiniteNumber(h.damage) || h.damage < 0) {
      errors.push({ field: 'damage', message: 'damage must be finite and >= 0' });
    }
    if (!isFiniteNumber(h.healthBefore) || h.healthBefore < 0) {
      errors.push({ field: 'healthBefore', message: 'healthBefore must be finite and >= 0' });
    }
    if (!isFiniteNumber(h.healthAfter) || h.healthAfter < 0) {
      errors.push({ field: 'healthAfter', message: 'healthAfter must be finite and >= 0' });
    }
    if (isFiniteNumber(h.healthBefore) && isFiniteNumber(h.healthAfter)) {
      if (h.healthAfter > h.healthBefore + 1e-6) {
        errors.push({ field: 'healthAfter', message: 'healthAfter cannot exceed healthBefore on a hit event' });
      }
      if (h.visualOnly === true && (h.damage !== 0 || h.healthAfter !== h.healthBefore)) {
        errors.push({ field: 'visualOnly', message: 'visualOnly hit event cannot alter damage or health' });
      }
      if (typeof h.lethal !== 'boolean') {
        errors.push({ field: 'lethal', message: 'lethal must be a boolean' });
      } else {
        const expectedLethal = h.healthAfter <= 0 && h.visualOnly === false;
        if (h.visualOnly === true && h.lethal) {
          errors.push({ field: 'lethal', message: 'visualOnly hit event cannot be lethal' });
        } else if (h.visualOnly === false && h.lethal !== expectedLethal) {
          errors.push({ field: 'lethal', message: `lethal (${h.lethal}) disagrees with healthAfter (${h.healthAfter})` });
        }
      }
    }
  } else if (ev.type === 'death') {
    const d = ev as Partial<CombatDeathEvent>;
    if (!isNonEmptyId(d.targetId)) errors.push({ field: 'targetId', message: 'Invalid targetId' });
    if (d.attackerId !== null && !isNonEmptyId(d.attackerId)) {
      errors.push({ field: 'attackerId', message: 'attackerId must be null or a valid ID' });
    }
    if (d.weaponId !== null && !isNonEmptyId(d.weaponId)) {
      errors.push({ field: 'weaponId', message: 'weaponId must be null or a valid ID' });
    }
    if (!d.cause || !VALID_DAMAGE_KINDS.has(d.cause)) {
      errors.push({ field: 'cause', message: 'Invalid death cause' });
    }
    if (!d.bodyPart || !VALID_BODY_PARTS.has(d.bodyPart)) {
      errors.push({ field: 'bodyPart', message: 'Invalid bodyPart' });
    }
    if (!d.hitSide || !VALID_HIT_SIDES.has(d.hitSide)) {
      errors.push({ field: 'hitSide', message: 'Invalid hitSide' });
    }
    if (!isFiniteVec3(d.deathPosition)) {
      errors.push({ field: 'deathPosition', message: 'deathPosition must be finite' });
    }
    if (!isUnitVec3(d.impulseDirection)) {
      errors.push({ field: 'impulseDirection', message: 'impulseDirection must be a finite unit vector' });
    }
    if (!isFiniteNumber(d.healthBefore) || d.healthBefore <= 0) {
      errors.push({ field: 'healthBefore', message: 'healthBefore on death must be finite and > 0' });
    }
    if (d.healthAfter !== 0) {
      errors.push({ field: 'healthAfter', message: 'healthAfter on death must be exactly 0' });
    }
    if (d.visualOnly === true) {
      errors.push({ field: 'visualOnly', message: 'death events cannot be visualOnly' });
    }
    if (d.causingHitEventId !== null && !isNonEmptyId(d.causingHitEventId)) {
      errors.push({ field: 'causingHitEventId', message: 'causingHitEventId must be null or a valid ID' });
    }
  } else if (ev.type === 'explosion') {
    const ex = ev as Partial<CombatExplosionEvent>;
    if (!isNonEmptyId(ex.sourceId)) errors.push({ field: 'sourceId', message: 'Invalid sourceId' });
    if (ex.attackerId !== null && !isNonEmptyId(ex.attackerId)) {
      errors.push({ field: 'attackerId', message: 'attackerId must be null or a valid ID' });
    }
    if (ex.weaponId !== null && !isNonEmptyId(ex.weaponId)) {
      errors.push({ field: 'weaponId', message: 'weaponId must be null or a valid ID' });
    }
    if (!isFiniteVec3(ex.center)) errors.push({ field: 'center', message: 'center must be finite' });
    if (!isFiniteNumber(ex.radiusMeters) || ex.radiusMeters <= 0) {
      errors.push({ field: 'radiusMeters', message: 'radiusMeters must be finite and > 0' });
    }
    if (!isFiniteNumber(ex.maxDamage) || ex.maxDamage < 0) {
      errors.push({ field: 'maxDamage', message: 'maxDamage must be finite and >= 0' });
    }
    if (ex.visualOnly === true && ex.maxDamage !== 0) {
      errors.push({ field: 'visualOnly', message: 'visualOnly explosion must have maxDamage=0' });
    }
    if (!Array.isArray(ex.affectedTargetIds) || ex.affectedTargetIds.some((id) => !isNonEmptyId(id))) {
      errors.push({ field: 'affectedTargetIds', message: 'affectedTargetIds must be an array of valid IDs' });
    }
  } else if (ev.type === 'impact') {
    const im = ev as Partial<CombatImpactEvent>;
    if (im.attackerId !== null && !isNonEmptyId(im.attackerId)) {
      errors.push({ field: 'attackerId', message: 'attackerId must be null or a valid ID' });
    }
    if (im.targetId !== null && !isNonEmptyId(im.targetId)) {
      errors.push({ field: 'targetId', message: 'targetId must be null or a valid ID' });
    }
    if (im.weaponId !== null && !isNonEmptyId(im.weaponId)) {
      errors.push({ field: 'weaponId', message: 'weaponId must be null or a valid ID' });
    }
    if (!im.material || !VALID_IMPACT_MATERIALS.has(im.material)) {
      errors.push({ field: 'material', message: 'Invalid impact material' });
    }
    if (!isFiniteVec3(im.point)) errors.push({ field: 'point', message: 'point must be finite' });
    if (!isUnitVec3(im.incomingDirection)) {
      errors.push({ field: 'incomingDirection', message: 'incomingDirection must be a finite unit vector' });
    }
    if (!isUnitVec3(im.surfaceNormal)) {
      errors.push({ field: 'surfaceNormal', message: 'surfaceNormal must be a finite unit vector' });
    }
    if (!isFiniteNumber(im.distanceMeters) || im.distanceMeters < 0) {
      errors.push({ field: 'distanceMeters', message: 'distanceMeters must be finite and >= 0' });
    }
  } else {
    errors.push({ field: 'type', message: `Unsupported combat event type: ${String(ev.type)}` });
  }

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value: ev as CombatEvent };
}

export type CreateCombatHitInput = {
  eventId: string;
  matchId: string;
  sequence: number;
  timestampMs: number;
  authority?: CombatAuthority;
  visualOnly?: boolean;
  attackerId: EntityId;
  targetId: EntityId;
  weaponId: string;
  damageKind: CombatDamageKind;
  bodyPart: CombatBodyPart;
  targetYawRad?: number;
  hitSide?: CombatHitSide;
  targetMotionState?: CombatTargetMotionState;
  hitPoint: CombatVec3;
  hitDirection: CombatVec3;
  distanceMeters: number;
  damage: number;
  healthBefore: number;
  healthAfter?: number;
};

export function createCombatHitEvent(input: CreateCombatHitInput): CombatValidationResult<CombatHitEvent> {
  const unitDir = normalizeDirectionVec3(input.hitDirection);
  if (!unitDir) {
    return {
      ok: false,
      errors: [{ field: 'hitDirection', message: 'hitDirection must be finite and non-zero length' }],
    };
  }
  const visualOnly = input.visualOnly ?? input.authority === 'visual_only';
  const authority: CombatAuthority = input.authority ?? (visualOnly ? 'visual_only' : 'local_client');
  const healthBefore = input.healthBefore;
  const appliedDamage = visualOnly ? 0 : input.damage;
  const healthAfter =
    input.healthAfter !== undefined
      ? input.healthAfter
      : visualOnly
        ? healthBefore
        : Math.max(0, healthBefore - appliedDamage);
  const candidate: CombatHitEvent = {
    schemaVersion: COMBAT_EVENT_SCHEMA_VERSION,
    eventId: input.eventId,
    matchId: input.matchId,
    sequence: input.sequence,
    timestampMs: input.timestampMs,
    type: 'hit',
    authority,
    visualOnly,
    attackerId: input.attackerId,
    targetId: input.targetId,
    weaponId: input.weaponId,
    damageKind: input.damageKind,
    bodyPart: input.bodyPart,
    hitSide: input.hitSide ?? classifyHitSide(unitDir, input.targetYawRad ?? 0),
    rangeBand: classifyRangeBand(input.distanceMeters),
    targetMotionState: input.targetMotionState ?? 'unknown',
    hitPoint: { x: input.hitPoint.x, y: input.hitPoint.y, z: input.hitPoint.z },
    hitDirection: unitDir,
    distanceMeters: input.distanceMeters,
    damage: appliedDamage,
    healthBefore,
    healthAfter,
    lethal: !visualOnly && healthAfter <= 0,
  };
  return validateCombatEvent(candidate) as CombatValidationResult<CombatHitEvent>;
}

export type CreateCombatDeathInput = {
  eventId: string;
  matchId: string;
  sequence: number;
  timestampMs: number;
  authority?: CombatAuthority;
  targetId: EntityId;
  attackerId: EntityId | null;
  weaponId: string | null;
  cause: CombatDamageKind;
  bodyPart: CombatBodyPart;
  hitSide: CombatHitSide;
  deathPosition: CombatVec3;
  impulseDirection: CombatVec3;
  healthBefore: number;
  causingHitEventId?: string | null;
};

export function createCombatDeathEvent(input: CreateCombatDeathInput): CombatValidationResult<CombatDeathEvent> {
  const unitDir = normalizeDirectionVec3(input.impulseDirection);
  if (!unitDir) {
    return {
      ok: false,
      errors: [{ field: 'impulseDirection', message: 'impulseDirection must be finite and non-zero length' }],
    };
  }
  const candidate: CombatDeathEvent = {
    schemaVersion: COMBAT_EVENT_SCHEMA_VERSION,
    eventId: input.eventId,
    matchId: input.matchId,
    sequence: input.sequence,
    timestampMs: input.timestampMs,
    type: 'death',
    authority: input.authority ?? 'local_client',
    visualOnly: false,
    targetId: input.targetId,
    attackerId: input.attackerId,
    weaponId: input.weaponId,
    cause: input.cause,
    bodyPart: input.bodyPart,
    hitSide: input.hitSide,
    deathPosition: { x: input.deathPosition.x, y: input.deathPosition.y, z: input.deathPosition.z },
    impulseDirection: unitDir,
    healthBefore: input.healthBefore,
    healthAfter: 0,
    causingHitEventId: input.causingHitEventId ?? null,
  };
  return validateCombatEvent(candidate) as CombatValidationResult<CombatDeathEvent>;
}

export type CreateCombatExplosionInput = {
  eventId: string;
  matchId: string;
  sequence: number;
  timestampMs: number;
  authority?: CombatAuthority;
  visualOnly?: boolean;
  sourceId: EntityId;
  attackerId?: EntityId | null;
  weaponId?: string | null;
  center: CombatVec3;
  radiusMeters: number;
  maxDamage: number;
  affectedTargetIds?: readonly EntityId[];
};

export function createCombatExplosionEvent(
  input: CreateCombatExplosionInput,
): CombatValidationResult<CombatExplosionEvent> {
  const visualOnly = input.visualOnly ?? input.authority === 'visual_only';
  const candidate: CombatExplosionEvent = {
    schemaVersion: COMBAT_EVENT_SCHEMA_VERSION,
    eventId: input.eventId,
    matchId: input.matchId,
    sequence: input.sequence,
    timestampMs: input.timestampMs,
    type: 'explosion',
    authority: input.authority ?? (visualOnly ? 'visual_only' : 'local_client'),
    visualOnly,
    sourceId: input.sourceId,
    attackerId: input.attackerId ?? null,
    weaponId: input.weaponId ?? null,
    center: { x: input.center.x, y: input.center.y, z: input.center.z },
    radiusMeters: input.radiusMeters,
    maxDamage: visualOnly ? 0 : input.maxDamage,
    affectedTargetIds: [...(input.affectedTargetIds ?? [])],
  };
  return validateCombatEvent(candidate) as CombatValidationResult<CombatExplosionEvent>;
}

export type CreateCombatImpactInput = {
  eventId: string;
  matchId: string;
  sequence: number;
  timestampMs: number;
  authority?: CombatAuthority;
  visualOnly?: boolean;
  attackerId?: EntityId | null;
  targetId?: EntityId | null;
  weaponId?: string | null;
  material: CombatImpactMaterial;
  point: CombatVec3;
  incomingDirection: CombatVec3;
  surfaceNormal: CombatVec3;
  distanceMeters: number;
};

export function createCombatImpactEvent(input: CreateCombatImpactInput): CombatValidationResult<CombatImpactEvent> {
  const dir = normalizeDirectionVec3(input.incomingDirection);
  if (!dir) {
    return {
      ok: false,
      errors: [{ field: 'incomingDirection', message: 'incomingDirection must be finite and non-zero length' }],
    };
  }
  const normal = normalizeDirectionVec3(input.surfaceNormal);
  if (!normal) {
    return {
      ok: false,
      errors: [{ field: 'surfaceNormal', message: 'surfaceNormal must be finite and non-zero length' }],
    };
  }
  const visualOnly = input.visualOnly ?? true;
  const candidate: CombatImpactEvent = {
    schemaVersion: COMBAT_EVENT_SCHEMA_VERSION,
    eventId: input.eventId,
    matchId: input.matchId,
    sequence: input.sequence,
    timestampMs: input.timestampMs,
    type: 'impact',
    authority: input.authority ?? (visualOnly ? 'visual_only' : 'local_client'),
    visualOnly,
    attackerId: input.attackerId ?? null,
    targetId: input.targetId ?? null,
    weaponId: input.weaponId ?? null,
    material: input.material,
    point: { x: input.point.x, y: input.point.y, z: input.point.z },
    incomingDirection: dir,
    surfaceNormal: normal,
    distanceMeters: input.distanceMeters,
  };
  return validateCombatEvent(candidate) as CombatValidationResult<CombatImpactEvent>;
}
