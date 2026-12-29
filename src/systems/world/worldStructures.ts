// Single source of truth for solid architectural geometry and collision proxies:
// - Army Camp (5.6m concrete+fence+barbed-wire perimeter, controlled gate, checkpoint, 12 facilities)
// - Cox's Bazar Coastal District (Dolphin Mor, Kolatoli, Sugandha, Laboni, Market, Residential)
// - Cox's Bazar Airport (runway, apron, terminal, ATC tower, hangar, parked aircraft)
// - Provisional Railway Station (candidate RS-A awaiting approval)
// - East Channel Bridge & Provisional Sea Bridge (candidate BR-A awaiting approval)
// - Sitakunda Waterfall, Crashed Aircraft, and Saint Martin-inspired offshore islet
// Pure TypeScript only: no React, DOM, or Three.js.
import {
  CORE_COORDS,
  getActiveBridgeCandidate,
  getActiveRailwayCandidate,
  type WorldPoint2D,
} from './mapCoordinates.ts';

export type CollisionBox = {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY: number;
  maxY: number;
  tag: 'armyWall' | 'armyGate' | 'armyBuilding' | 'townBuilding' | 'isletHut' | 'vehicle' | 'bridgeRail' | 'prop';
  gateId?: string;
};

export type ArmyWallSegment = {
  id: string;
  cx: number;
  cz: number;
  width: number;
  depth: number;
  baseHeight: number;
  fenceHeight: number;
  hasBarbedWire: boolean;
};

export type BuildingDef = {
  id: string;
  district:
    | 'armyCamp'
    | 'dolphinMor'
    | 'kolatoli'
    | 'sugandha'
    | 'laboni'
    | 'market'
    | 'residential'
    | 'airport'
    | 'railway'
    | 'saintMartin';
  label: string;
  signBn?: string;
  signEn?: string;
  cx: number;
  cz: number;
  baseY: number;
  width: number;
  depth: number;
  floors: number;
  floorHeight: number;
  wallColor: number;
  trimColor: number;
  roofColor: number;
  style:
    | 'military'
    | 'hotel'
    | 'restaurant'
    | 'shop'
    | 'house'
    | 'policeBox'
    | 'thatchHut'
    | 'woodHut'
    | 'depot'
    | 'armory'
    | 'terminal'
    | 'controlTower'
    | 'hangar'
    | 'station';
  enterable: boolean;
  doorSide: 'south' | 'north' | 'east' | 'west' | 'none';
  doorWidth?: number;
  hasBalconies?: boolean;
  provisional?: boolean;
};

export type AbandonedVehicleDef = {
  id: string;
  kind: 'bus' | 'jeep' | 'car' | 'cng' | 'tank' | 'boat';
  cx: number;
  cz: number;
  baseY: number;
  yaw: number;
  color: number;
};

export type BeachFurnitureDef = {
  id: string;
  kind: 'umbrella' | 'lounger' | 'bench' | 'shelter';
  cx: number;
  cz: number;
  yaw: number;
  color: number;
};

export type StreetPropDef = {
  id: string;
  kind: 'streetlight' | 'pole' | 'checkpointBooth' | 'barrierArm' | 'searchlight' | 'warningSign';
  cx: number;
  cz: number;
  baseY: number;
  yaw: number;
};

export type DolphinMorDef = {
  cx: number;
  cz: number;
  innerRadius: number;
  outerRadius: number;
};

export type RoadCategory = 'highway' | 'urban' | 'secondary' | 'rural' | 'access';

export type PavedRoadDef = {
  id: string;
  category: RoadCategory;
  width: number;
  points: ReadonlyArray<{ x: number; z: number }>;
  hasSidewalks: boolean;
  hasCenterLine: boolean;
  hasDrainage?: boolean;
  hasZebraCrossings?: boolean;
  speedBreakers?: ReadonlyArray<number>;
  provisional?: boolean;
};

export type RoadSignDef = {
  id: string;
  x: number;
  z: number;
  baseY: number;
  yaw: number;
  labelBn?: string;
  labelEn: string;
  kind: 'direction' | 'warning' | 'crossing';
  provisional?: boolean;
};

export type ArmyGuardDef = {
  id: string;
  cx: number;
  cz: number;
  baseY: number;
  yaw: number;
  patrolSpan: number;
  hp: number;
  maxHp: number;
};

export type AirportDef = {
  cx: number;
  cz: number;
  baseY: number;
  runwayLength: number;
  runwayWidth: number;
  apronX: number;
  apronZ: number;
  apronWidth: number;
  apronDepth: number;
  parkedPlane: { x: number; z: number; yaw: number };
};

export type BridgeDef = {
  id: string;
  centerX: number;
  centerZ: number;
  lengthX: number;
  widthZ: number;
  deckY: number;
};

export type AngledBridgeDef = {
  id: string;
  from: WorldPoint2D;
  to: WorldPoint2D;
  width: number;
  deckY: number;
  provisional: boolean;
};

export type WaterfallDef = {
  cliffX: number;
  cliffZ: number;
  topY: number;
  poolX: number;
  poolZ: number;
  poolY: number;
};

export type CrashedAircraftDef = {
  cx: number;
  cz: number;
  baseY: number;
  yaw: number;
};

export type RailwayStationDef = {
  id: string;
  label: string;
  cx: number;
  cz: number;
  baseY: number;
  yaw: number;
  trackLength: number;
  provisional: boolean;
};

export type WorldStructures = {
  armyWalls: ArmyWallSegment[];
  armyGate: {
    id: string;
    cx: number;
    cz: number;
    baseY: number;
    width: number;
    height: number;
    depth: number;
  };
  dolphinMor: DolphinMorDef;
  pavedRoads: PavedRoadDef[];
  roadSigns: RoadSignDef[];
  armyGuards: ArmyGuardDef[];
  buildings: BuildingDef[];
  vehicles: AbandonedVehicleDef[];
  beachFurniture: BeachFurnitureDef[];
  streetProps: StreetPropDef[];
  collisionBoxes: CollisionBox[];
  /** Footprints where trees/grass/rocks must NOT spawn. */
  exclusionRects: Array<{ minX: number; maxX: number; minZ: number; maxZ: number }>;
  jetty: { cx: number; cz: number; baseY: number; length: number; width: number; yaw: number };
  airport: AirportDef;
  railwayStation: RailwayStationDef;
  eastChannelBridge: BridgeDef;
  largeIslandBridge: AngledBridgeDef;
  waterfall: WaterfallDef;
  crashedAircraft: CrashedAircraftDef;
};

function makeBuildingWalls(b: BuildingDef, boxes: CollisionBox[]): void {
  const totalH = b.floors * b.floorHeight + 0.6;
  const hw = b.width * 0.5;
  const hd = b.depth * 0.5;
  const tag: CollisionBox['tag'] =
    b.district === 'armyCamp' ? 'armyBuilding' : b.district === 'saintMartin' ? 'isletHut' : 'townBuilding';

  if (!b.enterable || b.doorSide === 'none') {
    boxes.push({
      id: `${b.id}-solid`,
      minX: b.cx - hw,
      maxX: b.cx + hw,
      minZ: b.cz - hd,
      maxZ: b.cz + hd,
      minY: b.baseY - 0.5,
      maxY: b.baseY + totalH,
      tag,
    });
    return;
  }

  // Enterable building: hollow perimeter walls with exact door opening so player can enter
  // through the doorway but CANNOT clip through any side, back, or front wall.
  const t = 0.55; // wall collision thickness
  const doorW = b.doorWidth ?? 2.4;
  const halfDoor = doorW * 0.5;

  const pushSide = (suffix: string, minX: number, maxX: number, minZ: number, maxZ: number) => {
    if (maxX <= minX || maxZ <= minZ) return;
    boxes.push({
      id: `${b.id}-${suffix}`,
      minX,
      maxX,
      minZ,
      maxZ,
      minY: b.baseY - 0.5,
      maxY: b.baseY + totalH,
      tag,
    });
  };

  // North wall (-Z)
  if (b.doorSide === 'north') {
    pushSide('n-l', b.cx - hw, b.cx - halfDoor, b.cz - hd, b.cz - hd + t);
    pushSide('n-r', b.cx + halfDoor, b.cx + hw, b.cz - hd, b.cz - hd + t);
  } else {
    pushSide('n', b.cx - hw, b.cx + hw, b.cz - hd, b.cz - hd + t);
  }

  // South wall (+Z)
  if (b.doorSide === 'south') {
    pushSide('s-l', b.cx - hw, b.cx - halfDoor, b.cz + hd - t, b.cz + hd);
    pushSide('s-r', b.cx + halfDoor, b.cx + hw, b.cz + hd - t, b.cz + hd);
  } else {
    pushSide('s', b.cx - hw, b.cx + hw, b.cz + hd - t, b.cz + hd);
  }

  // West wall (-X)
  if (b.doorSide === 'west') {
    pushSide('w-n', b.cx - hw, b.cx - hw + t, b.cz - hd, b.cz - halfDoor);
    pushSide('w-s', b.cx - hw, b.cx - hw + t, b.cz + halfDoor, b.cz + hd);
  } else {
    pushSide('w', b.cx - hw, b.cx - hw + t, b.cz - hd, b.cz + hd);
  }

  // East wall (+X)
  if (b.doorSide === 'east') {
    pushSide('e-n', b.cx + hw - t, b.cx + hw, b.cz - hd, b.cz - halfDoor);
    pushSide('e-s', b.cx + hw - t, b.cx + hw, b.cz + halfDoor, b.cz + hd);
  } else {
    pushSide('e', b.cx + hw - t, b.cx + hw, b.cz - hd, b.cz + hd);
  }
}

export function buildWorldStructures(
  armyCenter: { x: number; z: number; elevation: number },
  isletCenter: { x: number; z: number },
  terrainHeightAt: (x: number, z: number) => number,
  bridgeInfo: { centerX: number; centerZ: number; lengthX: number; widthZ: number; deckY: number },
): WorldStructures {
  const ax = armyCenter.x;
  const az = armyCenter.z;
  const ay = armyCenter.elevation;

  const collisionBoxes: CollisionBox[] = [];
  const exclusionRects: Array<{ minX: number; maxX: number; minZ: number; maxZ: number }> = [];

  // ── 1. ARMY CAMP: 5.6m continuous perimeter wall + barbed wire + gate + 12 facilities ──
  const halfSpanX = 36; // 72m wide
  const halfSpanZ = 34; // 68m deep
  const wallT = 1.4;
  const gateWidth = 10.0; // Controlled main entrance at south center.
  const baseH = 2.4;
  const fenceH = 2.7; // Total wall height = 5.1m + 0.55m barbed wire = 5.65m!

  const armyWalls: ArmyWallSegment[] = [
    // North wall (continuous)
    { id: 'aw-north', cx: ax, cz: az - halfSpanZ, width: halfSpanX * 2 + wallT, depth: wallT, baseHeight: baseH, fenceHeight: fenceH, hasBarbedWire: true },
    // West wall (continuous)
    { id: 'aw-west', cx: ax - halfSpanX, cz: az, width: wallT, depth: halfSpanZ * 2 + wallT, baseHeight: baseH, fenceHeight: fenceH, hasBarbedWire: true },
    // East wall (continuous — no secret side escape!)
    { id: 'aw-east', cx: ax + halfSpanX, cz: az, width: wallT, depth: halfSpanZ * 2 + wallT, baseHeight: baseH, fenceHeight: fenceH, hasBarbedWire: true },
    // South-West wall (up to main gate west jamb)
    { id: 'aw-south-w', cx: ax - (halfSpanX + gateWidth * 0.5) * 0.5, cz: az + halfSpanZ, width: halfSpanX - gateWidth * 0.5 + wallT * 0.5, depth: wallT, baseHeight: baseH, fenceHeight: fenceH, hasBarbedWire: true },
    // South-East wall (from main gate east jamb)
    { id: 'aw-south-e', cx: ax + (halfSpanX + gateWidth * 0.5) * 0.5, cz: az + halfSpanZ, width: halfSpanX - gateWidth * 0.5 + wallT * 0.5, depth: wallT, baseHeight: baseH, fenceHeight: fenceH, hasBarbedWire: true },
  ];

  // Solid tall perimeter colliders (minY sinks 2m into foundation so player can NEVER slip under,
  // maxY = +8.5m so player can NEVER jump over!)
  for (const w of armyWalls) {
    collisionBoxes.push({
      id: w.id,
      minX: w.cx - w.width * 0.5,
      maxX: w.cx + w.width * 0.5,
      minZ: w.cz - w.depth * 0.5,
      maxZ: w.cz + w.depth * 0.5,
      minY: ay - 2.0,
      maxY: ay + baseH + fenceH + 3.4,
      tag: 'armyWall',
    });
  }

  const armyGate = {
    id: 'army-main-gate',
    cx: ax,
    cz: az + halfSpanZ,
    baseY: ay,
    width: gateWidth,
    height: baseH + fenceH,
    depth: 0.9,
  };

  collisionBoxes.push({
    id: armyGate.id,
    gateId: armyGate.id,
    minX: armyGate.cx - armyGate.width * 0.5,
    maxX: armyGate.cx + armyGate.width * 0.5,
    minZ: armyGate.cz - armyGate.depth * 0.5,
    maxZ: armyGate.cz + armyGate.depth * 0.5,
    minY: ay - 2.0,
    maxY: ay + armyGate.height + 3.4,
    tag: 'armyGate',
  });

  exclusionRects.push({
    minX: ax - halfSpanX - 10,
    maxX: ax + halfSpanX + 10,
    minZ: az - halfSpanZ - 10,
    maxZ: az + halfSpanZ + 18, // keep gate inspection apron clear
  });

  // Army Camp interior buildings (all enterable except reinforced Armory & Generator/Fuel hazard rooms).
  const buildings: BuildingDef[] = [
    {
      id: 'ac-barracks',
      district: 'armyCamp',
      label: 'Barracks',
      cx: ax - 19,
      cz: az - 17,
      baseY: ay,
      width: 18,
      depth: 10,
      floors: 1,
      floorHeight: 4.8,
      wallColor: 0x677061,
      trimColor: 0x454c41,
      roofColor: 0x3b4238,
      style: 'military',
      enterable: true,
      doorSide: 'south',
      doorWidth: 2.8,
    },
    {
      id: 'ac-command',
      district: 'armyCamp',
      label: 'Command Building',
      cx: ax + 14,
      cz: az - 17,
      baseY: ay,
      width: 16,
      depth: 12,
      floors: 2,
      floorHeight: 3.6,
      wallColor: 0x5c665a,
      trimColor: 0x3e463d,
      roofColor: 0x323931,
      style: 'military',
      enterable: true,
      doorSide: 'south',
      doorWidth: 2.8,
    },
    {
      id: 'ac-armory',
      district: 'armyCamp',
      label: 'Armory (Locked)',
      cx: ax - 20,
      cz: az + 6,
      baseY: ay,
      width: 11,
      depth: 9,
      floors: 1,
      floorHeight: 4.4,
      wallColor: 0x4c524a,
      trimColor: 0x313630,
      roofColor: 0x2a2f29,
      style: 'armory',
      enterable: false,
      doorSide: 'east',
    },
    {
      id: 'ac-food-depot',
      district: 'armyCamp',
      label: 'Supply Warehouse & Food Depot',
      cx: ax + 4,
      cz: az + 2,
      baseY: ay,
      width: 14,
      depth: 10,
      floors: 1,
      floorHeight: 4.6,
      wallColor: 0x6d6e60,
      trimColor: 0x4b4c41,
      roofColor: 0x45473c,
      style: 'depot',
      enterable: true,
      doorSide: 'south',
      doorWidth: 3.2,
    },
    {
      id: 'ac-medical',
      district: 'armyCamp',
      label: 'Medical Room',
      cx: ax + 22,
      cz: az + 4,
      baseY: ay,
      width: 10,
      depth: 9,
      floors: 1,
      floorHeight: 4.2,
      wallColor: 0xd0d3cc,
      trimColor: 0x9b3b36,
      roofColor: 0x4e524b,
      style: 'military',
      enterable: true,
      doorSide: 'west',
      doorWidth: 2.4,
    },
    {
      id: 'ac-fuel-depot',
      district: 'armyCamp',
      label: 'Fuel Depot',
      cx: ax + 22,
      cz: az + 21,
      baseY: ay,
      width: 10,
      depth: 8,
      floors: 1,
      floorHeight: 3.6,
      wallColor: 0x7c745c,
      trimColor: 0xc2922f,
      roofColor: 0x47453e,
      style: 'depot',
      enterable: false,
      doorSide: 'west',
    },
    {
      id: 'ac-generator',
      district: 'armyCamp',
      label: 'Generator Station',
      cx: ax - 24,
      cz: az + 22,
      baseY: ay,
      width: 7,
      depth: 6,
      floors: 1,
      floorHeight: 3.2,
      wallColor: 0x5c605c,
      trimColor: 0xc79532,
      roofColor: 0x3b3d3a,
      style: 'depot',
      enterable: false,
      doorSide: 'north',
    },
  ];

  // Checkpoint guard booths, barrier arm, searchlights, warning signage
  const streetProps: StreetPropDef[] = [
    { id: 'ac-booth-w', kind: 'checkpointBooth', cx: ax - 8.2, cz: az + halfSpanZ + 3.6, baseY: ay, yaw: 0 },
    { id: 'ac-booth-e', kind: 'checkpointBooth', cx: ax + 8.2, cz: az + halfSpanZ + 3.6, baseY: ay, yaw: 0 },
    { id: 'ac-barrier', kind: 'barrierArm', cx: ax - 5.8, cz: az + halfSpanZ + 7.2, baseY: ay, yaw: 0 },
    { id: 'ac-sign-w', kind: 'warningSign', cx: ax - 11.2, cz: az + halfSpanZ + 7.5, baseY: ay, yaw: 0 },
    { id: 'ac-light-w', kind: 'searchlight', cx: ax - 9.0, cz: az + halfSpanZ - 1.2, baseY: ay, yaw: 0 },
    { id: 'ac-light-e', kind: 'searchlight', cx: ax + 9.0, cz: az + halfSpanZ - 1.2, baseY: ay, yaw: 0 },
  ];

  // Watchtower base colliders so player can't walk through tower legs.
  for (const [ti, [tx, tz]] of [[-33, -31], [33, -31], [-33, 31], [33, 31]].entries()) {
    collisionBoxes.push({
      id: `ac-tower-${ti}`,
      minX: ax + tx - 1.9,
      maxX: ax + tx + 1.9,
      minZ: az + tz - 1.9,
      maxZ: az + tz + 1.9,
      minY: ay - 1.0,
      maxY: ay + 8.5,
      tag: 'armyBuilding',
    });
  }

  // ── 2. COX'S BAZAR COASTAL DISTRICT (Dolphin Mor roundabout, Kolatoli Road, Police Box) ──
  const dolphinMor: DolphinMorDef = { cx: -112, cz: 135, innerRadius: 6.4, outerRadius: 14.5 };

  // Complete Bangladeshi road network connecting Airport, Railway Station (provisional*), Army Camp,
  // Dolphin Mor, Kolatoli, Sugandha, Laboni, Market, Residential, East Jungle & Sea Bridge (provisional*).
  const activeRail = getActiveRailwayCandidate();
  const activeSeaBr = getActiveBridgeCandidate();
  const aptCoord = CORE_COORDS.airport;
  const pavedRoads: PavedRoadDef[] = [
    {
      id: 'road-kolatoli-main',
      category: 'highway',
      width: 10.2,
      hasSidewalks: true,
      hasCenterLine: true,
      hasDrainage: true,
      hasZebraCrossings: true,
      speedBreakers: [0.22, 0.72],
      points: [
        { x: -206, z: 135 },
        { x: -162, z: 135 },
        { x: -126, z: 135 },
        { x: -98, z: 135 },
        { x: -66, z: 132 },
        { x: -46, z: 112 },
        { x: -26, z: bridgeInfo.centerZ },
      ],
    },
    {
      id: 'road-marine-drive',
      category: 'urban',
      width: 8.6,
      hasSidewalks: true,
      hasCenterLine: true,
      hasDrainage: true,
      hasZebraCrossings: true,
      speedBreakers: [0.5],
      points: [
        { x: -190, z: 54 },
        { x: -168, z: 86 },
        { x: -146, z: 108 },
        { x: -120, z: 125 },
        { x: -112, z: 150 },
        { x: -102, z: 172 },
      ],
    },
    {
      id: 'road-bridge-east',
      category: 'secondary',
      width: 7.0,
      hasSidewalks: false,
      hasCenterLine: true,
      hasDrainage: true,
      points: [
        { x: bridgeInfo.centerX + bridgeInfo.lengthX * 0.5, z: bridgeInfo.centerZ },
        { x: ax, z: bridgeInfo.centerZ },
        { x: ax + 48, z: bridgeInfo.centerZ + 4 },
        { x: ax + 96, z: bridgeInfo.centerZ + 12 },
      ],
    },
    {
      id: 'road-army-access',
      category: 'access',
      width: 7.8,
      hasSidewalks: false,
      hasCenterLine: true,
      hasDrainage: true,
      speedBreakers: [0.85],
      points: [
        { x: ax, z: bridgeInfo.centerZ },
        { x: ax + 6, z: 48 },
        { x: ax + 8, z: 8 },
        { x: ax + 2, z: -36 },
        { x: ax, z: az + halfSpanZ + 2 },
      ],
    },
    {
      id: 'road-airport-dolphin-mor',
      category: 'highway',
      width: 10.4,
      hasSidewalks: false,
      hasCenterLine: true,
      hasDrainage: true,
      hasZebraCrossings: true,
      speedBreakers: [0.35, 0.86],
      points: [
        { x: aptCoord.cx + 76, z: aptCoord.cz + 6 },
        { x: -292, z: -72 },
        { x: -232, z: 18 },
        { x: -162, z: 96 },
        { x: -112, z: 121 },
      ],
    },
    {
      id: 'road-airport-railway',
      category: 'secondary',
      width: 6.8,
      hasSidewalks: false,
      hasCenterLine: true,
      hasDrainage: true,
      provisional: true,
      points: [
        { x: aptCoord.cx + 76, z: aptCoord.cz + 20 },
        { x: -302, z: -68 },
        { x: activeRail.x - 16, z: activeRail.z - 6 },
        { x: activeRail.x, z: activeRail.z + 18 },
      ],
    },
    {
      id: 'road-railway-army',
      category: 'secondary',
      width: 6.8,
      hasSidewalks: false,
      hasCenterLine: true,
      hasDrainage: true,
      speedBreakers: [0.68],
      provisional: true,
      points: [
        { x: activeRail.x + 14, z: activeRail.z + 16 },
        { x: -158, z: -26 },
        { x: -64, z: -48 },
        { x: 18, z: -64 },
        { x: ax, z: az + halfSpanZ + 12 },
      ],
    },
    // Expanded links connecting Market, Residential, East Channel Bridge, Jungle & Sea Bridge approach.
    {
      id: 'road-market-kolatoli',
      category: 'urban',
      width: 7.8,
      hasSidewalks: true,
      hasCenterLine: true,
      hasDrainage: true,
      hasZebraCrossings: true,
      points: [
        { x: -252, z: 128 },
        { x: -222, z: 132 },
        { x: -196, z: 135 },
      ],
    },
    {
      id: 'road-laboni-residential',
      category: 'secondary',
      width: 6.8,
      hasSidewalks: true,
      hasCenterLine: true,
      hasDrainage: true,
      points: [
        { x: -190, z: 54 },
        { x: -242, z: 56 },
        { x: -292, z: 54 },
        { x: -315, z: 88 },
        { x: -250, z: 128 },
      ],
    },
    {
      id: 'road-laboni-airport',
      category: 'urban',
      width: 8.2,
      hasSidewalks: false,
      hasCenterLine: true,
      hasDrainage: true,
      points: [
        { x: -292, z: 54 },
        { x: -308, z: 8 },
        { x: -322, z: -48 },
        { x: -334, z: -98 },
        { x: -348, z: -125 },
      ],
    },
    {
      id: 'road-east-channel',
      category: 'secondary',
      width: 6.6,
      hasSidewalks: false,
      hasCenterLine: true,
      hasDrainage: true,
      points: [
        { x: ax + 96, z: bridgeInfo.centerZ + 12 },
        { x: 184, z: 42 },
        { x: 205, z: -24 },
        { x: CORE_COORDS.eastChannelBridge.centerX - CORE_COORDS.eastChannelBridge.lengthX * 0.5, z: CORE_COORDS.eastChannelBridge.centerZ },
      ],
    },
    {
      id: 'road-east-jungle-trail',
      category: 'rural',
      width: 4.6,
      hasSidewalks: false,
      hasCenterLine: false,
      hasDrainage: false,
      points: [
        { x: CORE_COORDS.eastChannelBridge.centerX + CORE_COORDS.eastChannelBridge.lengthX * 0.5, z: CORE_COORDS.eastChannelBridge.centerZ },
        { x: 308, z: -66 },
        { x: 356, z: -84 },
        { x: 398, z: -98 },
      ],
    },
    {
      id: 'road-railway-connector',
      category: 'secondary',
      width: 6.6,
      hasSidewalks: false,
      hasCenterLine: true,
      hasDrainage: true,
      provisional: true,
      points: [
        { x: -206, z: 22 },
        { x: -234, z: -12 },
        { x: activeRail.x, z: activeRail.z },
      ],
    },
    {
      id: 'road-sea-bridge-approach',
      category: 'urban',
      width: 8.2,
      hasSidewalks: false,
      hasCenterLine: true,
      hasDrainage: true,
      provisional: true,
      points: [
        { x: -206, z: 135 },
        { x: -224, z: 178 },
        { x: activeSeaBr.from.x, z: activeSeaBr.from.z },
      ],
    },
  ];

  // Roadside Bangladeshi directional, crossing & warning signs at major junctions.
  const makeSign = (
    id: string,
    x: number,
    z: number,
    yaw: number,
    labelEn: string,
    kind: RoadSignDef['kind'],
    labelBn?: string,
    provisional?: boolean,
  ): RoadSignDef => ({
    id,
    x,
    z,
    baseY: Math.max(1.8, terrainHeightAt(x, z)),
    yaw,
    labelBn,
    labelEn,
    kind,
    provisional,
  });

  const roadSigns: RoadSignDef[] = [
    makeSign('sign-dolphin-airport', -126, 114, 0.35, 'AIRPORT ↑  RAIL* ↖', 'direction', 'বিমানবন্দর • রেল*'),
    makeSign('sign-dolphin-kolatoli', -132, 146, -Math.PI * 0.5, 'KOLATOLI • BEACH', 'direction', 'কলাতলী • সৈকত'),
    makeSign('sign-airport-turn', -296, -86, 0.6, 'DOLPHIN MOR →  RAIL* ↓', 'direction', 'ডলফিন মোড়'),
    makeSign('sign-rail-junction', activeRail.x - 22, activeRail.z + 20, 0.2, 'ARMY CAMP →  RAIL STN*', 'direction', 'রেল স্টেশন*', true),
    makeSign('sign-army-turn', 44, -68, 0.1, 'ARMY CAMP AHEAD', 'warning', 'সেনা ক্যাম্প সামনে'),
    makeSign('sign-east-bridge', 222, -52, Math.PI * 0.5, 'EAST CHANNEL BRIDGE', 'direction', 'পূর্ব চ্যানেল সেতু'),
    makeSign('sign-sea-bridge', activeSeaBr.from.x + 8, activeSeaBr.from.z - 8, 0.78, 'OFFSHORE BRIDGE* →', 'warning', 'সমুদ্র সেতু*', true),
    makeSign('sign-crossing-kolatoli', -164, 142, 0, 'SPEED BREAKER', 'crossing', 'গতিরোধক'),
  ];

  // Armed military-style guards flanking the open Army Camp entrance gate & inner inspection yard.
  const armyGuards: ArmyGuardDef[] = [
    { id: 'guard-gate-w', cx: ax - 4.4, cz: az + halfSpanZ + 5.6, baseY: ay, yaw: 0, patrolSpan: 2.2, hp: 100, maxHp: 100 },
    { id: 'guard-gate-e', cx: ax + 4.4, cz: az + halfSpanZ + 5.6, baseY: ay, yaw: 0, patrolSpan: 2.2, hp: 100, maxHp: 100 },
    { id: 'guard-yard-c', cx: ax, cz: az + halfSpanZ - 8.5, baseY: ay, yaw: 0, patrolSpan: 6.5, hp: 120, maxHp: 120 },
  ];

  const townSpecs: Array<Omit<BuildingDef, 'baseY'>> = [
    // Dolphin Mor intersection (positioned cleanly outside the 14.5m roundabout outer curb!)
    { id: 'cb-hotel-1', district: 'dolphinMor', label: 'Sea Pearl Inn', signBn: 'সি পার্ল ইন', signEn: 'SEA PEARL INN', cx: -136, cz: 112, width: 18, depth: 12, floors: 4, floorHeight: 3.4, wallColor: 0xe6dfd3, trimColor: 0x2f6d8f, roofColor: 0x6f6c66, style: 'hotel', enterable: true, doorSide: 'south', hasBalconies: true },
    { id: 'cb-shop-1', district: 'dolphinMor', label: 'Dolphin Cafe', signBn: 'ডলফিন ক্যাফে', signEn: 'DOLPHIN CAFE', cx: -92, cz: 114, width: 12, depth: 10, floors: 2, floorHeight: 3.4, wallColor: 0xdccbb4, trimColor: 0x9b4d3a, roofColor: 0x695f56, style: 'restaurant', enterable: true, doorSide: 'south' },
    // Tourist Police Box on the NE sidewalk corner of Dolphin Mor roundabout (unobstructed!)
    { id: 'cb-police', district: 'dolphinMor', label: 'Tourist Police Box', signBn: 'ট্যুরিস্ট পুলিশ বক্স', signEn: 'TOURIST POLICE', cx: -93, cz: 126, width: 4.8, depth: 4.8, floors: 1, floorHeight: 3.2, wallColor: 0x255a9c, trimColor: 0xf4f7fb, roofColor: 0x1c3f6e, style: 'policeBox', enterable: false, doorSide: 'south' },
    // Kolatoli Road & Beachfront
    { id: 'cb-hotel-2', district: 'kolatoli', label: 'Kolatoli Grand', signBn: 'কলাতলী গ্র্যান্ড', signEn: 'KOLATOLI GRAND', cx: -152, cz: 156, width: 20, depth: 13, floors: 5, floorHeight: 3.3, wallColor: 0xdbe2e6, trimColor: 0x2c6e73, roofColor: 0x656c70, style: 'hotel', enterable: true, doorSide: 'east', hasBalconies: true },
    { id: 'cb-rest-1', district: 'kolatoli', label: 'Bay Bistro', signBn: 'বে বিস্ট্রো', signEn: 'BAY BISTRO', cx: -128, cz: 162, width: 13, depth: 9.5, floors: 2, floorHeight: 3.3, wallColor: 0xedd7bd, trimColor: 0xb35d3b, roofColor: 0x6c5e52, style: 'restaurant', enterable: true, doorSide: 'south' },
    // Sugandha Point
    { id: 'cb-hotel-3', district: 'sugandha', label: 'Sugandha Breeze', signBn: 'সুগন্ধা ব্রিজ', signEn: 'SUGANDHA HOTEL', cx: -182, cz: 108, width: 17, depth: 11.5, floors: 4, floorHeight: 3.3, wallColor: 0xf0e8da, trimColor: 0x3b7a57, roofColor: 0x6f6e68, style: 'hotel', enterable: false, doorSide: 'south', hasBalconies: true },
    { id: 'cb-shop-2', district: 'sugandha', label: 'Sugandha Market', signBn: 'সুগন্ধা মার্কেট', signEn: 'BEACH SHOP', cx: -158, cz: 112, width: 11, depth: 9, floors: 1, floorHeight: 3.5, wallColor: 0xd9cdb8, trimColor: 0x3c6991, roofColor: 0x5c5b55, style: 'shop', enterable: true, doorSide: 'south' },
    // Laboni Point
    { id: 'cb-hotel-4', district: 'laboni', label: 'Laboni Shore Suites', signBn: 'লাবনী স্যুটস', signEn: 'LABONI SUITES', cx: -196, cz: 64, width: 18, depth: 12, floors: 3, floorHeight: 3.5, wallColor: 0xe4e0d8, trimColor: 0x456e85, roofColor: 0x5d6266, style: 'hotel', enterable: true, doorSide: 'east', hasBalconies: true },
    { id: 'cb-rest-2', district: 'laboni', label: 'Laboni Tea House', signBn: 'লাবনী টি হাউস', signEn: 'TEA HOUSE', cx: -164, cz: 58, width: 11, depth: 8.5, floors: 1, floorHeight: 3.4, wallColor: 0xe8d9be, trimColor: 0x7c5c3e, roofColor: 0x5d4f42, style: 'restaurant', enterable: true, doorSide: 'south' },
    { id: 'cb-hotel-5', district: 'laboni', label: 'Laboni Reef Resort', signBn: 'লাবনী রিসোর্ট', signEn: 'REEF RESORT', cx: -214, cz: 26, width: 16, depth: 11, floors: 3, floorHeight: 3.3, wallColor: 0xeae5dc, trimColor: 0x2e6e7a, roofColor: 0x62686c, style: 'hotel', enterable: false, doorSide: 'south', hasBalconies: true },
    // Extra Kolatoli & Sugandha hospitality & retail block
    { id: 'cb-hotel-6', district: 'kolatoli', label: 'Cox View Tower', signBn: 'কক্স ভিউ টাওয়ার', signEn: 'COX VIEW HOTEL', cx: -182, cz: 158, width: 16, depth: 12, floors: 5, floorHeight: 3.3, wallColor: 0xdfe4e8, trimColor: 0x395c7c, roofColor: 0x5e6368, style: 'hotel', enterable: false, doorSide: 'north', hasBalconies: true },
    { id: 'cb-rest-3', district: 'sugandha', label: 'Mermaid Seafood', signBn: 'মারমেইড সিফুড', signEn: 'SEAFOOD GRILL', cx: -204, cz: 108, width: 12, depth: 9, floors: 2, floorHeight: 3.2, wallColor: 0xead8c0, trimColor: 0x9b4d3a, roofColor: 0x695a4c, style: 'restaurant', enterable: true, doorSide: 'south' },
    // Cox Bazaar Market District
    { id: 'mk-shop-1', district: 'market', label: 'Burmese Market', signBn: 'বার্মিজ মার্কেট', signEn: 'BURMESE MARKET', cx: -232, cz: 114, width: 18, depth: 10, floors: 2, floorHeight: 3.4, wallColor: 0xe2d5be, trimColor: 0x8f4933, roofColor: 0x615950, style: 'shop', enterable: true, doorSide: 'south' },
    { id: 'mk-shop-2', district: 'market', label: 'Coral Craft Arcade', signBn: 'কোরাল ক্রাফট', signEn: 'CRAFT SHOPS', cx: -246, cz: 142, width: 14, depth: 9, floors: 1, floorHeight: 3.5, wallColor: 0xd8cfc2, trimColor: 0x2f6a70, roofColor: 0x5a5d5e, style: 'shop', enterable: true, doorSide: 'north' },
    { id: 'mk-rest-1', district: 'market', label: 'Jhau Bazaar Cafe', signBn: 'ঝাউ বাজার ক্যাফে', signEn: 'BAZAAR CAFE', cx: -222, cz: 148, width: 11, depth: 8.5, floors: 1, floorHeight: 3.3, wallColor: 0xecddc6, trimColor: 0xa66a2c, roofColor: 0x615548, style: 'restaurant', enterable: true, doorSide: 'north' },
    // Jhau Para Residential West District
    { id: 'res-h1', district: 'residential', label: 'Coastal House A', cx: -272, cz: 40, width: 10, depth: 8.5, floors: 2, floorHeight: 3.1, wallColor: 0xebe4d8, trimColor: 0x4f6d5c, roofColor: 0x685a4f, style: 'house', enterable: true, doorSide: 'south' },
    { id: 'res-h2', district: 'residential', label: 'Coastal House B', cx: -294, cz: 36, width: 9.5, depth: 8.0, floors: 1, floorHeight: 3.2, wallColor: 0xe0d8cb, trimColor: 0x58748a, roofColor: 0x5f6266, style: 'house', enterable: true, doorSide: 'south' },
    { id: 'res-h3', district: 'residential', label: 'Coastal House C', cx: -314, cz: 48, width: 10, depth: 8.5, floors: 2, floorHeight: 3.1, wallColor: 0xe9dfd0, trimColor: 0x8b5e46, roofColor: 0x65554a, style: 'house', enterable: false, doorSide: 'east' },
    { id: 'res-h4', district: 'residential', label: 'Garden Villa', cx: -282, cz: 70, width: 11, depth: 8.5, floors: 2, floorHeight: 3.1, wallColor: 0xe4e8e2, trimColor: 0x3b6e57, roofColor: 0x5d645d, style: 'house', enterable: false, doorSide: 'north' },
    { id: 'res-shop-1', district: 'residential', label: 'Corner Grocery', signEn: 'GROCERY', cx: -260, cz: 72, width: 8.5, depth: 7.5, floors: 1, floorHeight: 3.2, wallColor: 0xd9cbb8, trimColor: 0x3c6991, roofColor: 0x5c5b55, style: 'shop', enterable: true, doorSide: 'north' },
  ];

  for (const spec of townSpecs) {
    const baseY = Math.max(2.0, terrainHeightAt(spec.cx, spec.cz));
    buildings.push({ ...spec, baseY });
    exclusionRects.push({
      minX: spec.cx - spec.width * 0.5 - 3.5,
      maxX: spec.cx + spec.width * 0.5 + 3.5,
      minZ: spec.cz - spec.depth * 0.5 - 3.5,
      maxZ: spec.cz + spec.depth * 0.5 + 3.5,
    });
  }

  // Streetlights & electric poles along Kolatoli coastal strip.
  for (let i = 0; i < 6; i++) {
    const lx = -182 + i * 24;
    const lz = 136;
    const ly = Math.max(1.8, terrainHeightAt(lx, lz));
    streetProps.push({
      id: `cb-light-${i}`,
      kind: i % 2 === 0 ? 'streetlight' : 'pole',
      cx: lx,
      cz: lz,
      baseY: ly,
      yaw: 0,
    });
  }

  // ── 3. SAINT MARTIN-INSPIRED OFFSHORE ISLET ──
  const ix = isletCenter.x;
  const iz = isletCenter.z;
  const hutSpecs: Array<{ dx: number; dz: number; w: number; d: number; style: 'thatchHut' | 'woodHut'; label: string }> = [
    { dx: -12, dz: -6, w: 6.4, d: 5.0, style: 'thatchHut', label: 'Bamboo Hut' },
    { dx: 8, dz: -10, w: 6.8, d: 5.2, style: 'woodHut', label: 'Wooden Cottage' },
    { dx: 12, dz: 10, w: 5.8, d: 4.8, style: 'thatchHut', label: 'Coastal Hut' },
  ];

  for (let i = 0; i < hutSpecs.length; i++) {
    const hs = hutSpecs[i];
    const cx = ix + hs.dx;
    const cz = iz + hs.dz;
    const baseY = Math.max(1.4, terrainHeightAt(cx, cz));
    buildings.push({
      id: `sm-hut-${i + 1}`,
      district: 'saintMartin',
      label: hs.label,
      cx,
      cz,
      baseY,
      width: hs.w,
      depth: hs.d,
      floors: 1,
      floorHeight: 3.1,
      wallColor: hs.style === 'thatchHut' ? 0xb89c6d : 0x8f6b47,
      trimColor: 0x6b5033,
      roofColor: 0xa1844c,
      style: hs.style,
      enterable: true,
      doorSide: 'south',
      doorWidth: 2.0,
    });
    exclusionRects.push({
      minX: cx - hs.w * 0.5 - 2.5,
      maxX: cx + hs.w * 0.5 + 2.5,
      minZ: cz - hs.d * 0.5 - 2.5,
      maxZ: cz + hs.d * 0.5 + 2.5,
    });
  }

  // Wooden jetty projecting from northwest shore of the islet toward the main beach.
  const jetty = {
    cx: ix - 52,
    cz: iz - 28,
    baseY: 1.05,
    length: 26,
    width: 3.4,
    yaw: 0.45,
  };

  // Build exact solid AABB colliders for all buildings.
  for (const b of buildings) {
    makeBuildingWalls(b, collisionBoxes);
  }

  // ── 4. ABANDONED VEHICLES (positioned cleanly on road shoulders outside Dolphin Mor roundabout) ──
  const vehicles: AbandonedVehicleDef[] = [
    // Tank inside Army Camp Vehicle Bay
    { id: 'veh-tank-1', kind: 'tank', cx: ax - 11, cz: az + 22, baseY: ay, yaw: 0.12, color: 0x45523b },
    // Cox's Bazar abandoned vehicles
    { id: 'veh-bus-1', kind: 'bus', cx: -158, cz: 141, baseY: Math.max(1.8, terrainHeightAt(-158, 141)), yaw: 0.06, color: 0xc2543e },
    { id: 'veh-jeep-1', kind: 'jeep', cx: -136, cz: 139, baseY: Math.max(1.8, terrainHeightAt(-136, 139)), yaw: -0.18, color: 0x5c6852 },
    { id: 'veh-car-1', kind: 'car', cx: -86, cz: 139, baseY: Math.max(1.8, terrainHeightAt(-86, 139)), yaw: 0.25, color: 0x4c6882 },
    { id: 'veh-cng-1', kind: 'cng', cx: -119, cz: 152, baseY: Math.max(1.8, terrainHeightAt(-119, 152)), yaw: 1.35, color: 0x3b7a4b },
    // Small fishing boat beside Saint Martin jetty
    { id: 'veh-boat-1', kind: 'boat', cx: jetty.cx - 8, cz: jetty.cz - 10, baseY: 0.25, yaw: 0.8, color: 0x7c5333 },
  ];

  for (const v of vehicles) {
    if (v.kind === 'boat') continue;
    const hw = v.kind === 'bus' ? 4.8 : v.kind === 'tank' ? 2.6 : v.kind === 'cng' ? 1.15 : 1.5;
    const hd = v.kind === 'bus' ? 1.45 : v.kind === 'tank' ? 3.5 : v.kind === 'cng' ? 1.65 : 2.3;
    collisionBoxes.push({
      id: v.id,
      minX: v.cx - hw,
      maxX: v.cx + hw,
      minZ: v.cz - hd,
      maxZ: v.cz + hd,
      minY: v.baseY - 0.5,
      maxY: v.baseY + (v.kind === 'bus' ? 3.0 : v.kind === 'tank' ? 2.6 : 1.9),
      tag: 'vehicle',
    });
  }

  // ── 5. BEACH FURNITURE (Kolatoli / Sugandha / Laboni coastal strip) ──
  const beachFurniture: BeachFurnitureDef[] = [
    { id: 'bf-u1', kind: 'umbrella', cx: -102, cz: 182, yaw: 0.2, color: 0xd95f43 },
    { id: 'bf-l1', kind: 'lounger', cx: -100, cz: 184, yaw: 0.2, color: 0xe6dcc8 },
    { id: 'bf-u2', kind: 'umbrella', cx: -116, cz: 186, yaw: 0.1, color: 0x2f88c2 },
    { id: 'bf-l2', kind: 'lounger', cx: -114, cz: 188, yaw: 0.1, color: 0xe6dcc8 },
    { id: 'bf-u3', kind: 'umbrella', cx: -134, cz: 184, yaw: -0.15, color: 0xd8a832 },
    { id: 'bf-l3', kind: 'lounger', cx: -132, cz: 186, yaw: -0.15, color: 0xe6dcc8 },
    { id: 'bf-sh1', kind: 'shelter', cx: -148, cz: 178, yaw: 0.05, color: 0x9c7b4d },
    { id: 'bf-b1', kind: 'bench', cx: -92, cz: 174, yaw: 0, color: 0x7c5a38 },
    { id: 'bf-b2', kind: 'bench', cx: -126, cz: 172, yaw: 0, color: 0x7c5a38 },
  ];

  // Bridge guard rails prevent falling off bridge sides while keeping ends fully open & walkable.
  for (const side of [-1, 1]) {
    const rz = bridgeInfo.centerZ + side * (bridgeInfo.widthZ * 0.5 - 0.18);
    collisionBoxes.push({
      id: `bridge-rail-${side > 0 ? 's' : 'n'}`,
      minX: bridgeInfo.centerX - bridgeInfo.lengthX * 0.5,
      maxX: bridgeInfo.centerX + bridgeInfo.lengthX * 0.5,
      minZ: rz - 0.25,
      maxZ: rz + 0.25,
      minY: bridgeInfo.deckY - 0.2,
      maxY: bridgeInfo.deckY + 1.1,
      tag: 'bridgeRail',
    });
  }

  // ── 6. COX'S BAZAR AIRPORT (NW Sector — confirmed coordinates) ──
  const apt = CORE_COORDS.airport;
  const airport: AirportDef = {
    cx: apt.cx,
    cz: apt.cz,
    baseY: apt.elevation,
    runwayLength: apt.runwayLength,
    runwayWidth: apt.runwayWidth,
    apronX: apt.cx + 42,
    apronZ: apt.cz + 6,
    apronWidth: 52,
    apronDepth: 88,
    parkedPlane: { x: apt.cx + 34, z: apt.cz - 14, yaw: Math.PI * 0.5 },
  };
  exclusionRects.push({
    minX: apt.cx - apt.plateWidth * 0.5 - 6,
    maxX: apt.cx + apt.plateWidth * 0.5 + 6,
    minZ: apt.cz - apt.plateDepth * 0.5 - 6,
    maxZ: apt.cz + apt.plateDepth * 0.5 + 6,
  });

  const airportBuildings: BuildingDef[] = [
    {
      id: 'apt-terminal',
      district: 'airport',
      label: "Cox's Bazar Airport Terminal",
      signEn: "COX'S BAZAR AIRPORT",
      cx: apt.cx + 66,
      cz: apt.cz + 2,
      baseY: apt.elevation,
      width: 18,
      depth: 42,
      floors: 2,
      floorHeight: 4.0,
      wallColor: 0xe6ebee,
      trimColor: 0x1d5f85,
      roofColor: 0x3b6c88,
      style: 'terminal',
      enterable: true,
      doorSide: 'east',
      doorWidth: 4.2,
    },
    {
      id: 'apt-tower',
      district: 'airport',
      label: 'ATC Control Tower',
      signEn: 'ATC TOWER',
      cx: apt.cx + 62,
      cz: apt.cz - 42,
      baseY: apt.elevation,
      width: 8.5,
      depth: 8.5,
      floors: 4,
      floorHeight: 4.2,
      wallColor: 0xeaf0f2,
      trimColor: 0xb84735,
      roofColor: 0x334756,
      style: 'controlTower',
      enterable: false,
      doorSide: 'south',
    },
    {
      id: 'apt-hangar',
      district: 'airport',
      label: 'Aircraft Hangar',
      cx: apt.cx + 60,
      cz: apt.cz + 50,
      baseY: apt.elevation,
      width: 20,
      depth: 26,
      floors: 1,
      floorHeight: 7.4,
      wallColor: 0xbfc7cb,
      trimColor: 0x4b5c69,
      roofColor: 0x495359,
      style: 'hangar',
      enterable: true,
      doorSide: 'west',
      doorWidth: 10.0,
    },
  ];
  for (const b of airportBuildings) {
    buildings.push(b);
    makeBuildingWalls(b, collisionBoxes);
  }

  // ── 7. PROVISIONAL RAILWAY STATION (Candidate RS-A — awaiting owner approval) ──
  const railCand = getActiveRailwayCandidate();
  const railBaseY = Math.max(4.4, terrainHeightAt(railCand.x, railCand.z));
  const railwayStation: RailwayStationDef = {
    id: railCand.id,
    label: `Railway Station (${railCand.id}*)`,
    cx: railCand.x,
    cz: railCand.z,
    baseY: railBaseY,
    yaw: railCand.yaw,
    trackLength: 108,
    provisional: true,
  };
  const stationBldg: BuildingDef = {
    id: `rail-${railCand.id}`,
    district: 'railway',
    label: railwayStation.label,
    signEn: "COX'S BAZAR RAIL*",
    cx: railCand.x,
    cz: railCand.z,
    baseY: railBaseY,
    width: 26,
    depth: 12,
    floors: 1,
    floorHeight: 5.8,
    wallColor: 0xeae6dc,
    trimColor: 0xc27a34,
    roofColor: 0xd8c8ae,
    style: 'station',
    enterable: true,
    doorSide: 'south',
    doorWidth: 4.0,
    provisional: true,
  };
  buildings.push(stationBldg);
  makeBuildingWalls(stationBldg, collisionBoxes);
  exclusionRects.push({
    minX: railCand.x - 24,
    maxX: railCand.x + 24,
    minZ: railCand.z - 22,
    maxZ: railCand.z + 22,
  });

  // ── 8. LANDMARK METADATA (Waterfall, Crashed Aircraft, East Bridge, Provisional Sea Bridge) ──
  const eastBridge = CORE_COORDS.eastChannelBridge;
  const eastChannelBridge: BridgeDef = {
    id: 'bridge-east-channel',
    centerX: eastBridge.centerX,
    centerZ: eastBridge.centerZ,
    lengthX: eastBridge.lengthX,
    widthZ: eastBridge.widthZ,
    deckY: eastBridge.deckY,
  };
  for (const side of [-1, 1]) {
    const rz = eastChannelBridge.centerZ + side * (eastChannelBridge.widthZ * 0.5 - 0.18);
    collisionBoxes.push({
      id: `east-bridge-rail-${side > 0 ? 's' : 'n'}`,
      minX: eastChannelBridge.centerX - eastChannelBridge.lengthX * 0.5,
      maxX: eastChannelBridge.centerX + eastChannelBridge.lengthX * 0.5,
      minZ: rz - 0.25,
      maxZ: rz + 0.25,
      minY: eastChannelBridge.deckY - 0.2,
      maxY: eastChannelBridge.deckY + 1.1,
      tag: 'bridgeRail',
    });
  }

  const activeSeaBridge = getActiveBridgeCandidate();
  const largeIslandBridge: AngledBridgeDef = {
    id: activeSeaBridge.id,
    from: activeSeaBridge.from,
    to: activeSeaBridge.to,
    width: activeSeaBridge.width,
    deckY: activeSeaBridge.deckY,
    provisional: true,
  };

  const wf = CORE_COORDS.sitakundaWaterfall;
  const waterfall: WaterfallDef = {
    cliffX: wf.x,
    cliffZ: wf.z,
    topY: Math.max(22, terrainHeightAt(wf.x, wf.z)),
    poolX: wf.poolX,
    poolZ: wf.poolZ,
    poolY: 0.65,
  };
  exclusionRects.push({
    minX: wf.poolX - 16,
    maxX: wf.poolX + 16,
    minZ: wf.poolZ - 18,
    maxZ: wf.poolZ + 14,
  });

  const crash = CORE_COORDS.crashedAircraft;
  const crashedAircraft: CrashedAircraftDef = {
    cx: crash.x,
    cz: crash.z,
    baseY: Math.max(7.5, terrainHeightAt(crash.x, crash.z)),
    yaw: crash.yaw,
  };
  exclusionRects.push({
    minX: crash.x - 18,
    maxX: crash.x + 18,
    minZ: crash.z - 16,
    maxZ: crash.z + 16,
  });

  return {
    armyWalls,
    armyGate,
    dolphinMor,
    pavedRoads,
    roadSigns,
    armyGuards,
    buildings,
    vehicles,
    beachFurniture,
    streetProps,
    collisionBoxes,
    exclusionRects,
    jetty,
    airport,
    railwayStation,
    eastChannelBridge,
    largeIslandBridge,
    waterfall,
    crashedAircraft,
  };
}

/**
 * Zero-allocation 3D slab test checking whether a sight/ballistic segment between A and B
 * intersects any solid CollisionBox (buildings, compound walls, closed gates, etc.).
 * Returns true if solid cover blocks the segment.
 */
export function hasSegmentBlockedByBoxes(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  boxes: readonly CollisionBox[],
  includeTags: readonly CollisionBox['tag'][] = ['armyWall', 'armyGate', 'armyBuilding', 'townBuilding', 'isletHut', 'vehicle'],
): boolean {
  const dx = bx - ax;
  const dy = by - ay;
  const dz = bz - az;
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    let matched = false;
    for (let ti = 0; ti < includeTags.length; ti++) {
      if (b.tag === includeTags[ti]) {
        matched = true;
        break;
      }
    }
    if (!matched) continue;

    let tmin = 0.0;
    let tmax = 1.0;

    if (Math.abs(dx) < 1e-6) {
      if (ax < b.minX || ax > b.maxX) continue;
    } else {
      const inv = 1 / dx;
      let t1 = (b.minX - ax) * inv;
      let t2 = (b.maxX - ax) * inv;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      if (t1 > tmin) tmin = t1;
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) continue;
    }

    if (Math.abs(dy) < 1e-6) {
      if (ay < b.minY || ay > b.maxY) continue;
    } else {
      const inv = 1 / dy;
      let t1 = (b.minY - ay) * inv;
      let t2 = (b.maxY - ay) * inv;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      if (t1 > tmin) tmin = t1;
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) continue;
    }

    if (Math.abs(dz) < 1e-6) {
      if (az < b.minZ || az > b.maxZ) continue;
    } else {
      const inv = 1 / dz;
      let t1 = (b.minZ - az) * inv;
      let t2 = (b.maxZ - az) * inv;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      if (t1 > tmin) tmin = t1;
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) continue;
    }

    // Ignore hits strictly at endpoints (e.g. shooter standing flush beside cover).
    if (tmax > 0.02 && tmin < 0.98) {
      return true;
    }
  }
  return false;
}

