// Package 04: Authoritative team & participant roster (max 10 participants, 5 teams, 2 per team).
// Tracks teamId and campId independently. Supports bot fill for empty human slots.
import type { IdFactory } from '../../core/ids.ts';
import {
  TEAM_LIMITS,
  type BotRole,
  type CampId,
  type MatchConfig,
  type Participant,
  type ParticipantId,
  type TeamId,
} from './types.ts';

export type TeamInfo = {
  id: TeamId;
  name: string;
  campId: CampId;
  memberIds: ParticipantId[];
};

const DEFAULT_PAIR_ROLES: readonly BotRole[] = ['gatherer', 'defender'];

export class TeamManager {
  readonly maxParticipants: number;
  readonly maxTeams: number;
  readonly maxPerTeam: number;
  private teams = new Map<TeamId, TeamInfo>();
  private participants = new Map<ParticipantId, Participant>();
  private ids: IdFactory;

  constructor(
    ids: IdFactory,
    limits?: { maxParticipants?: number; maxTeams?: number; maxPerTeam?: number },
  ) {
    this.ids = ids;
    this.maxParticipants = Math.min(TEAM_LIMITS.maxParticipants, Math.max(1, limits?.maxParticipants ?? TEAM_LIMITS.maxParticipants));
    this.maxTeams = Math.min(TEAM_LIMITS.maxTeams, Math.max(1, limits?.maxTeams ?? TEAM_LIMITS.maxTeams));
    this.maxPerTeam = Math.min(TEAM_LIMITS.maxPerTeam, Math.max(1, limits?.maxPerTeam ?? TEAM_LIMITS.maxPerTeam));
  }

  /**
   * Configures teams and spawns human/bot participant records.
   * Empty human slots are filled with bots when botFill !== false.
   */
  configureMatch(config: MatchConfig, assignCampId: (teamId: TeamId, index: number) => CampId): void {
    if (config.teams.length > this.maxTeams) {
      throw new Error(`Too many teams: ${config.teams.length} > ${this.maxTeams}`);
    }
    this.teams.clear();
    this.participants.clear();

    let totalSlots = 0;
    for (let i = 0; i < config.teams.length; i++) {
      const spec = config.teams[i];
      const teamId = spec.id ?? `team-${i + 1}`;
      if (this.teams.has(teamId)) throw new Error(`Duplicate team ID: ${teamId}`);
      const campId = assignCampId(teamId, i);
      this.teams.set(teamId, { id: teamId, name: spec.name, campId, memberIds: [] });

      const humans = Math.max(0, Math.min(this.maxPerTeam, spec.humanSlots));
      const fillBots = spec.botFill !== false;
      const targetMembers = fillBots ? this.maxPerTeam : humans;

      for (let slot = 0; slot < targetMembers; slot++) {
        if (totalSlots >= this.maxParticipants) break;
        const isHuman = slot < humans;
        const role: BotRole = DEFAULT_PAIR_ROLES[slot % DEFAULT_PAIR_ROLES.length];
        this.addParticipant({
          displayName: isHuman ? `${spec.name} Player ${slot + 1}` : `${spec.name} Bot ${slot + 1}`,
          control: isHuman ? 'human' : 'bot',
          teamId,
          campId,
          role,
        });
        totalSlots++;
      }
    }
  }

  addParticipant(input: {
    id?: ParticipantId;
    displayName: string;
    control: 'human' | 'bot';
    teamId: TeamId;
    campId?: CampId;
    role?: BotRole;
    networkSlotId?: string;
  }): Participant {
    if (!this.canJoin(input.teamId)) {
      throw new Error(`Cannot join team ${input.teamId}: roster full`);
    }
    const team = this.teams.get(input.teamId)!;
    const id = input.id ?? this.ids.create(input.control === 'human' ? 'player' : 'bot');
    const participant: Participant = {
      id,
      displayName: input.displayName,
      control: input.control,
      teamId: input.teamId,
      campId: input.campId ?? team.campId,
      role: input.role ?? 'gatherer',
      position: { x: 0, y: 0, z: 0 },
      yaw: 0,
      health: 100,
      maxHealth: 100,
      stamina: 100,
      alive: true,
      action: 'idle',
      carrying: {},
      carryCapacity: 30,
      networkSlotId: input.networkSlotId,
      connected: true,
    };
    this.participants.set(id, participant);
    team.memberIds.push(id);
    return participant;
  }

  /** Replaces an existing bot slot with a joining human (or fills a dropped human with a bot). */
  setParticipantControl(participantId: ParticipantId, control: 'human' | 'bot', networkSlotId?: string): boolean {
    const p = this.participants.get(participantId);
    if (!p) return false;
    p.control = control;
    p.networkSlotId = networkSlotId;
    p.connected = true;
    return true;
  }

  canJoin(teamId: TeamId): boolean {
    if (this.participants.size >= this.maxParticipants) return false;
    const team = this.teams.get(teamId);
    if (!team) return false;
    return team.memberIds.length < this.maxPerTeam;
  }

  getTeam(teamId: TeamId): TeamInfo | undefined {
    return this.teams.get(teamId);
  }

  getAllTeams(): TeamInfo[] {
    return [...this.teams.values()];
  }

  getParticipant(id: ParticipantId): Participant | undefined {
    return this.participants.get(id);
  }

  getAllParticipants(): Participant[] {
    return [...this.participants.values()];
  }

  getTeamMembers(teamId: TeamId): Participant[] {
    const team = this.teams.get(teamId);
    if (!team) return [];
    const out: Participant[] = [];
    for (const id of team.memberIds) {
      const p = this.participants.get(id);
      if (p) out.push(p);
    }
    return out;
  }

  getAliveMembers(teamId: TeamId): Participant[] {
    return this.getTeamMembers(teamId).filter((p) => p.alive);
  }

  areAllies(a: ParticipantId, b: ParticipantId): boolean {
    if (a === b) return true;
    const pa = this.participants.get(a);
    const pb = this.participants.get(b);
    return !!pa && !!pb && pa.teamId === pb.teamId;
  }

  areHostile(a: ParticipantId, b: ParticipantId): boolean {
    const pa = this.participants.get(a);
    const pb = this.participants.get(b);
    return !!pa && !!pb && pa.teamId !== pb.teamId;
  }

  /** Reassigns camp ownership independently of participant teamId. */
  assignTeamCamp(teamId: TeamId, campId: CampId): void {
    const team = this.teams.get(teamId);
    if (!team) return;
    team.campId = campId;
    for (const member of this.getTeamMembers(teamId)) {
      member.campId = campId;
    }
  }

  snapshot(): { teams: TeamInfo[]; participants: Participant[] } {
    return {
      teams: this.getAllTeams().map((t) => ({ ...t, memberIds: [...t.memberIds] })),
      participants: this.getAllParticipants().map((p) => ({
        ...p,
        position: { ...p.position },
        carrying: { ...p.carrying },
      })),
    };
  }

  restore(data: { teams: TeamInfo[]; participants: Participant[] }): void {
    if (!Array.isArray(data.teams) || !Array.isArray(data.participants)) {
      throw new Error('Bad team roster data');
    }
    this.teams.clear();
    this.participants.clear();
    for (const t of data.teams) {
      if (typeof t.id !== 'string' || typeof t.campId !== 'string') throw new Error('Bad team entry');
      this.teams.set(t.id, { ...t, memberIds: [...t.memberIds] });
    }
    for (const p of data.participants) {
      if (typeof p.id !== 'string' || typeof p.teamId !== 'string') throw new Error('Bad participant entry');
      this.participants.set(p.id, {
        ...p,
        position: { ...p.position },
        carrying: { ...p.carrying },
      });
    }
  }
}
