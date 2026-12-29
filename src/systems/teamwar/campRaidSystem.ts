// Package 04: Full camp raid lifecycle manager with loot carrying, retreat, recovery, and cooldowns.
import type { IdFactory } from '../../core/ids.ts';
import type { CampManager } from './campManager.ts';
import { RAID_BALANCE, type RaidDecisionSystem } from './raidDecisionSystem.ts';
import { totalCarried, type SharedResourceSystem } from './sharedResourceSystem.ts';
import type { TeamManager } from './teamManager.ts';
import {
  ALL_RESOURCES,
  type CampId,
  type ParticipantId,
  type RaidState,
  type ResourceStock,
  type ResourceType,
  type TeamId,
} from './types.ts';

export type RaidEventHook = {
  onRaidStarted?: (raid: RaidState) => void;
  onRaidAlertDefenders?: (defenderTeamId: TeamId, campId: CampId, attackerTeamId: TeamId) => void;
  onRaidEnded?: (raid: RaidState) => void;
};

export class CampRaidSystem {
  private raids = new Map<TeamId, RaidState>();
  private ids: IdFactory;
  private teams: TeamManager;
  private camps: CampManager;
  private resources: SharedResourceSystem;
  private decisions: RaidDecisionSystem;
  private hooks?: RaidEventHook;

  constructor(
    ids: IdFactory,
    teams: TeamManager,
    camps: CampManager,
    resources: SharedResourceSystem,
    decisions: RaidDecisionSystem,
    hooks?: RaidEventHook,
  ) {
    this.ids = ids;
    this.teams = teams;
    this.camps = camps;
    this.resources = resources;
    this.decisions = decisions;
    this.hooks = hooks;
  }

  getActiveRaid(teamId: TeamId): RaidState | undefined {
    const raid = this.raids.get(teamId);
    if (!raid || raid.phase === 'completed' || raid.phase === 'aborted') return undefined;
    return raid;
  }

  getAllActiveRaids(): RaidState[] {
    const out: RaidState[] = [];
    for (const raid of this.raids.values()) {
      if (raid.phase !== 'completed' && raid.phase !== 'aborted') out.push(raid);
    }
    return out;
  }

  getRaidTargetingCamp(campId: CampId): RaidState | undefined {
    for (const raid of this.getAllActiveRaids()) {
      if (raid.defenderCampId === campId) return raid;
    }
    return undefined;
  }

  validateRaidStart(attackerTeamId: TeamId, defenderCampId: CampId): { allowed: boolean; reason: string } {
    if (this.getActiveRaid(attackerTeamId)) return { allowed: false, reason: 'Team already raiding' };
    const camp = this.camps.getCamp(defenderCampId);
    if (!camp) return { allowed: false, reason: 'Target camp missing' };
    if (camp.ownerTeamId === attackerTeamId) return { allowed: false, reason: 'Cannot raid own camp' };
    if (camp.protectionSeconds > 0 || camp.raidCooldownSeconds > 0) {
      return { allowed: false, reason: 'Camp protected or on cooldown' };
    }
    const alive = this.teams.getAliveMembers(attackerTeamId);
    if (alive.length === 0) return { allowed: false, reason: 'No alive attackers' };
    return { allowed: true, reason: 'ok' };
  }

  startRaid(
    attackerTeamId: TeamId,
    defenderCampId: CampId,
    targetResources: ResourceType[],
    nowSec: number,
    reason: string,
  ): RaidState | null {
    const check = this.validateRaidStart(attackerTeamId, defenderCampId);
    if (!check.allowed) return null;
    const targetCamp = this.camps.getCamp(defenderCampId)!;
    const raiderIds = this.teams
      .getAliveMembers(attackerTeamId)
      .filter((p) => p.control === 'bot')
      .map((p) => p.id);

    // Allow manual raid planning if team has only humans, still tracking their IDs.
    const assigned = raiderIds.length > 0
      ? raiderIds
      : this.teams.getAliveMembers(attackerTeamId).map((p) => p.id);

    const raid: RaidState = {
      id: this.ids.create('raid'),
      attackerTeamId,
      defenderCampId,
      defenderTeamId: targetCamp.ownerTeamId,
      raiderIds: assigned,
      phase: 'scouting',
      targetResources: targetResources.length > 0 ? [...targetResources] : ['food', 'water'],
      stolen: {},
      startedAtSec: nowSec,
      phaseTimeSec: 0,
      reason,
    };

    this.raids.set(attackerTeamId, raid);
    this.decisions.recordRaidAttempt(attackerTeamId, nowSec);
    this.hooks?.onRaidStarted?.(raid);
    return raid;
  }

  update(dtSeconds: number, nowSec: number): void {
    // Periodically evaluate new raids for bot-led teams not already raiding.
    for (const team of this.teams.getAllTeams()) {
      const hasBots = this.teams.getAliveMembers(team.id).some((p) => p.control === 'bot');
      if (!hasBots) continue;
      if (this.getActiveRaid(team.id)) continue;
      const decision = this.decisions.evaluateRaid(team.id, nowSec, false);
      if (decision.shouldRaid && decision.targetCampId) {
        this.startRaid(team.id, decision.targetCampId, decision.priorityResources, nowSec, decision.reason);
      }
    }

    for (const raid of this.getAllActiveRaids()) {
      this.stepRaid(raid, dtSeconds, nowSec);
    }
  }

  /** Recovers loot dropped by a downed raider back to the defender camp. */
  recoverLoot(defenderCampId: CampId, dropped: Partial<ResourceStock>): number {
    const camp = this.camps.getCamp(defenderCampId);
    if (!camp) return 0;
    let recovered = 0;
    for (const res of ALL_RESOURCES) {
      const qty = dropped[res] ?? 0;
      if (qty > 0) {
        camp.storage[res] += qty;
        recovered += qty;
      }
    }
    return recovered;
  }

  private stepRaid(raid: RaidState, dt: number, nowSec: number): void {
    raid.phaseTimeSec += dt;
    const defenderCamp = this.camps.getCamp(raid.defenderCampId);
    const homeCamp = this.camps.getCampByTeam(raid.attackerTeamId);
    if (!defenderCamp || !homeCamp) {
      this.finishRaid(raid, 'aborted', nowSec);
      return;
    }

    const aliveRaiders = raid.raiderIds
      .map((id) => this.teams.getParticipant(id))
      .filter((p): p is NonNullable<typeof p> => !!p && p.alive);

    const hasLoot = totalCarried(raid.stolen) > 0;
    if (raid.phase !== 'retreating' && raid.phase !== 'returning') {
      if (this.decisions.shouldRetreat(raid.attackerTeamId, raid.raiderIds, hasLoot)) {
        this.setPhase(raid, hasLoot ? 'returning' : 'retreating');
      }
    }

    switch (raid.phase) {
      case 'scouting':
        if (raid.phaseTimeSec >= 6) {
          this.setPhase(raid, 'preparing');
        }
        break;

      case 'preparing':
        if (raid.phaseTimeSec >= 5) {
          this.setPhase(raid, 'approaching');
        }
        break;

      case 'approaching': {
        const nearestDist = this.minDistTo(aliveRaiders.map((p) => p.position), defenderCamp.position);
        if (nearestDist <= 24) {
          defenderCamp.underAttack = true;
          this.hooks?.onRaidAlertDefenders?.(raid.defenderTeamId, defenderCamp.id, raid.attackerTeamId);
          this.setPhase(raid, 'engaging');
        } else if (raid.phaseTimeSec > 90) {
          this.setPhase(raid, 'retreating');
        }
        break;
      }

      case 'engaging': {
        const aliveDefendersNear = this.teams
          .getAliveMembers(raid.defenderTeamId)
          .filter(
            (d) =>
              Math.hypot(d.position.x - defenderCamp.position.x, d.position.z - defenderCamp.position.z) <= 22,
          );
        const nearStorage = this.minDistTo(aliveRaiders.map((p) => p.position), defenderCamp.position) <= 10;
        if (nearStorage && (aliveDefendersNear.length === 0 || raid.phaseTimeSec >= 10)) {
          this.setPhase(raid, 'looting');
        } else if (raid.phaseTimeSec > 35) {
          this.setPhase(raid, 'retreating');
        }
        break;
      }

      case 'looting': {
        let stoleAny = false;
        for (const raider of aliveRaiders) {
          if (Math.hypot(raider.position.x - defenderCamp.position.x, raider.position.z - defenderCamp.position.z) > 12) {
            continue;
          }
          for (const res of raid.targetResources) {
            const taken = this.resources.steal(raider, defenderCamp, res, 6);
            if (taken > 0) {
              raid.stolen[res] = (raid.stolen[res] ?? 0) + taken;
              stoleAny = true;
            }
          }
        }
        if (stoleAny || raid.phaseTimeSec >= 6) {
          this.setPhase(raid, totalCarried(raid.stolen) > 0 ? 'returning' : 'retreating');
        }
        break;
      }

      case 'returning':
      case 'retreating': {
        let arrivedCount = 0;
        for (const raider of aliveRaiders) {
          const distHome = Math.hypot(raider.position.x - homeCamp.position.x, raider.position.z - homeCamp.position.z);
          if (distHome <= homeCamp.storageRadius + 2.5) {
            this.resources.depositAll(raider, homeCamp);
            arrivedCount++;
          }
        }
        if (arrivedCount === aliveRaiders.length || raid.phaseTimeSec > 90) {
          this.finishRaid(raid, totalCarried(raid.stolen) > 0 ? 'completed' : 'aborted', nowSec);
        }
        break;
      }

      default:
        break;
    }
  }

  private setPhase(raid: RaidState, next: RaidState['phase']): void {
    raid.phase = next;
    raid.phaseTimeSec = 0;
  }

  private finishRaid(raid: RaidState, finalPhase: 'completed' | 'aborted', nowSec: number): void {
    raid.phase = finalPhase;
    raid.phaseTimeSec = 0;
    const defenderCamp = this.camps.getCamp(raid.defenderCampId);
    if (defenderCamp) {
      defenderCamp.underAttack = false;
      defenderCamp.lastRaidedAtSec = nowSec;
      defenderCamp.raidCooldownSeconds = RAID_BALANCE.attackerCooldownSec;
      defenderCamp.protectionSeconds = RAID_BALANCE.defenderProtectionSec;
    }
    this.hooks?.onRaidEnded?.(raid);
  }

  private minDistTo(points: readonly { x: number; z: number }[], target: { x: number; z: number }): number {
    let best = Infinity;
    for (const p of points) {
      const d = Math.hypot(p.x - target.x, p.z - target.z);
      if (d < best) best = d;
    }
    return best;
  }

  getActiveRaiderIdsForTeam(teamId: TeamId): ParticipantId[] {
    return this.getActiveRaid(teamId)?.raiderIds ?? [];
  }
}
