// Package 04: Camp ownership, placement, structures, durability, repair, upgrades, and raid protection.
import type { WorldQuery } from '../../core/contracts.ts';
import type { IdFactory } from '../../core/ids.ts';
import { createStarterStock } from './sharedResourceSystem.ts';
import type { CampId, CampState, CampStructure, CampStructureType, TeamId } from './types.ts';

export const STRUCTURE_COSTS: Readonly<Record<CampStructureType, { wood: number; stone: number; maxHp: number; defense: number }>> = {
  wall: { wood: 8, stone: 4, maxHp: 120, defense: 0.14 },
  gate: { wood: 10, stone: 2, maxHp: 100, defense: 0.1 },
  watchtower: { wood: 14, stone: 8, maxHp: 150, defense: 0.22 },
  campfire: { wood: 5, stone: 2, maxHp: 60, defense: 0 },
  cookingStation: { wood: 8, stone: 6, maxHp: 80, defense: 0 },
  bed: { wood: 6, stone: 0, maxHp: 60, defense: 0 },
};

export class CampManager {
  private camps = new Map<CampId, CampState>();
  private ids: IdFactory;

  constructor(ids: IdFactory) {
    this.ids = ids;
  }

  createCampForTeam(
    teamId: TeamId,
    name: string,
    index: number,
    totalTeams: number,
    world: WorldQuery,
    islandRadius: number,
    preferredAnchor?: { x: number; z: number },
  ): CampState {
    const campId = `camp-${index + 1}`;
    const pos = preferredAnchor ?? this.pickDryCampSite(index, totalTeams, world, islandRadius);
    const camp: CampState = {
      id: campId,
      ownerTeamId: teamId,
      name: `${name} Camp`,
      position: { x: pos.x, y: world.heightAt(pos.x, pos.z), z: pos.z },
      spawnOffset: { x: 0, y: 0, z: 4.5 },
      storageRadius: 6.5,
      hp: 300,
      maxHp: 300,
      level: 1,
      storage: createStarterStock(),
      storagePermission: 'ownerTeam',
      structures: [
        this.makeStructure('campfire'),
        this.makeStructure('bed'),
        this.makeStructure('wall'),
      ],
      raidCooldownSeconds: 0,
      protectionSeconds: 20, // Short early-match grace window before raids begin.
      underAttack: false,
      lastRaidedAtSec: -999,
    };
    this.camps.set(campId, camp);
    return camp;
  }

  private makeStructure(type: CampStructureType): CampStructure {
    const spec = STRUCTURE_COSTS[type];
    return {
      id: this.ids.create(`struct-${type}`),
      type,
      hp: spec.maxHp,
      maxHp: spec.maxHp,
      level: 1,
      defenseBonus: spec.defense,
    };
  }

  private pickDryCampSite(index: number, totalTeams: number, world: WorldQuery, islandRadius: number): { x: number; z: number } {
    const angle = (index / Math.max(1, totalTeams)) * Math.PI * 2 + Math.PI * 0.5;
    for (let r = islandRadius * 0.58; r >= islandRadius * 0.2; r -= 8) {
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;
      if (!world.isWater(x, z) && world.heightAt(x, z) >= 1.0) {
        return { x, z };
      }
    }
    return { x: Math.cos(angle) * 40, z: Math.sin(angle) * 40 };
  }

  getCamp(campId: CampId): CampState | undefined {
    return this.camps.get(campId);
  }

  getCampByTeam(teamId: TeamId): CampState | undefined {
    for (const camp of this.camps.values()) {
      if (camp.ownerTeamId === teamId) return camp;
    }
    return undefined;
  }

  getAllCamps(): CampState[] {
    return [...this.camps.values()];
  }

  getEnemyCamps(teamId: TeamId): CampState[] {
    return this.getAllCamps().filter((c) => c.ownerTeamId !== teamId);
  }

  /** Total defensive strength score [0..1+] used by raid evaluation and combat damage reduction. */
  getDefenseScore(camp: CampState): number {
    let bonus = 0;
    for (const s of camp.structures) {
      if (s.hp > 0) {
        const integrity = s.hp / s.maxHp;
        bonus += s.defenseBonus * s.level * integrity;
      }
    }
    const campIntegrity = camp.hp / camp.maxHp;
    return Math.max(0, bonus * (0.4 + 0.6 * campIntegrity));
  }

  buildStructure(camp: CampState, type: CampStructureType): CampStructure | null {
    const cost = STRUCTURE_COSTS[type];
    if (camp.storage.wood < cost.wood || camp.storage.stone < cost.stone) return null;
    camp.storage.wood -= cost.wood;
    camp.storage.stone -= cost.stone;
    const structure = this.makeStructure(type);
    camp.structures.push(structure);
    return structure;
  }

  repairCamp(camp: CampState, woodBudget: number): number {
    const wood = Math.floor(Math.min(woodBudget, camp.storage.wood));
    if (wood <= 0) return 0;
    let remaining = wood;
    let repaired = 0;

    if (camp.hp < camp.maxHp) {
      const needed = Math.ceil((camp.maxHp - camp.hp) / 10);
      const spent = Math.min(remaining, needed);
      camp.hp = Math.min(camp.maxHp, camp.hp + spent * 10);
      remaining -= spent;
      repaired += spent * 10;
    }
    for (const s of camp.structures) {
      if (remaining <= 0) break;
      if (s.hp < s.maxHp) {
        const needed = Math.ceil((s.maxHp - s.hp) / 12);
        const spent = Math.min(remaining, needed);
        s.hp = Math.min(s.maxHp, s.hp + spent * 12);
        remaining -= spent;
        repaired += spent * 12;
      }
    }
    camp.storage.wood -= wood - remaining;
    return repaired;
  }

  upgradeCamp(camp: CampState): boolean {
    if (camp.level >= 3) return false;
    const woodCost = 18 * camp.level;
    const stoneCost = 12 * camp.level;
    if (camp.storage.wood < woodCost || camp.storage.stone < stoneCost) return false;
    camp.storage.wood -= woodCost;
    camp.storage.stone -= stoneCost;
    camp.level += 1;
    camp.maxHp += 150;
    camp.hp = Math.min(camp.maxHp, camp.hp + 150);
    return true;
  }

  tickTimers(dtSeconds: number): void {
    for (const camp of this.camps.values()) {
      if (camp.raidCooldownSeconds > 0) camp.raidCooldownSeconds = Math.max(0, camp.raidCooldownSeconds - dtSeconds);
      if (camp.protectionSeconds > 0) camp.protectionSeconds = Math.max(0, camp.protectionSeconds - dtSeconds);
    }
  }

  /** Reassigns camp ownership independently of team IDs. */
  setCampOwner(campId: CampId, newTeamId: TeamId): boolean {
    const camp = this.camps.get(campId);
    if (!camp) return false;
    camp.ownerTeamId = newTeamId;
    return true;
  }

  snapshot(): CampState[] {
    return this.getAllCamps().map((c) => ({
      ...c,
      position: { ...c.position },
      spawnOffset: { ...c.spawnOffset },
      storage: { ...c.storage },
      structures: c.structures.map((s) => ({ ...s })),
    }));
  }

  restore(data: CampState[]): void {
    if (!Array.isArray(data)) throw new Error('Bad camp data');
    this.camps.clear();
    for (const c of data) {
      if (typeof c.id !== 'string' || typeof c.ownerTeamId !== 'string') throw new Error('Bad camp entry');
      this.camps.set(c.id, {
        ...c,
        position: { ...c.position },
        spawnOffset: { ...c.spawnOffset },
        storage: { ...c.storage },
        structures: c.structures.map((s) => ({ ...s })),
      });
    }
  }
}
