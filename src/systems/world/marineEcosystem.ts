// Pure-TS Bay of Bengal / Cox's Bazar / Saint Martin Underwater Ecosystem & Intertidal Marine Life.
// Zero React, DOM, or Three.js dependencies (strict pure-TS simulation layer).
// All habitat placement, fish containment, and crab grounding query IslandWorld directly.
import { createRandom, hashSeed } from '../../core/random.ts';
import { SEA_LEVEL, type IslandWorld } from './islandWorld.ts';

export type FishSpeciesId =
  | 'ilish_juvenile'
  | 'koral'
  | 'chanda'
  | 'coral_damselfish'
  | 'mullet';

export type CrabSpeciesId = 'ghost_crab' | 'mud_crab';

export type SeabedPropKind = 'coral_rock' | 'pebble_patch' | 'seagrass' | 'algae_tuft';

export type FishSpeciesSpec = {
  id: FishSpeciesId;
  commonName: string;
  scientificName: string;
  baseColorHex: number;
  bellyColorHex: number;
  finColorHex: number;
  bodyLength: number;
  bodyHeight: number;
  bodyWidth: number;
  cruiseSpeed: number;
  burstSpeed: number;
  minDepth: number;
  maxDepth: number;
  floorMargin: number;
  surfaceMargin: number;
};

export type CrabSpeciesSpec = {
  id: CrabSpeciesId;
  commonName: string;
  scientificName: string;
  shellColorHex: number;
  clawColorHex: number;
  legColorHex: number;
  scale: number;
  scuttleSpeed: number;
  fleeSpeed: number;
  minElev: number;
  maxElev: number;
};

/** Locally plausible Bay of Bengal / Cox's Bazar / Saint Martin marine species catalog. */
export const FISH_SPECIES: Record<FishSpeciesId, FishSpeciesSpec> = {
  ilish_juvenile: {
    id: 'ilish_juvenile',
    commonName: 'Juvenile Ilish (Hilsa)',
    scientificName: 'Tenualosa ilisha',
    baseColorHex: 0x8fb3c8,
    bellyColorHex: 0xe6f0f5,
    finColorHex: 0x6b8b9e,
    bodyLength: 0.44,
    bodyHeight: 0.14,
    bodyWidth: 0.055,
    cruiseSpeed: 1.55,
    burstSpeed: 2.9,
    minDepth: 1.35,
    maxDepth: 7.5,
    floorMargin: 0.38,
    surfaceMargin: 0.42,
  },
  koral: {
    id: 'koral',
    commonName: 'Koral (Asian Seabass)',
    scientificName: 'Lates calcarifer',
    baseColorHex: 0x6f8b8f,
    bellyColorHex: 0xd4dde0,
    finColorHex: 0x4f6468,
    bodyLength: 0.62,
    bodyHeight: 0.19,
    bodyWidth: 0.085,
    cruiseSpeed: 1.25,
    burstSpeed: 2.45,
    minDepth: 1.55,
    maxDepth: 8.2,
    floorMargin: 0.44,
    surfaceMargin: 0.48,
  },
  chanda: {
    id: 'chanda',
    commonName: 'Chanda (Glassy Perchlet)',
    scientificName: 'Parambassis ranga',
    baseColorHex: 0x99cbd1,
    bellyColorHex: 0xddf4f5,
    finColorHex: 0xc2b86d,
    bodyLength: 0.24,
    bodyHeight: 0.12,
    bodyWidth: 0.032,
    cruiseSpeed: 0.95,
    burstSpeed: 1.85,
    minDepth: 0.9,
    maxDepth: 4.8,
    floorMargin: 0.26,
    surfaceMargin: 0.3,
  },
  coral_damselfish: {
    id: 'coral_damselfish',
    commonName: 'Coastal Damselfish',
    scientificName: 'Pomacentrus sp.',
    baseColorHex: 0x2681b8,
    bellyColorHex: 0xd4a935,
    finColorHex: 0xe3b838,
    bodyLength: 0.22,
    bodyHeight: 0.11,
    bodyWidth: 0.035,
    cruiseSpeed: 0.9,
    burstSpeed: 1.75,
    minDepth: 0.95,
    maxDepth: 4.5,
    floorMargin: 0.25,
    surfaceMargin: 0.28,
  },
  mullet: {
    id: 'mullet',
    commonName: 'Bata (Flathead Mullet)',
    scientificName: 'Mugil cephalus',
    baseColorHex: 0x6a7d6d,
    bellyColorHex: 0xd8dfd8,
    finColorHex: 0x515f52,
    bodyLength: 0.38,
    bodyHeight: 0.11,
    bodyWidth: 0.055,
    cruiseSpeed: 1.15,
    burstSpeed: 2.25,
    minDepth: 0.85,
    maxDepth: 3.8,
    floorMargin: 0.26,
    surfaceMargin: 0.3,
  },
};

export const CRAB_SPECIES: Record<CrabSpeciesId, CrabSpeciesSpec> = {
  ghost_crab: {
    id: 'ghost_crab',
    commonName: 'Horned Ghost Crab',
    scientificName: 'Ocypode ceratophthalma',
    shellColorHex: 0xd9c7a3,
    clawColorHex: 0xe8d9bc,
    legColorHex: 0xc2af88,
    scale: 1.0,
    scuttleSpeed: 0.55,
    fleeSpeed: 1.55,
    minElev: -0.08,
    maxElev: 1.15,
  },
  mud_crab: {
    id: 'mud_crab',
    commonName: 'Giant Mud Crab',
    scientificName: 'Scylla serrata',
    shellColorHex: 0x4d543b,
    clawColorHex: 0x705136,
    legColorHex: 0x3e4531,
    scale: 1.28,
    scuttleSpeed: 0.38,
    fleeSpeed: 0.95,
    minElev: -0.22,
    maxElev: 0.72,
  },
};

export type SeabedHabitatProp = {
  id: string;
  kind: SeabedPropKind;
  x: number;
  y: number;
  z: number;
  scale: number;
  rotY: number;
  colorHex: number;
};

export type FishState = {
  id: string;
  species: FishSpeciesId;
  schoolId: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  homeX: number;
  homeZ: number;
  homeRadius: number;
  yaw: number;
  pitch: number;
  bankRoll: number;
  speed: number;
  targetSpeed: number;
  tailPhase: number;
  burstTimer: number;
  scaleJitter: number;
};

export type CrabBehaviorState = 'forage' | 'pause' | 'flee' | 'hide';

export type CrabState = {
  id: string;
  species: CrabSpeciesId;
  x: number;
  y: number;
  z: number;
  slopeX: number;
  slopeZ: number;
  yaw: number;
  lateralDir: -1 | 1;
  speed: number;
  gaitPhase: number;
  leftClawWave: number;
  rightClawWave: number;
  state: CrabBehaviorState;
  stateTimer: number;
  shelterX: number;
  shelterZ: number;
  homeX: number;
  homeZ: number;
  hidingAmount: number;
};

export type MarineEcosystemLimits = {
  maxActiveFish: number;
  maxActiveCrabs: number;
};

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function wrapAngle(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/** Splits QualityProfile.maxActiveAnimals cleanly between fish (approx 65%) and intertidal crabs (approx 35%). */
export function splitMarineAnimalBudget(maxActiveAnimals: number): MarineEcosystemLimits {
  const safeTotal = Math.max(4, Math.floor(maxActiveAnimals));
  const maxActiveCrabs = Math.max(2, Math.floor(safeTotal * 0.36));
  const maxActiveFish = Math.max(2, safeTotal - maxActiveCrabs);
  return { maxActiveFish, maxActiveCrabs };
}

/**
 * Pure-TS marine life simulation grounded on IslandWorld.terrainHeightAt(x, z).
 * Enforces deterministic reef/seagrass generation, terrain-safe fish schooling,
 * and lateral-scuttling intertidal crabs that react and hide near coastal rocks.
 */
export class MarineEcosystemSystem {
  readonly seabedProps: SeabedHabitatProp[] = [];
  readonly fish: FishState[] = [];
  readonly crabs: CrabState[] = [];
  readonly world: IslandWorld;

  private activeFishLimit: number;
  private activeCrabLimit: number;
  private simTime = 0;

  constructor(world: IslandWorld, seed = 'coxs-marine-v1', maxActiveAnimals = 16) {
    this.world = world;
    const budget = splitMarineAnimalBudget(maxActiveAnimals);
    this.activeFishLimit = budget.maxActiveFish;
    this.activeCrabLimit = budget.maxActiveCrabs;

    const rng = createRandom(hashSeed(seed));
    this.populateSeabedHabitat(rng);
    this.populateFishSchools(rng);
    this.populateIntertidalCrabs(rng);
  }

  get limits(): MarineEcosystemLimits {
    return { maxActiveFish: this.activeFishLimit, maxActiveCrabs: this.activeCrabLimit };
  }

  setMaxActiveAnimals(maxActiveAnimals: number): void {
    const budget = splitMarineAnimalBudget(maxActiveAnimals);
    this.activeFishLimit = budget.maxActiveFish;
    this.activeCrabLimit = budget.maxActiveCrabs;
  }

  private isNearSouthOrEastCoast(x: number, z: number): boolean {
    return Math.hypot(x, z) > 180;
  }

  private populateSeabedHabitat(rng: () => number): void {
    const reefPalette = [0x6e6a5b, 0x5c645a, 0x7b725e, 0x4f5a55];
    const pebblePalette = [0x857b66, 0x6f6859, 0x928977];
    const grassPalette = [0x2a6946, 0x347a4c, 0x225a3c];
    const algaePalette = [0x3d5c32, 0x4d6b38, 0x5c6633];

    // 1. Coral / limestone reef boulders (Saint Martin rocky shelf feel)
    let placedCoral = 0;
    for (let attempt = 0; attempt < 950 && placedCoral < 68; attempt++) {
      const ang = rng() * Math.PI * 2;
      const dist = 215 + rng() * 195;
      const x = Math.cos(ang) * dist;
      const z = Math.sin(ang) * dist;
      const bedY = this.world.terrainHeightAt(x, z);
      if (bedY > SEA_LEVEL - 0.55 || bedY < -8.2) continue;
      const scale = 0.55 + rng() * 1.15;
      this.seabedProps.push({
        id: `coral-${placedCoral}`,
        kind: 'coral_rock',
        x,
        y: bedY - 0.12 * scale,
        z,
        scale,
        rotY: rng() * Math.PI * 2,
        colorHex: reefPalette[Math.floor(rng() * reefPalette.length)],
      });
      placedCoral++;
    }

    // 2. Submerged coastal pebble/gravel patches
    let placedPebbles = 0;
    for (let attempt = 0; attempt < 950 && placedPebbles < 88; attempt++) {
      const ang = rng() * Math.PI * 2;
      const dist = 205 + rng() * 185;
      const x = Math.cos(ang) * dist;
      const z = Math.sin(ang) * dist;
      const bedY = this.world.terrainHeightAt(x, z);
      if (bedY > SEA_LEVEL - 0.35 || bedY < -6.8) continue;
      this.seabedProps.push({
        id: `pebble-${placedPebbles}`,
        kind: 'pebble_patch',
        x,
        y: bedY - 0.04,
        z,
        scale: 0.45 + rng() * 0.72,
        rotY: rng() * Math.PI * 2,
        colorHex: pebblePalette[Math.floor(rng() * pebblePalette.length)],
      });
      placedPebbles++;
    }

    // 3. Swaying shallow seagrass beds & reef macroalgae tufts
    let placedFlora = 0;
    const coralRocks = this.seabedProps.filter((p) => p.kind === 'coral_rock');
    for (let attempt = 0; attempt < 1100 && placedFlora < 136; attempt++) {
      let x: number;
      let z: number;
      const clusterOnRock = coralRocks.length > 0 && rng() < 0.42;
      if (clusterOnRock) {
        const anchor = coralRocks[Math.floor(rng() * coralRocks.length)];
        const a = rng() * Math.PI * 2;
        const r = 0.8 + rng() * 4.5;
        x = anchor.x + Math.cos(a) * r;
        z = anchor.z + Math.sin(a) * r;
      } else {
        const ang = rng() * Math.PI * 2;
        const dist = 210 + rng() * 165;
        x = Math.cos(ang) * dist;
        z = Math.sin(ang) * dist;
      }
      const bedY = this.world.terrainHeightAt(x, z);
      if (bedY > SEA_LEVEL - 0.42 || bedY < -5.8) continue;
      const isAlgae = clusterOnRock && rng() < 0.45;
      this.seabedProps.push({
        id: `marineflora-${placedFlora}`,
        kind: isAlgae ? 'algae_tuft' : 'seagrass',
        x,
        y: bedY - 0.02,
        z,
        scale: 0.65 + rng() * 0.85,
        rotY: rng() * Math.PI * 2,
        colorHex: isAlgae
          ? algaePalette[Math.floor(rng() * algaePalette.length)]
          : grassPalette[Math.floor(rng() * grassPalette.length)],
      });
      placedFlora++;
    }
  }

  private populateFishSchools(rng: () => number): void {
    // 10 total fish across 3 ecologically appropriate shallow/reef schools (scaled at render time by maxActiveFish).
    const schoolSpecs: Array<{
      id: string;
      species: FishSpeciesId;
      count: number;
      preferredAngle: number;
      radius: number;
    }> = [
      { id: 'school-ilish', species: 'ilish_juvenile', count: 3, preferredAngle: Math.PI * 0.56, radius: 18 },
      { id: 'school-reef', species: 'coral_damselfish', count: 2, preferredAngle: Math.PI * 0.34, radius: 11 },
      { id: 'school-chanda', species: 'chanda', count: 2, preferredAngle: Math.PI * 0.72, radius: 12 },
      { id: 'school-koral', species: 'koral', count: 2, preferredAngle: Math.PI * 0.14, radius: 19 },
      { id: 'school-mullet', species: 'mullet', count: 1, preferredAngle: -Math.PI * 0.15, radius: 14 },
    ];

    let idx = 0;
    for (const sc of schoolSpecs) {
      const spec = FISH_SPECIES[sc.species];
      let homeX = 0;
      let homeZ = 345;
      let found = false;
      for (let attempt = 0; attempt < 220; attempt++) {
        const ang = sc.preferredAngle + (rng() - 0.5) * 0.9;
        const dist = 295 + rng() * 115;
        const tx = Math.cos(ang) * dist;
        const tz = Math.sin(ang) * dist;
        const bedY = this.world.terrainHeightAt(tx, tz);
        const depth = SEA_LEVEL - bedY;
        if (depth >= spec.minDepth + 0.35 && depth <= spec.maxDepth && this.isNearSouthOrEastCoast(tx, tz)) {
          homeX = tx;
          homeZ = tz;
          found = true;
          break;
        }
      }
      if (!found) {
        // Fallback into guaranteed open Bay of Bengal water south of the beach.
        homeX = (rng() - 0.5) * 120;
        homeZ = 415 + rng() * 35;
      }

      const initYaw = rng() * Math.PI * 2;
      for (let k = 0; k < sc.count; k++) {
        const offA = rng() * Math.PI * 2;
        const offR = rng() * 3.8;
        let x = homeX + Math.cos(offA) * offR;
        let z = homeZ + Math.sin(offA) * offR;
        let bedY = this.world.terrainHeightAt(x, z);
        if (SEA_LEVEL - bedY < spec.minDepth) {
          x = homeX;
          z = homeZ;
          bedY = this.world.terrainHeightAt(x, z);
        }
        const safeMinY = bedY + spec.floorMargin;
        const safeMaxY = Math.max(safeMinY + 0.05, SEA_LEVEL - spec.surfaceMargin);
        const y = clamp(SEA_LEVEL - (spec.minDepth * 0.55 + rng() * 1.1), safeMinY, safeMaxY);
        const spd = spec.cruiseSpeed * (0.9 + rng() * 0.25);

        this.fish.push({
          id: `fish-${idx++}`,
          species: sc.species,
          schoolId: sc.id,
          x,
          y,
          z,
          vx: Math.sin(initYaw) * spd,
          vy: 0,
          vz: Math.cos(initYaw) * spd,
          homeX,
          homeZ,
          homeRadius: sc.radius,
          yaw: initYaw,
          pitch: 0,
          bankRoll: 0,
          speed: spd,
          targetSpeed: spd,
          tailPhase: rng() * Math.PI * 2,
          burstTimer: 1.8 + rng() * 4.5,
          scaleJitter: 0.88 + rng() * 0.26,
        });
      }
    }
  }

  private populateIntertidalCrabs(rng: () => number): void {
    // 6 crabs placed strictly in wet-sand & intertidal rocky shelves (scaled at render time by maxActiveCrabs).
    const targets: CrabSpeciesId[] = [
      'ghost_crab',
      'ghost_crab',
      'ghost_crab',
      'ghost_crab',
      'mud_crab',
      'mud_crab',
    ];

    let placed = 0;
    for (const speciesId of targets) {
      const spec = CRAB_SPECIES[speciesId];
      for (let attempt = 0; attempt < 420; attempt++) {
        const ang = rng() * Math.PI * 2;
        const dist = 195 + rng() * 185;
        const x = Math.cos(ang) * dist;
        const z = Math.sin(ang) * dist;
        const h = this.world.terrainHeightAt(x, z);
        const slope = this.world.slopeAt(x, z);
        if (h < spec.minElev || h > spec.maxElev || slope > 0.48) continue;

        const shelterAng = ang + (rng() - 0.5) * 0.35;
        const shelterX = x - Math.cos(shelterAng) * (1.8 + rng() * 2.2);
        const shelterZ = z - Math.sin(shelterAng) * (1.8 + rng() * 2.2);
        const yaw = ang + (rng() - 0.5) * 1.4;
        const sX = (this.world.terrainHeightAt(x + 0.35, z) - this.world.terrainHeightAt(x - 0.35, z)) / 0.7;
        const sZ = (this.world.terrainHeightAt(x, z + 0.35) - this.world.terrainHeightAt(x, z - 0.35)) / 0.7;

        this.crabs.push({
          id: `crab-${placed}`,
          species: speciesId,
          x,
          y: h,
          z,
          slopeX: sX,
          slopeZ: sZ,
          yaw,
          lateralDir: rng() < 0.5 ? -1 : 1,
          speed: 0,
          gaitPhase: rng() * Math.PI * 2,
          leftClawWave: rng() * Math.PI * 2,
          rightClawWave: rng() * Math.PI * 2,
          state: rng() < 0.6 ? 'forage' : 'pause',
          stateTimer: 1.5 + rng() * 3.5,
          shelterX,
          shelterZ,
          homeX: x,
          homeZ: z,
          hidingAmount: 0,
        });
        placed++;
        break;
      }
    }
  }

  /**
   * Advances active schooling fish and articulated intertidal crabs using clamped delta time.
   */
  update(dtSec: number, playerPos?: { x: number; z: number }): void {
    const dt = Math.min(0.05, Math.max(0, dtSec));
    if (dt <= 0) return;
    this.simTime += dt;

    this.updateFish(dt);
    this.updateCrabs(dt, playerPos);
  }

  private updateFish(dt: number): void {
    const activeCount = Math.min(this.fish.length, this.activeFishLimit);

    for (let i = 0; i < activeCount; i++) {
      const f = this.fish[i];
      const spec = FISH_SPECIES[f.species];

      // Periodic realistic acceleration burst / glide cycle.
      f.burstTimer -= dt;
      if (f.burstTimer <= 0) {
        const isBurst = ((i + Math.floor(this.simTime)) % 3) === 0;
        f.targetSpeed = isBurst ? spec.burstSpeed : spec.cruiseSpeed * (0.85 + 0.28 * Math.sin(this.simTime * 0.7 + i));
        f.burstTimer = isBurst ? 0.9 + (i % 3) * 0.25 : 2.6 + (i % 4) * 0.8;
      }

      // Schooling steering (alignment, cohesion, separation within same school).
      let cohX = 0;
      let cohY = 0;
      let cohZ = 0;
      let aliX = 0;
      let aliZ = 0;
      let sepX = 0;
      let sepZ = 0;
      let mates = 0;

      for (let j = 0; j < activeCount; j++) {
        if (i === j) continue;
        const o = this.fish[j];
        const dx = o.x - f.x;
        const dy = o.y - f.y;
        const dz = o.z - f.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < 1e-4) continue;
        if (dSq < 1.35 * 1.35) {
          const d = Math.sqrt(dSq);
          sepX -= (dx / d) * (1.35 - d);
          sepZ -= (dz / d) * (1.35 - d);
        }
        if (o.schoolId === f.schoolId && dSq < 14 * 14) {
          cohX += o.x;
          cohY += o.y;
          cohZ += o.z;
          aliX += o.vx;
          aliZ += o.vz;
          mates++;
        }
      }

      let steerX = sepX * 1.9;
      let steerY = 0;
      let steerZ = sepZ * 1.9;

      if (mates > 0) {
        steerX += (cohX / mates - f.x) * 0.38 + (aliX / mates - f.vx) * 0.55;
        steerY += (cohY / mates - f.y) * 0.35;
        steerZ += (cohZ / mates - f.z) * 0.38 + (aliZ / mates - f.vz) * 0.55;
      }

      // Home reef patrol tether so fish remain near their authentic shallow coastal habitat.
      const hdx = f.homeX - f.x;
      const hdz = f.homeZ - f.z;
      const hDist = Math.hypot(hdx, hdz);
      if (hDist > f.homeRadius) {
        const pull = (hDist - f.homeRadius) * 0.25;
        steerX += (hdx / Math.max(0.01, hDist)) * pull;
        steerZ += (hdz / Math.max(0.01, hDist)) * pull;
      }

      // Forward look-ahead terrain / shallows avoidance (prevents swimming into sand or dry land).
      const probeDist = 2.6;
      const dirX = Math.sin(f.yaw);
      const dirZ = Math.cos(f.yaw);
      const aheadBed = this.world.terrainHeightAt(f.x + dirX * probeDist, f.z + dirZ * probeDist);
      if (SEA_LEVEL - aheadBed < spec.minDepth) {
        // Turn gently toward deeper water (away from gradient + toward home).
        const gx = this.world.terrainHeightAt(f.x + 1.5, f.z) - this.world.terrainHeightAt(f.x - 1.5, f.z);
        const gz = this.world.terrainHeightAt(f.x, f.z + 1.5) - this.world.terrainHeightAt(f.x, f.z - 1.5);
        steerX -= gx * 3.8;
        steerZ -= gz * 3.8;
        steerX += (hdx / Math.max(0.01, hDist)) * 2.2;
        steerZ += (hdz / Math.max(0.01, hDist)) * 2.2;
      }

      // Integrate velocity with smooth turning inertia.
      const curVx = f.vx + steerX * dt;
      const curVz = f.vz + steerZ * dt;
      const curSpd = Math.hypot(curVx, curVz) || 0.01;
      f.speed += (f.targetSpeed - f.speed) * Math.min(1, dt * 2.4);

      const prevYaw = f.yaw;
      const desiredYaw = Math.atan2(curVx, curVz);
      const yawDiff = wrapAngle(desiredYaw - f.yaw);
      const maxTurn = 2.8 * dt;
      f.yaw = wrapAngle(f.yaw + clamp(yawDiff, -maxTurn, maxTurn));

      // Bank body subtly into turns.
      const targetBank = clamp(-yawDiff * 0.45, -0.35, 0.35);
      f.bankRoll += (targetBank - f.bankRoll) * Math.min(1, dt * 5.0);

      f.vx = Math.sin(f.yaw) * f.speed;
      f.vz = Math.cos(f.yaw) * f.speed;
      f.vy = clamp(f.vy + (steerY + Math.sin(this.simTime * 0.9 + i * 1.7) * 0.25) * dt, -0.55, 0.55);

      const nextX = f.x + f.vx * dt;
      const nextZ = f.z + f.vz * dt;
      const nextBed = this.world.terrainHeightAt(nextX, nextZ);

      if (SEA_LEVEL - nextBed >= spec.floorMargin + spec.surfaceMargin + 0.12) {
        f.x = nextX;
        f.z = nextZ;
      } else {
        // Hard containment bounce back into safe deep water.
        f.yaw = wrapAngle(Math.atan2(f.homeX - f.x, f.homeZ - f.z));
        f.vx = Math.sin(f.yaw) * f.speed;
        f.vz = Math.cos(f.yaw) * f.speed;
      }

      const finalBed = this.world.terrainHeightAt(f.x, f.z);
      const minY = finalBed + spec.floorMargin;
      const maxY = Math.max(minY + 0.04, SEA_LEVEL - spec.surfaceMargin);
      f.y = clamp(f.y + f.vy * dt, minY, maxY);

      // Zero vertical velocity if clamped at surface/seabed.
      if (f.y <= minY + 0.005 || f.y >= maxY - 0.005) f.vy *= 0.2;

      const targetPitch = clamp(-f.vy / Math.max(0.4, f.speed), -0.35, 0.35);
      f.pitch += (targetPitch - f.pitch) * Math.min(1, dt * 4.5);

      const turnBoost = Math.abs(wrapAngle(f.yaw - prevYaw)) * 3.0;
      f.tailPhase += dt * (4.6 + f.speed * 4.2 + turnBoost);
      if (curSpd > 0) f.targetSpeed = clamp(f.targetSpeed, spec.cruiseSpeed * 0.72, spec.burstSpeed);
    }
  }

  private updateCrabs(dt: number, playerPos?: { x: number; z: number }): void {
    const activeCount = Math.min(this.crabs.length, this.activeCrabLimit);

    for (let i = 0; i < activeCount; i++) {
      const c = this.crabs[i];
      const spec = CRAB_SPECIES[c.species];

      // Independent organic pincer waving animations.
      c.leftClawWave += dt * (1.7 + (i % 3) * 0.35 + (c.state === 'flee' ? 2.4 : 0));
      c.rightClawWave += dt * (1.45 + ((i + 1) % 3) * 0.32 + (c.state === 'flee' ? 2.1 : 0));

      const pDist = playerPos ? Math.hypot(playerPos.x - c.x, playerPos.z - c.z) : 999;

      if (pDist < 6.5) {
        c.state = 'flee';
        c.stateTimer = 2.0;
      } else if (c.state === 'flee' && pDist > 9.5) {
        c.state = 'hide';
        c.stateTimer = 2.4;
      } else {
        c.stateTimer -= dt;
        if (c.stateTimer <= 0) {
          if (c.state === 'forage') {
            c.state = 'pause';
            c.stateTimer = 1.4 + ((i * 7) % 5) * 0.45;
          } else {
            c.state = 'forage';
            c.lateralDir = c.lateralDir === 1 ? -1 : 1;
            c.stateTimer = 2.2 + ((i * 5) % 4) * 0.75;
          }
        }
      }

      const targetHide = c.state === 'hide' ? 1 : 0;
      c.hidingAmount += (targetHide - c.hidingAmount) * Math.min(1, dt * 4.5);

      let moveSpeed = 0;
      let moveX = 0;
      let moveZ = 0;

      if (c.state === 'flee') {
        const dx = c.shelterX - c.x;
        const dz = c.shelterZ - c.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.35) {
          // Orient carapace perpendicular to escape vector so crab truly runs SIDEWAYS!
          const escAngle = Math.atan2(dx, dz);
          const desiredYaw = wrapAngle(escAngle - c.lateralDir * (Math.PI * 0.5));
          c.yaw = wrapAngle(c.yaw + clamp(wrapAngle(desiredYaw - c.yaw), -5.0 * dt, 5.0 * dt));
          moveX = dx / d;
          moveZ = dz / d;
          moveSpeed = spec.fleeSpeed;
        } else {
          c.state = 'hide';
          c.stateTimer = 2.5;
        }
      } else if (c.state === 'forage') {
        // Gentle lateral scuttle axis perpendicular to carapace facing.
        const latX = Math.cos(c.yaw) * c.lateralDir;
        const latZ = -Math.sin(c.yaw) * c.lateralDir;
        const homeDist = Math.hypot(c.homeX - c.x, c.homeZ - c.z);
        if (homeDist > 5.5) {
          c.lateralDir = c.lateralDir === 1 ? -1 : 1;
        }
        moveX = latX;
        moveZ = latZ;
        moveSpeed = spec.scuttleSpeed;
      }

      c.speed += (moveSpeed - c.speed) * Math.min(1, dt * 7.0);
      if (c.speed > 0.02) {
        const nextX = c.x + moveX * c.speed * dt;
        const nextZ = c.z + moveZ * c.speed * dt;
        const nextH = this.world.terrainHeightAt(nextX, nextZ);
        if (nextH >= spec.minElev && nextH <= spec.maxElev) {
          c.x = nextX;
          c.z = nextZ;
        } else {
          c.lateralDir = c.lateralDir === 1 ? -1 : 1;
        }
        c.gaitPhase += dt * (8.5 + c.speed * 11.5);
      }

      // Strictly re-ground onto live terrainHeightAt & slope normal every tick.
      c.y = this.world.terrainHeightAt(c.x, c.z);
      c.slopeX = (this.world.terrainHeightAt(c.x + 0.35, c.z) - this.world.terrainHeightAt(c.x - 0.35, c.z)) / 0.7;
      c.slopeZ = (this.world.terrainHeightAt(c.x, c.z + 0.35) - this.world.terrainHeightAt(c.x, c.z - 0.35)) / 0.7;
    }
  }
}
