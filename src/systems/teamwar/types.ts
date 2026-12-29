// Package 04: Shared types and authoritative interfaces for team-based survival war.
// Pure TypeScript only: no React, DOM, or Three.js. No final character art/models here.
import type { EntityId, Vec3 } from '../../core/contracts.ts';

export const TEAM_LIMITS = {
  maxParticipants: 10,
  maxTeams: 5,
  maxPerTeam: 2,
} as const;

export type TeamId = string;
export type CampId = string;
export type ParticipantId = EntityId;
export type ParticipantControl = 'human' | 'bot';

export type BotRole =
  | 'gatherer'
  | 'defender'
  | 'scout'
  | 'raider'
  | 'hunter'
  | 'medic';

/** Generic action/animation intents for future character rig integration (no art here). */
export type GenericActionState =
  | 'idle'
  | 'move'
  | 'gather'
  | 'hunt'
  | 'defend'
  | 'attack'
  | 'heal'
  | 'carry'
  | 'repair'
  | 'rest'
  | 'downed';

export type ResourceType =
  | 'food'
  | 'water'
  | 'wood'
  | 'stone'
  | 'medicine'
  | 'weapons'
  | 'ammo';

export const ALL_RESOURCES: readonly ResourceType[] = [
  'food',
  'water',
  'wood',
  'stone',
  'medicine',
  'weapons',
  'ammo',
];

export type ResourceStock = Record<ResourceType, number>;

export type CampStructureType =
  | 'wall'
  | 'gate'
  | 'watchtower'
  | 'campfire'
  | 'cookingStation'
  | 'bed';

export type CampStructure = {
  id: EntityId;
  type: CampStructureType;
  hp: number;
  maxHp: number;
  level: number;
  defenseBonus: number;
};

export type StoragePermission = 'ownerTeam' | 'allies' | 'raidLootable';

export type CampState = {
  id: CampId;
  ownerTeamId: TeamId;
  name: string;
  position: Vec3;
  spawnOffset: Vec3;
  storageRadius: number;
  hp: number;
  maxHp: number;
  level: number;
  storage: ResourceStock;
  storagePermission: StoragePermission;
  structures: CampStructure[];
  raidCooldownSeconds: number;
  protectionSeconds: number;
  underAttack: boolean;
  lastRaidedAtSec: number;
};

export type Participant = {
  id: ParticipantId;
  displayName: string;
  control: ParticipantControl;
  teamId: TeamId;
  campId: CampId;
  role: BotRole;
  position: Vec3;
  yaw: number;
  health: number;
  maxHealth: number;
  stamina: number;
  alive: boolean;
  action: GenericActionState;
  carrying: Partial<ResourceStock>;
  carryCapacity: number;
  /** Optional network session slot identifier for future authoritative servers. */
  networkSlotId?: string;
  connected: boolean;
};

export type TeamConfig = {
  id?: TeamId;
  name: string;
  humanSlots: number;
  botFill?: boolean;
};

export type MatchConfig = {
  maxParticipants?: number;
  maxTeams?: number;
  maxPerTeam?: number;
  friendlyFire?: boolean;
  teams: TeamConfig[];
};

export type RaidPhase =
  | 'idle'
  | 'scouting'
  | 'preparing'
  | 'approaching'
  | 'engaging'
  | 'looting'
  | 'retreating'
  | 'returning'
  | 'completed'
  | 'aborted';

export type RaidState = {
  id: EntityId;
  attackerTeamId: TeamId;
  defenderCampId: CampId;
  defenderTeamId: TeamId;
  raiderIds: ParticipantId[];
  phase: RaidPhase;
  targetResources: ResourceType[];
  stolen: Partial<ResourceStock>;
  startedAtSec: number;
  phaseTimeSec: number;
  reason: string;
};

export type RaidDecision = {
  shouldRaid: boolean;
  targetCampId: CampId | null;
  score: number;
  readiness: number;
  risk: number;
  priorityResources: ResourceType[];
  reason: string;
};

export type TeamAlertType =
  | 'scarcity'
  | 'enemy_spotted'
  | 'camp_under_attack'
  | 'raid_plan'
  | 'raid_retreat'
  | 'loot_dropped'
  | 'medic_needed';

export type TeamAlert = {
  id: number;
  teamId: TeamId;
  type: TeamAlertType;
  position: Vec3;
  subjectId?: EntityId;
  resource?: ResourceType;
  createdAtSec: number;
  expiresAtSec: number;
};

export type BotIntent = {
  moveTarget: Vec3 | null;
  run: boolean;
  action: GenericActionState;
  targetId?: EntityId;
  targetCampId?: CampId;
  resourceType?: ResourceType;
};

export type CombatAttackRequest = {
  attackerId: ParticipantId;
  targetId?: ParticipantId;
  targetCampId?: CampId;
  targetStructureId?: EntityId;
  baseDamage: number;
  weaponType: 'melee' | 'ranged';
};

export type CombatValidationResult = {
  allowed: boolean;
  reason: string;
  appliedDamage: number;
};

/**
 * Authoritative boundary interface for future dedicated/relay multiplayer servers.
 * Local simulation runs an in-process implementation; online servers must validate
 * every mutation server-side rather than trusting client packets.
 */
export interface MultiplayerAuthority {
  readonly isRemoteServer: boolean;
  validateJoin(participant: Pick<Participant, 'id' | 'teamId' | 'control'>): boolean;
  validateDamage(request: CombatAttackRequest): CombatValidationResult;
  validateTransfer(
    actorId: ParticipantId,
    campId: CampId,
    resource: ResourceType,
    amount: number,
    direction: 'deposit' | 'withdraw' | 'steal',
  ): { allowed: boolean; reason: string };
  validateRaidStart(attackerTeamId: TeamId, defenderCampId: CampId): { allowed: boolean; reason: string };
}

/** Optional future animation bridge receiving generic intents without coupling to Three.js. */
export interface ActionAnimationSink {
  onActionChanged(participantId: ParticipantId, action: GenericActionState, yaw: number): void;
}
