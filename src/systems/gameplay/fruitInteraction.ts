// Interactive stone-throwing fruit harvesting system for Mango (Aam) & Jackfruit (Kathal) trees.
// Single source of truth for fruit-to-branch/trunk attachment offsets so fruits NEVER float.
// Pure TypeScript only: no Three.js, React, or DOM.
import { createRandom, hashSeed } from '../../core/random.ts';
import type { PropPlacement } from '../world/islandWorld.ts';

export type FruitKind = 'mango' | 'jackfruit';
export type FruitMaturity = 'green' | 'turning' | 'ripe';
export type FruitLifecycle = 'attached' | 'falling' | 'grounded' | 'collected';

/** Tree-local branch tip attachment points for Mango (matches buildMangoTree branch tips in realisticVegetation.ts). */
export const MANGO_FRUIT_ANCHORS: ReadonlyArray<{ x: number; y: number; z: number }> = [
  { x: 1.55, y: 4.18, z: 0.92 },
  { x: -1.62, y: 4.02, z: 0.78 },
  { x: 0.58, y: 4.35, z: -1.68 },
  { x: -0.95, y: 4.46, z: -1.32 },
  { x: 1.98, y: 3.74, z: -0.62 },
  { x: -1.24, y: 3.88, z: 1.72 },
  { x: 0.25, y: 4.82, z: 1.25 },
  { x: -0.18, y: 4.74, z: -0.45 },
];

/** Tree-local cauliflory trunk & stout lower-limb attachment points for Jackfruit (matches buildJackfruitTree). */
export const JACKFRUIT_FRUIT_ANCHORS: ReadonlyArray<{ x: number; y: number; z: number }> = [
  { x: 0.42, y: 2.05, z: 0.14 },
  { x: -0.38, y: 2.48, z: 0.26 },
  { x: 0.18, y: 2.86, z: -0.42 },
  { x: -0.26, y: 1.78, z: -0.36 },
  { x: 0.68, y: 3.22, z: 0.34 },
  { x: -0.64, y: 3.38, z: -0.18 },
];

export type FruitInstance = {
  id: string;
  treeId: string;
  kind: FruitKind;
  maturity: FruitMaturity;
  colorHex: number;
  scale: number;
  state: FruitLifecycle;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rotY: number;
  rotZ: number;
  bounces: number;
};

export type FruitTreeRecord = {
  id: string;
  kind: FruitKind;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  canopyCenterY: number;
  canopyRadius: number;
};

export type ThrownStone = {
  id: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  hitTreeId: string | null;
};

export type FruitPickupResult = {
  kind: FruitKind;
  maturity: FruitMaturity;
  hungerGain: number;
  thirstGain: number;
  staminaGain: number;
};

const MANGO_COLORS: Record<FruitMaturity, number> = {
  green: 0x4f7f31,
  turning: 0xc2a235,
  ripe: 0xe38a24,
};

const JACKFRUIT_COLORS: Record<FruitMaturity, number> = {
  green: 0x627c35,
  turning: 0x898c37,
  ripe: 0x9fa13c,
};

const GRAVITY = 14.5;
const STONE_SPEED = 17.5;
const MAX_STONE_RANGE = 22;
const PICKUP_RADIUS = 3.2;

function rotateLocalXZ(lx: number, lz: number, yaw: number): { x: number; z: number } {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return { x: lx * c + lz * s, z: -lx * s + lz * c };
}

export class FruitInteractionSystem {
  readonly trees: FruitTreeRecord[] = [];
  readonly fruits: FruitInstance[] = [];
  readonly stones: ThrownStone[] = [];
  private nextStoneId = 1;
  private terrainHeightAt: (x: number, z: number) => number;

  constructor(
    mangoes: readonly PropPlacement[],
    jackfruits: readonly PropPlacement[],
    terrainHeightAt: (x: number, z: number) => number,
    seed = 'coxs-land-fruit',
  ) {
    this.terrainHeightAt = terrainHeightAt;
    const rand = createRandom(hashSeed(seed));

    const registerTrees = (list: readonly PropPlacement[], kind: FruitKind) => {
      const anchors = kind === 'mango' ? MANGO_FRUIT_ANCHORS : JACKFRUIT_FRUIT_ANCHORS;
      for (let ti = 0; ti < list.length; ti++) {
        const p = list[ti];
        const treeId = `${kind}-${ti}`;
        this.trees.push({
          id: treeId,
          kind,
          x: p.x,
          y: p.y,
          z: p.z,
          yaw: p.yaw,
          scale: p.scale,
          canopyCenterY: p.y + (kind === 'mango' ? 4.35 : 2.8) * p.scale,
          canopyRadius: (kind === 'mango' ? 2.85 : 1.75) * p.scale,
        });

        const count = kind === 'mango' ? 4 + Math.floor(rand() * 4) : 2 + Math.floor(rand() * 3);
        for (let fi = 0; fi < count && fi < anchors.length; fi++) {
          const idx = (ti * 3 + fi * 2) % anchors.length;
          const a = anchors[idx];
          const rot = rotateLocalXZ(a.x * p.scale, a.z * p.scale, p.yaw);
          const maturityRoll = rand();
          const maturity: FruitMaturity =
            maturityRoll < 0.28 ? 'green' : maturityRoll < 0.62 ? 'turning' : 'ripe';
          const scaleBase = kind === 'mango' ? 0.78 + rand() * 0.44 : 0.8 + rand() * 0.42;
          const colorHex = kind === 'mango' ? MANGO_COLORS[maturity] : JACKFRUIT_COLORS[maturity];

          this.fruits.push({
            id: `${treeId}-f${fi}`,
            treeId,
            kind,
            maturity,
            colorHex,
            scale: scaleBase * Math.max(0.88, p.scale * 0.96),
            state: 'attached',
            x: p.x + rot.x,
            y: p.y + a.y * p.scale,
            z: p.z + rot.z,
            vx: 0,
            vy: 0,
            vz: 0,
            rotY: rand() * Math.PI * 2,
            rotZ: kind === 'mango' ? 0.12 * (rand() - 0.5) : 0.08 * (rand() - 0.5),
            bounces: 0,
          });
        }
      }
    };

    registerTrees(mangoes, 'mango');
    registerTrees(jackfruits, 'jackfruit');
  }

  /** Returns the nearest fruit-bearing tree with at least one attached fruit within maxDist. */
  findNearestFruitTree(x: number, z: number, maxDist = MAX_STONE_RANGE): FruitTreeRecord | null {
    let best: FruitTreeRecord | null = null;
    let bestDist = maxDist;
    for (let i = 0; i < this.trees.length; i++) {
      const t = this.trees[i];
      const d = Math.hypot(t.x - x, t.z - z);
      if (d > bestDist) continue;
      if (this.hasAttachedFruit(t.id)) {
        best = t;
        bestDist = d;
      }
    }
    return best;
  }

  hasAttachedFruit(treeId: string): boolean {
    for (let i = 0; i < this.fruits.length; i++) {
      const f = this.fruits[i];
      if (f.treeId === treeId && f.state === 'attached') return true;
    }
    return false;
  }

  /** Finds a fallen grounded fruit within pickup range. */
  findNearbyGroundedFruit(x: number, z: number, radius = PICKUP_RADIUS): FruitInstance | null {
    let best: FruitInstance | null = null;
    let bestDist = radius;
    for (let i = 0; i < this.fruits.length; i++) {
      const f = this.fruits[i];
      if (f.state !== 'grounded') continue;
      const d = Math.hypot(f.x - x, f.z - z);
      if (d <= bestDist) {
        best = f;
        bestDist = d;
      }
    }
    return best;
  }

  /** Picks up a nearby fallen fruit and returns nutritional gains for player vitals. */
  collectNearestFruit(x: number, z: number, radius = PICKUP_RADIUS): FruitPickupResult | null {
    const f = this.findNearbyGroundedFruit(x, z, radius);
    if (!f) return null;
    f.state = 'collected';
    const ripeBonus = f.maturity === 'ripe' ? 1.25 : f.maturity === 'turning' ? 1.0 : 0.72;
    if (f.kind === 'mango') {
      return {
        kind: 'mango',
        maturity: f.maturity,
        hungerGain: Math.round(16 * ripeBonus),
        thirstGain: Math.round(12 * ripeBonus),
        staminaGain: Math.round(8 * ripeBonus),
      };
    }
    return {
      kind: 'jackfruit',
      maturity: f.maturity,
      hungerGain: Math.round(28 * ripeBonus),
      thirstGain: Math.round(6 * ripeBonus),
      staminaGain: Math.round(14 * ripeBonus),
    };
  }

  /** Throws a stone along a target point (or automatically aims upward at a nearby fruit tree canopy). */
  throwStoneAt(originX: number, originY: number, originZ: number, targetX: number, targetY: number, targetZ: number): ThrownStone {
    const dx = targetX - originX;
    const dy = targetY - originY;
    const dz = targetZ - originZ;
    const horiz = Math.max(0.5, Math.hypot(dx, dz));
    const flightT = Math.max(0.28, Math.min(1.4, horiz / STONE_SPEED));
    const vx = dx / flightT;
    const vz = dz / flightT;
    // Exact ballistic arc so stone hits canopy height cleanly!
    const vy = (dy + 0.5 * GRAVITY * flightT * flightT) / flightT;

    const stone: ThrownStone = {
      id: this.nextStoneId++,
      x: originX,
      y: originY,
      z: originZ,
      vx,
      vy,
      vz,
      age: 0,
      hitTreeId: null,
    };
    this.stones.push(stone);
    return stone;
  }

  /** Knocks down 1–2 attached fruits from the struck tree with believable outward pop & gravity. */
  knockDownFruitsFromTree(treeId: string, hitDirX = 0, hitDirZ = 0, maxCount = 2): number {
    let knocked = 0;
    for (let i = 0; i < this.fruits.length && knocked < maxCount; i++) {
      const f = this.fruits[i];
      if (f.treeId !== treeId || f.state !== 'attached') continue;
      f.state = 'falling';
      f.vx = hitDirX * (0.9 + knocked * 0.45) + (knocked % 2 === 0 ? 0.55 : -0.55);
      f.vy = 0.65;
      f.vz = hitDirZ * (0.9 + knocked * 0.45) + (knocked === 0 ? 0.3 : -0.45);
      f.bounces = 0;
      knocked += 1;
    }
    return knocked;
  }

  /** Steps flying stones and falling/bouncing fruits. Returns count of fruits newly knocked loose this step. */
  update(dtSeconds: number): { knockedCount: number } {
    const dt = Math.min(0.05, Math.max(0, dtSeconds));
    let knockedCount = 0;
    if (dt === 0) return { knockedCount };

    // 1. Advance thrown stone projectiles & check fruit-bearing tree impacts.
    for (let i = this.stones.length - 1; i >= 0; i--) {
      const s = this.stones[i];
      s.age += dt;
      s.vy -= GRAVITY * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;

      if (!s.hitTreeId) {
        for (let ti = 0; ti < this.trees.length; ti++) {
          const t = this.trees[ti];
          const dx = s.x - t.x;
          const dy = s.y - t.canopyCenterY;
          const dz = s.z - t.z;
          const hitRad = t.canopyRadius + 0.65;
          if (dx * dx + dy * dy + dz * dz <= hitRad * hitRad && this.hasAttachedFruit(t.id)) {
            s.hitTreeId = t.id;
            const dLen = Math.hypot(s.vx, s.vz) || 1;
            knockedCount += this.knockDownFruitsFromTree(t.id, s.vx / dLen, s.vz / dLen, t.kind === 'mango' ? 2 : 1);
            // Stone deflects downward gently after striking branch/fruit.
            s.vx *= 0.2;
            s.vz *= 0.2;
            s.vy = Math.min(s.vy, -1.2);
            break;
          }
        }
      }

      const groundY = this.terrainHeightAt(s.x, s.z);
      if (s.y <= groundY + 0.06 || s.age > 3.5) {
        this.stones.splice(i, 1);
      }
    }

    // 2. Advance falling fruits with gravity, subtle spin, and terrain bounce settling.
    for (let i = 0; i < this.fruits.length; i++) {
      const f = this.fruits[i];
      if (f.state !== 'falling') continue;
      f.vy -= GRAVITY * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.z += f.vz * dt;
      f.rotZ += dt * (f.kind === 'mango' ? 3.8 : 1.9);

      const radius = f.kind === 'mango' ? 0.14 * f.scale : 0.34 * f.scale;
      const groundY = this.terrainHeightAt(f.x, f.z) + radius;
      if (f.y <= groundY) {
        f.y = groundY;
        if (Math.abs(f.vy) > 1.8 && f.bounces < 2) {
          f.vy = -f.vy * (f.kind === 'mango' ? 0.34 : 0.22);
          f.vx *= 0.48;
          f.vz *= 0.48;
          f.bounces += 1;
        } else {
          f.vx = 0;
          f.vy = 0;
          f.vz = 0;
          f.rotZ = Math.PI * 0.46; // rests naturally on its side
          f.state = 'grounded';
        }
      }
    }

    return { knockedCount };
  }
}
