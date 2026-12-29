// Pure TypeScript unified combat resolver (Part 2 integration).
// Bridges WeaponCatalog (range falloff & move penalty), cover line-of-sight checks,
// CombatEventFactory (Item 01 v1 contracts), and CombatEventDispatcher.
// Zero React, DOM, or Three.js dependencies.
import type {
  CombatAuthority,
  CombatBodyPart,
  CombatDamageKind,
  CombatEvent,
  CombatHitEvent,
  CombatImpactEvent,
  CombatTargetMotionState,
  CombatVec3,
} from '../../core/combatContracts.ts';
import { computeFalloffDamage, type WeaponDef } from '../gameplay/weaponCatalog.ts';
import type { CombatEventDispatcher } from './combatEventDispatcher.ts';
import {
  createCombatHitEvent,
  createCombatImpactEvent,
  normalizeDirectionVec3,
} from './combatEventFactory.ts';

export type CombatTargetCandidate = {
  id: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  alive: boolean;
  motionState?: CombatTargetMotionState;
  hitHeightOffset?: number;
  eyeHeightOffset?: number;
};

export type ResolveShotInput = {
  matchId: string;
  authority: Exclude<CombatAuthority, 'visual_only'>;
  attackerId: string;
  weapon: WeaponDef;
  shooterOrigin: CombatVec3;
  lookDirection: CombatVec3;
  maxRangeCap?: number;
  aimDotThreshold?: number;
  pointBlankRadius?: number;
  targets: readonly CombatTargetCandidate[];
  hasCoverBetween: (a: CombatVec3, b: CombatVec3) => boolean;
  nextMeta: (kind: 'hit' | 'impact') => { eventId: string; sequence: number; timestampMs: number };
  bodyPart?: CombatBodyPart;
};

export type ResolveShotResult =
  | { kind: 'hit'; event: CombatHitEvent; targetId: string; damage: number; distanceMeters: number }
  | { kind: 'miss'; event: CombatImpactEvent; distanceMeters: number }
  | { kind: 'invalid'; reason: string };

/** Maps a WeaponDef into its canonical CombatDamageKind. */
export function damageKindForWeapon(weapon: WeaponDef): CombatDamageKind {
  if (weapon.magazineSize === 0) return 'melee';
  if (weapon.weaponClass === 'shotgun') return 'pellet';
  return 'bullet';
}

/** Applies weapon movement penalty cleanly without dropping speed to zero. */
export function computeEffectiveMoveSpeed(baseSpeed: number, weapon?: WeaponDef): number {
  if (!Number.isFinite(baseSpeed) || baseSpeed <= 0) return 0;
  if (!weapon) return baseSpeed;
  const penalty = Math.min(0.6, Math.max(0, weapon.movePenalty));
  return baseSpeed * (1 - penalty);
}

/**
 * Resolves a single weapon shot against candidate targets using:
 * - Weapon range limit + real computeFalloffDamage() scaling
 * - Solid cover line-of-sight blocking
 * - Normalized v1 CombatHitEvent or visual-only CombatImpactEvent output
 */
export function resolveWeaponShot(input: ResolveShotInput): ResolveShotResult {
  const dir = normalizeDirectionVec3(input.lookDirection);
  if (!dir) return { kind: 'invalid', reason: 'Invalid look direction' };

  const maxRange = Math.max(
    1,
    input.maxRangeCap !== undefined
      ? Math.min(input.maxRangeCap, input.weapon.rangeMeters)
      : input.weapon.rangeMeters,
  );
  const aimDot = input.aimDotThreshold ?? 0.86;
  const pointBlank = input.pointBlankRadius ?? 3.6;

  let bestTarget: CombatTargetCandidate | null = null;
  let bestDist = Infinity;

  for (let i = 0; i < input.targets.length; i++) {
    const t = input.targets[i];
    if (!t.alive || t.hp <= 0) continue;
    const dx = t.x - input.shooterOrigin.x;
    const dz = t.z - input.shooterOrigin.z;
    const dist = Math.hypot(dx, dz);
    if (dist > maxRange || dist < 0.01) continue;

    const horizLen = Math.hypot(dir.x, dir.z) || 1;
    const dot = (dx / dist) * (dir.x / horizLen) + (dz / dist) * (dir.z / horizLen);
    if ((dot > aimDot || dist < pointBlank) && dist < bestDist) {
      const targetEye: CombatVec3 = {
        x: t.x,
        y: t.y + (t.eyeHeightOffset ?? 1.5),
        z: t.z,
      };
      if (!input.hasCoverBetween(input.shooterOrigin, targetEye)) {
        bestDist = dist;
        bestTarget = t;
      }
    }
  }

  if (bestTarget) {
    const scaledDamage = computeFalloffDamage(input.weapon, bestDist);
    if (scaledDamage > 0) {
      const meta = input.nextMeta('hit');
      const hitRes = createCombatHitEvent({
        ...meta,
        matchId: input.matchId,
        authority: input.authority,
        attackerId: input.attackerId,
        targetId: bestTarget.id,
        weaponId: input.weapon.id,
        damageKind: damageKindForWeapon(input.weapon),
        bodyPart: input.bodyPart ?? 'chest',
        targetYawRad: bestTarget.yaw,
        targetMotionState: bestTarget.motionState ?? 'idle',
        hitPoint: {
          x: bestTarget.x,
          y: bestTarget.y + (bestTarget.hitHeightOffset ?? 1.25),
          z: bestTarget.z,
        },
        hitDirection: {
          x: bestTarget.x - input.shooterOrigin.x,
          y: 0,
          z: bestTarget.z - input.shooterOrigin.z,
        },
        distanceMeters: bestDist,
        damage: scaledDamage,
        healthBefore: bestTarget.hp,
      });
      if (!hitRes.ok) {
        return { kind: 'invalid', reason: hitRes.errors.map((e) => e.message).join('; ') };
      }
      return {
        kind: 'hit',
        event: hitRes.value,
        targetId: bestTarget.id,
        damage: scaledDamage,
        distanceMeters: bestDist,
      };
    }
  }

  const impactDist = Math.min(28, maxRange);
  const meta = input.nextMeta('impact');
  const missRes = createCombatImpactEvent({
    ...meta,
    matchId: input.matchId,
    authority: 'visual_only',
    visualOnly: true,
    attackerId: input.attackerId,
    targetId: null,
    weaponId: input.weapon.id,
    material: 'unknown',
    point: {
      x: input.shooterOrigin.x + dir.x * impactDist,
      y: input.shooterOrigin.y,
      z: input.shooterOrigin.z + dir.z * impactDist,
    },
    incomingDirection: dir,
    surfaceNormal: { x: -dir.x, y: 0, z: -dir.z },
    distanceMeters: impactDist,
  });
  if (!missRes.ok) {
    return { kind: 'invalid', reason: missRes.errors.map((e) => e.message).join('; ') };
  }
  return { kind: 'miss', event: missRes.value, distanceMeters: impactDist };
}

/** Convenience wrapper that resolves a shot and immediately dispatches the resulting v1 event. */
export function resolveAndDispatchShot(
  input: ResolveShotInput,
  dispatcher: CombatEventDispatcher,
): { result: ResolveShotResult; dispatched: CombatEvent | null } {
  const result = resolveWeaponShot(input);
  if (result.kind === 'hit' || result.kind === 'miss') {
    const out = dispatcher.dispatch(result.event);
    return { result, dispatched: out.status === 'dispatched' ? result.event : null };
  }
  return { result, dispatched: null };
}
