// Package 04: Finite shared team resource storage, scarcity scoring, and validated transfers.
import {
  ALL_RESOURCES,
  type CampId,
  type CampState,
  type Participant,
  type ResourceStock,
  type ResourceType,
} from './types.ts';

export const RESOURCE_TARGETS: Readonly<ResourceStock> = {
  food: 30,
  water: 30,
  wood: 40,
  stone: 25,
  medicine: 10,
  weapons: 4,
  ammo: 40,
};

export function createEmptyStock(): ResourceStock {
  return {
    food: 0,
    water: 0,
    wood: 0,
    stone: 0,
    medicine: 0,
    weapons: 0,
    ammo: 0,
  };
}

export function createStarterStock(): ResourceStock {
  return {
    food: 18,
    water: 18,
    wood: 20,
    stone: 10,
    medicine: 4,
    weapons: 2,
    ammo: 18,
  };
}

export function totalCarried(bag: Partial<ResourceStock>): number {
  let sum = 0;
  for (const key of ALL_RESOURCES) sum += bag[key] ?? 0;
  return sum;
}

export type TransferValidation = {
  allowed: boolean;
  reason: string;
};

/**
 * Finite resource economy shared per team camp.
 * Every deposit, withdrawal, and raid theft is validated to prevent negative or duplicated stock.
 */
export class SharedResourceSystem {
  validateTransfer(
    actor: Participant | undefined,
    camp: CampState | undefined,
    resource: ResourceType,
    amount: number,
    direction: 'deposit' | 'withdraw' | 'steal',
  ): TransferValidation {
    if (!actor || !actor.alive) return { allowed: false, reason: 'Actor unavailable' };
    if (!camp) return { allowed: false, reason: 'Camp not found' };
    if (!(amount > 0) || !Number.isFinite(amount)) return { allowed: false, reason: 'Invalid amount' };

    const isOwner = actor.teamId === camp.ownerTeamId;
    if (direction === 'deposit') {
      if (!isOwner) return { allowed: false, reason: 'Cannot deposit into enemy camp' };
      if ((actor.carrying[resource] ?? 0) < amount) return { allowed: false, reason: 'Insufficient carried resource' };
      return { allowed: true, reason: 'ok' };
    }

    if (direction === 'withdraw') {
      if (!isOwner && camp.storagePermission === 'ownerTeam') {
        return { allowed: false, reason: 'Access denied' };
      }
      if (camp.storage[resource] < amount) return { allowed: false, reason: 'Insufficient camp stock' };
      const freeSpace = actor.carryCapacity - totalCarried(actor.carrying);
      if (freeSpace < amount) return { allowed: false, reason: 'Carry capacity exceeded' };
      return { allowed: true, reason: 'ok' };
    }

    // steal (raid theft)
    if (isOwner) return { allowed: false, reason: 'Cannot steal from own camp' };
    if (camp.protectionSeconds > 0) return { allowed: false, reason: 'Camp under raid protection' };
    if (camp.storage[resource] <= 0) return { allowed: false, reason: 'Resource depleted' };
    const freeSpace = actor.carryCapacity - totalCarried(actor.carrying);
    if (freeSpace <= 0) return { allowed: false, reason: 'Carry capacity full' };
    return { allowed: true, reason: 'ok' };
  }

  deposit(actor: Participant, camp: CampState, resource: ResourceType, amount: number): number {
    const qty = Math.floor(Math.min(amount, actor.carrying[resource] ?? 0));
    if (qty <= 0) return 0;
    const check = this.validateTransfer(actor, camp, resource, qty, 'deposit');
    if (!check.allowed) return 0;
    actor.carrying[resource] = (actor.carrying[resource] ?? 0) - qty;
    if (actor.carrying[resource] === 0) delete actor.carrying[resource];
    camp.storage[resource] += qty;
    return qty;
  }

  depositAll(actor: Participant, camp: CampState): number {
    let total = 0;
    for (const res of ALL_RESOURCES) {
      const qty = actor.carrying[res] ?? 0;
      if (qty > 0) total += this.deposit(actor, camp, res, qty);
    }
    return total;
  }

  withdraw(actor: Participant, camp: CampState, resource: ResourceType, amount: number): number {
    const freeSpace = Math.max(0, actor.carryCapacity - totalCarried(actor.carrying));
    const qty = Math.floor(Math.min(amount, camp.storage[resource], freeSpace));
    if (qty <= 0) return 0;
    const check = this.validateTransfer(actor, camp, resource, qty, 'withdraw');
    if (!check.allowed) return 0;
    camp.storage[resource] -= qty;
    actor.carrying[resource] = (actor.carrying[resource] ?? 0) + qty;
    return qty;
  }

  steal(actor: Participant, camp: CampState, resource: ResourceType, maxAmount: number): number {
    const freeSpace = Math.max(0, actor.carryCapacity - totalCarried(actor.carrying));
    // Never leave camp completely zeroed if stock > 1? Allow taking up to 60% per single steal burst to keep gameplay fair.
    const available = Math.min(camp.storage[resource], Math.max(1, Math.floor(camp.storage[resource] * 0.6)));
    const qty = Math.floor(Math.min(maxAmount, available, freeSpace));
    if (qty <= 0) return 0;
    const check = this.validateTransfer(actor, camp, resource, qty, 'steal');
    if (!check.allowed) return 0;
    camp.storage[resource] -= qty;
    actor.carrying[resource] = (actor.carrying[resource] ?? 0) + qty;
    return qty;
  }

  /** Consumes finite food & water upkeep for alive team members. Returns true if team ran short. */
  consumeUpkeep(camp: CampState, aliveMembers: number, dtSeconds: number): boolean {
    if (aliveMembers <= 0 || dtSeconds <= 0) return false;
    // Balanced gentle survival drain (~1 food & water per member per 45 seconds).
    const drain = (aliveMembers * dtSeconds) / 45;
    let shortage = false;
    if (camp.storage.food >= drain) {
      camp.storage.food -= drain;
    } else {
      camp.storage.food = 0;
      shortage = true;
    }
    if (camp.storage.water >= drain) {
      camp.storage.water -= drain;
    } else {
      camp.storage.water = 0;
      shortage = true;
    }
    return shortage;
  }

  /** Returns normalized scarcity [0 = abundant, 1 = empty] for a single resource. */
  scarcityOf(camp: CampState, resource: ResourceType): number {
    const target = RESOURCE_TARGETS[resource];
    if (target <= 0) return 0;
    return Math.max(0, Math.min(1, 1 - camp.storage[resource] / target));
  }

  /** Weighted scarcity score emphasizing food/water/medicine/ammo for raid and gather priorities. */
  overallScarcity(camp: CampState): number {
    const weighted =
      this.scarcityOf(camp, 'food') * 0.3 +
      this.scarcityOf(camp, 'water') * 0.3 +
      this.scarcityOf(camp, 'medicine') * 0.12 +
      this.scarcityOf(camp, 'wood') * 0.1 +
      this.scarcityOf(camp, 'stone') * 0.08 +
      this.scarcityOf(camp, 'weapons') * 0.05 +
      this.scarcityOf(camp, 'ammo') * 0.05;
    return Math.max(0, Math.min(1, weighted));
  }

  /** Lists resources below 50% target, sorted most scarce first. */
  getPriorityNeeds(camp: CampState): ResourceType[] {
    return ALL_RESOURCES
      .filter((r) => this.scarcityOf(camp, r) >= 0.45)
      .sort((a, b) => this.scarcityOf(camp, b) - this.scarcityOf(camp, a));
  }

  /** Simple numeric wealth rating used to avoid repeatedly bullying weakened teams. */
  totalWealth(camp: CampState): number {
    let sum = 0;
    for (const r of ALL_RESOURCES) sum += camp.storage[r];
    return sum;
  }

  getCampStockSnapshot(camp: CampState): { campId: CampId; stock: ResourceStock } {
    return { campId: camp.id, stock: { ...camp.storage } };
  }
}
