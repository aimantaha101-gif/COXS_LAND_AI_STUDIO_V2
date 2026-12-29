// Orchestrates match timer, 50/50 day/night cycle, team victory, survival vitals,
// weapon switching/firing/reload, context tool interactions, and Army Camp raid.
import type { GameSystem, SaveSection, Vec3 } from '../../core/contracts.ts';
import { MatchClock, type LightingSnapshot } from '../match/matchClock.ts';
import { evaluateTeamVictory, type MatchOutcome, type TeamStandingInput } from '../match/teamVictory.ts';
import { ArmyCampRaidSystem, type ArmyAlertState } from './armyCampRaid.ts';
import { FruitInteractionSystem } from './fruitInteraction.ts';
import { SurvivalToolsSystem, type ToolType } from './survivalTools.ts';
import { createWeaponState, findWeapon, WEAPON_CATALOG, type WeaponInstanceState } from './weaponCatalog.ts';
import type { PropPlacement } from '../world/islandWorld.ts';

export type LocalVitals = {
  hunger: number; // 0..100
  thirst: number; // 0..100
  stamina: number; // 0..100
  health: number; // 0..100
  armor: number; // 0..100 (absorbs 40% of incoming damage while > 0)
  alive: boolean;
};

export type WorldEnvQuery = {
  isWater: (x: number, z: number) => boolean;
  isRiverWater: (x: number, z: number) => boolean;
  isRoad: (x: number, z: number) => boolean;
  fishingZoneAt: (x: number, z: number) => 'nearShore' | 'reef' | 'deepSea' | 'islet' | null;
  armyCampCenter: { x: number; z: number };
  armyGuards?: ReadonlyArray<{ id: string; cx: number; cz: number; hp: number }>;
  terrainHeightAt?: (x: number, z: number) => number;
  mangoes?: readonly PropPlacement[];
  jackfruits?: readonly PropPlacement[];
};

const VALID_ALERT_STATES = new Set<ArmyAlertState>(['unaware', 'suspicious', 'alerted', 'reinforcementCall']);
const VALID_TOOLS = new Set<ToolType>(['axe', 'sickle', 'knife', 'fireStarter', 'shovel']);

/** Twelve firearm loadout used for the first weapon-complete playable build. */
export const STARTER_LOADOUT_WEAPON_IDS = [
  'wpn-p1', 'wpn-p2',
  'wpn-ump1', 'wpn-c4',
  'wpn-r1', 'wpn-r2',
  'wpn-sg1', 'wpn-sg2',
  'wpn-sks1', 'wpn-s1',
  'wpn-s2', 'wpn-sp2',
] as const;

export class GameplayManager implements GameSystem, SaveSection {
  readonly id = 'gameplay.core';
  readonly version = 1;
  readonly saveSection: SaveSection = this;
  readonly clock: MatchClock;
  readonly tools: SurvivalToolsSystem;
  readonly armyCamp: ArmyCampRaidSystem;
  readonly fruits: FruitInteractionSystem;
  readonly vitals: LocalVitals = { hunger: 100, thirst: 100, stamina: 100, health: 100, armor: 0, alive: true };

  loadout: WeaponInstanceState[] = [];
  activeSlot = 0;
  outcome: MatchOutcome | null = null;
  lastFeedback = '';
  feedbackTimer = 0;

  private env: WorldEnvQuery;
  private getTeamStandings: () => TeamStandingInput[];
  private getPlayerInfo: () => { pos: Vec3; moveState: string } | null;

  constructor(
    env: WorldEnvQuery,
    durationMinutes: number,
    getTeamStandings: () => TeamStandingInput[],
    getPlayerInfo: () => { pos: Vec3; moveState: string } | null,
  ) {
    this.env = env;
    this.clock = new MatchClock(durationMinutes);
    this.tools = new SurvivalToolsSystem();
    this.armyCamp = new ArmyCampRaidSystem(
      env.armyCampCenter,
      env.armyGuards?.map((g) => ({ id: g.id, x: g.cx, z: g.cz, hp: g.hp })),
    );
    this.fruits = new FruitInteractionSystem(
      env.mangoes ?? [],
      env.jackfruits ?? [],
      env.terrainHeightAt ?? (() => 0),
    );
    this.getTeamStandings = getTeamStandings;
    this.getPlayerInfo = getPlayerInfo;

    // First playable arsenal: 12 firearms across pistol, SMG, AR, shotgun,
    // marksman, sniper and LMG classes. All are immediately selectable for testing.
    for (const weaponId of STARTER_LOADOUT_WEAPON_IDS) {
      const weapon = findWeapon(weaponId);
      if (weapon) this.loadout.push(createWeaponState(weapon));
    }
    this.tools.hyenas.push(
      { id: 'hyena-1', x: 60, z: -25, state: 'hidden', targetRemainsId: null },
      { id: 'hyena-2', x: -55, z: -40, state: 'hidden', targetRemainsId: null },
    );
  }

  getActiveWeapon(): { state: WeaponInstanceState; name: string } | null {
    const state = this.loadout[this.activeSlot];
    if (!state) return null;
    const def = findWeapon(state.defId);
    return { state, name: def?.name ?? state.defId };
  }

  cycleWeapon(): void {
    if (this.loadout.length <= 1) return;
    this.activeSlot = (this.activeSlot + 1) % this.loadout.length;
    const active = this.getActiveWeapon();
    if (active) this.setFeedback(`Equipped ${active.name}`);
  }

  fireActiveWeapon(): boolean {
    const item = this.loadout[this.activeSlot];
    if (!item) return false;
    const def = findWeapon(item.defId);
    if (!def || item.cooldownSec > 0 || item.reloadingSec > 0) return false;
    if (def.magazineSize > 0) {
      if (item.magazine <= 0) {
        this.reloadActiveWeapon();
        return false;
      }
      item.magazine -= 1;
    }
    item.cooldownSec = 1 / Math.max(0.2, def.fireRatePerSec);
    this.setFeedback(`${def.name} fired`);
    return true;
  }

  reloadActiveWeapon(): void {
    const item = this.loadout[this.activeSlot];
    if (!item || item.reloadingSec > 0) return;
    const def = findWeapon(item.defId);
    if (!def || def.magazineSize <= 0 || item.reserve <= 0 || item.magazine >= def.magazineSize) return;
    item.reloadingSec = def.reloadSec;
    this.setFeedback(`Reloading ${def.name}…`);
  }

  /** Throws a stone directly at the nearest fruit-bearing Mango or Jackfruit tree within range. */
  throwStoneAtNearestFruitTree(): boolean {
    const info = this.getPlayerInfo();
    if (!info) return false;
    const tree = this.fruits.findNearestFruitTree(info.pos.x, info.pos.z, 22);
    if (!tree) return false;
    this.fruits.throwStoneAt(
      info.pos.x,
      info.pos.y + 1.45,
      info.pos.z,
      tree.x,
      tree.canopyCenterY,
      tree.z,
    );
    this.setFeedback(tree.kind === 'mango' ? 'Threw stone at Mango tree!' : 'Threw stone at Jackfruit tree!');
    return true;
  }

  /** Single context action button: Collect fallen fruit, throw stone at fruit tree, Army Camp, Fish, or Dig. */
  performContextAction(): void {
    const info = this.getPlayerInfo();
    if (!info) return;
    const { x, z } = info.pos;

    // 0. Collect nearby knocked-down Mango or Jackfruit.
    const picked = this.fruits.collectNearestFruit(x, z, 3.4);
    if (picked) {
      this.vitals.hunger = Math.min(100, this.vitals.hunger + picked.hungerGain);
      this.vitals.thirst = Math.min(100, this.vitals.thirst + picked.thirstGain);
      this.vitals.stamina = Math.min(100, this.vitals.stamina + picked.staminaGain);
      const label = picked.kind === 'mango' ? 'Mango' : 'Jackfruit';
      this.setFeedback(`Collected ${picked.maturity} ${label} (+${picked.hungerGain} food, +${picked.thirstGain} water)`);
      return;
    }

    // 1. Army camp checkpoint & interior objectives.
    const distCamp = Math.hypot(x - this.armyCamp.center.x, z - this.armyCamp.center.z);
    if (distCamp < 48) {
      if (!this.armyCamp.alarmDisabled) {
        this.armyCamp.disableAlarm();
        this.setFeedback('Gate unlocked & Army Camp alarm disabled!');
        return;
      }
      const nextCrate = this.armyCamp.crates.find((c) => !c.looted && !c.locked);
      if (nextCrate) {
        this.armyCamp.lootCrate(nextCrate.id);
        if (nextCrate.facility === 'foodDepot') {
          this.vitals.hunger = Math.min(100, this.vitals.hunger + 35);
          this.vitals.thirst = Math.min(100, this.vitals.thirst + 35);
        }
        this.setFeedback(`Looted: ${nextCrate.rewardSummary}`);
        return;
      }
      if (this.armyCamp.completeExtraction(x, z)) {
        this.setFeedback('Army Camp supplies extracted!');
        return;
      }
    }

    // 2. Throw stone at nearby fruit-bearing Mango or Jackfruit tree to knock fruits down.
    if (this.throwStoneAtNearestFruitTree()) {
      return;
    }

    // 3. Fishing near ocean/river/islet.
    const zone = this.env.fishingZoneAt(x, z);
    if (zone || this.env.isRiverWater(x, z)) {
      const lighting = this.clock.getLighting();
      const caught = this.tools.catchFish(zone ?? 'nearShore', lighting.phase === 'night');
      this.vitals.hunger = Math.min(100, this.vitals.hunger + caught.foodValue);
      this.setFeedback(`Caught ${caught.name} (+${caught.foodValue} food)`);
      return;
    }

    // 4. Dig bounded hole with shovel.
    const res = this.tools.digHole(x, z, {
      isWater: this.env.isWater(x, z),
      isRoad: this.env.isRoad(x, z),
      isProtected: distCamp < 36,
    });
    this.setFeedback(res.reason);
  }

  /** Applies incoming damage to the local player (armor absorbs 40% when present). */
  applyPlayerDamage(amount: number): { healthAfter: number; armorAfter: number; lethal: boolean } {
    if (!this.vitals.alive || !(amount > 0) || !Number.isFinite(amount)) {
      return { healthAfter: this.vitals.health, armorAfter: this.vitals.armor, lethal: !this.vitals.alive };
    }
    let hpDmg = amount;
    if (this.vitals.armor > 0) {
      const absorbed = Math.min(this.vitals.armor, amount * 0.4);
      this.vitals.armor = Math.max(0, this.vitals.armor - absorbed);
      hpDmg = Math.max(0, amount - absorbed);
    }
    this.vitals.health = Math.max(0, this.vitals.health - hpDmg);
    if (this.vitals.health <= 0) {
      this.vitals.alive = false;
      this.setFeedback('You were defeated!');
      return { healthAfter: 0, armorAfter: this.vitals.armor, lethal: true };
    }
    return { healthAfter: this.vitals.health, armorAfter: this.vitals.armor, lethal: false };
  }

  /** Heals the local player while alive. */
  healPlayer(amount: number): void {
    if (!this.vitals.alive || !(amount > 0) || !Number.isFinite(amount)) return;
    this.vitals.health = Math.min(100, this.vitals.health + amount);
  }

  /** Restores local player vitals on respawn. */
  respawnPlayer(): void {
    this.vitals.health = 100;
    this.vitals.stamina = 100;
    this.vitals.hunger = Math.max(60, this.vitals.hunger);
    this.vitals.thirst = Math.max(60, this.vitals.thirst);
    this.vitals.alive = true;
    this.setFeedback('Respawned at safe beach camp');
  }

  getLighting(): LightingSnapshot {
    return this.clock.getLighting();
  }

  private setFeedback(msg: string): void {
    this.lastFeedback = msg;
    this.feedbackTimer = 2.8;
  }

  update(dtSeconds: number): void {
    if (!(dtSeconds > 0)) return;
    if (this.outcome?.ended) return;

    this.clock.advance(dtSeconds);
    if (this.feedbackTimer > 0) {
      this.feedbackTimer = Math.max(0, this.feedbackTimer - dtSeconds);
      if (this.feedbackTimer === 0) this.lastFeedback = '';
    }

    // Update weapon cooldowns & reloads.
    for (const item of this.loadout) {
      if (item.cooldownSec > 0) item.cooldownSec = Math.max(0, item.cooldownSec - dtSeconds);
      if (item.reloadingSec > 0) {
        item.reloadingSec = Math.max(0, item.reloadingSec - dtSeconds);
        if (item.reloadingSec === 0) {
          const def = findWeapon(item.defId);
          if (def) {
            const need = def.magazineSize - item.magazine;
            const load = Math.min(need, item.reserve);
            item.magazine += load;
            item.reserve -= load;
          }
        }
      }
    }

    const info = this.getPlayerInfo();
    if (info) {
      // Gentle survival hunger/thirst progression (~100 -> 0 over ~18 min if ignored).
      this.vitals.hunger = Math.max(0, this.vitals.hunger - dtSeconds * 0.09);
      this.vitals.thirst = Math.max(0, this.vitals.thirst - dtSeconds * 0.11);

      // Real survival consequence: severe starvation/dehydration drains HP gently.
      if (this.vitals.alive && (this.vitals.hunger <= 0 || this.vitals.thirst <= 0)) {
        const drain = (this.vitals.hunger <= 0 ? 1.1 : 0) + (this.vitals.thirst <= 0 ? 1.4 : 0);
        this.applyPlayerDamage(dtSeconds * drain);
      }

      // Stamina drains while swimming or running, recovers when idle/walking.
      if (info.moveState === 'swim') {
        this.vitals.stamina = Math.max(0, this.vitals.stamina - dtSeconds * 5.2);
      } else if (info.moveState === 'run') {
        this.vitals.stamina = Math.max(0, this.vitals.stamina - dtSeconds * 2.8);
      } else {
        this.vitals.stamina = Math.min(100, this.vitals.stamina + dtSeconds * 8.5);
      }

      const lighting = this.clock.getLighting();
      this.tools.update(dtSeconds, lighting.phase === 'night', { x: info.pos.x, z: info.pos.z });
      this.armyCamp.update(dtSeconds, info.pos.x, info.pos.z);
    }

    // Step thrown stone projectiles & falling fruit gravity/bounce physics.
    const fruitStep = this.fruits.update(dtSeconds);
    if (fruitStep.knockedCount > 0) {
      this.setFeedback(`Knocked down ${fruitStep.knockedCount} fruit${fruitStep.knockedCount > 1 ? 's' : ''}!`);
    }

    // Check Last Team Standing rules (minute-10 floor + tiebreakers).
    const evalResult = evaluateTeamVictory(
      this.getTeamStandings(),
      this.clock.elapsedSeconds,
      this.clock.durationSeconds,
    );
    if (evalResult.ended) {
      this.outcome = evalResult;
    }
  }

  save(): unknown {
    return {
      elapsedSeconds: this.clock.elapsedSeconds,
      vitals: {
        hunger: this.vitals.hunger,
        thirst: this.vitals.thirst,
        stamina: this.vitals.stamina,
        health: this.vitals.health,
        armor: this.vitals.armor,
        alive: this.vitals.alive,
      },
      activeSlot: this.activeSlot,
      loadout: this.loadout.map((item) => ({
        defId: item.defId,
        magazine: item.magazine,
        reserve: item.reserve,
      })),
      armyCamp: {
        alertState: this.armyCamp.alertState,
        alarmDisabled: this.armyCamp.alarmDisabled,
        armoryUnlocked: this.armyCamp.armoryUnlocked,
        extracted: this.armyCamp.extracted,
        reinforcementSpawned: this.armyCamp.reinforcementSpawned,
        lootedCrateIds: this.armyCamp.crates.filter((c) => c.looted).map((c) => c.id),
        guards: this.armyCamp.guards.map((g) => ({
          id: g.id,
          hp: g.hp,
          alive: g.alive,
        })),
      },
      tools: {
        durabilities: Array.from(this.tools.tools.entries()).map(([type, t]) => ({
          type,
          durability: t.durability,
        })),
        holes: this.tools.holes.map((h) => ({ ...h })),
        campfires: this.tools.campfires.map((f) => ({ ...f })),
        harvestedTreeIndices: Array.from(this.tools.harvestedTreeIndices),
        cutGrassIndices: Array.from(this.tools.cutGrassIndices),
        remains: this.tools.remains.map((r) => ({ ...r })),
      },
    };
  }

  load(data: unknown): void {
    if (!data || typeof data !== 'object') throw new Error('Bad gameplay save data');
    const raw = data as Record<string, unknown>;

    if (typeof raw.elapsedSeconds === 'number' && Number.isFinite(raw.elapsedSeconds)) {
      this.clock.elapsedSeconds = Math.min(this.clock.durationSeconds, Math.max(0, raw.elapsedSeconds));
    } else {
      throw new Error('Bad gameplay elapsedSeconds');
    }

    if (raw.vitals && typeof raw.vitals === 'object') {
      const v = raw.vitals as Record<string, unknown>;
      const clamp100 = (val: unknown, fallback: number): number =>
        typeof val === 'number' && Number.isFinite(val) ? Math.min(100, Math.max(0, val)) : fallback;
      this.vitals.hunger = clamp100(v.hunger, 100);
      this.vitals.thirst = clamp100(v.thirst, 100);
      this.vitals.stamina = clamp100(v.stamina, 100);
      this.vitals.health = clamp100(v.health, 100);
      this.vitals.armor = clamp100(v.armor, 0);
      this.vitals.alive = typeof v.alive === 'boolean' ? v.alive : this.vitals.health > 0;
    }

    if (Array.isArray(raw.loadout) && raw.loadout.length > 0) {
      const restored: WeaponInstanceState[] = [];
      for (const entry of raw.loadout) {
        if (!entry || typeof entry !== 'object') continue;
        const e = entry as Record<string, unknown>;
        if (typeof e.defId !== 'string') continue;
        const def = findWeapon(e.defId);
        if (!def) continue;
        const mag =
          typeof e.magazine === 'number' && Number.isFinite(e.magazine)
            ? Math.min(def.magazineSize, Math.max(0, Math.round(e.magazine)))
            : def.magazineSize;
        const reserve =
          typeof e.reserve === 'number' && Number.isFinite(e.reserve)
            ? Math.max(0, Math.round(e.reserve))
            : def.reserveStart;
        restored.push({ defId: def.id, magazine: mag, reserve, reloadingSec: 0, cooldownSec: 0 });
      }
      if (restored.length > 0) {
        this.loadout = restored;
      }
    }

    if (typeof raw.activeSlot === 'number' && Number.isInteger(raw.activeSlot)) {
      this.activeSlot = Math.min(Math.max(0, raw.activeSlot), Math.max(0, this.loadout.length - 1));
    }

    if (raw.armyCamp && typeof raw.armyCamp === 'object') {
      const ac = raw.armyCamp as Record<string, unknown>;
      if (typeof ac.alertState === 'string' && VALID_ALERT_STATES.has(ac.alertState as ArmyAlertState)) {
        this.armyCamp.alertState = ac.alertState as ArmyAlertState;
      }
      if (ac.alarmDisabled === true) {
        this.armyCamp.alarmDisabled = true;
        this.armyCamp.objectives.disableAlarm = true;
      }
      if (ac.armoryUnlocked === true) {
        this.armyCamp.armoryUnlocked = true;
        this.armyCamp.objectives.unlockArmory = true;
        for (const c of this.armyCamp.crates) {
          if (c.facility === 'armory') c.locked = false;
        }
      }
      if (ac.extracted === true) {
        this.armyCamp.extracted = true;
        this.armyCamp.objectives.extractSupplies = true;
      }
      if (ac.reinforcementSpawned === true) {
        this.armyCamp.reinforcementSpawned = true;
      }
      if (Array.isArray(ac.lootedCrateIds)) {
        const lootedSet = new Set(ac.lootedCrateIds.filter((id): id is string => typeof id === 'string'));
        for (const c of this.armyCamp.crates) {
          if (lootedSet.has(c.id)) {
            c.looted = true;
            if (c.facility === 'foodDepot') this.armyCamp.objectives.secureFoodDepot = true;
          }
        }
      }
      if (Array.isArray(ac.guards)) {
        for (const gRaw of ac.guards) {
          if (!gRaw || typeof gRaw !== 'object') continue;
          const g = gRaw as Record<string, unknown>;
          if (typeof g.id !== 'string') continue;
          const target = this.armyCamp.getGuard(g.id);
          if (!target) continue;
          if (typeof g.hp === 'number' && Number.isFinite(g.hp)) target.hp = Math.max(0, g.hp);
          if (typeof g.alive === 'boolean') target.alive = g.alive;
        }
      }
    }

    if (raw.tools && typeof raw.tools === 'object') {
      const t = raw.tools as Record<string, unknown>;
      if (Array.isArray(t.durabilities)) {
        for (const entry of t.durabilities) {
          if (!entry || typeof entry !== 'object') continue;
          const e = entry as Record<string, unknown>;
          if (typeof e.type === 'string' && VALID_TOOLS.has(e.type as ToolType)) {
            const tool = this.tools.getTool(e.type as ToolType);
            if (tool && typeof e.durability === 'number' && Number.isFinite(e.durability)) {
              tool.durability = Math.min(tool.maxDurability, Math.max(0, e.durability));
            }
          }
        }
      }
      if (Array.isArray(t.holes)) {
        this.tools.holes.splice(0, this.tools.holes.length);
        for (const hRaw of t.holes.slice(0, 40)) {
          if (!hRaw || typeof hRaw !== 'object') continue;
          const h = hRaw as Record<string, unknown>;
          if (
            typeof h.id === 'string' &&
            typeof h.x === 'number' && Number.isFinite(h.x) &&
            typeof h.z === 'number' && Number.isFinite(h.z) &&
            typeof h.depth === 'number' && Number.isFinite(h.depth) &&
            typeof h.radius === 'number' && Number.isFinite(h.radius) &&
            typeof h.filled === 'boolean'
          ) {
            this.tools.holes.push({
              id: h.id,
              x: h.x,
              z: h.z,
              depth: Math.min(1.4, Math.max(0, h.depth)),
              radius: Math.min(4, Math.max(0.2, h.radius)),
              filled: h.filled,
            });
          }
        }
      }
      if (Array.isArray(t.campfires)) {
        this.tools.campfires.splice(0, this.tools.campfires.length);
        for (const fRaw of t.campfires.slice(0, 20)) {
          if (!fRaw || typeof fRaw !== 'object') continue;
          const f = fRaw as Record<string, unknown>;
          if (
            typeof f.id === 'string' &&
            typeof f.x === 'number' && Number.isFinite(f.x) &&
            typeof f.z === 'number' && Number.isFinite(f.z) &&
            typeof f.lit === 'boolean' &&
            typeof f.fuelSeconds === 'number' && Number.isFinite(f.fuelSeconds)
          ) {
            this.tools.campfires.push({
              id: f.id,
              x: f.x,
              z: f.z,
              lit: f.lit,
              fuelSeconds: Math.min(300, Math.max(0, f.fuelSeconds)),
            });
          }
        }
      }
      if (Array.isArray(t.harvestedTreeIndices)) {
        this.tools.harvestedTreeIndices.clear();
        for (const idx of t.harvestedTreeIndices) {
          if (typeof idx === 'number' && Number.isInteger(idx) && idx >= 0) {
            this.tools.harvestedTreeIndices.add(idx);
          }
        }
      }
      if (Array.isArray(t.cutGrassIndices)) {
        this.tools.cutGrassIndices.clear();
        for (const idx of t.cutGrassIndices) {
          if (typeof idx === 'number' && Number.isInteger(idx) && idx >= 0) {
            this.tools.cutGrassIndices.add(idx);
          }
        }
      }
      if (Array.isArray(t.remains)) {
        this.tools.remains.splice(0, this.tools.remains.length);
        for (const rRaw of t.remains.slice(0, 40)) {
          if (!rRaw || typeof rRaw !== 'object') continue;
          const r = rRaw as Record<string, unknown>;
          if (
            typeof r.id === 'string' &&
            typeof r.x === 'number' && Number.isFinite(r.x) &&
            typeof r.z === 'number' && Number.isFinite(r.z) &&
            typeof r.buried === 'boolean' &&
            typeof r.burialProgress === 'number' && Number.isFinite(r.burialProgress)
          ) {
            this.tools.remains.push({
              id: r.id,
              x: r.x,
              z: r.z,
              buried: r.buried,
              burialProgress: Math.min(1, Math.max(0, r.burialProgress)),
            });
          }
        }
      }
    }
  }
}
