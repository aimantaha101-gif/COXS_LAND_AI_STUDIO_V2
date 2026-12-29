// Package 04: Orchestrates the local team-based survival war simulation.
// Keeps local bot simulation cleanly separated from future authoritative multiplayer servers.
import type { GameSystem, SaveSection, Vec3, WorldQuery } from '../../core/contracts.ts';
import type { Game } from '../../core/game.ts';
import { BotTeamAI } from './botTeamAI.ts';
import { CampManager } from './campManager.ts';
import { CampRaidSystem } from './campRaidSystem.ts';
import { RaidDecisionSystem } from './raidDecisionSystem.ts';
import { SharedResourceSystem } from './sharedResourceSystem.ts';
import { TeamCombatRules } from './teamCombatRules.ts';
import { TeamManager } from './teamManager.ts';
import type {
  ActionAnimationSink,
  CampId,
  CombatAttackRequest,
  CombatValidationResult,
  MatchConfig,
  MultiplayerAuthority,
  Participant,
  ParticipantId,
  ResourceType,
  TeamId,
} from './types.ts';

export const DEFAULT_LOCAL_MATCH: MatchConfig = {
  maxParticipants: 10,
  maxTeams: 5,
  maxPerTeam: 2,
  friendlyFire: false,
  teams: [
    { id: 'team-1', name: 'Bay Watchers', humanSlots: 1, botFill: true },
    { id: 'team-2', name: 'Coral Raiders', humanSlots: 0, botFill: true },
    { id: 'team-3', name: 'Palm Keepers', humanSlots: 0, botFill: true },
    { id: 'team-4', name: 'Hill Runners', humanSlots: 0, botFill: true },
    { id: 'team-5', name: 'Tide Breakers', humanSlots: 0, botFill: true },
  ],
};

export type TeamWarSummary = {
  teams: number;
  aliveParticipants: number;
  activeRaids: number;
  localTeamFood: number;
  localTeamWater: number;
};

/**
 * Local single-process team-war simulation implementing GameSystem and SaveSection.
 * Online multiplayer requires swapping or wrapping the MultiplayerAuthority boundary
 * with a server-side authoritative backend.
 */
export class TeamSurvivalSystem implements GameSystem, SaveSection, MultiplayerAuthority {
  readonly id = 'teamwar.survival';
  readonly version = 1;
  readonly saveSection: SaveSection = this;
  readonly isRemoteServer = false;

  readonly teams: TeamManager;
  readonly camps: CampManager;
  readonly resources: SharedResourceSystem;
  readonly combat: TeamCombatRules;
  readonly raidDecisions: RaidDecisionSystem;
  readonly raids: CampRaidSystem;
  readonly botAI: BotTeamAI;

  private simTimeSec = 0;
  private aiAccumSec = 0;
  private readonly aiStepSec = 0.2; // 5 Hz AI/raid decisions for low-end Android CPU headroom.
  private localHumanReader: (() => { position: Vec3; yaw: number } | null) | null = null;
  private localHumanId: ParticipantId | null = null;

  constructor(
    game: Game,
    world: WorldQuery,
    islandRadius: number,
    config: MatchConfig = DEFAULT_LOCAL_MATCH,
    options?: {
      localCampAnchor?: { x: number; z: number };
      animSink?: ActionAnimationSink;
    },
  ) {
    this.teams = new TeamManager(game.ids, {
      maxParticipants: config.maxParticipants,
      maxTeams: config.maxTeams,
      maxPerTeam: config.maxPerTeam,
    });
    this.camps = new CampManager(game.ids);
    this.resources = new SharedResourceSystem();
    this.combat = new TeamCombatRules(this.teams, this.camps, {
      friendlyFire: config.friendlyFire ?? false,
      animSink: options?.animSink,
    });
    this.raidDecisions = new RaidDecisionSystem(this.teams, this.camps, this.resources);
    this.raids = new CampRaidSystem(game.ids, this.teams, this.camps, this.resources, this.raidDecisions, {
      onRaidStarted: (raid) => {
        const target = this.camps.getCamp(raid.defenderCampId);
        if (target) {
          this.botAI.postAlert(raid.attackerTeamId, 'raid_plan', target.position, this.simTimeSec, 40, {
            subjectId: raid.id,
          });
        }
      },
      onRaidAlertDefenders: (defenderTeamId, campId, attackerTeamId) => {
        const camp = this.camps.getCamp(campId);
        if (camp) {
          this.botAI.postAlert(defenderTeamId, 'camp_under_attack', camp.position, this.simTimeSec, 35, {
            subjectId: attackerTeamId,
          });
        }
      },
    });
    this.botAI = new BotTeamAI(
      this.teams,
      this.camps,
      this.resources,
      this.raids,
      this.combat,
      world,
      options?.animSink,
    );

    const totalTeams = config.teams.length;
    this.teams.configureMatch(config, (teamId, idx) => {
      const anchor = idx === 0 ? options?.localCampAnchor : undefined;
      const camp = this.camps.createCampForTeam(
        teamId,
        config.teams[idx].name,
        idx,
        totalTeams,
        world,
        islandRadius,
        anchor,
      );
      return camp.id;
    });

    // Place every participant at their team camp's safe spawn point.
    for (const p of this.teams.getAllParticipants()) {
      const camp = this.camps.getCamp(p.campId);
      if (camp) {
        p.position = {
          x: camp.position.x + camp.spawnOffset.x,
          y: world.heightAt(camp.position.x + camp.spawnOffset.x, camp.position.z + camp.spawnOffset.z),
          z: camp.position.z + camp.spawnOffset.z,
        };
      }
      if (p.control === 'human' && !this.localHumanId) {
        this.localHumanId = p.id;
      }
    }
  }

  /** Connects the local human participant's live transform from PlayerSystem without importing it. */
  bindLocalPlayerReader(reader: () => { position: Vec3; yaw: number } | null): void {
    this.localHumanReader = reader;
  }

  getLocalParticipantId(): ParticipantId | null {
    return this.localHumanId;
  }

  // --- MultiplayerAuthority local validation implementation ---
  validateJoin(participant: Pick<Participant, 'id' | 'teamId' | 'control'>): boolean {
    return this.teams.canJoin(participant.teamId);
  }

  validateDamage(request: CombatAttackRequest): CombatValidationResult {
    return this.combat.validateAttack(request);
  }

  validateTransfer(
    actorId: ParticipantId,
    campId: CampId,
    resource: ResourceType,
    amount: number,
    direction: 'deposit' | 'withdraw' | 'steal',
  ): { allowed: boolean; reason: string } {
    return this.resources.validateTransfer(
      this.teams.getParticipant(actorId),
      this.camps.getCamp(campId),
      resource,
      amount,
      direction,
    );
  }

  validateRaidStart(attackerTeamId: TeamId, defenderCampId: CampId): { allowed: boolean; reason: string } {
    return this.raids.validateRaidStart(attackerTeamId, defenderCampId);
  }

  update(dtSeconds: number): void {
    if (!(dtSeconds > 0)) return;
    this.simTimeSec += dtSeconds;

    // Keep local human participant synced with PlayerSystem.
    if (this.localHumanId && this.localHumanReader) {
      const live = this.localHumanReader();
      const human = this.teams.getParticipant(this.localHumanId);
      if (live && human) {
        human.position.x = live.position.x;
        human.position.y = live.position.y;
        human.position.z = live.position.z;
        human.yaw = live.yaw;
      }
    }

    this.camps.tickTimers(dtSeconds);

    // Throttled 5 Hz step for upkeep, raid decisions, and team bot AI.
    this.aiAccumSec += dtSeconds;
    if (this.aiAccumSec < this.aiStepSec) return;
    const step = this.aiAccumSec;
    this.aiAccumSec = 0;

    for (const camp of this.camps.getAllCamps()) {
      const aliveCount = this.teams.getAliveMembers(camp.ownerTeamId).length;
      const shortage = this.resources.consumeUpkeep(camp, aliveCount, step);
      if (shortage) {
        this.botAI.postAlert(camp.ownerTeamId, 'scarcity', camp.position, this.simTimeSec, 15, {
          resource: camp.storage.food <= camp.storage.water ? 'food' : 'water',
        });
      }
    }

    this.raids.update(step, this.simTimeSec);
    this.botAI.update(step, this.simTimeSec);
  }

  getSummary(): TeamWarSummary {
    const localTeam = this.localHumanId ? this.teams.getParticipant(this.localHumanId)?.teamId : 'team-1';
    const localCamp = localTeam ? this.camps.getCampByTeam(localTeam) : undefined;
    return {
      teams: this.teams.getAllTeams().length,
      aliveParticipants: this.teams.getAllParticipants().filter((p) => p.alive).length,
      activeRaids: this.raids.getAllActiveRaids().length,
      localTeamFood: Math.floor(localCamp?.storage.food ?? 0),
      localTeamWater: Math.floor(localCamp?.storage.water ?? 0),
    };
  }

  save(): unknown {
    return {
      simTimeSec: this.simTimeSec,
      roster: this.teams.snapshot(),
      camps: this.camps.snapshot(),
    };
  }

  load(data: unknown): void {
    const obj = data as { simTimeSec?: unknown; roster?: unknown; camps?: unknown } | null;
    if (!obj || typeof obj.simTimeSec !== 'number' || !Number.isFinite(obj.simTimeSec)) {
      throw new Error('Bad teamwar save data');
    }
    if (!obj.roster || !obj.camps) throw new Error('Missing teamwar sections');
    this.teams.restore(obj.roster as ReturnType<TeamManager['snapshot']>);
    this.camps.restore(obj.camps as ReturnType<CampManager['snapshot']>);
    this.simTimeSec = obj.simTimeSec;
    const human = this.teams.getAllParticipants().find((p) => p.control === 'human');
    this.localHumanId = human?.id ?? null;
  }
}
