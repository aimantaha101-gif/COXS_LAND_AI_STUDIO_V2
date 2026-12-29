// Survival tools, tree harvesting, grass cutting, bounded digging/filling,
// campfire lighting/fuel, zone-based fishing, non-graphic burial, and night hyena behavior.
import { createRandom } from '../../core/random.ts';

export type ToolType = 'axe' | 'sickle' | 'knife' | 'fireStarter' | 'shovel';

export type ToolState = {
  type: ToolType;
  name: string;
  durability: number;
  maxDurability: number;
};

export type TerrainHole = {
  id: string;
  x: number;
  z: number;
  depth: number; // positive value carved below base terrain, capped at 1.4m
  radius: number;
  filled: boolean;
};

export type RemainsRecord = {
  id: string;
  x: number;
  z: number;
  buried: boolean;
  burialProgress: number; // 0..1
};

export type HyenaState = {
  id: string;
  x: number;
  z: number;
  state: 'hidden' | 'prowling' | 'investigating' | 'scavenging' | 'fleeing' | 'telegraphAttack';
  targetRemainsId: string | null;
};

export type CampfireState = {
  id: string;
  x: number;
  z: number;
  lit: boolean;
  fuelSeconds: number;
};

export type FishingZone = 'nearShore' | 'reef' | 'deepSea' | 'islet';

export const DEFAULT_TOOLS: readonly ToolState[] = [
  { type: 'axe', name: 'Wood Axe', durability: 60, maxDurability: 60 },
  { type: 'sickle', name: 'Grass Sickle', durability: 50, maxDurability: 50 },
  { type: 'knife', name: 'Utility Knife', durability: 55, maxDurability: 55 },
  { type: 'fireStarter', name: 'Fire Starter', durability: 30, maxDurability: 30 },
  { type: 'shovel', name: 'Camp Shovel', durability: 45, maxDurability: 45 },
];

export const MAX_TERRAIN_HOLES = 40;
export const MAX_HOLE_DEPTH = 1.4;

export class SurvivalToolsSystem {
  readonly tools = new Map<ToolType, ToolState>();
  readonly harvestedTreeIndices = new Set<number>();
  readonly cutGrassIndices = new Set<number>();
  readonly holes: TerrainHole[] = [];
  readonly remains: RemainsRecord[] = [];
  readonly campfires: CampfireState[] = [];
  readonly hyenas: HyenaState[] = [];

  private rng = createRandom(0x5011ed);
  private nextHoleId = 1;

  constructor() {
    for (const t of DEFAULT_TOOLS) this.tools.set(t.type, { ...t });
  }

  getTool(type: ToolType): ToolState | undefined {
    return this.tools.get(type);
  }

  private spendDurability(type: ToolType, amount = 1): boolean {
    const tool = this.tools.get(type);
    if (!tool || tool.durability < amount) return false;
    tool.durability -= amount;
    return true;
  }

  /** Axe harvesting: returns wood & fiber drop, leaves stump record. */
  chopTree(treeIndex: number): { wood: number; fiber: number } | null {
    if (this.harvestedTreeIndices.has(treeIndex)) return null;
    if (!this.spendDurability('axe', 2)) return null;
    this.harvestedTreeIndices.add(treeIndex);
    return { wood: 4 + Math.floor(this.rng() * 3), fiber: 1 + Math.floor(this.rng() * 2) };
  }

  /** Sickle cutting: clears small brush/grass for fiber. */
  cutGrass(grassIndex: number): { fiber: number } | null {
    if (this.cutGrassIndices.has(grassIndex)) return null;
    if (!this.spendDurability('sickle', 1)) return null;
    this.cutGrassIndices.add(grassIndex);
    return { fiber: 2 };
  }

  /** Bounded digging: rejected underwater, on roads, or over max hole count. */
  digHole(
    x: number,
    z: number,
    checks: { isWater: boolean; isRoad: boolean; isProtected: boolean },
  ): { ok: boolean; reason: string; hole?: TerrainHole } {
    if (checks.isWater) return { ok: false, reason: 'Cannot dig underwater' };
    if (checks.isRoad) return { ok: false, reason: 'Cannot dig on roads' };
    if (checks.isProtected) return { ok: false, reason: 'Ground protected' };
    if (!this.spendDurability('shovel', 2)) return { ok: false, reason: 'Shovel worn out' };

    const existing = this.holes.find((h) => !h.filled && Math.hypot(h.x - x, h.z - z) < 2.0);
    if (existing) {
      existing.depth = Math.min(MAX_HOLE_DEPTH, existing.depth + 0.45);
      return { ok: true, reason: 'Deepened hole', hole: existing };
    }
    if (this.holes.length >= MAX_TERRAIN_HOLES) {
      return { ok: false, reason: 'Max terrain edits reached' };
    }
    const hole: TerrainHole = {
      id: `hole-${this.nextHoleId++}`,
      x,
      z,
      depth: 0.45,
      radius: 1.5,
      filled: false,
    };
    this.holes.push(hole);
    return { ok: true, reason: 'Hole dug', hole };
  }

  fillHole(x: number, z: number): boolean {
    const hole = this.holes.find((h) => !h.filled && Math.hypot(h.x - x, h.z - z) < 2.6);
    if (!hole) return false;
    if (!this.spendDurability('shovel', 1)) return false;
    hole.depth = 0;
    hole.filled = true;
    return true;
  }

  /** Terrain offset contribution of active dug holes (<= 0). */
  depthOffsetAt(x: number, z: number): number {
    let minOffset = 0;
    for (let i = 0; i < this.holes.length; i++) {
      const h = this.holes[i];
      if (h.filled || h.depth <= 0) continue;
      const d = Math.hypot(x - h.x, z - h.z);
      if (d < h.radius) {
        const factor = 1 - d / h.radius;
        minOffset = Math.min(minOffset, -h.depth * factor);
      }
    }
    return minOffset;
  }

  /** Ignite or refuel a campfire using fireStarter + wood fuel. */
  lightCampfire(fireId: string, x: number, z: number, availableWood: number): boolean {
    if (availableWood < 1) return false;
    let fire = this.campfires.find((f) => f.id === fireId);
    if (!fire) {
      fire = { id: fireId, x, z, lit: false, fuelSeconds: 0 };
      this.campfires.push(fire);
    }
    if (!fire.lit && !this.spendDurability('fireStarter', 1)) return false;
    fire.lit = true;
    fire.fuelSeconds = Math.min(300, fire.fuelSeconds + 90);
    return true;
  }

  /** Zone-based fishing catch returning usable food value. */
  catchFish(zone: FishingZone, isNight: boolean): { name: string; foodValue: number } {
    const roll = this.rng() + (zone === 'deepSea' ? 0.25 : zone === 'islet' ? 0.18 : zone === 'reef' ? 0.1 : 0);
    const nightBonus = isNight ? 0.08 : 0;
    const score = roll + nightBonus;
    if (score > 0.95) return { name: 'Island Snapper', foodValue: 32 };
    if (score > 0.65) return { name: 'Coastal Mackerel', foodValue: 22 };
    return { name: 'Bay Sardine', foodValue: 14 };
  }

  /** Adds abstract non-graphic remains marker for burial & night scavenger detection. */
  recordEliminatedRemains(id: string, x: number, z: number): void {
    if (this.remains.some((r) => r.id === id)) return;
    this.remains.push({ id, x, z, buried: false, burialProgress: 0 });
  }

  /** Timed non-graphic burial with shovel; buried remains no longer attract hyenas. */
  buryRemains(id: string, dtSeconds: number): boolean {
    const rec = this.remains.find((r) => r.id === id);
    if (!rec || rec.buried) return false;
    if (!this.tools.has('shovel') || (this.tools.get('shovel')?.durability ?? 0) <= 0) return false;
    rec.burialProgress = Math.min(1, rec.burialProgress + dtSeconds / 2.5);
    if (rec.burialProgress >= 1) {
      rec.buried = true;
      this.spendDurability('shovel', 2);
      return true;
    }
    return false;
  }

  /** Updates campfires and night hyena behavior (flee living players, investigate unburied remains). */
  update(dtSeconds: number, isNight: boolean, livingPlayerPos: { x: number; z: number }): void {
    for (const fire of this.campfires) {
      if (!fire.lit) continue;
      fire.fuelSeconds = Math.max(0, fire.fuelSeconds - dtSeconds);
      if (fire.fuelSeconds <= 0) fire.lit = false;
    }

    const unburied = this.remains.filter((r) => !r.buried);
    for (const h of this.hyenas) {
      if (!isNight) {
        h.state = 'hidden';
        h.targetRemainsId = null;
        continue;
      }

      const distPlayer = Math.hypot(h.x - livingPlayerPos.x, h.z - livingPlayerPos.z);
      if (distPlayer < 12) {
        // Hyenas normally flee living players rather than unfair ambush.
        h.state = 'fleeing';
        const dx = h.x - livingPlayerPos.x;
        const dz = h.z - livingPlayerPos.z;
        const d = Math.hypot(dx, dz) || 1;
        h.x += (dx / d) * 5.2 * dtSeconds;
        h.z += (dz / d) * 5.2 * dtSeconds;
        continue;
      }

      if (unburied.length > 0) {
        const target = unburied[0];
        h.targetRemainsId = target.id;
        const distRemains = Math.hypot(target.x - h.x, target.z - h.z);
        if (distRemains <= 2.4) {
          h.state = 'scavenging';
        } else {
          h.state = 'investigating';
          h.x += ((target.x - h.x) / distRemains) * 3.1 * dtSeconds;
          h.z += ((target.z - h.z) / distRemains) * 3.1 * dtSeconds;
        }
      } else {
        h.state = 'prowling';
        h.targetRemainsId = null;
      }
    }
  }
}
