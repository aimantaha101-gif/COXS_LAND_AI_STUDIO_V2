// Package 04: Balanced raid decision & risk-assessment engine.
// Prevents random attacks and unfair endless raids on weakened teams.
import type { CampManager } from './campManager.ts';
import type { SharedResourceSystem } from './sharedResourceSystem.ts';
import type { TeamManager } from './teamManager.ts';
import type { CampState, RaidDecision, ResourceType, TeamId } from './types.ts';

export const RAID_BALANCE = {
  minReadiness: 0.48,
  minDecisionScore: 0.34,
  scarcityTrigger: 0.52,
  maxAcceptableRisk: 0.82,
  attackerCooldownSec: 75,
  defenderProtectionSec: 120,
  minDefenderWealth: 18,
  retreatHealthRatio: 0.32,
} as const;

export class RaidDecisionSystem {
  private teams: TeamManager;
  private camps: CampManager;
  private resources: SharedResourceSystem;
  private lastAttackAtSec = new Map<TeamId, number>();

  constructor(teams: TeamManager, camps: CampManager, resources: SharedResourceSystem) {
    this.teams = teams;
    this.camps = camps;
    this.resources = resources;
  }

  recordRaidAttempt(teamId: TeamId, nowSec: number): void {
    this.lastAttackAtSec.set(teamId, nowSec);
  }

  /** Evaluates whether a team should raid an enemy camp based on needs, readiness, risk, and fairness rules. */
  evaluateRaid(teamId: TeamId, nowSec: number, hasActiveRaid: boolean): RaidDecision {
    const empty = (reason: string): RaidDecision => ({
      shouldRaid: false,
      targetCampId: null,
      score: 0,
      readiness: 0,
      risk: 1,
      priorityResources: [],
      reason,
    });

    if (hasActiveRaid) return empty('Already executing a raid');

    const ownCamp = this.camps.getCampByTeam(teamId);
    if (!ownCamp) return empty('No home camp');

    const lastRaid = this.lastAttackAtSec.get(teamId) ?? -999;
    if (nowSec - lastRaid < RAID_BALANCE.attackerCooldownSec) {
      return empty('Attacker raid cooldown active');
    }

    const alive = this.teams.getAliveMembers(teamId);
    if (alive.length === 0) return empty('No alive team members');

    const avgHealth = alive.reduce((sum, p) => sum + p.health / p.maxHealth, 0) / alive.length;
    const weaponFactor = Math.min(1, (ownCamp.storage.weapons + 0.5) / 2.5);
    const ammoFactor = Math.min(1, (ownCamp.storage.ammo + 4) / 20);
    const readiness = Math.max(0, Math.min(1, avgHealth * 0.5 + weaponFactor * 0.3 + ammoFactor * 0.2));

    if (readiness < RAID_BALANCE.minReadiness) {
      return empty('Team readiness too low');
    }

    const scarcity = this.resources.overallScarcity(ownCamp);
    const priorityResources = this.resources.getPriorityNeeds(ownCamp);
    if (scarcity < RAID_BALANCE.scarcityTrigger) {
      return empty('Supplies sufficient; no raid needed');
    }

    const candidates = this.camps.getEnemyCamps(teamId);
    let best: RaidDecision | null = null;

    for (const target of candidates) {
      const candidate = this.scoreTarget(teamId, ownCamp, target, alive.length, readiness, scarcity, priorityResources);
      if (!candidate) continue;
      if (!best || candidate.score > best.score) best = candidate;
    }

    if (!best || best.score < RAID_BALANCE.minDecisionScore) {
      return best ?? empty('No fair or worthwhile target camp');
    }
    return best;
  }

  private scoreTarget(
    attackerTeamId: TeamId,
    ownCamp: CampState,
    target: CampState,
    attackerCount: number,
    readiness: number,
    scarcity: number,
    priorityResources: ResourceType[],
  ): RaidDecision | null {
    // Fairness protections against endless bullying.
    if (target.protectionSeconds > 0 || target.raidCooldownSeconds > 0) return null;
    if (this.resources.totalWealth(target) < RAID_BALANCE.minDefenderWealth) return null;

    const defenders = this.teams.getAliveMembers(target.ownerTeamId);
    const defenseScore = this.camps.getDefenseScore(target);
    const defenderStrength = defenders.length * 0.45 + defenseScore;
    const attackerStrength = attackerCount * 0.5 + readiness * 0.45;
    const risk = Math.max(0, Math.min(1, defenderStrength / Math.max(0.25, attackerStrength + defenderStrength)));

    if (risk > RAID_BALANCE.maxAcceptableRisk) return null;

    // Reward weight favors camps that hold what the attacking team actually lacks.
    let reward = 0;
    const needed: ResourceType[] = priorityResources.length > 0 ? priorityResources : ['food', 'water'];
    for (const res of needed) {
      reward += Math.min(1, target.storage[res] / 15);
    }
    reward = Math.min(1, reward / Math.max(1, needed.length));

    const distance = Math.hypot(target.position.x - ownCamp.position.x, target.position.z - ownCamp.position.z);
    const distPenalty = Math.min(0.4, distance / 600);
    const score = scarcity * 0.45 + reward * 0.45 + readiness * 0.25 - risk * 0.42 - distPenalty;

    void attackerTeamId;
    return {
      shouldRaid: score >= RAID_BALANCE.minDecisionScore,
      targetCampId: target.id,
      score,
      readiness,
      risk,
      priorityResources: needed,
      reason: `scarcity=${scarcity.toFixed(2)}, risk=${risk.toFixed(2)}, dist=${Math.round(distance)}m`,
    };
  }

  shouldRetreat(teamId: TeamId, raiderIds: readonly string[], hasLoot: boolean): boolean {
    let aliveRaiders = 0;
    let avgHealthRatio = 0;
    for (const id of raiderIds) {
      const p = this.teams.getParticipant(id);
      if (p && p.alive) {
        aliveRaiders++;
        avgHealthRatio += p.health / p.maxHealth;
      }
    }
    if (aliveRaiders === 0) return true;
    avgHealthRatio /= aliveRaiders;
    if (avgHealthRatio < RAID_BALANCE.retreatHealthRatio) return true;
    // If carrying stolen loot and teammates are down, retreat immediately to secure it.
    if (hasLoot && aliveRaiders < raiderIds.length) return true;
    void teamId;
    return false;
  }
}
