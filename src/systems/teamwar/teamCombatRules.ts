// Package 04: Authoritative team combat rules. Friendly fire is disabled by default.
import type { CampManager } from './campManager.ts';
import type { TeamManager } from './teamManager.ts';
import type {
  ActionAnimationSink,
  CombatAttackRequest,
  CombatValidationResult,
  ResourceStock,
} from './types.ts';

export class TeamCombatRules {
  readonly friendlyFire: boolean;
  private teams: TeamManager;
  private camps: CampManager;
  private animSink?: ActionAnimationSink;

  constructor(
    teams: TeamManager,
    camps: CampManager,
    options?: { friendlyFire?: boolean; animSink?: ActionAnimationSink },
  ) {
    this.teams = teams;
    this.camps = camps;
    this.friendlyFire = options?.friendlyFire ?? false;
    this.animSink = options?.animSink;
  }

  validateAttack(request: CombatAttackRequest): CombatValidationResult {
    const attacker = this.teams.getParticipant(request.attackerId);
    if (!attacker || !attacker.alive) {
      return { allowed: false, reason: 'Attacker unavailable', appliedDamage: 0 };
    }
    if (!(request.baseDamage > 0) || !Number.isFinite(request.baseDamage)) {
      return { allowed: false, reason: 'Invalid damage', appliedDamage: 0 };
    }

    if (request.targetId) {
      const target = this.teams.getParticipant(request.targetId);
      if (!target || !target.alive) {
        return { allowed: false, reason: 'Target unavailable', appliedDamage: 0 };
      }
      if (attacker.id === target.id) {
        return { allowed: false, reason: 'Self-damage blocked', appliedDamage: 0 };
      }
      if (!this.friendlyFire && this.teams.areAllies(attacker.id, target.id)) {
        return { allowed: false, reason: 'Friendly fire disabled', appliedDamage: 0 };
      }
      // Slight defense mitigation if defender is near their own active camp defenses.
      let dmg = request.baseDamage;
      const defenderCamp = this.camps.getCampByTeam(target.teamId);
      if (defenderCamp) {
        const dist = Math.hypot(
          target.position.x - defenderCamp.position.x,
          target.position.z - defenderCamp.position.z,
        );
        if (dist <= 16) {
          const reduction = Math.min(0.45, this.camps.getDefenseScore(defenderCamp));
          dmg *= 1 - reduction;
        }
      }
      return { allowed: true, reason: 'ok', appliedDamage: Math.max(1, Math.round(dmg)) };
    }

    if (request.targetCampId) {
      const camp = this.camps.getCamp(request.targetCampId);
      if (!camp) return { allowed: false, reason: 'Camp not found', appliedDamage: 0 };
      if (!this.friendlyFire && camp.ownerTeamId === attacker.teamId) {
        return { allowed: false, reason: 'Friendly camp damage disabled', appliedDamage: 0 };
      }
      if (camp.protectionSeconds > 0) {
        return { allowed: false, reason: 'Camp protected from raids', appliedDamage: 0 };
      }
      return { allowed: true, reason: 'ok', appliedDamage: Math.max(1, Math.round(request.baseDamage)) };
    }

    return { allowed: false, reason: 'No valid target', appliedDamage: 0 };
  }

  /**
   * Validates and applies damage. If a participant carrying stolen resources is downed,
   * returns their carried bag so defenders can recover it.
   */
  applyAttack(request: CombatAttackRequest): {
    result: CombatValidationResult;
    droppedLoot: Partial<ResourceStock> | null;
    targetDowned: boolean;
  } {
    const result = this.validateAttack(request);
    if (!result.allowed) {
      return { result, droppedLoot: null, targetDowned: false };
    }

    const attacker = this.teams.getParticipant(request.attackerId);
    if (attacker) {
      attacker.action = 'attack';
      this.animSink?.onActionChanged(attacker.id, 'attack', attacker.yaw);
    }

    if (request.targetId) {
      const target = this.teams.getParticipant(request.targetId)!;
      target.health = Math.max(0, target.health - result.appliedDamage);
      if (target.health <= 0) {
        target.alive = false;
        target.action = 'downed';
        this.animSink?.onActionChanged(target.id, 'downed', target.yaw);
        const droppedLoot = Object.keys(target.carrying).length > 0 ? { ...target.carrying } : null;
        target.carrying = {};
        return { result, droppedLoot, targetDowned: true };
      }
      return { result, droppedLoot: null, targetDowned: false };
    }

    if (request.targetCampId) {
      const camp = this.camps.getCamp(request.targetCampId)!;
      camp.underAttack = true;
      if (request.targetStructureId) {
        const structure = camp.structures.find((s) => s.id === request.targetStructureId);
        if (structure) {
          structure.hp = Math.max(0, structure.hp - result.appliedDamage);
          return { result, droppedLoot: null, targetDowned: false };
        }
      }
      camp.hp = Math.max(0, camp.hp - result.appliedDamage);
    }

    return { result, droppedLoot: null, targetDowned: false };
  }
}
