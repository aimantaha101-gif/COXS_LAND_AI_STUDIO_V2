// Package 03 + Environment Correction v0.6.0:
// Deterministic Cox's Bazar-inspired tropical island world with:
// - Clean central freshwater river (no mounds/spikes in or near channel)
// - Preserved walkable bridge with smooth approach ramps
// - Walkable rolling hills (problematic spikes smoothed out)
// - Wide flat Army Camp foundation (58m plateau radius — zero floating corners)
// - Full 54-entry Bangladesh ground vegetation catalog + 10 local tree archetypes
// - Single-source-of-truth solid structures & AABB collision boxes
// Pure TypeScript only: no React, DOM, or Three.js.
import type {
  ChunkCoord,
  ChunkListener,
  ChunkProvider,
  EntityId,
  GameSystem,
  Vec3,
  WorldQuery,
} from '../../core/contracts.ts';
import { createRandom, hashSeed } from '../../core/random.ts';
import {
  getVegetationByBiome,
  type TreeArchetypeId,
  type VegetationBiome,
  type VegetationForm,
} from './bangladeshGroundVegetation.ts';
import {
  CORE_COORDS,
  EXPANDED_OCEAN_BOUND,
  getActiveBridgeCandidate,
  getActiveLargeIslandCandidate,
  getActiveRailwayCandidate,
  pointOnBridgeSegment,
} from './mapCoordinates.ts';
import {
  buildWorldStructures,
  hasSegmentBlockedByBoxes,
  type CollisionBox,
  type WorldStructures,
} from './worldStructures.ts';

export type WorldObstacle = { x: number; z: number; radius: number };

export const SEA_LEVEL = 0;
export const EXPANDED_ISLAND_RADIUS = 380;
export const OCEAN_SWIM_BOUND = EXPANDED_OCEAN_BOUND;

/**
 * Single-source-of-truth macro grass patch field (0..1) and threshold (~43% of total dry land).
 * Pure deterministic math shared by placement, terrain blending, and automated coverage tests.
 */
export const GRASS_MACRO_COVERAGE_THRESHOLD = 0.5;

export function grassMacroCoverageAt(x: number, z: number): number {
  const n1 = Math.sin(x * 0.047 + z * 0.031) * Math.cos(z * 0.053 - x * 0.029);
  const n2 = Math.sin(x * 0.115 - z * 0.092 + 1.7) * Math.cos(x * 0.079 + z * 0.107);
  return Math.max(0, Math.min(1, 0.54 + n1 * 0.34 + n2 * 0.22));
}

export type GrassCoverageMetrics = {
  totalLandAreaM2: number;
  eligibleLandAreaM2: number;
  macroMaskPctOfTotalLand: number;
  macroMaskPctOfEligible: number;
  tuftCount: number;
  bladeFootprintAreaM2: number;
  bladeFootprintPctOfTotalLand: number;
  bladeFootprintPctOfEligible: number;
};

export const RIVER_LEVEL = 0.65;

export const BRIDGE_DEF = {
  centerX: 0,
  centerZ: CORE_COORDS.centralBridge.centerZ,
  lengthX: CORE_COORDS.centralBridge.lengthX,
  widthZ: CORE_COORDS.centralBridge.widthZ,
  deckY: CORE_COORDS.centralBridge.deckY,
} as const;

export const EAST_CHANNEL_BRIDGE_DEF = CORE_COORDS.eastChannelBridge;

export const OFFSHORE_ISLET = {
  x: CORE_COORDS.smallIslet.x,
  z: CORE_COORDS.smallIslet.z,
  radius: CORE_COORDS.smallIslet.radius,
} as const;

// Wide 58m flat plateau comfortably encloses the 72m x 68m Army Camp compound (corner dist 49.5m).
export const ARMY_CAMP_POI = {
  x: CORE_COORDS.armyCamp.x,
  z: CORE_COORDS.armyCamp.z,
  plateauRadius: CORE_COORDS.armyCamp.plateauRadius,
  elevation: CORE_COORDS.armyCamp.elevation,
} as const;

export const AIRPORT_POI = CORE_COORDS.airport;
export const WATERFALL_POI = CORE_COORDS.sitakundaWaterfall;
export const KHAGRACHHARI_POI = CORE_COORDS.khagrachhariMountain;
export const DENSE_JUNGLE_POI = CORE_COORDS.denseJungle;
export const CRASHED_AIRCRAFT_POI = CORE_COORDS.crashedAircraft;

/** Safe, clear photogenic overlook facing north toward the multi-stage Sitakunda waterfall. */
export const WATERFALL_VIEWPOINT = { x: 112, z: -136 } as const;

/** Single-source-of-truth multi-stage downhill waterfall path from Sitakunda summit spring to central river. */
export const WATERFALL_STAGES = {
  spring: { x: 116, z: -222 },
  tributaryLeft: { x: 103, z: -214 },
  tributaryRight: { x: 132, z: -212 },
  upperLip: { x: 121, z: -201 },
  midShelfPool: { x: 125, z: -183, radius: 7.2 },
  lowerLip: { x: 125, z: -175 },
  mainPool: { x: WATERFALL_POI.poolX, z: WATERFALL_POI.poolZ, radius: 12.2 },
  outflowJoinZ: -170,
} as const;

export type FishingZoneType = 'nearShore' | 'reef' | 'deepSea' | 'islet';

export type SurfaceType =
  | 'deepWater'
  | 'shallowWater'
  | 'river'
  | 'beach'
  | 'road'
  | 'campPad'
  | 'grass'
  | 'forest'
  | 'hill'
  | 'rock';

export type PropPlacement = {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  leanX: number;
  leanZ: number;
  tint: number;
};

export type VegetationPlacement = PropPlacement & {
  speciesId: number;
  biome: VegetationBiome;
  form: VegetationForm;
  height: number;
  width: number;
  colorHex: number;
};

export type TreePlacement = PropPlacement & {
  archetype: TreeArchetypeId;
};

export type SummitBuildingDef = {
  readonly id: string;
  readonly label: string;
  readonly mountain: 'sitakunda' | 'khagrachhari';
  readonly cx: number;
  readonly cz: number;
  readonly width: number;
  readonly depth: number;
  readonly wallHeight: number;
  readonly domeRadius: number;
  readonly baseY: number;
  readonly minGroundY: number;
  readonly maxGroundY: number;
  readonly skirtDepth: number;
  readonly yaw: number;
  readonly wallColor: number;
  readonly trimColor: number;
  readonly domeColor: number;
};

export type IslandProps = {
  palms: PropPlacement[];
  casuarinas: PropPlacement[];
  broadleaf: PropPlacement[];
  banyans: PropPlacement[];
  bamboo: PropPlacement[];
  keya: PropPlacement[];
  mangoes: PropPlacement[];
  jackfruits: PropPlacement[];
  trees: PropPlacement[]; // combined legacy reference for tests/counts
  rocks: PropPlacement[];
  beachRocks: PropPlacement[];
  bushes: PropPlacement[];
  grass: PropPlacement[]; // combined legacy reference for tests/counts
  vegetation: VegetationPlacement[];
  reeds: PropPlacement[];
  riverStones: PropPlacement[];
  fernClusters: PropPlacement[];
  hangingVines: PropPlacement[];
  forestLitter: PropPlacement[];
  fallenBranches: PropPlacement[];
  exposedRoots: PropPlacement[];
};

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function hash2D(ix: number, iz: number, seed: number): number {
  let h = (ix * 374761393 + iz * 668265263 + seed * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function valueNoise2D(x: number, z: number, seed: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const u = fx * fx * (3 - 2 * fx);
  const v = fz * fz * (3 - 2 * fz);

  const a = hash2D(ix, iz, seed);
  const b = hash2D(ix + 1, iz, seed);
  const c = hash2D(ix, iz + 1, seed);
  const d = hash2D(ix + 1, iz + 1, seed);

  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm(x: number, z: number, seed: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += valueNoise2D(x * freq, z * freq, seed + i * 1013) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.02;
  }
  return sum / norm;
}

function makeProp(
  x: number,
  y: number,
  z: number,
  rand: () => number,
  minScale: number,
  maxScale: number,
  maxLean = 0,
): PropPlacement {
  return {
    x,
    y,
    z,
    yaw: rand() * Math.PI * 2,
    scale: minScale + rand() * (maxScale - minScale),
    leanX: (rand() - 0.5) * 2 * maxLean,
    leanZ: (rand() - 0.5) * 2 * maxLean,
    tint: rand(),
  };
}

/** Preserved deterministic central jungle river centerline X for any world Z. */
export function riverCenterX(z: number): number {
  return Math.sin(z * 0.014) * 26 + Math.cos(z * 0.008) * 10;
}

/** Deterministic east tidal channel centerline X separating the core mainland from the East Dense Jungle sector. */
export function eastChannelCenterX(z: number): number {
  return 255 + Math.sin(z * 0.016 + 0.5) * 16;
}

/** Smooth downhill outflow stream connecting Sitakunda Waterfall plunge pool (124, -162) directly into the central river center north of Army Camp. */
export function getWaterfallOutflowWaypoints(): Array<{ x: number; z: number }> {
  const startX = WATERFALL_POI.poolX - 5;
  const startZ = WATERFALL_POI.poolZ - 1.5;
  const endZ = WATERFALL_STAGES.outflowJoinZ;
  const endX = riverCenterX(endZ) - 1.5;
  return [
    { x: startX, z: startZ },
    { x: 98, z: -172 },
    { x: 66, z: -183 },
    { x: 26, z: -179 },
    { x: riverCenterX(endZ) + 8, z: -173 },
    { x: endX, z: endZ },
  ];
}

function distToPolylineXZ(x: number, z: number, pts: ReadonlyArray<{ x: number; z: number }>): { dist: number; t: number } {
  let bestDist = Infinity;
  let bestT = 0;
  const segCount = Math.max(1, pts.length - 1);
  for (let i = 0; i < segCount; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const vx = b.x - a.x;
    const vz = b.z - a.z;
    const lenSq = vx * vx + vz * vz || 1;
    const u = clamp(((x - a.x) * vx + (z - a.z) * vz) / lenSq, 0, 1);
    const px = a.x + vx * u;
    const pz = a.z + vz * u;
    const d = Math.hypot(x - px, z - pz);
    if (d < bestDist) {
      bestDist = d;
      bestT = (i + u) / segCount;
    }
  }
  return { dist: bestDist, t: bestT };
}

const WATERFALL_OUTFLOW_PTS = getWaterfallOutflowWaypoints();

function distToSegmentXZ(x: number, z: number, ax: number, az: number, bx: number, bz: number): number {
  const vx = bx - ax;
  const vz = bz - az;
  const lenSq = vx * vx + vz * vz || 1;
  const u = clamp(((x - ax) * vx + (z - az) * vz) / lenSq, 0, 1);
  return Math.hypot(x - (ax + vx * u), z - (az + vz * u));
}

export class IslandWorld implements GameSystem, WorldQuery, ChunkProvider {
  readonly id = 'world.island';
  readonly seed: string;
  readonly seedNum: number;
  readonly radius: number;
  readonly oceanBound: number;
  readonly chunkSize: number;
  readonly spawnPoint: Vec3;
  readonly spawnYaw: number;
  readonly structures: WorldStructures;
  readonly summitBuildings: SummitBuildingDef[];
  readonly props: IslandProps;
  readonly obstacles: WorldObstacle[];

  private summitTargets: Array<{ mountain: 'sitakunda' | 'khagrachhari'; cx: number; cz: number; elev: number }> = [];
  private summitCollisionBoxes: CollisionBox[] = [];
  private openGates = new Set<string>();
  private listeners = new Set<ChunkListener>();
  private loadedChunks = new Set<string>();
  private lastChunkKey = '';
  private getPlayerPos: (() => Vec3 | null) | null = null;

  constructor(seed = 'coxs-land', radius = EXPANDED_ISLAND_RADIUS, chunkSize = 64) {
    this.seed = seed;
    this.seedNum = hashSeed(seed);
    this.radius = radius;
    this.oceanBound = OCEAN_SWIM_BOUND;
    this.chunkSize = chunkSize;

    // Locate the exact true peaks on the smooth domain-warped Sitakunda & Khagrachhari massifs
    // before leveling their small natural rock crests for the two dome-topped summit buildings.
    const sitaPeak = this.findMountainPeak(CORE_COORDS.sitakundaMountain.x, CORE_COORDS.sitakundaMountain.z - 8, 42, 4);
    const khagPeak = this.findMountainPeak(KHAGRACHHARI_POI.x, KHAGRACHHARI_POI.z, 54, 4);
    this.summitTargets = [
      { mountain: 'sitakunda', cx: sitaPeak.x, cz: sitaPeak.z, elev: sitaPeak.y },
      { mountain: 'khagrachhari', cx: khagPeak.x, cz: khagPeak.z, elev: khagPeak.y },
    ];
    this.summitBuildings = this.buildSummitBuildings();
    this.summitCollisionBoxes = this.summitBuildings.map((b) => ({
      id: `col-${b.id}`,
      minX: b.cx - b.width * 0.5,
      maxX: b.cx + b.width * 0.5,
      minZ: b.cz - b.depth * 0.5,
      maxZ: b.cz + b.depth * 0.5,
      minY: b.minGroundY - 1.0,
      maxY: b.baseY + b.wallHeight + b.domeRadius + 1.0,
      tag: 'townBuilding',
    }));

    const spawn = this.computeSafeSpawn();
    this.spawnPoint = spawn.position;
    this.spawnYaw = spawn.yaw;

    this.structures = buildWorldStructures(
      { x: ARMY_CAMP_POI.x, z: ARMY_CAMP_POI.z, elevation: ARMY_CAMP_POI.elevation },
      { x: OFFSHORE_ISLET.x, z: OFFSHORE_ISLET.z },
      (x, z) => this.terrainHeightAt(x, z),
      {
        centerX: riverCenterX(BRIDGE_DEF.centerZ),
        centerZ: BRIDGE_DEF.centerZ,
        lengthX: BRIDGE_DEF.lengthX,
        widthZ: BRIDGE_DEF.widthZ,
        deckY: BRIDGE_DEF.deckY,
      },
    );

    const generated = this.generatePropsAndObstacles();
    this.props = generated.props;
    this.obstacles = generated.obstacles;
    // Army Camp main entrance gate starts open so the player can enter naturally after fighting guards.
    this.openGates.add(this.structures.armyGate.id);
  }

  private findMountainPeak(cx: number, cz: number, searchRadius: number, step: number): Vec3 {
    let bestX = cx;
    let bestZ = cz;
    let bestY = -Infinity;
    for (let dz = -searchRadius; dz <= searchRadius; dz += step) {
      for (let dx = -searchRadius; dx <= searchRadius; dx += step) {
        if (dx * dx + dz * dz > searchRadius * searchRadius) continue;
        const x = cx + dx;
        const z = cz + dz;
        // Keep Sitakunda summit clear of the waterfall spring head.
        if (Math.hypot(x - WATERFALL_STAGES.spring.x, z - WATERFALL_STAGES.spring.z) < 16) continue;
        const y = this.rawTerrainHeightAt(x, z);
        if (y > bestY) {
          bestY = y;
          bestX = x;
          bestZ = z;
        }
      }
    }
    return { x: bestX, y: bestY, z: bestZ };
  }

  private buildSummitBuildings(): SummitBuildingDef[] {
    const specs: Array<{
      id: string;
      label: string;
      mountain: 'sitakunda' | 'khagrachhari';
      width: number;
      depth: number;
      wallHeight: number;
      domeRadius: number;
      yaw: number;
      wallColor: number;
      trimColor: number;
      domeColor: number;
    }> = [
      {
        id: 'summit-sitakunda',
        label: 'Sitakunda Summit Dome Station',
        mountain: 'sitakunda',
        width: 9.6,
        depth: 8.6,
        wallHeight: 4.4,
        domeRadius: 3.15,
        yaw: 0.14,
        wallColor: 0xe6e0d4,
        trimColor: 0x625f58,
        domeColor: 0x4f7696,
      },
      {
        id: 'summit-khagrachhari',
        label: 'Khagrachhari Summit Dome Station',
        mountain: 'khagrachhari',
        width: 10.4,
        depth: 9.2,
        wallHeight: 4.6,
        domeRadius: 3.4,
        yaw: -0.18,
        wallColor: 0xe2dcd0,
        trimColor: 0x5c5a54,
        domeColor: 0x4a7a78,
      },
    ];

    return specs.map((spec) => {
      const target = this.summitTargets.find((t) => t.mountain === spec.mountain)!;
      const hw = spec.width * 0.5 + 0.9;
      const hd = spec.depth * 0.5 + 0.9;
      const samplePts: Array<[number, number]> = [
        [0, 0],
        [-hw, -hd],
        [hw, -hd],
        [-hw, hd],
        [hw, hd],
        [0, -hd],
        [0, hd],
        [-hw, 0],
        [hw, 0],
      ];
      let minGroundY = Infinity;
      let maxGroundY = -Infinity;
      for (const [ox, oz] of samplePts) {
        const gy = this.terrainHeightAt(target.cx + ox, target.cz + oz);
        if (gy < minGroundY) minGroundY = gy;
        if (gy > maxGroundY) maxGroundY = gy;
      }
      // Floor base sits cleanly at highest footprint point (-0.08m contact lip) while heavy stone
      // retaining skirt extends deep beneath the lowest slope corner so zero floating or sinking occurs.
      const baseY = maxGroundY - 0.08;
      const skirtDepth = Math.max(2.6, maxGroundY - minGroundY + 2.8);
      return {
        ...spec,
        cx: target.cx,
        cz: target.cz,
        baseY,
        minGroundY,
        maxGroundY,
        skirtDepth,
      };
    });
  }

  setPlayerPositionReader(reader: () => Vec3 | null): void {
    this.getPlayerPos = reader;
  }

  setGateOpen(gateId: string, open: boolean): void {
    if (open) this.openGates.add(gateId);
    else this.openGates.delete(gateId);
  }

  isGateOpen(gateId: string): boolean {
    return this.openGates.has(gateId);
  }

  getActiveCollisionBoxes(): CollisionBox[] {
    const base =
      this.openGates.size === 0
        ? this.structures.collisionBoxes
        : this.structures.collisionBoxes.filter((b) => !b.gateId || !this.openGates.has(b.gateId));
    return this.summitCollisionBoxes.length > 0 ? base.concat(this.summitCollisionBoxes) : base;
  }

  /** True when (x, z) lies on the walkable central bridge deck above the central river. */
  isOnBridge(x: number, z: number): boolean {
    const cx = riverCenterX(BRIDGE_DEF.centerZ);
    return (
      Math.abs(x - cx) <= BRIDGE_DEF.lengthX * 0.5 &&
      Math.abs(z - BRIDGE_DEF.centerZ) <= BRIDGE_DEF.widthZ * 0.5
    );
  }

  /** True when (x, z) lies on the East Channel Bridge leading into the Dense Jungle sector. */
  isOnEastBridge(x: number, z: number): boolean {
    return (
      Math.abs(x - EAST_CHANNEL_BRIDGE_DEF.centerX) <= EAST_CHANNEL_BRIDGE_DEF.lengthX * 0.5 &&
      Math.abs(z - EAST_CHANNEL_BRIDGE_DEF.centerZ) <= EAST_CHANNEL_BRIDGE_DEF.widthZ * 0.5
    );
  }

  /** True when (x, z) lies on the provisional Sea Bridge to the active Large Offshore Island candidate. */
  isOnLargeIslandBridge(x: number, z: number): boolean {
    const br = getActiveBridgeCandidate();
    return pointOnBridgeSegment(x, z, br.from, br.to, br.width * 0.5, 2).onBridge;
  }

  /** True inside the natural east tidal water channel between core mainland and East Dense Jungle. */
  isEastChannelWater(x: number, z: number): boolean {
    if (this.isOnEastBridge(x, z)) return false;
    if (z < -265 || z > 180) return false;
    const dist = Math.abs(x - eastChannelCenterX(z));
    if (dist > 14.5) return false;
    return this.terrainHeightAt(x, z) < SEA_LEVEL + 0.12;
  }

  /** True inside the carved central freshwater river channel, mountain waterfall pool, & sea estuary. */
  isRiverWater(x: number, z: number): boolean {
    if (this.isOnBridge(x, z) || this.isOnEastBridge(x, z)) return false;
    if (this.isEastChannelWater(x, z)) return true;
    // Sitakunda waterfall plunge pool
    if (Math.hypot(x - WATERFALL_POI.poolX, z - WATERFALL_POI.poolZ) < 12.5) {
      return this.terrainHeightAt(x, z) < RIVER_LEVEL + 0.25;
    }
    // Carved downhill outflow stream connecting Sitakunda plunge pool to the central river.
    const wfOut = distToPolylineXZ(x, z, WATERFALL_OUTFLOW_PTS);
    if (wfOut.dist < 5.2 && this.terrainHeightAt(x, z) < RIVER_LEVEL + 0.35) {
      return true;
    }
    if (z < -175 || z > 385) return false;
    const dist = Math.abs(x - riverCenterX(z));
    const estuaryFlare = z > 190 ? smoothstep(190, 340, z) * 20.5 : 0;
    const halfWidth = 9.2 + Math.sin(z * 0.04) * 1.1 + estuaryFlare;
    if (dist > halfWidth) return false;
    return this.terrainHeightAt(x, z) < (z > 240 ? Math.max(SEA_LEVEL, RIVER_LEVEL * (1 - smoothstep(235, 310, z))) : RIVER_LEVEL);
  }

  /** True along main coastal asphalt loop, Cox's Bazar town roads, Airport road, Mountain pass & Jungle trail. */
  isRoad(x: number, z: number): boolean {
    // Dolphin Mor circular roundabout ring.
    const dmDist = Math.hypot(x - CORE_COORDS.dolphinMor.x, z - CORE_COORDS.dolphinMor.z);
    if (dmDist >= 6.4 && dmDist <= 14.5) return true;
    // Airport main runway / apron surface.
    if (
      Math.abs(x - AIRPORT_POI.cx) < AIRPORT_POI.runwayWidth * 0.55 &&
      Math.abs(z - AIRPORT_POI.cz) < AIRPORT_POI.runwayLength * 0.5
    ) {
      return true;
    }
    // East-west jungle road passing cleanly across the bridge.
    if (Math.abs(z - BRIDGE_DEF.centerZ) < 3.8 && Math.abs(x) < this.radius * 0.72) return true;
    // North-south Army Camp access road connecting cleanly to the open southern gate.
    const distCampX = Math.abs(x - (ARMY_CAMP_POI.x + Math.sin((z + 30) * 0.025) * 4.0));
    if (distCampX < 4.5 && z >= ARMY_CAMP_POI.z + 32 && z <= BRIDGE_DEF.centerZ) return true;
    // Kolatoli Beach Road running through Dolphin Mor & Sugandha Point.
    if (Math.abs(z - 135) < 4.8 && x >= -248 && x <= -68) return true;
    // Marine Drive coastal strip running past Laboni/Sugandha/Dolphin Mor.
    if (Math.abs(x - (-190 + (z - 54) * 0.72)) < 4.5 && z >= 52 && z <= 174) return true;
    // Airport link road from Laboni / Residential West up to Airport terminal.
    const aptT = clamp((54 - z) / 170, 0, 1);
    const aptRoadX = -195 + (-342 - -195) * aptT;
    if (z >= -130 && z <= 58 && Math.abs(x - aptRoadX) < 5.0) return true;
    // East channel road connecting mainland bridge road -> East Channel Bridge -> jungle trail.
    if (Math.abs(z - EAST_CHANNEL_BRIDGE_DEF.centerZ) < 4.2 && x >= 150 && x <= 385) return true;
    // Provisional railway station connector road.
    const rail = getActiveRailwayCandidate();
    if (Math.hypot(x - rail.x, z - rail.z) < 16) return true;
    // Coastal loop band (core mainland).
    const d = Math.hypot(x * 0.94, z * 0.88) / this.radius;
    return d >= 0.71 && d <= 0.745;
  }

  /** True inside any building footprint, Army Camp/Airport compound, or summit building pad. */
  isInsideStructureFootprint(x: number, z: number): boolean {
    const rects = this.structures.exclusionRects;
    for (let i = 0; i < rects.length; i++) {
      const r = rects[i];
      if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) return true;
    }
    for (let i = 0; i < this.summitTargets.length; i++) {
      const st = this.summitTargets[i];
      if (Math.hypot(x - st.cx, z - st.cz) < 11.5) return true;
    }
    return false;
  }

  /** Raw ground height WITHOUT bridge deck override or summit pads (used to find true natural peaks). */
  private rawTerrainHeightAt(x: number, z: number): number {
    // Core existing island silhouette (PRESERVED).
    const wx = x * 0.92;
    const wz = z * 0.86;
    const baseDist = Math.hypot(wx, wz) / this.radius;
    const coastNoise = (fbm(x * 0.0045, z * 0.0045, this.seedNum + 17, 3) - 0.5) * 0.28;
    const southCurve = z > 40 ? smoothstep(40, 290, z) * 0.055 + Math.sin(x * 0.011) * 0.045 : 0;
    const coreDist = baseDist + coastNoise + southCurve;

    // ── 3 NEW CONNECTED WORLD SECTORS (expanding mainland to ~2x previous playable land area) ──
    // Sector 1: Northwest Airport & Coastal Residential Sector
    const s1Dist = Math.hypot((x + 412) / 268, (z + 102) / 265) + coastNoise * 0.5;
    // Sector 2: North Khagrachhari Highland Sector (connects to Sitakunda massif)
    const s2Dist = Math.hypot((x + 60) / 365, (z + 415) / 238) + coastNoise * 0.45;
    // Sector 3: East Dense Jungle & Crash Sector (separated by East Tidal Channel, keeps SE islet clear!)
    const s3Dist = Math.hypot((x - 426) / 228, (z + 92) / 226) + coastNoise * 0.4;

    const dist = Math.min(coreDist, s1Dist, s2Dist, s3Dist);

    const landMask = 1 - smoothstep(0.68, 1.01, dist);
    const shelf = 1 - smoothstep(0.88, 1.24, dist);

    // River corridor suppression: keeps river channel & estuary clean while hills rise naturally beyond banks.
    const rDist = z >= -185 && z <= 385 ? Math.abs(x - riverCenterX(z)) : 999;
    const riverHillSuppress = smoothstep(20, 52, rDist);

    const beachLift = landMask * 2.65;
    const roll = fbm(x * 0.0062, z * 0.0062, this.seedNum + 53, 4);
    const broadRelief = (fbm(x * 0.012, z * 0.012, this.seedNum + 97, 4) - 0.5) * 2.0;
    const mediumRelief = (fbm(x * 0.034, z * 0.034, this.seedNum + 127, 3) - 0.5) * 1.05;
    const fineRelief = (fbm(x * 0.072, z * 0.072, this.seedNum + 163, 2) - 0.5) * 0.42;
    const detail = broadRelief + mediumRelief + fineRelief;
    const inlandMask = smoothstep(0.14, 0.48, 1 - dist);
    const hills = inlandMask * Math.pow(roll, 1.32) * 15.5 * riverHillSuppress;

    // Gentle walkable western highland hill flanking the jungle valley.
    const ridgeDist = Math.hypot(x + 155, z + 55) / (this.radius * 0.42);
    const ridge =
      (1 - smoothstep(0.08, 1.0, ridgeDist)) *
      (13.5 + fbm(x * 0.012, z * 0.012, this.seedNum + 211, 4) * 12.0) *
      riverHillSuppress;

    // Sitakunda Mountain massif (smooth domain-warped geological ridges, broad shoulders & natural rear slopes —
    // zero atan2 starburst pinwheels, zero abrupt vertical holes or spikes!).
    const skWarpX = (fbm(x * 0.0045, z * 0.0045, this.seedNum + 701, 3) - 0.5) * 44;
    const skWarpZ = (fbm(x * 0.0045, z * 0.0045, this.seedNum + 733, 3) - 0.5) * 38;
    const massifDx = (x + skWarpX - CORE_COORDS.sitakundaMountain.x) / CORE_COORDS.sitakundaMountain.rx;
    const massifDz = (z + skWarpZ - CORE_COORDS.sitakundaMountain.z) / CORE_COORDS.sitakundaMountain.rz;
    const massifDist = Math.hypot(massifDx, massifDz);
    const massifEnv = Math.pow(1 - smoothstep(0.0, 1.08, massifDist), 1.35);
    const skBroad = fbm((x + skWarpX * 0.5) * 0.0068, (z + skWarpZ * 0.5) * 0.0068, this.seedNum + 769, 4);
    const skRidgeRaw = 1 - Math.abs(fbm((x + skWarpX) * 0.0092, (z + skWarpZ) * 0.0092, this.seedNum + 809, 3) * 2 - 1);
    const skRidgeSmooth = skRidgeRaw * skRidgeRaw * (3 - 2 * skRidgeRaw);
    const skSpur = Math.sin(massifDx * 2.4 + skBroad * 2.1) * Math.cos(massifDz * 2.1 - skBroad * 1.8) * 0.5 + 0.5;
    const skMidGully = (1 - smoothstep(0.22, 0.85, massifDist)) * smoothstep(0.18, 0.35, massifDist);
    const sitakundaMassif =
      massifEnv *
      (28.0 + skRidgeSmooth * 17.0 + skBroad * 9.5 + skSpur * 5.2 * (0.45 + skMidGully * 0.55)) *
      smoothstep(24, 62, rDist);

    // Khagrachhari Mountain massif in the northern Sector 2 highlands (tallest range with broad smooth shoulders,
    // natural ridgelines, valleys, and balanced front/rear silhouettes).
    const khWarpX = (fbm(x * 0.004, z * 0.004, this.seedNum + 1231, 3) - 0.5) * 52;
    const khWarpZ = (fbm(x * 0.004, z * 0.004, this.seedNum + 1277, 3) - 0.5) * 44;
    const khDx = (x + khWarpX - KHAGRACHHARI_POI.x) / KHAGRACHHARI_POI.rx;
    const khDz = (z + khWarpZ - KHAGRACHHARI_POI.z) / KHAGRACHHARI_POI.rz;
    const khDist = Math.hypot(khDx, khDz);
    const khEnv = Math.pow(1 - smoothstep(0.0, 1.08, khDist), 1.32);
    const khBroad = fbm((x + khWarpX * 0.5) * 0.0062, (z + khWarpZ * 0.5) * 0.0062, this.seedNum + 1307, 4);
    const khRidgeRaw = 1 - Math.abs(fbm((x + khWarpX) * 0.0082, (z + khWarpZ) * 0.0082, this.seedNum + 1361, 3) * 2 - 1);
    const khRidgeSmooth = khRidgeRaw * khRidgeRaw * (3 - 2 * khRidgeRaw);
    const khSpur = Math.sin(khDx * 2.1 - khBroad * 1.9) * Math.cos(khDz * 2.3 + khBroad * 1.6) * 0.5 + 0.5;
    const khMidGully = (1 - smoothstep(0.24, 0.88, khDist)) * smoothstep(0.18, 0.36, khDist);
    const khagrachhariMassif =
      khEnv *
      (34.0 + khRidgeSmooth * 20.5 + khBroad * 10.5 + khSpur * 5.8 * (0.45 + khMidGully * 0.55));

    // Secondary northwest green ridge smoothly connecting Sitakunda & Khagrachhari.
    const nwDist = Math.hypot((x + 110) / 135, (z + 205) / 108);
    const nwEnv = Math.pow(1 - smoothstep(0.05, 1.05, nwDist), 1.35);
    const nwRidgeNoise = fbm(x * 0.0085, z * 0.0085, this.seedNum + 911, 3);
    const nwMassif = nwEnv * (10.0 + nwRidgeNoise * 16.5) * riverHillSuppress;

    // Rugged jungle hills inside East Dense Jungle sector around crashed aircraft.
    const djDist = Math.hypot((x - DENSE_JUNGLE_POI.x) / 155, (z - DENSE_JUNGLE_POI.z) / 150);
    const djEnv = 1 - smoothstep(0.25, 1.02, djDist);
    const djHills = djEnv * (4.5 + fbm(x * 0.014, z * 0.014, this.seedNum + 1451, 3) * 9.5);

    const seabed = -8.8 * (1 - shelf) - 1.9 * (shelf * (1 - landMask));
    let h =
      seabed +
      beachLift +
      hills +
      ridge +
      sitakundaMassif +
      khagrachhariMassif +
      nwMassif +
      djHills +
      detail * inlandMask * riverHillSuppress;

    // Gently level the Cox's Bazar coastal district strip (Dolphin Mor, Kolatoli, Sugandha, Laboni, Market, Residential).
    if (x >= -330 && x <= -70 && z >= 18 && z <= 188) {
      const tx = Math.min(smoothstep(-330, -295, x), 1 - smoothstep(-92, -70, x));
      const tz = Math.min(smoothstep(18, 48, z), 1 - smoothstep(160, 188, z));
      const townFlatten = tx * tz * 0.8;
      h = h * (1 - townFlatten) + 2.9 * townFlatten;
    }

    // Flat plateau for Cox's Bazar Airport (runway, apron, terminal, tower, hangar).
    const axDx = Math.abs(x - AIRPORT_POI.cx);
    const axDz = Math.abs(z - AIRPORT_POI.cz);
    if (axDx < AIRPORT_POI.plateWidth * 0.5 + 34 && axDz < AIRPORT_POI.plateDepth * 0.5 + 34) {
      const bx = 1 - smoothstep(AIRPORT_POI.plateWidth * 0.5, AIRPORT_POI.plateWidth * 0.5 + 34, axDx);
      const bz = 1 - smoothstep(AIRPORT_POI.plateDepth * 0.5, AIRPORT_POI.plateDepth * 0.5 + 34, axDz);
      const aptFlat = bx * bz;
      h = h * (1 - aptFlat) + AIRPORT_POI.elevation * aptFlat;
    }

    // Gentle flat pad around provisional Railway Station candidate so station sits solidly.
    const rail = getActiveRailwayCandidate();
    const railDist = Math.hypot(x - rail.x, z - rail.z);
    if (railDist < 48) {
      const rt = 1 - smoothstep(26, 48, railDist);
      h = h * (1 - rt) + 4.4 * rt;
    }

    // Slight clearing dip right at the Crashed Aircraft skid zone.
    const crashDist = Math.hypot(x - CRASHED_AIRCRAFT_POI.x, z - CRASHED_AIRCRAFT_POI.z);
    if (crashDist < 26) {
      const ct = 1 - smoothstep(10, 26, crashDist);
      h = h * (1 - ct) + 8.6 * ct;
    }

    // Smaller offshore Saint Martin-inspired tropical islet (PRESERVED).
    const isoDist = Math.hypot(x - OFFSHORE_ISLET.x, z - OFFSHORE_ISLET.z) / OFFSHORE_ISLET.radius;
    if (isoDist < 1.35) {
      const isoMask = 1 - smoothstep(0.45, 1.05, isoDist);
      const isoBump = fbm(x * 0.025, z * 0.025, this.seedNum + 577, 3) * 3.8;
      const isoH = -6 + isoMask * (8.4 + isoBump);
      if (isoH > h) h = isoH;
    }

    // Provisional Large Offshore Island (~5.5–6.5% of expanded mainland area — awaiting owner approval).
    const li = getActiveLargeIslandCandidate();
    const dlx = x - li.cx;
    const dlz = z - li.cz;
    const cosR = Math.cos(li.rotationRad);
    const sinR = Math.sin(li.rotationRad);
    const rlx = (dlx * cosR + dlz * sinR) / li.rx;
    const rlz = (-dlx * sinR + dlz * cosR) / li.rz;
    const liNoise = (fbm(x * 0.008, z * 0.008, this.seedNum + 1609, 3) - 0.5) * 0.2;
    const liDist = Math.hypot(rlx, rlz) + liNoise;
    if (liDist < 1.28) {
      const liMask = 1 - smoothstep(0.56, 1.02, liDist);
      const liHills = fbm(x * 0.015, z * 0.015, this.seedNum + 1693, 3) * 11.5 * liMask;
      const liH = -7.2 + liMask * (11.2 + liHills);
      if (liH > h) h = liH;
    }

    // Carve natural East Tidal Water Channel separating East Dense Jungle from the core mainland.
    if (z >= -265 && z <= 180) {
      const chDist = Math.abs(x - eastChannelCenterX(z));
      const chEndT = Math.min(smoothstep(-265, -215, z), 1 - smoothstep(130, 180, z));
      const chBlend = (1 - smoothstep(10.5, 24.0, chDist)) * chEndT;
      if (chBlend > 0) {
        const bankT = smoothstep(10.5, 24.0, chDist);
        const target = -2.2 + bankT * 4.2;
        h = h * (1 - chBlend) + target * chBlend;
      }
    }

    // Cleanly carve central freshwater river ALL THE WAY into the Bay of Bengal with a flaring estuary mouth!
    if (z >= -178 && z <= 385) {
      const estuaryT = smoothstep(190, 345, z);
      const innerHalf = 7.6 + estuaryT * 18.5;
      const outerHalf = 20.8 + estuaryT * 28.0;
      const rBlend = 1 - smoothstep(innerHalf, outerHalf, rDist);
      const riverStart = smoothstep(-178, -140, z);
      const carve = rBlend * riverStart;
      if (carve > 0) {
        const bankT = smoothstep(innerHalf, outerHalf, rDist);
        const rippleBed = (fbm(x * 0.07, z * 0.07, this.seedNum + 419, 2) - 0.5) * 0.35;
        const bedDepth = -1.05 - estuaryT * 2.75 + rippleBed;
        const bankHeight = (1 - estuaryT) * 3.35 + estuaryT * 1.4;
        const target = bedDepth + bankT * bankHeight;
        h = h * (1 - carve) + target * carve;
      }
    }

    // Carve Sitakunda waterfall plunge pool right at cliff base.
    const wfPoolDist = Math.hypot(x - WATERFALL_POI.poolX, z - WATERFALL_POI.poolZ);
    if (wfPoolDist < 22) {
      const pt = 1 - smoothstep(9.5, 22, wfPoolDist);
      const target = wfPoolDist < 10 ? -0.9 : 1.6;
      h = h * (1 - pt) + target * pt;
    }

    // Smooth central bridge approach ramps.
    const bridgeCx = riverCenterX(BRIDGE_DEF.centerZ);
    const dzBridge = Math.abs(z - BRIDGE_DEF.centerZ);
    if (dzBridge < BRIDGE_DEF.widthZ * 1.15) {
      const dxEnd = Math.abs(x - bridgeCx) - BRIDGE_DEF.lengthX * 0.5;
      if (dxEnd >= -1.0 && dxEnd <= 16.0) {
        const rampX = 1 - smoothstep(0, 16, Math.max(0, dxEnd));
        const rampZ = 1 - smoothstep(BRIDGE_DEF.widthZ * 0.5, BRIDGE_DEF.widthZ * 1.15, dzBridge);
        const rampBlend = rampX * rampZ;
        h = h * (1 - rampBlend) + (BRIDGE_DEF.deckY - 0.08) * rampBlend;
      }
    }

    // Smooth East Channel Bridge approach ramps.
    const dzEastBr = Math.abs(z - EAST_CHANNEL_BRIDGE_DEF.centerZ);
    if (dzEastBr < EAST_CHANNEL_BRIDGE_DEF.widthZ * 1.2) {
      const dxEnd = Math.abs(x - EAST_CHANNEL_BRIDGE_DEF.centerX) - EAST_CHANNEL_BRIDGE_DEF.lengthX * 0.5;
      if (dxEnd >= -1.0 && dxEnd <= 14.0) {
        const rampX = 1 - smoothstep(0, 14, Math.max(0, dxEnd));
        const rampZ = 1 - smoothstep(EAST_CHANNEL_BRIDGE_DEF.widthZ * 0.5, EAST_CHANNEL_BRIDGE_DEF.widthZ * 1.2, dzEastBr);
        const rampBlend = rampX * rampZ;
        h = h * (1 - rampBlend) + (EAST_CHANNEL_BRIDGE_DEF.deckY - 0.08) * rampBlend;
      }
    }

    // Wide flat Army Camp foundation plateau (58m radius, gentle skirt to 88m — zero floating corners!).
    const campDist = Math.hypot(x - ARMY_CAMP_POI.x, z - ARMY_CAMP_POI.z);
    if (campDist < ARMY_CAMP_POI.plateauRadius + 30) {
      const t = 1 - smoothstep(ARMY_CAMP_POI.plateauRadius, ARMY_CAMP_POI.plateauRadius + 30, campDist);
      h = h * (1 - t) + ARMY_CAMP_POI.elevation * t;
    }

    // Re-carve Sitakunda waterfall plunge pool, middle rock shelf, outflow stream & viewpoint terrace
    // after plateau so the entire multi-stage cascade flows continuously downhill into the central river.
    const wfPoolAfter = Math.hypot(x - WATERFALL_POI.poolX, z - WATERFALL_POI.poolZ);
    if (wfPoolAfter < 19.5) {
      const pt = 1 - smoothstep(8.5, 19.5, wfPoolAfter);
      const target = wfPoolAfter < 9.5 ? -0.9 : 1.4;
      h = h * (1 - pt) + target * pt;
    }

    // Carve smooth downhill outflow stream valley connecting plunge pool -> central river center (strictly outside Army Camp plateau!).
    if (z >= -212 && z <= -146 && x >= -34 && x <= 134 && campDist > ARMY_CAMP_POI.plateauRadius + 1.0) {
      const wfOut = distToPolylineXZ(x, z, WATERFALL_OUTFLOW_PTS);
      const outerR = Math.min(34.0, 14.0 + Math.max(0, h - 4.0) * 0.55);
      if (wfOut.dist < outerR) {
        const campGuard = smoothstep(ARMY_CAMP_POI.plateauRadius + 1.0, ARMY_CAMP_POI.plateauRadius + 18.0, campDist);
        const chBlend = (1 - smoothstep(3.5, outerR, wfOut.dist)) * campGuard;
        h = h * (1 - chBlend) + -0.35 * chBlend;
      }
    }

    // Gentle natural middle rock shelf basin at Sitakunda waterfall mid-stage so pool sits naturally in rock
    // without pulling the upper waterfall ledge (WATERFALL_POI at 126,-186) below 25m.
    const midPoolDist = Math.hypot(x - WATERFALL_STAGES.midShelfPool.x, z - WATERFALL_STAGES.midShelfPool.z);
    if (midPoolDist < 9.5 && z > -185 && campDist > ARMY_CAMP_POI.plateauRadius + 3) {
      const southFade = smoothstep(-185, -180.5, z);
      const mt = (1 - smoothstep(4.2, 9.5, midPoolDist)) * southFade;
      const shelfTarget = Math.min(h, Math.max(12.2, 14.8 - (1 - midPoolDist / 9.5) * 1.4));
      h = h * (1 - mt * 0.58) + shelfTarget * (mt * 0.58);
    }

    // Subtle recessed flat photogenic rock overlook terrace facing the waterfall (strictly outside Army Camp plateau!).
    const vpDist = Math.hypot(x - WATERFALL_VIEWPOINT.x, z - WATERFALL_VIEWPOINT.z);
    if (vpDist < 14 && campDist > ARMY_CAMP_POI.plateauRadius + 2) {
      const vt = 1 - smoothstep(5.5, 14, vpDist);
      h = h * (1 - vt) + 2.65 * vt;
    }

    return h;
  }

  /** Raw ground height WITHOUT bridge deck override (includes smooth natural rock summit crests). */
  terrainHeightAt(x: number, z: number): number {
    let h = this.rawTerrainHeightAt(x, z);
    for (let i = 0; i < this.summitTargets.length; i++) {
      const st = this.summitTargets[i];
      const d = Math.hypot(x - st.cx, z - st.cz);
      if (d < 24) {
        const t = 1 - smoothstep(8.2, 24, d);
        h = h * (1 - t) + st.elev * t;
      }
    }
    return h;
  }

  /** Walkable height including all bridge decks so PlayerSystem walks smoothly over water channels. */
  heightAt(x: number, z: number): number {
    if (this.isOnBridge(x, z)) {
      return Math.max(BRIDGE_DEF.deckY, this.terrainHeightAt(x, z));
    }
    if (this.isOnEastBridge(x, z)) {
      return Math.max(EAST_CHANNEL_BRIDGE_DEF.deckY, this.terrainHeightAt(x, z));
    }
    if (this.isOnLargeIslandBridge(x, z)) {
      const br = getActiveBridgeCandidate();
      return Math.max(br.deckY, this.terrainHeightAt(x, z));
    }
    return this.terrainHeightAt(x, z);
  }

  slopeAt(x: number, z: number): number {
    const e = 1.6;
    const hx = this.terrainHeightAt(x + e, z) - this.terrainHeightAt(x - e, z);
    const hz = this.terrainHeightAt(x, z + e) - this.terrainHeightAt(x, z - e);
    return Math.hypot(hx, hz) / (2 * e);
  }

  surfaceAt(x: number, z: number): SurfaceType {
    if (Math.hypot(x - ARMY_CAMP_POI.x, z - ARMY_CAMP_POI.z) < ARMY_CAMP_POI.plateauRadius - 2) {
      return 'campPad';
    }
    const h = this.terrainHeightAt(x, z);
    if (this.isRiverWater(x, z)) return 'river';
    if (h < -2.4) return 'deepWater';
    if (h < SEA_LEVEL - 0.04) return 'shallowWater';
    if (this.isRoad(x, z)) return 'road';
    const slope = this.slopeAt(x, z);
    if (h < 2.4 && slope < 0.36) return 'beach';
    if (slope > 0.65 || h > 20.5) return 'rock';
    if (h > 11.5) return 'hill';
    const grove = fbm(x * 0.012, z * 0.012, this.seedNum + 313, 2);
    return grove > 0.48 ? 'forest' : 'grass';
  }

  isWater(x: number, z: number): boolean {
    if (this.isOnBridge(x, z) || this.isOnEastBridge(x, z) || this.isOnLargeIslandBridge(x, z)) return false;
    if (this.isRiverWater(x, z) || this.isEastChannelWater(x, z)) return true;
    return this.terrainHeightAt(x, z) < SEA_LEVEL - 0.04;
  }

  fishingZoneAt(x: number, z: number): FishingZoneType | null {
    const isoDist = Math.hypot(x - OFFSHORE_ISLET.x, z - OFFSHORE_ISLET.z);
    if (isoDist >= OFFSHORE_ISLET.radius - 6 && isoDist <= OFFSHORE_ISLET.radius + 45) return 'islet';
    const h = this.terrainHeightAt(x, z);
    if (h >= SEA_LEVEL + 0.6) return null;
    if (h < -4.5) return 'deepSea';
    if (h < -1.8) return 'reef';
    return 'nearShore';
  }

  nearby(_position: Vec3, _radius: number): EntityId[] {
    return [];
  }

  hasLineOfSight(from: Vec3, to: Vec3): boolean {
    const steps = 12;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const sx = from.x + (to.x - from.x) * t;
      const sy = from.y + (to.y - from.y) * t;
      const sz = from.z + (to.z - from.z) * t;
      if (this.terrainHeightAt(sx, sz) > sy) return false;
    }
    return true;
  }

  /**
   * Returns true if terrain OR any active solid building/compound wall/closed gate
   * blocks line-of-sight or gunfire between two world positions.
   */
  hasCoverBetween(from: Vec3, to: Vec3): boolean {
    if (!this.hasLineOfSight(from, to)) return true;
    return hasSegmentBlockedByBoxes(
      from.x,
      from.y,
      from.z,
      to.x,
      to.y,
      to.z,
      this.getActiveCollisionBoxes(),
    );
  }

  /**
   * Vegetation-based stealth/concealment factor in [0..1] derived from live placed flora
   * (bushes, damp ferns, broadleaf/bamboo canopy, mango/jackfruit groves, tall grass).
   * Paved roads, bridges, water, and the open Army Camp concrete pad provide zero concealment.
   */
  getConcealmentAt(x: number, z: number): number {
    if (this.isRoad(x, z) || this.isOnBridge(x, z) || this.isOnEastBridge(x, z) || this.isOnLargeIslandBridge(x, z)) {
      return 0;
    }
    if (Math.hypot(x - ARMY_CAMP_POI.x, z - ARMY_CAMP_POI.z) < ARMY_CAMP_POI.plateauRadius - 2) {
      return 0;
    }
    if (this.isWater(x, z)) return 0;

    let score = 0;
    const p = this.props;
    for (let i = 0; i < p.bushes.length; i++) {
      const b = p.bushes[i];
      const dx = x - b.x;
      const dz = z - b.z;
      const r = 2.6 * b.scale;
      if (dx * dx + dz * dz < r * r) {
        score += 0.42;
        if (score >= 1) return 1;
      }
    }
    for (let i = 0; i < p.fernClusters.length; i++) {
      const f = p.fernClusters[i];
      const dx = x - f.x;
      const dz = z - f.z;
      const r = 2.1 * f.scale;
      if (dx * dx + dz * dz < r * r) {
        score += 0.28;
        if (score >= 1) return 1;
      }
    }
    for (let i = 0; i < p.bamboo.length; i++) {
      const b = p.bamboo[i];
      const dx = x - b.x;
      const dz = z - b.z;
      const r = 3.8 * b.scale;
      if (dx * dx + dz * dz < r * r) {
        score += 0.34;
        if (score >= 1) return 1;
      }
    }
    for (let i = 0; i < p.broadleaf.length; i++) {
      const t = p.broadleaf[i];
      const dx = x - t.x;
      const dz = z - t.z;
      const r = 4.2 * t.scale;
      if (dx * dx + dz * dz < r * r) {
        score += 0.22;
        if (score >= 1) return 1;
      }
    }
    for (let i = 0; i < p.vegetation.length; i++) {
      const v = p.vegetation[i];
      if (v.height < 0.72) continue;
      const dx = x - v.x;
      const dz = z - v.z;
      if (dx * dx + dz * dz < 2.25) {
        score += 0.14;
        if (score >= 1) return 1;
      }
    }
    return score > 1 ? 1 : score;
  }

  subscribe(listener: ChunkListener): () => void {
    this.listeners.add(listener);
    for (const key of this.loadedChunks) {
      const [cx, cz] = key.split(',').map(Number);
      listener.onChunkLoaded({ cx, cz });
    }
    return () => {
      this.listeners.delete(listener);
    };
  }

  update(_dtSeconds: number): void {
    const pos = this.getPlayerPos?.();
    if (!pos) return;
    const cx = Math.floor(pos.x / this.chunkSize);
    const cz = Math.floor(pos.z / this.chunkSize);
    const key = `${cx},${cz}`;
    if (key === this.lastChunkKey) return;
    this.lastChunkKey = key;

    const range = 3;
    const next = new Set<string>();
    for (let dz = -range; dz <= range; dz++) {
      for (let dx = -range; dx <= range; dx++) {
        const ck = `${cx + dx},${cz + dz}`;
        next.add(ck);
        if (!this.loadedChunks.has(ck)) {
          const coord: ChunkCoord = { cx: cx + dx, cz: cz + dz };
          for (const l of this.listeners) l.onChunkLoaded(coord);
        }
      }
    }
    for (const old of this.loadedChunks) {
      if (!next.has(old)) {
        const [ux, uz] = old.split(',').map(Number);
        for (const l of this.listeners) l.onChunkUnloaded({ cx: ux, cz: uz });
      }
    }
    this.loadedChunks = next;
  }

  private computeSafeSpawn(): { position: Vec3; yaw: number } {
    // Southern beach overlooking ocean, palms, river bridge & town avenue.
    const x = 42;
    let chosenZ = 240;
    for (let z = this.radius * 1.15; z >= 80; z -= 2) {
      const h = this.terrainHeightAt(x, z);
      const slope = this.slopeAt(x, z);
      if (h >= 0.9 && h <= 2.4 && slope < 0.28 && !this.isRiverWater(x, z)) {
        chosenZ = z;
        break;
      }
    }
    return { position: { x, y: this.terrainHeightAt(x, chosenZ), z: chosenZ }, yaw: 0 };
  }

  private generatePropsAndObstacles(): { props: IslandProps; obstacles: WorldObstacle[] } {
    const rand = createRandom(this.seedNum ^ 0x9e3779b9);
    const palms: PropPlacement[] = [];
    const casuarinas: PropPlacement[] = [];
    const broadleaf: PropPlacement[] = [];
    const banyans: PropPlacement[] = [];
    const bamboo: PropPlacement[] = [];
    const keya: PropPlacement[] = [];
    const mangoes: PropPlacement[] = [];
    const jackfruits: PropPlacement[] = [];
    const trees: PropPlacement[] = [];
    const rocks: PropPlacement[] = [];
    const beachRocks: PropPlacement[] = [];
    const bushes: PropPlacement[] = [];
    const grass: PropPlacement[] = [];
    const vegetation: VegetationPlacement[] = [];
    const reeds: PropPlacement[] = [];
    const riverStones: PropPlacement[] = [];
    const fernClusters: PropPlacement[] = [];
    const hangingVines: PropPlacement[] = [];
    const forestLitter: PropPlacement[] = [];
    const fallenBranches: PropPlacement[] = [];
    const exposedRoots: PropPlacement[] = [];
    const obstacles: WorldObstacle[] = [];

    const beachCatalog = getVegetationByBiome('beach');
    const roadsideCatalog = getVegetationByBiome('roadside');
    const jungleCatalog = getVegetationByBiome('jungle');

    /** Continuous FBM forest density gradient [0..1]: sparse edge -> medium -> dense -> very dense interior. */
    const forestDensityAt = (x: number, z: number): number => {
      const dSitakunda = Math.hypot((x - CORE_COORDS.sitakundaMountain.x) / 140, (z - CORE_COORDS.sitakundaMountain.z) / 135);
      const dKhagrachhari = Math.hypot((x - KHAGRACHHARI_POI.x) / 215, (z - KHAGRACHHARI_POI.z) / 155);
      const dNwRidge = Math.hypot((x + 115) / 145, (z + 205) / 120);
      const dEastJungle = Math.hypot((x - DENSE_JUNGLE_POI.x) / 185, (z - DENSE_JUNGLE_POI.z) / 178);
      const macroEnv = Math.max(
        1 - smoothstep(0.25, 1.15, dSitakunda),
        1 - smoothstep(0.22, 1.12, dKhagrachhari),
        1 - smoothstep(0.22, 1.1, dNwRidge),
        1 - smoothstep(0.18, 1.1, dEastJungle),
      );
      const patch = fbm(x * 0.011, z * 0.011, this.seedNum + 2113, 3);
      const clearing = smoothstep(0.28, 0.44, fbm(x * 0.022, z * 0.022, this.seedNum + 2207, 2));
      // Gradual forest-edge transition around Army Camp (clear compound + tactical buffer).
      const campDist = Math.hypot(x - ARMY_CAMP_POI.x, z - ARMY_CAMP_POI.z);
      const campFade = smoothstep(ARMY_CAMP_POI.plateauRadius + 8, ARMY_CAMP_POI.plateauRadius + 46, campDist);
      return clamp((macroEnv * 0.78 + patch * 0.42) * clearing * campFade, 0, 1);
    };

    const inWaterfallSightline = (x: number, z: number): boolean => {
      return distToSegmentXZ(x, z, WATERFALL_VIEWPOINT.x, WATERFALL_VIEWPOINT.z, WATERFALL_POI.poolX, WATERFALL_POI.poolZ) < 12.5;
    };

    const clearOfZones = (x: number, z: number): boolean => {
      if (Math.hypot(x - this.spawnPoint.x, z - this.spawnPoint.z) < 10) return false;
      if (Math.hypot(x - ARMY_CAMP_POI.x, z - ARMY_CAMP_POI.z) < ARMY_CAMP_POI.plateauRadius + 4) return false;
      if (
        Math.abs(x - AIRPORT_POI.cx) < AIRPORT_POI.plateWidth * 0.5 + 8 &&
        Math.abs(z - AIRPORT_POI.cz) < AIRPORT_POI.plateDepth * 0.5 + 8
      ) return false;
      if (Math.hypot(x - WATERFALL_POI.poolX, z - WATERFALL_POI.poolZ) < 17) return false;
      if (Math.hypot(x - WATERFALL_VIEWPOINT.x, z - WATERFALL_VIEWPOINT.z) < 10) return false;
      if (distToPolylineXZ(x, z, WATERFALL_OUTFLOW_PTS).dist < 7.2) return false;
      if (Math.hypot(x - CRASHED_AIRCRAFT_POI.x, z - CRASHED_AIRCRAFT_POI.z) < 18) return false;
      if (this.isInsideStructureFootprint(x, z)) return false;
      if (this.isRoad(x, z) || this.isOnBridge(x, z) || this.isOnEastBridge(x, z) || this.isOnLargeIslandBridge(x, z) || this.isRiverWater(x, z) || this.isEastChannelWater(x, z)) return false;
      // Keep direct sightline right above/around the bridge approaches open.
      if (Math.abs(z - BRIDGE_DEF.centerZ) < 10 && Math.abs(x - riverCenterX(BRIDGE_DEF.centerZ)) < 26) return false;
      if (Math.abs(z - EAST_CHANNEL_BRIDGE_DEF.centerZ) < 10 && Math.abs(x - EAST_CHANNEL_BRIDGE_DEF.centerX) < 24) return false;
      return true;
    };

    const hasSpacing = (x: number, z: number, minDist: number): boolean => {
      const sq = minDist * minDist;
      for (let i = 0; i < obstacles.length; i++) {
        const o = obstacles[i];
        const dx = x - o.x;
        const dz = z - o.z;
        if (dx * dx + dz * dz < sq) return false;
      }
      return true;
    };

    const span = this.radius * 1.78;
    const li = getActiveLargeIslandCandidate();

    // 1. Coconut palms (PRESERVED: main beaches + Saint Martin islet + Large Offshore Island candidate).
    for (let i = 0; i < 1200 && palms.length < 115; i++) {
      const useIslet = i < 160;
      const useLarge = i >= 160 && i < 340;
      const x = useIslet
        ? OFFSHORE_ISLET.x + (rand() * 2 - 1) * (OFFSHORE_ISLET.radius * 0.72)
        : useLarge
          ? li.cx + (rand() * 2 - 1) * (li.rx * 0.76)
          : (rand() * 2 - 1) * span;
      const z = useIslet
        ? OFFSHORE_ISLET.z + (rand() * 2 - 1) * (OFFSHORE_ISLET.radius * 0.72)
        : useLarge
          ? li.cz + (rand() * 2 - 1) * (li.rz * 0.76)
          : (rand() * 2 - 1) * span;
      if (!clearOfZones(x, z)) continue;
      const h = this.terrainHeightAt(x, z);
      if (h < 1.0 || h > 5.8 || this.slopeAt(x, z) > 0.35) continue;
      if (!hasSpacing(x, z, 6.8)) continue;
      const prop = makeProp(x, h - 0.16, z, rand, 0.9, 1.38, 0.18);
      palms.push(prop);
      obstacles.push({ x, z, radius: 0.45 * prop.scale });
    }

    // 2. Jhau Bon (Casuarina pine belt along Cox's Bazar shore & coastal dunes).
    for (let i = 0; i < 860 && casuarinas.length < 92; i++) {
      const isJhauBon = i < 290;
      const x = isJhauBon ? -225 + rand() * 175 : (rand() * 2 - 1) * span;
      const z = isJhauBon ? 160 + rand() * 52 : (rand() * 2 - 1) * span;
      if (!clearOfZones(x, z)) continue;
      const h = this.terrainHeightAt(x, z);
      if (h < 1.35 || h > 8.2 || this.slopeAt(x, z) > 0.38) continue;
      if (!hasSpacing(x, z, 6.8)) continue;
      const prop = makeProp(x, h - 0.16, z, rand, 0.92, 1.44, 0.06);
      casuarinas.push(prop);
      trees.push(prop);
      obstacles.push({ x, z, radius: 0.4 * prop.scale });
    }

    // 3. Keya / Pandanus coastal clusters (beach dunes + Saint Martin islet).
    for (let i = 0; i < 420 && keya.length < 44; i++) {
      const useIslet = i < 120;
      const x = useIslet
        ? OFFSHORE_ISLET.x + (rand() * 2 - 1) * (OFFSHORE_ISLET.radius * 0.78)
        : (rand() * 2 - 1) * span;
      const z = useIslet
        ? OFFSHORE_ISLET.z + (rand() * 2 - 1) * (OFFSHORE_ISLET.radius * 0.78)
        : (rand() * 2 - 1) * span;
      if (!clearOfZones(x, z)) continue;
      const h = this.terrainHeightAt(x, z);
      if (h < 1.0 || h > 3.6 || this.slopeAt(x, z) > 0.32) continue;
      if (!hasSpacing(x, z, 4.6)) continue;
      keya.push(makeProp(x, h - 0.08, z, rand, 0.85, 1.35, 0.08));
    }

    // 3b. Mango (Aam) trees placed organically near spawn/village/foothills so players can throw stones & harvest!
    const mangoAnchorClusters = [
      { x: 24, z: 215, r: 42 }, // short walk north from southern spawn beach
      { x: -115, z: 98, r: 48 }, // behind Cox's Bazar residential/town edge
      { x: 64, z: -26, r: 50 }, // river-bridge approach grove
      { x: 96, z: -118, r: 36 }, // near trail toward Sitakunda waterfall overlook
      { x: 345, z: -60, r: 48 }, // East sector grove edge
    ];
    for (let i = 0; i < 950 && mangoes.length < 36; i++) {
      const cluster = i < 650 ? mangoAnchorClusters[i % mangoAnchorClusters.length] : null;
      const x = cluster ? cluster.x + (rand() * 2 - 1) * cluster.r : (rand() * 2 - 1) * span;
      const z = cluster ? cluster.z + (rand() * 2 - 1) * cluster.r : (rand() * 2 - 1) * span;
      if (!clearOfZones(x, z) || inWaterfallSightline(x, z)) continue;
      const h = this.terrainHeightAt(x, z);
      if (h < 1.8 || h > 16.5 || this.slopeAt(x, z) > 0.34) continue;
      if (!hasSpacing(x, z, 9.2)) continue;
      const prop = makeProp(x, h - 0.2, z, rand, 0.94, 1.24, 0.04);
      mangoes.push(prop);
      trees.push(prop);
      obstacles.push({ x, z, radius: 0.62 * prop.scale });
      exposedRoots.push(makeProp(x, h - 0.02, z, rand, prop.scale * 0.95, prop.scale * 1.15, 0.02));
    }

    // 3c. Jackfruit (Kathal) trees on rich inland slopes & jungle edges.
    const jackfruitClusters = [
      { x: 56, z: 192, r: 44 }, // reachable from spawn inland path
      { x: -158, z: 42, r: 52 }, // Laboni/hills transition
      { x: 108, z: -92, r: 42 }, // Sitakunda approach
      { x: -72, z: -155, r: 50 }, // NW valley edge
      { x: 378, z: -115, r: 56 }, // East jungle edge
    ];
    for (let i = 0; i < 820 && jackfruits.length < 28; i++) {
      const cluster = i < 580 ? jackfruitClusters[i % jackfruitClusters.length] : null;
      const x = cluster ? cluster.x + (rand() * 2 - 1) * cluster.r : (rand() * 2 - 1) * span;
      const z = cluster ? cluster.z + (rand() * 2 - 1) * cluster.r : (rand() * 2 - 1) * span;
      if (!clearOfZones(x, z) || inWaterfallSightline(x, z)) continue;
      const h = this.terrainHeightAt(x, z);
      if (h < 2.2 || h > 18.0 || this.slopeAt(x, z) > 0.36) continue;
      if (!hasSpacing(x, z, 9.8)) continue;
      const prop = makeProp(x, h - 0.2, z, rand, 0.92, 1.22, 0.03);
      jackfruits.push(prop);
      trees.push(prop);
      obstacles.push({ x, z, radius: 0.66 * prop.scale });
      exposedRoots.push(makeProp(x, h - 0.02, z, rand, prop.scale * 1.0, prop.scale * 1.22, 0.02));
    }

    // 4. EXTREMELY DENSE layered tropical mountain jungle & East Dense Jungle canopy
    //    using irregular overlapping cluster centers across lower, middle, and upper mountain slopes
    //    (keeping summit dome building pads, Army Camp sightlines & waterfall viewing corridor clear!).
    const forestCenters = [
      { x: DENSE_JUNGLE_POI.x, z: DENSE_JUNGLE_POI.z, rx: 185, rz: 178 },
      { x: CORE_COORDS.sitakundaMountain.x, z: CORE_COORDS.sitakundaMountain.z, rx: 158, rz: 138 },
      { x: KHAGRACHHARI_POI.x, z: KHAGRACHHARI_POI.z, rx: 215, rz: 156 },
      { x: -115, z: -205, rx: 138, rz: 112 },
    ];
    // Irregular sub-grove hubs for organic overlapping clusters instead of uniform spacing.
    const groveHubs: Array<{ x: number; z: number; r: number }> = [];
    for (let gi = 0; gi < 34; gi++) {
      const fc = forestCenters[gi % forestCenters.length];
      groveHubs.push({
        x: fc.x + (rand() * 2 - 1) * fc.rx * 0.78,
        z: fc.z + (rand() * 2 - 1) * fc.rz * 0.78,
        r: 24 + rand() * 34,
      });
    }
    for (let i = 0; i < 11500 && broadleaf.length < 960; i++) {
      let x: number;
      let z: number;
      if (i < 5800) {
        const hub = groveHubs[i % groveHubs.length];
        const ang = rand() * Math.PI * 2;
        const rr = Math.sqrt(rand()) * hub.r;
        x = hub.x + Math.cos(ang) * rr;
        z = hub.z + Math.sin(ang) * rr;
      } else if (i < 9800) {
        const fc = forestCenters[i % forestCenters.length];
        x = fc.x + (rand() * 2 - 1) * fc.rx;
        z = fc.z + (rand() * 2 - 1) * fc.rz;
      } else {
        x = (rand() * 2 - 1) * span;
        z = (rand() * 2 - 1) * span;
      }
      if (!clearOfZones(x, z) || inWaterfallSightline(x, z)) continue;
      const density = forestDensityAt(x, z);
      if (rand() > 0.22 + density * 0.88) continue;
      const h = this.terrainHeightAt(x, z);
      if (h < 2.6 || h > 47.0 || this.slopeAt(x, z) > 0.62) continue;
      // Tight overlapping tropical canopy inside mountain & jungle interiors, looser on outer edges.
      const minDist = 8.4 - density * 4.4;
      if (!hasSpacing(x, z, Math.max(3.9, minDist))) continue;
      // Mix tall upper-canopy giants with medium mid-story and smaller understory trees.
      const layerRoll = rand();
      const sMin = layerRoll > 0.72 ? 1.18 : layerRoll > 0.3 ? 0.86 : 0.66;
      const sMax = layerRoll > 0.72 ? 1.72 : layerRoll > 0.3 ? 1.24 : 0.92;
      const prop = makeProp(x, h - 0.24, z, rand, sMin, sMax, 0.06);
      broadleaf.push(prop);
      trees.push(prop);
      obstacles.push({ x, z, radius: 0.56 * prop.scale });
      if (density > 0.42 && hangingVines.length < 190 && rand() < 0.46) {
        hangingVines.push(makeProp(x + (rand() - 0.5) * 2.4, h + 3.4 * prop.scale, z + (rand() - 0.5) * 2.4, rand, 0.85, 1.4, 0.08));
      }
      if (density > 0.38 && exposedRoots.length < 220 && rand() < 0.28) {
        exposedRoots.push(makeProp(x, h - 0.02, z, rand, prop.scale * 0.85, prop.scale * 1.18, 0.02));
      }
    }

    // 5. Lush riverbank jungle grove lining BOTH sides of the central river (keeping bridge & waterfall corridor visible!).
    for (let z = -148; z <= 220; z += 13) {
      if (Math.abs(z - BRIDGE_DEF.centerZ) < 15) continue;
      const cx = riverCenterX(z);
      for (const side of [-1, 1]) {
        const bx = cx + side * (16 + rand() * 14);
        const bz = z + (rand() - 0.5) * 6;
        if (!clearOfZones(bx, bz) || inWaterfallSightline(bx, bz)) continue;
        const bh = this.terrainHeightAt(bx, bz);
        if (bh < 1.2 || bh > 9.0) continue;
        if (!hasSpacing(bx, bz, 6.0)) continue;
        const prop = makeProp(bx, bh - 0.16, bz, rand, 0.88, 1.32, 0.08);
        if (rand() < 0.38) casuarinas.push(prop);
        else broadleaf.push(prop);
        trees.push(prop);
        obstacles.push({ x: bx, z: bz, radius: 0.55 * prop.scale });
      }
    }

    // 6. Iconic Banyan (Bot) trees & curated dense Bamboo (Baash) thickets (14 clusters, 34 stems each!).
    for (let i = 0; i < 320 && banyans.length < 18; i++) {
      const x = (rand() * 2 - 1) * span;
      const z = (rand() * 2 - 1) * span;
      if (!clearOfZones(x, z) || inWaterfallSightline(x, z)) continue;
      const h = this.terrainHeightAt(x, z);
      if (h < 3.4 || h > 22.0 || this.slopeAt(x, z) > 0.36) continue;
      if (!hasSpacing(x, z, 17.5)) continue;
      const prop = makeProp(x, h - 0.25, z, rand, 0.92, 1.28, 0.03);
      banyans.push(prop);
      trees.push(prop);
      obstacles.push({ x, z, radius: 1.05 * prop.scale });
      hangingVines.push(makeProp(x + (rand() - 0.5) * 3.0, h + 4.8 * prop.scale, z + (rand() - 0.5) * 3.0, rand, 1.0, 1.4, 0.05));
      exposedRoots.push(makeProp(x, h - 0.03, z, rand, prop.scale * 1.4, prop.scale * 1.75, 0.02));
    }

    // Carefully placed limited bamboo thicket clusters (NOT scattered everywhere!).
    const bambooAnchorCoords: ReadonlyArray<{ x: number; z: number }> = [
      { x: -34, z: 122 }, // West riverbank near town
      { x: 56, z: 62 }, // East riverbank north of bridge
      { x: 34, z: -24 }, // Riverbend grove
      { x: -24, z: -136 }, // West of Army Camp valley
      { x: 146, z: -116 }, // Sitakunda SE lower slope
      { x: 176, z: -168 }, // Sitakunda East foothill
      { x: 26, z: -216 }, // Sitakunda West valley
      { x: -64, z: -254 }, // Saddle toward Khagrachhari
      { x: -206, z: -342 }, // Khagrachhari SW lower slope
      { x: -48, z: -382 }, // Khagrachhari SE valley
      { x: 318, z: -78 }, // East Dense Jungle entry
      { x: 382, z: -162 }, // East Jungle north ridge
      { x: 468, z: -56 }, // East Jungle deep interior
      { x: -168, z: -18 }, // Inland village edge
    ];
    for (let i = 0; i < bambooAnchorCoords.length; i++) {
      const anchor = bambooAnchorCoords[i];
      let bx = anchor.x;
      let bz = anchor.z;
      let found = false;
      for (let attempt = 0; attempt < 24; attempt++) {
        const tx = anchor.x + (attempt === 0 ? 0 : (rand() * 2 - 1) * 18);
        const tz = anchor.z + (attempt === 0 ? 0 : (rand() * 2 - 1) * 18);
        if (!clearOfZones(tx, tz) || inWaterfallSightline(tx, tz)) continue;
        const th = this.terrainHeightAt(tx, tz);
        if (th < 1.8 || th > 30.0 || this.slopeAt(tx, tz) > 0.48) continue;
        bx = tx;
        bz = tz;
        found = true;
        break;
      }
      if (!found) continue;
      const bh = this.terrainHeightAt(bx, bz);
      const prop = makeProp(bx, bh - 0.16, bz, rand, 0.94, 1.26, 0.03);
      bamboo.push(prop);
      trees.push(prop);
      obstacles.push({ x: bx, z: bz, radius: 2.1 * prop.scale });
    }

    // 7. Dense mountain scree & cliff-side boulders.
    // Three deterministic mountain fields concentrate stone on exposed Sitakunda,
    // Khagrachhari and the connecting north-west ridge instead of scattering it uniformly.
    const mountainRockZones: ReadonlyArray<{ x: number; z: number; rx: number; rz: number }> = [
      { x: CORE_COORDS.sitakundaMountain.x, z: CORE_COORDS.sitakundaMountain.z, rx: 142, rz: 112 },
      { x: KHAGRACHHARI_POI.x, z: KHAGRACHHARI_POI.z, rx: 176, rz: 118 },
      { x: -112, z: -214, rx: 112, rz: 82 },
    ];
    for (let i = 0; i < 8400 && rocks.length < 420; i++) {
      const zone = mountainRockZones[i % mountainRockZones.length];
      const angle = rand() * Math.PI * 2;
      const radial = Math.sqrt(rand());
      const x = zone.x + Math.cos(angle) * zone.rx * radial;
      const z = zone.z + Math.sin(angle) * zone.rz * radial;
      if (!clearOfZones(x, z) || inWaterfallSightline(x, z)) continue;

      const h = this.terrainHeightAt(x, z);
      const slope = this.slopeAt(x, z);
      // Keep stones on real exposed ground and sloping rock bands; leave summit pads and valley floors clear.
      if (h < 5.5 || h > 56 || slope < 0.13 || slope > 0.96) continue;
      const exposure = clamp((slope - 0.13) / 0.52, 0, 1);
      if (rand() > 0.48 + exposure * 0.42) continue;

      // A natural size hierarchy: scattered gravel-sized rocks, medium broken slabs,
      // and occasional heavy boulders embedded into the mountain flank.
      const sizeRoll = rand();
      const minScale = sizeRoll > 0.88 ? 1.72 : sizeRoll > 0.48 ? 1.02 : 0.56;
      const maxScale = sizeRoll > 0.88 ? 2.38 : sizeRoll > 0.48 ? 1.68 : 0.98;
      const scaleHint = (minScale + maxScale) * 0.5;
      const spacing = scaleHint > 1.7 ? 4.5 : scaleHint > 1.1 ? 3.55 : 2.75;
      if (!hasSpacing(x, z, spacing)) continue;

      const prop = makeProp(x, h - (scaleHint > 1.7 ? 0.46 : 0.24), z, rand, minScale, maxScale, 0.22);
      rocks.push(prop);
      obstacles.push({ x, z, radius: 0.78 * prop.scale });
    }

    // 7b. Coastal beach rocks & intertidal shoreline boulders (half-buried in sand and water edge).
    for (let i = 0; i < 2400 && beachRocks.length < 130; i++) {
      const angle = rand() * Math.PI * 2;
      const rr = this.radius * (0.76 + rand() * 0.24);
      const x = Math.cos(angle) * rr;
      const z = Math.sin(angle) * rr * 1.08;
      if (Math.hypot(x - this.spawnPoint.x, z - this.spawnPoint.z) < 9.5) continue;
      if (this.isRoad(x, z) || this.isOnBridge(x, z) || this.isInsideStructureFootprint(x, z)) continue;
      const h = this.terrainHeightAt(x, z);
      if (h < -0.85 || h > 1.85) continue;
      if (!hasSpacing(x, z, 4.2)) continue;
      const prop = makeProp(x, h - 0.26, z, rand, 0.55, 2.1, 0.12);
      beachRocks.push(prop);
      if (prop.scale > 1.15 && h > -0.15) {
        obstacles.push({ x, z, radius: 0.78 * prop.scale });
      }
    }

    // 8. Shrubs / bushes (extremely dense irregular jungle & mountain understory).
    for (let i = 0; i < 6800 && bushes.length < 920; i++) {
      const fc = i < 4800 ? forestCenters[i % forestCenters.length] : null;
      const x = fc ? fc.x + (rand() * 2 - 1) * fc.rx : (rand() * 2 - 1) * span;
      const z = fc ? fc.z + (rand() * 2 - 1) * fc.rz : (rand() * 2 - 1) * span;
      if (!clearOfZones(x, z) || inWaterfallSightline(x, z)) continue;
      const h = this.terrainHeightAt(x, z);
      if (h < 1.8 || h > 45.0 || this.slopeAt(x, z) > 0.62) continue;
      const d = forestDensityAt(x, z);
      if (fc && rand() > 0.28 + d * 0.82) continue;
      bushes.push(makeProp(x, h - 0.1, z, rand, 0.72, 1.56, 0.06));
    }

    // 8b. Dedicated damp understory ferns, forest-floor leaf litter & fallen branches.
    for (let i = 0; i < 3600 && fernClusters.length < 480; i++) {
      const fc = i < 2900 ? forestCenters[i % forestCenters.length] : null;
      const x = fc ? fc.x + (rand() * 2 - 1) * fc.rx : WATERFALL_POI.poolX + (rand() * 2 - 1) * 62;
      const z = fc ? fc.z + (rand() * 2 - 1) * fc.rz : WATERFALL_POI.poolZ + (rand() * 2 - 1) * 58;
      if (!clearOfZones(x, z)) continue;
      const h = this.terrainHeightAt(x, z);
      if (h < 1.8 || h > 43.0 || this.slopeAt(x, z) > 0.6) continue;
      if (inWaterfallSightline(x, z) && rand() > 0.25) continue;
      fernClusters.push(makeProp(x, h - 0.05, z, rand, 0.65, 1.2, 0.08));
    }

    for (let i = 0; i < 3400 && forestLitter.length < 520; i++) {
      const fc = forestCenters[i % forestCenters.length];
      const x = fc.x + (rand() * 2 - 1) * fc.rx;
      const z = fc.z + (rand() * 2 - 1) * fc.rz;
      if (this.isRoad(x, z) || this.isRiverWater(x, z) || this.isInsideStructureFootprint(x, z)) continue;
      if (Math.hypot(x - ARMY_CAMP_POI.x, z - ARMY_CAMP_POI.z) < ARMY_CAMP_POI.plateauRadius + 4) continue;
      if (forestDensityAt(x, z) < 0.22) continue;
      const h = this.terrainHeightAt(x, z);
      if (h < 2.0 || h > 44.0 || this.slopeAt(x, z) > 0.56) continue;
      forestLitter.push(makeProp(x, h + 0.02, z, rand, 1.15, 2.45, 0.04));
    }

    for (let i = 0; i < 1800 && fallenBranches.length < 170; i++) {
      const fc = forestCenters[i % forestCenters.length];
      const x = fc.x + (rand() * 2 - 1) * fc.rx;
      const z = fc.z + (rand() * 2 - 1) * fc.rz;
      if (!clearOfZones(x, z)) continue;
      if (forestDensityAt(x, z) < 0.3) continue;
      const h = this.terrainHeightAt(x, z);
      if (h < 2.2 || h > 42.0 || this.slopeAt(x, z) > 0.5) continue;
      fallenBranches.push(makeProp(x, h + 0.04, z, rand, 0.85, 1.72, 0.08));
    }

    // 9. Biome-accurate Bangladesh 54-species ground vegetation (clamped strictly <= 1.38m height!).
    // Uses the shared ~43% island-wide macro coverage mask (grassMacroCoverageAt >= GRASS_MACRO_COVERAGE_THRESHOLD)
    // so dense natural 3D clusters stay cleanly separated by visible bare soil with zero green-carpet painting.
    const targetVeg = 4200;
    for (let i = 0; i < 28000 && vegetation.length < targetVeg; i++) {
      const x = (rand() * 2 - 1) * span;
      const z = (rand() * 2 - 1) * span;
      if (this.isRoad(x, z) || this.isRiverWater(x, z) || this.isInsideStructureFootprint(x, z)) continue;
      if (Math.hypot(x - ARMY_CAMP_POI.x, z - ARMY_CAMP_POI.z) < ARMY_CAMP_POI.plateauRadius) continue;
      const h = this.terrainHeightAt(x, z);
      if (h < 0.85 || h > 24.0) continue;
      const slope = this.slopeAt(x, z);
      if (slope > 0.62) continue;

      const patch = grassMacroCoverageAt(x, z);
      if (patch < GRASS_MACRO_COVERAGE_THRESHOLD) continue;

      const surface = this.surfaceAt(x, z);
      const nearRiver = Math.abs(x - riverCenterX(z)) < 24 && z > -165 && z < 265;
      const denseFloor = forestDensityAt(x, z) > 0.4;
      const biome: VegetationBiome =
        surface === 'beach' ? 'beach' : surface === 'forest' || nearRiver || denseFloor ? 'jungle' : 'roadside';
      const catalog = biome === 'beach' ? beachCatalog : biome === 'jungle' ? jungleCatalog : roadsideCatalog;
      const entry = catalog[Math.floor(rand() * catalog.length)];

      // Vary maturity & size naturally across the patch (thicker/taller inside dense cores).
      const coreNorm = clamp((patch - GRASS_MACRO_COVERAGE_THRESHOLD) / (1 - GRASS_MACRO_COVERAGE_THRESHOLD), 0, 1);
      const coreBoost = 0.82 + coreNorm * 0.34;
      const height = Math.min(1.38, (entry.minHeight + rand() * (entry.maxHeight - entry.minHeight)) * coreBoost);
      const width = entry.widthScale * (0.88 + rand() * 0.56);
      const base = makeProp(x, h - 0.04, z, rand, height, height, 0.09);
      grass.push(base);
      vegetation.push({
        ...base,
        speciesId: entry.id,
        biome: entry.biome,
        form: entry.form,
        height,
        width,
        colorHex: entry.colorHex,
      });
    }

    // 9b. Dedicated dense MOUNTAIN GRASS pass filling lower, middle, and upper mountain slopes
    //     strictly inside the shared ~43% macro mask (avoiding steep rock cliffs, roads, water & dome pads).
    const mountainGrassZones = [
      { x: CORE_COORDS.sitakundaMountain.x, z: CORE_COORDS.sitakundaMountain.z, rx: 162, rz: 142 },
      { x: KHAGRACHHARI_POI.x, z: KHAGRACHHARI_POI.z, rx: 218, rz: 158 },
      { x: -115, z: -205, rx: 142, rz: 118 },
      { x: DENSE_JUNGLE_POI.x, z: DENSE_JUNGLE_POI.z, rx: 175, rz: 165 },
    ];
    const targetMtnGrass = vegetation.length + 3600;
    for (let i = 0; i < 24000 && vegetation.length < targetMtnGrass; i++) {
      const zDef = mountainGrassZones[i % mountainGrassZones.length];
      const x = zDef.x + (rand() * 2 - 1) * zDef.rx;
      const z = zDef.z + (rand() * 2 - 1) * zDef.rz;
      if (this.isRoad(x, z) || this.isRiverWater(x, z) || this.isInsideStructureFootprint(x, z)) continue;
      if (Math.hypot(x - ARMY_CAMP_POI.x, z - ARMY_CAMP_POI.z) < ARMY_CAMP_POI.plateauRadius + 2) continue;
      if (Math.hypot(x - WATERFALL_POI.poolX, z - WATERFALL_POI.poolZ) < 13) continue;
      const h = this.terrainHeightAt(x, z);
      if (h < 5.5 || h > 52.0) continue;
      const slope = this.slopeAt(x, z);
      if (slope > 0.62) continue;
      const patch = grassMacroCoverageAt(x, z);
      if (patch < GRASS_MACRO_COVERAGE_THRESHOLD) continue;

      const entry = jungleCatalog[Math.floor(rand() * jungleCatalog.length)];
      const coreNorm = clamp((patch - GRASS_MACRO_COVERAGE_THRESHOLD) / (1 - GRASS_MACRO_COVERAGE_THRESHOLD), 0, 1);
      const coreBoost = 0.84 + coreNorm * 0.3;
      const height = Math.min(1.28, Math.max(0.32, (entry.minHeight + rand() * (entry.maxHeight - entry.minHeight)) * coreBoost));
      const width = entry.widthScale * (0.9 + rand() * 0.54);
      const base = makeProp(x, h - 0.04, z, rand, height, height, 0.1);
      grass.push(base);
      vegetation.push({
        ...base,
        speciesId: entry.id,
        biome: 'jungle',
        form: entry.form,
        height,
        width,
        colorHex: entry.colorHex,
      });
    }

    // 9c. Natural edge & root micro-tufts grounding rocks and tree bases into terrain.
    const rockTuftCap = 240;
    let rockTufts = 0;
    for (let i = 0; i < rocks.length && rockTufts < rockTuftCap; i += Math.max(1, Math.floor(rocks.length / rockTuftCap))) {
      const r = rocks[i];
      const angle = rand() * Math.PI * 2;
      const dist = 1.05 * r.scale + rand() * 0.85;
      const tx = r.x + Math.cos(angle) * dist;
      const tz = r.z + Math.sin(angle) * dist;
      if (this.isRoad(tx, tz) || this.isRiverWater(tx, tz) || this.isInsideStructureFootprint(tx, tz)) continue;
      const th = this.terrainHeightAt(tx, tz);
      if (th < 0.8 || this.slopeAt(tx, tz) > 0.64) continue;
      const entry = roadsideCatalog[(i + Math.floor(rand() * 5)) % roadsideCatalog.length];
      const height = Math.min(0.68, Math.max(0.24, entry.minHeight * 0.78 + rand() * 0.28));
      const base = makeProp(tx, th - 0.03, tz, rand, height, height, 0.1);
      grass.push(base);
      vegetation.push({
        ...base,
        speciesId: entry.id,
        biome: 'roadside',
        form: i % 3 === 0 ? 'clump' : 'tuft',
        height,
        width: 0.72 + rand() * 0.42,
        colorHex: entry.colorHex,
      });
      rockTufts++;
    }

    const rootSources = [...banyans, ...mangoes, ...jackfruits, ...broadleaf];
    const rootTuftCap = 360;
    let rootTufts = 0;
    for (let i = 0; i < rootSources.length && rootTufts < rootTuftCap; i += Math.max(1, Math.floor(rootSources.length / rootTuftCap))) {
      const t = rootSources[i];
      const angle = rand() * Math.PI * 2;
      const dist = 0.95 + rand() * 1.95;
      const tx = t.x + Math.cos(angle) * dist;
      const tz = t.z + Math.sin(angle) * dist;
      if (this.isRoad(tx, tz) || this.isRiverWater(tx, tz) || this.isInsideStructureFootprint(tx, tz)) continue;
      if (Math.hypot(tx - ARMY_CAMP_POI.x, tz - ARMY_CAMP_POI.z) < ARMY_CAMP_POI.plateauRadius) continue;
      const th = this.terrainHeightAt(tx, tz);
      if (th < 1.0 || this.slopeAt(tx, tz) > 0.6) continue;
      const entry = jungleCatalog[(i + Math.floor(rand() * 7)) % jungleCatalog.length];
      const height = Math.min(1.12, Math.max(0.32, entry.minHeight + rand() * 0.36));
      const base = makeProp(tx, th - 0.04, tz, rand, height, height, 0.11);
      grass.push(base);
      vegetation.push({
        ...base,
        speciesId: entry.id,
        biome: 'jungle',
        form: i % 4 === 0 ? 'fern' : i % 2 === 0 ? 'clump' : 'tuft',
        height,
        width: 0.85 + rand() * 0.45,
        colorHex: entry.colorHex,
      });
      rootTufts++;
    }

    // 10. Riverbank reeds & submerged riverbed stones resting solidly on terrainHeightAt (all the way to estuary!).
    for (let z = -165; z <= 275; z += 4.2) {
      const cx = riverCenterX(z);
      const estuaryFlare = z > 190 ? smoothstep(190, 340, z) * 18.0 : 0;
      for (const side of [-1, 1]) {
        const rx = cx + side * (9.5 + estuaryFlare + rand() * 4.0);
        const rh = this.terrainHeightAt(rx, z);
        if (rh >= 0.0 && rh <= 2.3 && !this.isOnBridge(rx, z)) {
          reeds.push(makeProp(rx, rh - 0.06, z, rand, 0.85, 1.38, 0.12));
        }
      }
      if (rand() < 0.85) {
        const sx = cx + (rand() - 0.5) * (12 + estuaryFlare * 0.7);
        const sh = this.terrainHeightAt(sx, z);
        if (sh < RIVER_LEVEL - 0.14) {
          riverStones.push(makeProp(sx, sh + 0.02, z, rand, 0.35, 1.05, 0.05));
        }
      }
    }

    return {
      props: {
        palms,
        casuarinas,
        broadleaf,
        banyans,
        bamboo,
        keya,
        mangoes,
        jackfruits,
        trees,
        rocks,
        beachRocks,
        bushes,
        grass,
        vegetation,
        reeds,
        riverStones,
        fernClusters,
        hangingVines,
        forestLitter,
        fallenBranches,
        exposedRoots,
      },
      obstacles,
    };
  }
}

const FORM_BASE_FOOTPRINT_AREA_M2: Record<VegetationForm, number> = {
  tuft: 0.81,
  runner: 1.5,
  clump: 1.84,
  tallGrass: 1.11,
  sedge: 0.45,
  fern: 1.69,
};

/**
 * Separately measures the macro placement mask coverage (~43% target of total dry land)
 * and the actual 3D tuft blade-footprint coverage (accounting for real cluster radii).
 */
export function measureGrassCoverage(world: IslandWorld, step = 6): GrassCoverageMetrics {
  let totalLand = 0;
  let eligibleLand = 0;
  let macroPass = 0;
  const cellArea = step * step;
  for (let x = -390; x <= 390; x += step) {
    for (let z = -390; z <= 390; z += step) {
      const h = world.terrainHeightAt(x, z);
      if (h < SEA_LEVEL + 0.1) continue;
      totalLand++;
      if (world.isRoad(x, z) || world.isRiverWater(x, z) || world.isInsideStructureFootprint(x, z)) continue;
      if (Math.hypot(x - ARMY_CAMP_POI.x, z - ARMY_CAMP_POI.z) < ARMY_CAMP_POI.plateauRadius) continue;
      if (h < 0.85 || world.slopeAt(x, z) > 0.62) continue;
      eligibleLand++;
      if (grassMacroCoverageAt(x, z) >= GRASS_MACRO_COVERAGE_THRESHOLD) macroPass++;
    }
  }
  const veg = world.props.vegetation;
  let bladeFootprintAreaM2 = 0;
  for (let i = 0; i < veg.length; i++) {
    const v = veg[i];
    bladeFootprintAreaM2 += (FORM_BASE_FOOTPRINT_AREA_M2[v.form] ?? 1.0) * v.width * v.width;
  }
  const totalLandAreaM2 = totalLand * cellArea;
  const eligibleLandAreaM2 = eligibleLand * cellArea;
  return {
    totalLandAreaM2,
    eligibleLandAreaM2,
    macroMaskPctOfTotalLand: totalLand > 0 ? (macroPass / totalLand) * 100 : 0,
    macroMaskPctOfEligible: eligibleLand > 0 ? (macroPass / eligibleLand) * 100 : 0,
    tuftCount: veg.length,
    bladeFootprintAreaM2,
    bladeFootprintPctOfTotalLand: totalLandAreaM2 > 0 ? (bladeFootprintAreaM2 / totalLandAreaM2) * 100 : 0,
    bladeFootprintPctOfEligible: eligibleLandAreaM2 > 0 ? (bladeFootprintAreaM2 / eligibleLandAreaM2) * 100 : 0,
  };
}
