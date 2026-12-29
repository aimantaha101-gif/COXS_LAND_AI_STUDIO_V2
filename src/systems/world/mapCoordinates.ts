// Single shared coordinate system & POI registry for COX'S LAND.
// Used identically by IslandWorld (terrain/generation), worldStructures (3D buildings/roads),
// islandScene (3D rendering), and MapOverlay (minimap + interactive full map).
// Pure TypeScript only: no React, DOM, or Three.js.

export type WorldPoint2D = {
  readonly x: number;
  readonly z: number;
};

export type PoiCategory =
  | 'district'
  | 'landmark'
  | 'mountain'
  | 'water'
  | 'military'
  | 'transport'
  | 'jungle'
  | 'island'
  | 'bridge'
  | 'residential'
  | 'candidate';

export type ApprovalStatus = 'confirmed' | 'candidate';

export type WorldPoiDef = {
  readonly id: string;
  readonly name: string;
  readonly shortLabel: string;
  readonly category: PoiCategory;
  readonly x: number;
  readonly z: number;
  readonly status: ApprovalStatus;
  readonly description: string;
  /** Minimum map zoom at which this label shows cleanly on the full map. */
  readonly minZoom?: number;
};

export type RailwayCandidateDef = {
  readonly id: 'RS-A' | 'RS-B' | 'RS-C';
  readonly label: string;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly summary: string;
  readonly recommended?: boolean;
};

export type LargeIslandCandidateDef = {
  readonly id: 'LI-A' | 'LI-B' | 'LI-C';
  readonly label: string;
  readonly cx: number;
  readonly cz: number;
  readonly rx: number;
  readonly rz: number;
  readonly rotationRad: number;
  readonly summary: string;
  readonly recommended?: boolean;
};

export type BridgeCandidateDef = {
  readonly id: 'BR-A' | 'BR-B' | 'BR-C';
  readonly islandCandidateId: 'LI-A' | 'LI-B' | 'LI-C';
  readonly label: string;
  readonly from: WorldPoint2D;
  readonly to: WorldPoint2D;
  readonly width: number;
  readonly deckY: number;
  readonly summary: string;
  readonly recommended?: boolean;
};

/**
 * Shared world & map coordinate bounds covering the 2x expanded mainland,
 * offshore large island, and Saint Martin-inspired smaller islet.
 * World X: West (-) -> East (+). World Z: North (-) -> South (+).
 */
export const WORLD_MAP_BOUNDS = {
  minX: -840,
  maxX: 740,
  minZ: -740,
  maxZ: 740,
} as const;

export const WORLD_TERRAIN_SIZE = 1600;
export const EXPANDED_OCEAN_BOUND = 760;

/** Confirmed core & newly added physical world coordinates (single source of truth). */
export const CORE_COORDS = {
  spawnAnchor: { x: 42, z: 355 },
  dolphinMor: { x: -112, z: 135, innerRadius: 6.4, outerRadius: 14.5 },
  kolatoli: { x: -145, z: 162 },
  sugandha: { x: -175, z: 112 },
  laboni: { x: -195, z: 62 },
  residentialWest: { x: -292, z: 54 },
  marketDistrict: { x: -232, z: 128 },
  armyCamp: { x: 56, z: -120, plateauRadius: 58, elevation: 14.0 },
  centralBridge: { centerZ: 88, lengthX: 36, widthZ: 7.5, deckY: 3.15 },
  eastChannelBridge: { centerX: 248, centerZ: -62, lengthX: 38, widthZ: 7.2, deckY: 3.2 },
  sitakundaMountain: { x: 108, z: -238, rx: 160, rz: 122 },
  sitakundaWaterfall: { x: 126, z: -186, poolX: 124, poolZ: -162 },
  khagrachhariMountain: { x: -145, z: -468, rx: 195, rz: 135 },
  airport: {
    cx: -405,
    cz: -125,
    elevation: 5.2,
    runwayLength: 230, // oriented North-South along Z axis
    runwayWidth: 28,
    plateWidth: 168,
    plateDepth: 288,
  },
  denseJungle: { x: 412, z: -92, radius: 135 },
  crashedAircraft: { x: 418, z: -102, yaw: 0.42 },
  smallIslet: { x: 340, z: 270, radius: 56 },
} as const;

/**
 * ── CANDIDATE PLACEMENTS (NOT FINALIZED — AWAITING OWNER APPROVAL) ──
 * Each candidate is shown on the interactive full map so the owner can review
 * coordinates and sea-channel clearances before approving final placement.
 */
export const RAILWAY_STATION_CANDIDATES: readonly RailwayCandidateDef[] = [
  {
    id: 'RS-A',
    label: 'Airport–Town Corridor (Oyster Shell)',
    x: -252,
    z: -32,
    yaw: 0,
    summary: 'Flat inland hub between Airport (-405, -125), Laboni (-195, 62), and Dolphin Mor (-112, 135).',
    recommended: true,
  },
  {
    id: 'RS-B',
    label: 'Northern Foothills Valley',
    x: -58,
    z: -248,
    yaw: Math.PI * 0.5,
    summary: 'Scenic valley junction below Khagrachhari & Sitakunda near the northern Army Camp road.',
  },
  {
    id: 'RS-C',
    label: 'East Bank Terminus',
    x: 192,
    z: 42,
    yaw: 0,
    summary: 'Open plateau east of the central river bridge, keeping the coastal tourist strip uncluttered.',
  },
];

export const LARGE_ISLAND_CANDIDATES: readonly LargeIslandCandidateDef[] = [
  {
    id: 'LI-A',
    label: 'Southwest Bay Island (Moheshkhali-style)',
    cx: -455,
    cz: 385,
    rx: 174,
    rz: 128,
    rotationRad: -0.22,
    summary: 'Target ~46,000–49,000 m² (~5.9–6.2% of expanded mainland). Clear sea channel off Kolatoli/Sugandha.',
    recommended: true,
  },
  {
    id: 'LI-B',
    label: 'South Bay Offshore Island',
    cx: -95,
    cz: 575,
    rx: 178,
    rz: 124,
    rotationRad: 0.08,
    summary: 'Target ~47,000–50,000 m² (~6.0–6.3% of expanded mainland). Directly offshore from main south beach & estuary.',
  },
  {
    id: 'LI-C',
    label: 'West Bay Airport-Side Island',
    cx: -700,
    cz: 185,
    rx: 148,
    rz: 150,
    rotationRad: 0.16,
    summary: 'Target ~47,000–50,000 m² (~6.0–6.3% of expanded mainland). West of Laboni/Sugandha and south of Airport coast.',
  },
];

export const BRIDGE_ALIGNMENT_CANDIDATES: readonly BridgeCandidateDef[] = [
  {
    id: 'BR-A',
    islandCandidateId: 'LI-A',
    label: 'Kolatoli–Southwest Sea Bridge',
    from: { x: -258, z: 222 },
    to: { x: -362, z: 326 },
    width: 9.0,
    deckY: 4.8,
    summary: '147 m coastal bridge connecting Kolatoli south road cleanly to LI-A northeast shore.',
    recommended: true,
  },
  {
    id: 'BR-B',
    islandCandidateId: 'LI-B',
    label: 'Central Beach South Causeway',
    from: { x: -95, z: 356 },
    to: { x: -95, z: 486 },
    width: 9.0,
    deckY: 4.8,
    summary: '130 m straight N–S bridge crossing the southern Bay of Bengal channel to LI-B.',
  },
  {
    id: 'BR-C',
    islandCandidateId: 'LI-C',
    label: 'Laboni West Channel Bridge',
    from: { x: -468, z: 112 },
    to: { x: -578, z: 140 },
    width: 9.0,
    deckY: 4.8,
    summary: '114 m coastal crossing linking the western residential strip directly to LI-C.',
  },
];

/**
 * Active provisional preview selections ONLY — NOT finalized until approved by owner.
 * Flip these IDs after approval (or set activeLargeIsland = null to disable preview).
 */
export const PROVISIONAL_SELECTIONS = {
  approved: false as const,
  railwayStationId: 'RS-A' as RailwayCandidateDef['id'],
  largeIslandId: 'LI-A' as LargeIslandCandidateDef['id'],
  bridgeId: 'BR-A' as BridgeCandidateDef['id'],
};

export function getActiveRailwayCandidate(): RailwayCandidateDef {
  return (
    RAILWAY_STATION_CANDIDATES.find((c) => c.id === PROVISIONAL_SELECTIONS.railwayStationId) ??
    RAILWAY_STATION_CANDIDATES[0]
  );
}

export function getActiveLargeIslandCandidate(): LargeIslandCandidateDef {
  return (
    LARGE_ISLAND_CANDIDATES.find((c) => c.id === PROVISIONAL_SELECTIONS.largeIslandId) ??
    LARGE_ISLAND_CANDIDATES[0]
  );
}

export function getActiveBridgeCandidate(): BridgeCandidateDef {
  return (
    BRIDGE_ALIGNMENT_CANDIDATES.find((c) => c.id === PROVISIONAL_SELECTIONS.bridgeId) ??
    BRIDGE_ALIGNMENT_CANDIDATES[0]
  );
}

/** Shared coordinate transform: world (x, z) -> normalized UV [0..1, 0..1] in WORLD_MAP_BOUNDS. */
export function worldToMapNorm(x: number, z: number): { u: number; v: number } {
  const w = WORLD_MAP_BOUNDS.maxX - WORLD_MAP_BOUNDS.minX;
  const h = WORLD_MAP_BOUNDS.maxZ - WORLD_MAP_BOUNDS.minZ;
  return {
    u: (x - WORLD_MAP_BOUNDS.minX) / w,
    v: (z - WORLD_MAP_BOUNDS.minZ) / h,
  };
}

/** Shared coordinate transform: normalized UV [0..1, 0..1] -> world (x, z). */
export function mapNormToWorld(u: number, v: number): WorldPoint2D {
  const w = WORLD_MAP_BOUNDS.maxX - WORLD_MAP_BOUNDS.minX;
  const h = WORLD_MAP_BOUNDS.maxZ - WORLD_MAP_BOUNDS.minZ;
  return {
    x: WORLD_MAP_BOUNDS.minX + u * w,
    z: WORLD_MAP_BOUNDS.minZ + v * h,
  };
}

/** Converts player yaw (where rig faces -Z at yaw=0) into map compass angle in radians (0 = North/-Z). */
export function yawToMapHeadingRad(yaw: number): number {
  return -yaw;
}

/** Checks whether world (x, z) lies on a rotated bridge deck segment between `from` and `to`. */
export function pointOnBridgeSegment(
  x: number,
  z: number,
  from: WorldPoint2D,
  to: WorldPoint2D,
  halfWidth: number,
  padLength = 0,
): { onBridge: boolean; t: number; lateralDist: number; length: number } {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const len = Math.hypot(dx, dz) || 1;
  const ux = dx / len;
  const uz = dz / len;
  const px = x - from.x;
  const pz = z - from.z;
  const proj = px * ux + pz * uz;
  const lateral = Math.abs(px * -uz + pz * ux);
  const t = proj / len;
  const onBridge = proj >= -padLength && proj <= len + padLength && lateral <= halfWidth;
  return { onBridge, t: Math.max(0, Math.min(1, t)), lateralDist: lateral, length: len };
}

/** Builds the live POI list from confirmed world coordinates + active provisional candidates. */
export function getWorldPois(centralBridgeX: number): WorldPoiDef[] {
  const rail = getActiveRailwayCandidate();
  const largeIsl = getActiveLargeIslandCandidate();
  const bridge = getActiveBridgeCandidate();
  const bridgeMidX = (bridge.from.x + bridge.to.x) * 0.5;
  const bridgeMidZ = (bridge.from.z + bridge.to.z) * 0.5;

  return [
    { id: 'poi-kolatoli', name: 'Kolatoli', shortLabel: 'Kolatoli', category: 'district', x: CORE_COORDS.kolatoli.x, z: CORE_COORDS.kolatoli.z, status: 'confirmed', description: 'Kolatoli beach hotels, bistro & coastal strip', minZoom: 1 },
    { id: 'poi-sugandha', name: 'Sugandha Point', shortLabel: 'Sugandha', category: 'district', x: CORE_COORDS.sugandha.x, z: CORE_COORDS.sugandha.z, status: 'confirmed', description: 'Sugandha market, shops & beach guesthouses', minZoom: 1.2 },
    { id: 'poi-dolphin-mor', name: 'Dolphin Mor', shortLabel: 'Dolphin Mor', category: 'landmark', x: CORE_COORDS.dolphinMor.x, z: CORE_COORDS.dolphinMor.z, status: 'confirmed', description: 'Roundabout sculpture, Tourist Police Box & hub', minZoom: 1 },
    { id: 'poi-laboni', name: 'Laboni Point', shortLabel: 'Laboni', category: 'district', x: CORE_COORDS.laboni.x, z: CORE_COORDS.laboni.z, status: 'confirmed', description: 'Northern beachfront suites, shops & tea houses', minZoom: 1.2 },
    { id: 'poi-market', name: 'Cox Bazaar Market', shortLabel: 'Market', category: 'district', x: CORE_COORDS.marketDistrict.x, z: CORE_COORDS.marketDistrict.z, status: 'confirmed', description: 'Shops, cafes & mid-town commercial block', minZoom: 1.8 },
    { id: 'poi-residential-w', name: 'Jhau Para Residential', shortLabel: 'Residential', category: 'residential', x: CORE_COORDS.residentialWest.x, z: CORE_COORDS.residentialWest.z, status: 'confirmed', description: 'West coastal residential homes & neighborhood lane', minZoom: 1.4 },
    { id: 'poi-army-camp', name: 'Sitakunda Army Camp', shortLabel: 'Army Camp', category: 'military', x: CORE_COORDS.armyCamp.x, z: CORE_COORDS.armyCamp.z, status: 'confirmed', description: 'Fortified military camp plateau near Sitakunda', minZoom: 1 },
    { id: 'poi-sitakunda', name: 'Sitakunda Mountain', shortLabel: 'Sitakunda Mtn', category: 'mountain', x: CORE_COORDS.sitakundaMountain.x, z: CORE_COORDS.sitakundaMountain.z, status: 'confirmed', description: 'Northern rugged massif & ridge lookout', minZoom: 1 },
    { id: 'poi-waterfall', name: 'Sitakunda Waterfall', shortLabel: 'Waterfall', category: 'water', x: CORE_COORDS.sitakundaWaterfall.x, z: CORE_COORDS.sitakundaWaterfall.z, status: 'confirmed', description: 'Mountain cascade & plunge pool feeding the river', minZoom: 1.2 },
    { id: 'poi-khagrachhari', name: 'Khagrachhari Mountain', shortLabel: 'Khagrachhari', category: 'mountain', x: CORE_COORDS.khagrachhariMountain.x, z: CORE_COORDS.khagrachhariMountain.z, status: 'confirmed', description: 'High forested northern range & valley pass', minZoom: 1 },
    { id: 'poi-airport', name: "Cox's Bazar Airport", shortLabel: 'Airport', category: 'transport', x: CORE_COORDS.airport.cx, z: CORE_COORDS.airport.cz, status: 'confirmed', description: 'Runway, terminal, ATC tower, hangar & parked aircraft', minZoom: 1 },
    { id: 'poi-jungle', name: 'East Dense Jungle', shortLabel: 'Dense Jungle', category: 'jungle', x: CORE_COORDS.denseJungle.x, z: CORE_COORDS.denseJungle.z, status: 'confirmed', description: 'Thick eastern jungle beyond the tidal channel', minZoom: 1.2 },
    { id: 'poi-crash', name: 'Crashed Aircraft', shortLabel: 'Crash Site', category: 'landmark', x: CORE_COORDS.crashedAircraft.x, z: CORE_COORDS.crashedAircraft.z, status: 'confirmed', description: 'Downed aircraft wreckage inside East Dense Jungle', minZoom: 1 },
    { id: 'poi-central-bridge', name: 'Central River Bridge', shortLabel: 'River Bridge', category: 'bridge', x: centralBridgeX, z: CORE_COORDS.centralBridge.centerZ, status: 'confirmed', description: 'East–West crossing over the central river', minZoom: 1.7 },
    { id: 'poi-east-bridge', name: 'East Channel Bridge', shortLabel: 'Channel Bridge', category: 'bridge', x: CORE_COORDS.eastChannelBridge.centerX, z: CORE_COORDS.eastChannelBridge.centerZ, status: 'confirmed', description: 'Crossing over the east tidal channel to the jungle', minZoom: 1.7 },
    { id: 'poi-small-islet', name: 'Saint Martin Islet', shortLabel: 'Small Islet', category: 'island', x: CORE_COORDS.smallIslet.x, z: CORE_COORDS.smallIslet.z, status: 'confirmed', description: 'Smaller offshore coral islet with thatched huts & jetty', minZoom: 1 },
    // Provisional / approval-gated entries (clearly flagged as candidate!)
    { id: `poi-rail-${rail.id}`, name: `Railway Station (${rail.id}*)`, shortLabel: `Rail (${rail.id}*)`, category: 'candidate', x: rail.x, z: rail.z, status: 'candidate', description: `Provisional ${rail.label} — awaiting approval`, minZoom: 1 },
    { id: `poi-island-${largeIsl.id}`, name: `Large Island (${largeIsl.id}*)`, shortLabel: `Large Island*`, category: 'candidate', x: largeIsl.cx, z: largeIsl.cz, status: 'candidate', description: `Provisional ${largeIsl.label} — awaiting approval`, minZoom: 1 },
    { id: `poi-bridge-${bridge.id}`, name: `Sea Bridge (${bridge.id}*)`, shortLabel: `Bridge (${bridge.id}*)`, category: 'candidate', x: bridgeMidX, z: bridgeMidZ, status: 'candidate', description: `Provisional ${bridge.label} — awaiting approval`, minZoom: 1.5 },
  ];
}
