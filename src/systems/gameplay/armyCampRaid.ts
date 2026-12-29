// Major high-risk Army Camp Raid POI: staged security alert, ONE finite reinforcement wave,
// distinct facility containers, extraction objective, and fictional arcade tank bay state.
export type ArmyAlertState = 'unaware' | 'suspicious' | 'alerted' | 'reinforcementCall';

export type ArmyObjectiveId =
  | 'disableAlarm'
  | 'unlockArmory'
  | 'secureFoodDepot'
  | 'secureVehicleYard'
  | 'extractSupplies';

export type ArmyLootCrate = {
  id: string;
  facility: 'armory' | 'foodDepot' | 'medStore' | 'warehouse' | 'fuelDepot';
  locked: boolean;
  looted: boolean;
  rewardSummary: string;
  rarityTier: 'standard' | 'rare' | 'epic';
};

export type ArmyGuardState = {
  id: string;
  x: number;
  z: number;
  hp: number;
  alive: boolean;
  isReinforcement: boolean;
  alert: ArmyAlertState;
};

export type InitialArmyGuard = {
  id: string;
  x: number;
  z: number;
  hp: number;
};

export type TankBayState = {
  unlocked: boolean;
  fuel: number; // 0..100 limited fuel
  maxFuel: number;
  occupiedBy: string | null;
  topSpeed: number;
};

export class ArmyCampRaidSystem {
  alertState: ArmyAlertState = 'unaware';
  suspicionTimer = 0;
  reinforcementCountdown = 0;
  reinforcementSpawned = false; // Strictly ONE finite wave!
  alarmDisabled = false;
  armoryUnlocked = false;
  extracted = false;

  readonly center: { x: number; z: number };
  readonly extractionPoint: { x: number; z: number };
  readonly guards: ArmyGuardState[] = [];
  readonly crates: ArmyLootCrate[] = [];
  readonly objectives: Record<ArmyObjectiveId, boolean> = {
    disableAlarm: false,
    unlockArmory: false,
    secureFoodDepot: false,
    secureVehicleYard: false,
    extractSupplies: false,
  };
  readonly tankBay: TankBayState = {
    unlocked: false,
    fuel: 65,
    maxFuel: 100,
    occupiedBy: null,
    topSpeed: 7.5, // Slow heavy arcade armored tank.
  };

  constructor(center: { x: number; z: number }, initialGuards?: readonly InitialArmyGuard[]) {
    this.center = { ...center };
    this.extractionPoint = { x: center.x + 28, z: center.z + 24 };

    if (initialGuards && initialGuards.length > 0) {
      // Canonical guards supplied by worldStructures.armyGuards (keeps runtime & raid state unified).
      for (const g of initialGuards) {
        this.guards.push({
          id: g.id,
          x: g.x,
          z: g.z,
          hp: Math.max(1, g.hp),
          alive: true,
          isReinforcement: false,
          alert: 'unaware',
        });
      }
    } else {
      // Default finite perimeter & facility guards (preserved for standalone unit tests).
      const guardOffsets = [
        [-20, 18], [20, 18], [-22, -14], [22, -14], [0, 8], [8, -12],
      ];
      for (let i = 0; i < guardOffsets.length; i++) {
        this.guards.push({
          id: `army-guard-${i + 1}`,
          x: center.x + guardOffsets[i][0],
          z: center.z + guardOffsets[i][1],
          hp: 110,
          alive: true,
          isReinforcement: false,
          alert: 'unaware',
        });
      }
    }

    this.crates.push(
      { id: 'crate-armory-1', facility: 'armory', locked: true, looted: false, rewardSummary: 'Rare Heavy Weapons + Ammo', rarityTier: 'epic' },
      { id: 'crate-food-1', facility: 'foodDepot', locked: false, looted: false, rewardSummary: 'Food + Water Ration Pack', rarityTier: 'standard' },
      { id: 'crate-med-1', facility: 'medStore', locked: false, looted: false, rewardSummary: 'Medical Kits', rarityTier: 'rare' },
      { id: 'crate-warehouse-1', facility: 'warehouse', locked: false, looted: false, rewardSummary: 'Wood, Stone & Tools', rarityTier: 'standard' },
      { id: 'crate-fuel-1', facility: 'fuelDepot', locked: false, looted: false, rewardSummary: 'Vehicle Fuel Can', rarityTier: 'rare' },
    );
  }

  triggerSuspicion(): void {
    if (this.alertState === 'unaware') {
      this.alertState = 'suspicious';
      this.suspicionTimer = 0;
    }
  }

  triggerAlarm(): void {
    if (this.alarmDisabled) return;
    if (this.alertState === 'unaware' || this.alertState === 'suspicious') {
      this.alertState = 'alerted';
      if (!this.reinforcementSpawned && this.reinforcementCountdown <= 0) {
        this.reinforcementCountdown = 15; // Delayed single finite wave.
      }
    }
    for (const g of this.guards) g.alert = 'alerted';
  }

  disableAlarm(): boolean {
    if (this.alarmDisabled) return false;
    this.alarmDisabled = true;
    this.reinforcementCountdown = 0;
    this.objectives.disableAlarm = true;
    return true;
  }

  unlockArmory(hasKey: boolean): boolean {
    if (!hasKey || this.armoryUnlocked) return false;
    this.armoryUnlocked = true;
    this.objectives.unlockArmory = true;
    for (const c of this.crates) {
      if (c.facility === 'armory') c.locked = false;
    }
    return true;
  }

  unlockTankBay(hasKey: boolean): boolean {
    if (!hasKey) return false;
    this.tankBay.unlocked = true;
    this.objectives.secureVehicleYard = true;
    return true;
  }

  lootCrate(crateId: string): ArmyLootCrate | null {
    const crate = this.crates.find((c) => c.id === crateId);
    if (!crate || crate.locked || crate.looted) return null;
    crate.looted = true;
    if (crate.facility === 'foodDepot') this.objectives.secureFoodDepot = true;
    return crate;
  }

  completeExtraction(playerX: number, playerZ: number): boolean {
    const anyLooted = this.crates.some((c) => c.looted);
    if (!anyLooted) return false;
    const dist = Math.hypot(playerX - this.extractionPoint.x, playerZ - this.extractionPoint.z);
    if (dist > 8) return false;
    this.objectives.extractSupplies = true;
    this.extracted = true;
    return true;
  }

  getGuard(id: string): ArmyGuardState | undefined {
    return this.guards.find((g) => g.id === id);
  }

  /** Applies authoritative damage to a canonical guard and escalates camp suspicion/alert state. */
  applyGuardDamage(id: string, damage: number): ArmyGuardState | null {
    const guard = this.getGuard(id);
    if (!guard || !guard.alive || !(damage > 0) || !Number.isFinite(damage)) return null;
    guard.hp = Math.max(0, guard.hp - damage);
    guard.alert = 'alerted';
    if (guard.hp <= 0) {
      guard.alive = false;
    }
    if (!this.alarmDisabled && (this.alertState === 'unaware' || this.alertState === 'suspicious')) {
      this.triggerAlarm();
    }
    return guard;
  }

  /** Marks a canonical guard defeated (idempotent). */
  defeatGuard(id: string): boolean {
    const guard = this.getGuard(id);
    if (!guard || !guard.alive) return false;
    guard.hp = 0;
    guard.alive = false;
    return true;
  }

  /** Synchronizes live patrol position and alert status from runtime loop without duplicating entities. */
  syncGuardPosition(id: string, x: number, z: number, alerted: boolean): void {
    const guard = this.getGuard(id);
    if (!guard || !guard.alive) return;
    if (Number.isFinite(x)) guard.x = x;
    if (Number.isFinite(z)) guard.z = z;
    if (alerted) guard.alert = 'alerted';
    else if (this.alertState === 'unaware') guard.alert = 'unaware';
  }

  getObjectiveProgressCount(): number {
    return Object.values(this.objectives).filter(Boolean).length;
  }

  update(dtSeconds: number, playerX: number, playerZ: number): void {
    const distToCamp = Math.hypot(playerX - this.center.x, playerZ - this.center.z);
    if (distToCamp < 34 && this.alertState === 'unaware') {
      this.triggerSuspicion();
    } else if (distToCamp < 20 && this.alertState === 'suspicious' && !this.alarmDisabled) {
      this.triggerAlarm();
    }

    if (this.reinforcementCountdown > 0 && !this.reinforcementSpawned && !this.alarmDisabled) {
      this.reinforcementCountdown -= dtSeconds;
      if (this.reinforcementCountdown <= 0) {
        this.spawnFiniteReinforcements();
      }
    }
  }

  private spawnFiniteReinforcements(): void {
    if (this.reinforcementSpawned) return;
    this.reinforcementSpawned = true;
    this.alertState = 'reinforcementCall';
    for (let i = 0; i < 3; i++) {
      this.guards.push({
        id: `army-reinf-${i + 1}`,
        x: this.center.x - 24 + i * 12,
        z: this.center.z - 26,
        hp: 100,
        alive: true,
        isReinforcement: true,
        alert: 'alerted',
      });
    }
  }
}
