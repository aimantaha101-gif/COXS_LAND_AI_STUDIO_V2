// Advanced Realistic World Overhaul renderer for COX'S LAND:
// - Integrated Sitakunda-inspired mountain terrain (detached fake volcano/snowPeak cones removed)
// - Continuous central river flowing straight into a flaring Bay of Bengal estuary
// - GPU-accelerated ShaderMaterial ocean with multi-layer waves, Fresnel reflection & synchronized white shoreline foam
// - Fine-grain sand/soil/rock bump-mapped terrain with wet reflective shoreline sand
// - 11-blade curved grass clumps with root-to-tip shading, feathered palm fronds, Jhau pine cards, dense jungle
// - 3 distinct noise-eroded boulder geometries for beach rocks (dry & intertidal), cliffs & river stones
// - Paved asphalt roads with curbs/markings, Dolphin Mor roundabout with sculpted 3D leaping dolphins, Tourist Police Box
// - Open Army Camp main gate + 3 composite humanoid armed guards with patrol & muzzle-flash states
// - Soft feathered layered cloud canopy & smooth GLSL sky dome
// Only src/engine/render imports Three.js.
import * as THREE from 'three';
import type { QualityProfile } from '../../core/config.ts';
import type { LightingSnapshot } from '../../systems/match/matchClock.ts';
import type { FruitInstance, ThrownStone } from '../../systems/gameplay/fruitInteraction.ts';
import {
  ARMY_CAMP_POI,
  BRIDGE_DEF,
  RIVER_LEVEL,
  SEA_LEVEL,
  WATERFALL_STAGES,
  WATERFALL_VIEWPOINT,
  eastChannelCenterX,
  getWaterfallOutflowWaypoints,
  riverCenterX,
  type IslandWorld,
  type PropPlacement,
  type SummitBuildingDef,
} from '../../systems/world/islandWorld.ts';
import { WORLD_TERRAIN_SIZE } from '../../systems/world/mapCoordinates.ts';
import type {
  AbandonedVehicleDef,
  AirportDef,
  AngledBridgeDef,
  ArmyGuardDef,
  BeachFurnitureDef,
  BridgeDef,
  BuildingDef,
  CrashedAircraftDef,
  DolphinMorDef,
  PavedRoadDef,
  RailwayStationDef,
  RoadCategory,
  RoadSignDef,
  StreetPropDef,
  WaterfallDef,
} from '../../systems/world/worldStructures.ts';
import { createHumanoidRig, type HumanoidRig } from './humanoidMesh.ts';
import {
  createBeachSandPBRTextures,
  createCoastalRockPBRTextures,
  createSoilDetailPBRTextures,
  createTerrainWetSandMaterial,
  createWeatherUniforms,
  createWetAsphaltMaterial,
  createWetCoastalRockMaterial,
  type WeatherUniforms,
} from './materialLibrary.ts';
import {
  applyFoliageShader,
  applyGrassShader,
  applyWindSway,
  buildBambooThicketGeometry,
  buildBanyanTree,
  buildBroadleafSpeciesTree,
  buildErodedCoastalRock,
  buildExposedRootGeometry,
  buildFallenBranchGeometry,
  buildForestLitterGeometry,
  buildHangingVineGeometry,
  buildJackfruitGeometry,
  buildJackfruitTree,
  buildKeyaTree,
  buildMangoFruitGeometry,
  buildMangoTree,
  buildNaturalPalmCrown,
  buildNaturalPalmRachis,
  buildNaturalPalmTrunk,
  buildPalmCoconutCluster,
  buildRealisticJhauTree,
  createGroundGrassLodGeometries,
  createGroundSpeciesVariantGeometries,
  createWindUniforms,
} from './realisticVegetation.ts';
import {
  applyShrubShader,
  buildShrubGeometry,
  buildShrubLodGeometry,
  classifyShrubCategory,
  computeShrubInstanceTransform,
  SHRUB_CATEGORIES,
  SHRUB_INSTANCE_CEILING,
  type ShrubCategory,
} from './realisticShrubs.ts';
import { createShorelineInteraction, type ShorelineSystem } from './shorelineInteraction.ts';
import {
  createAsphaltRoadPBRTextures,
  createAsphaltRoadTexture,
  createBroadleafClusterTexture,
  createCasuarinaNeedleTexture,
  createCloudPuffTexture,
  createForestLitterTexture,
  createJackfruitLeafClusterTexture,
  createMangoLeafClusterTexture,
  createPalmFrondTexture,
  createSecurityFenceTexture,
  createShrubLeafClusterTexture,
  createSignTexture,
  createTreeContactShadowTexture,
  createTropicalBarkPBRSet,
  createZebraCrossingTexture,
} from './textures.ts';
import { createUnderwaterEcosystem } from './underwaterEcosystem.ts';
import { createWaterSurface } from './waterSurface.ts';
import type { VegetationForm } from '../../systems/world/bangladeshGroundVegetation.ts';

export type GuardVisualState = {
  id: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  alive: boolean;
  alerted: boolean;
  firing: boolean;
  speedNorm: number;
};

function mergeGeometriesSimple(geos: THREE.BufferGeometry[], includeUv = false, includeColor = false): THREE.BufferGeometry {
  let totalVerts = 0;
  const nonIndexed = geos.map((g) => (g.index ? g.toNonIndexed() : g));
  for (const g of nonIndexed) totalVerts += g.attributes.position.count;

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = includeUv ? new Float32Array(totalVerts * 2) : null;
  const colors = includeColor ? new Float32Array(totalVerts * 3) : null;

  let offset = 0;
  for (const g of nonIndexed) {
    if (!g.attributes.normal) g.computeVertexNormals();
    const count = g.attributes.position.count;
    positions.set(g.attributes.position.array as Float32Array, offset * 3);
    normals.set(g.attributes.normal.array as Float32Array, offset * 3);
    if (uvs && g.attributes.uv) uvs.set(g.attributes.uv.array as Float32Array, offset * 2);
    if (colors && g.attributes.color) colors.set(g.attributes.color.array as Float32Array, offset * 3);
    offset += count;
    g.dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  if (uvs) merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  if (colors) merged.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return merged;
}





function buildOrganicCanopyGeometry(lobes: Array<[number, number, number, number, number, number]>): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < lobes.length; i++) {
    const [r, sx, sy, sz, ox, oy] = lobes[i];
    const g = new THREE.IcosahedronGeometry(r, 1);
    const pos = g.attributes.position;
    for (let v = 0; v < pos.count; v++) {
      const x = pos.getX(v);
      const y = pos.getY(v);
      const z = pos.getZ(v);
      const n = 0.88 + Math.sin(x * 2.3 + i) * Math.cos(z * 2.1 - i) * 0.16;
      pos.setXYZ(v, x * sx * n + ox, y * sy * n + oy, z * sz * n + (i % 2 === 0 ? 0.6 : -0.6));
    }
    g.computeVertexNormals();
    parts.push(g);
  }
  return mergeGeometriesSimple(parts);
}






function applyInstances(
  mesh: THREE.InstancedMesh,
  items: readonly PropPlacement[],
  palette: readonly number[],
  sinkOffset = 0,
): void {
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    dummy.position.set(item.x, item.y + sinkOffset, item.z);
    dummy.rotation.set(item.leanX, item.yaw, item.leanZ);
    dummy.scale.setScalar(item.scale);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);

    if (palette.length > 0) {
      const idx = Math.min(palette.length - 1, Math.floor(item.tint * palette.length));
      color.setHex(palette[idx]);
      color.offsetHSL((item.tint - 0.5) * 0.025, 0, (item.tint - 0.5) * 0.075);
      mesh.setColorAt(i, color);
    }
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();
}

function buildTerrainMesh(
  world: IslandWorld,
  shoreline: ShorelineSystem,
  weather: WeatherUniforms,
  maxAnisotropy: number,
  track: <T extends { dispose: () => void }>(item: T) => T,
): THREE.Mesh {
  const size = WORLD_TERRAIN_SIZE;
  const segments = 256;
  const geo = track(new THREE.PlaneGeometry(size, size, segments, segments));
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();

  // Authentic Cox's Bazar multi-tone soil & coastal palette (NO flat green carpet painted on terrain!).
  // Real textured earth stays visibly dominant beneath and between individual 3D grass blades.
  const deepSand = new THREE.Color(0x9b8256);
  const lowerSand = new THREE.Color(0xcab389);
  const drySand = new THREE.Color(0xe6d3a9);
  const sandySoil = new THREE.Color(0xb2986e);
  const ochreSoil = new THREE.Color(0x987d56);
  const loamSoil = new THREE.Color(0x6d5339);
  const mineralSoil = new THREE.Color(0x886c4a);
  const reddishEarth = new THREE.Color(0x7c4b32);
  const alluvialMud = new THREE.Color(0x4b3d2b);
  const riverBed = new THREE.Color(0x6d5e45);
  const compactedPath = new THREE.Color(0x7b6e5c);
  const campPad = new THREE.Color(0x76746c);
  const forestHumus = new THREE.Color(0x3a2c1e);
  const mossyEarth = new THREE.Color(0x4e552c);
  const mountainMoss = new THREE.Color(0x444f2c);
  const rockGray = new THREE.Color(0x70695d);
  const rockWarm = new THREE.Color(0x82725c);
  const rockDark = new THREE.Color(0x47423c);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = world.terrainHeightAt(x, z);
    pos.setY(i, y);

    const surface = world.surfaceAt(x, z);
    const slope = world.slopeAt(x, z);

    // Multi-frequency world-space color variation (broad, medium, micro) preventing flat uniform zones.
    const broadVar = Math.sin(x * 0.018 + z * 0.014) * Math.cos(z * 0.022 - x * 0.009) * 0.055;
    const medVar = Math.sin(x * 0.052 + 0.8) * Math.cos(z * 0.058 - 0.5) * 0.04;
    const microVar = Math.sin(x * 0.19 + z * 0.16) * 0.02;
    const earthPatch = THREE.MathUtils.clamp(
      0.5 + Math.sin(x * 0.041 - z * 0.033) * Math.cos(z * 0.047 + x * 0.029) * 0.55,
      0,
      1,
    );
    const strataBand = Math.sin(y * 1.45 + Math.sin(x * 0.04 + z * 0.03) * 1.1) * 0.5 + 0.5;
    const elevShade = THREE.MathUtils.clamp((y - 2.0) / 55.0, -0.05, 0.12);

    // Damp alluvial mud & riverbank sediment transition along central river & east tidal channel.
    const rDist = z >= -180 && z <= 360 ? Math.abs(x - riverCenterX(z)) : 999;
    const ecDist = z >= -140 && z <= 340 ? Math.abs(x - eastChannelCenterX(z)) : 999;
    const bankMud = THREE.MathUtils.clamp(1.0 - Math.min(rDist, ecDist) / 17.5, 0, 1) *
      THREE.MathUtils.clamp(1.0 - Math.max(0, y - 2.6) / 3.4, 0, 1);

    if (surface === 'campPad') c.copy(campPad);
    else if (surface === 'road') c.copy(compactedPath);
    else if (surface === 'river') c.lerpColors(riverBed, alluvialMud, 0.5);
    else if (y < -1.6) c.copy(deepSand);
    else if (y < 0.75) c.lerpColors(lowerSand, drySand, THREE.MathUtils.clamp((y + 0.55) / 1.3, 0, 1));
    else if (surface === 'beach') {
      // Natural transition from warm beach sand into sandy dry coastal soil.
      c.lerpColors(drySand, sandySoil, THREE.MathUtils.clamp((y - 0.85) / 2.2 + medVar * 1.8, 0, 0.62));
    } else if (surface === 'rock' || y > 24) {
      c.lerpColors(rockGray, rockWarm, strataBand * 0.48);
      c.lerp(rockDark, THREE.MathUtils.clamp((y - 20) / 26 + strataBand * 0.28, 0, 0.74));
    } else if (surface === 'hill') {
      // Mountain slopes: reddish lateritic hill earth + mineral soil + sparse moss benches.
      c.lerpColors(loamSoil, reddishEarth, THREE.MathUtils.clamp(earthPatch * 0.72 + (slope - 0.08) * 0.8, 0, 0.82));
      c.lerp(mineralSoil, THREE.MathUtils.clamp((slope - 0.14) / 0.34, 0, 0.4));
      c.lerp(mountainMoss, THREE.MathUtils.clamp((1 - slope * 2.1) * (1 - earthPatch * 0.65) * 0.52, 0, 0.38));
    } else if (surface === 'forest') {
      // Forest floor: dark humus-rich earth with organic brown litter & damp mud pockets.
      c.lerpColors(forestHumus, loamSoil, 0.32 + earthPatch * 0.28);
      c.lerp(alluvialMud, THREE.MathUtils.clamp(medVar * 2.0 + 0.16, 0, 0.34));
    } else {
      // Open fields/meadows: natural warm brown loam, light tan/ochre soil, sandy patches,
      // and subtle mossy-earth tint ONLY in irregular patches where grass clusters thickest.
      c.lerpColors(loamSoil, ochreSoil, earthPatch * 0.75);
      c.lerp(sandySoil, THREE.MathUtils.clamp(broadVar * 3.0 + 0.12, 0, 0.28));
      c.lerp(mossyEarth, THREE.MathUtils.clamp((0.68 - earthPatch) * 0.65, 0, 0.34));
    }

    // Blend damp alluvial riverbank sediment onto low banks outside roads/camp pad.
    if (bankMud > 0.04 && surface !== 'road' && surface !== 'campPad') {
      c.lerp(alluvialMud, bankMud * 0.66);
    }

    // Slope-based rock & strata exposure on hillsides, cliffs, and steep riverbanks.
    if (slope > 0.26 && y > 1.8 && surface !== 'road' && surface !== 'campPad') {
      const rockMix = THREE.MathUtils.clamp((slope - 0.26) / 0.36, 0, 0.88);
      c.lerp(strataBand > 0.55 ? rockGray : rockDark, rockMix);
    }

    // Subtle elevation shading + multi-frequency hue/lightness breakup.
    c.offsetHSL(broadVar * 0.18, medVar * 0.2, broadVar + medVar + microVar + elevShade * 0.35);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const sandTexSet = track(createBeachSandPBRTextures(maxAnisotropy, 56));
  const soilTexSet = track(createSoilDetailPBRTextures(maxAnisotropy, 44));
  const mat = track(createTerrainWetSandMaterial(shoreline, sandTexSet, weather, soilTexSet));
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

function buildPavedRoadMesh(
  road: PavedRoadDef,
  world: IslandWorld,
  asphaltMat: THREE.Material,
  curbMat: THREE.Material,
  sidewalkMat: THREE.Material,
  shoulderMat: THREE.Material,
  drainMat: THREE.Material,
  zebraMat: THREE.Material,
  breakerMat: THREE.Material,
  track: <T extends { dispose: () => void }>(item: T) => T,
): THREE.Group {
  const group = new THREE.Group();
  const curvePts = road.points.map((p) => new THREE.Vector3(p.x, world.terrainHeightAt(p.x, p.z) + 0.14, p.z));
  const curve = new THREE.CatmullRomCurve3(curvePts);
  const length = curve.getLength();
  const segs = Math.max(16, Math.ceil(length / 4));
  const hw = road.width * 0.5;
  const isRural = road.category === 'rural';

  const buildStrip = (offsetHalfW: number, extraW: number, yOff: number, mat: THREE.Material, repeatLen: number) => {
    const positions = new Float32Array((segs + 1) * 2 * 3);
    const uvs = new Float32Array((segs + 1) * 2 * 2);
    const indices: number[] = [];

    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const p = curve.getPointAt(t);
      const tan = curve.getTangentAt(t);
      const rx = -tan.z;
      const rz = tan.x;
      const rLen = Math.hypot(rx, rz) || 1;
      const nx = rx / rLen;
      const nz = rz / rLen;

      const xL = p.x + nx * (offsetHalfW - extraW * 0.5);
      const zL = p.z + nz * (offsetHalfW - extraW * 0.5);
      const xR = p.x + nx * (offsetHalfW + extraW * 0.5);
      const zR = p.z + nz * (offsetHalfW + extraW * 0.5);
      const yBase = Math.max(world.terrainHeightAt(xL, zL), world.terrainHeightAt(xR, zR)) + yOff;

      const v = i * 2;
      positions[v * 3] = xL;
      positions[v * 3 + 1] = yBase;
      positions[v * 3 + 2] = zL;
      uvs[v * 2] = 0;
      uvs[v * 2 + 1] = (t * length) / repeatLen;

      positions[(v + 1) * 3] = xR;
      positions[(v + 1) * 3 + 1] = yBase;
      positions[(v + 1) * 3 + 2] = zR;
      uvs[(v + 1) * 2] = 1;
      uvs[(v + 1) * 2 + 1] = (t * length) / repeatLen;

      if (i < segs) indices.push(v, v + 2, v + 1, v + 1, v + 2, v + 3);
    }

    const g = track(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    g.setIndex(indices);
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, mat);
    mesh.receiveShadow = true;
    group.add(mesh);
  };

  buildStrip(0, road.width, 0.14, asphaltMat, 14);

  // Dusty/gravel shoulders blending road edges into surrounding soil/grass.
  const shoulderW = isRural ? 0.85 : road.category === 'highway' ? 1.35 : 0.95;
  buildStrip(-hw - shoulderW * 0.5, shoulderW, 0.1, shoulderMat, 10);
  buildStrip(hw + shoulderW * 0.5, shoulderW, 0.1, shoulderMat, 10);

  if (!isRural) {
    // Concrete curbs flanking paved road edges.
    buildStrip(-hw - 0.18, 0.36, 0.2, curbMat, 8);
    buildStrip(hw + 0.18, 0.36, 0.2, curbMat, 8);
  }

  // Shallow concrete drainage channels flanking highway/urban/secondary roads.
  if (road.hasDrainage && !road.hasSidewalks) {
    buildStrip(-hw - 0.62, 0.52, 0.08, drainMat, 8);
    buildStrip(hw + 0.62, 0.52, 0.08, drainMat, 8);
  }

  if (road.hasSidewalks) {
    buildStrip(-hw - 1.15, 1.65, 0.22, sidewalkMat, 8);
    buildStrip(hw + 1.15, 1.65, 0.22, sidewalkMat, 8);
    if (road.hasDrainage) {
      buildStrip(-hw - 2.15, 0.42, 0.1, drainMat, 8);
      buildStrip(hw + 2.15, 0.42, 0.1, drainMat, 8);
    }
  }

  // Zebra pedestrian crossings near intersections on urban/highway roads.
  if (road.hasZebraCrossings && length > 24) {
    const zebraGeo = track(new THREE.PlaneGeometry(road.width - 0.5, 3.0));
    zebraGeo.rotateX(-Math.PI * 0.5);
    for (const zt of [0.12, 0.88]) {
      const p = curve.getPointAt(zt);
      const tan = curve.getTangentAt(zt);
      const zm = new THREE.Mesh(zebraGeo, zebraMat);
      zm.position.set(p.x, world.terrainHeightAt(p.x, p.z) + 0.19, p.z);
      zm.rotation.y = Math.atan2(tan.x, tan.z);
      group.add(zm);
    }
  }

  // Bangladeshi yellow-black speed breaker humps where specified.
  if (road.speedBreakers && road.speedBreakers.length > 0) {
    const humpGeo = track(new THREE.CylinderGeometry(0.16, 0.28, road.width - 0.4, 6));
    humpGeo.rotateZ(Math.PI * 0.5);
    for (const bt of road.speedBreakers) {
      const p = curve.getPointAt(Math.max(0.05, Math.min(0.95, bt)));
      const tan = curve.getTangentAt(Math.max(0.05, Math.min(0.95, bt)));
      const hump = new THREE.Mesh(humpGeo, breakerMat);
      hump.scale.set(1, 0.35, 1.4);
      hump.position.set(p.x, world.terrainHeightAt(p.x, p.z) + 0.18, p.z);
      hump.rotation.y = Math.atan2(tan.x, tan.z);
      group.add(hump);
    }
  }

  return group;
}

function buildRoadSign(
  sign: RoadSignDef,
  track: <T extends { dispose: () => void }>(item: T) => T,
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(sign.x, sign.baseY, sign.z);
  g.rotation.y = sign.yaw;

  const poleMat = track(new THREE.MeshStandardMaterial({ color: 0x3b4248, roughness: 0.52, metalness: 0.55 }));
  const bg = sign.kind === 'warning' ? '#c93a2b' : sign.kind === 'crossing' ? '#d98a1c' : '#12533e';
  const border = sign.provisional ? '#f59e0b' : '#f1f5f9';
  const postH = 3.1;

  const post = new THREE.Mesh(track(new THREE.CylinderGeometry(0.075, 0.095, postH, 6)), poleMat);
  post.position.y = postH * 0.5;
  post.castShadow = true;
  g.add(post);

  const tex = track(createSignTexture(sign.labelBn ?? sign.labelEn, sign.labelEn, bg, '#f8fafc', border));
  const board = new THREE.Mesh(
    track(new THREE.BoxGeometry(3.2, 0.96, 0.12)),
    track(new THREE.MeshLambertMaterial({ map: tex })),
  );
  board.position.y = postH;
  board.castShadow = true;
  g.add(board);

  return g;
}

function buildDolphinMorLandmark(
  dm: DolphinMorDef,
  world: IslandWorld,
  maxAnisotropy: number,
  track: <T extends { dispose: () => void }>(item: T) => T,
): THREE.Group {
  const g = new THREE.Group();
  const baseY = Math.max(2.0, world.terrainHeightAt(dm.cx, dm.cz));
  g.position.set(dm.cx, baseY, dm.cz);

  const roadTex = track(createAsphaltRoadTexture());
  roadTex.anisotropy = maxAnisotropy;
  const asphaltMat = track(
    new THREE.MeshStandardMaterial({ color: 0x3a3d42, roughness: 0.88, metalness: 0.04, polygonOffset: true, polygonOffsetFactor: -1 }),
  );
  const curbMat = track(new THREE.MeshStandardMaterial({ color: 0xd9d5cc, roughness: 0.82 }));
  const grassMat = track(new THREE.MeshStandardMaterial({ color: 0x3f7b3a, roughness: 0.92 }));
  const waterMat = track(new THREE.MeshStandardMaterial({ color: 0x2ba4be, roughness: 0.14, metalness: 0.12 }));
  const dolphinMat = track(new THREE.MeshStandardMaterial({ color: 0xcfe2f2, roughness: 0.24, metalness: 0.35 }));
  const darkMetal = track(new THREE.MeshStandardMaterial({ color: 0x2b3440, roughness: 0.45, metalness: 0.65 }));

  // Outer asphalt roundabout ring.
  const ringGeo = track(new THREE.RingGeometry(dm.innerRadius, dm.outerRadius, 40));
  ringGeo.rotateX(-Math.PI / 2);
  const ring = new THREE.Mesh(ringGeo, asphaltMat);
  ring.position.y = 0.16;
  ring.receiveShadow = true;
  g.add(ring);

  // Outer & inner concrete curbs.
  const innerCurb = new THREE.Mesh(track(new THREE.CylinderGeometry(dm.innerRadius, dm.innerRadius + 0.25, 0.42, 32)), curbMat);
  innerCurb.position.y = 0.21;
  g.add(innerCurb);

  // Landscaped central grass mound & fountain pool.
  const grassDisk = new THREE.Mesh(track(new THREE.CylinderGeometry(dm.innerRadius - 0.35, dm.innerRadius - 0.35, 0.46, 32)), grassMat);
  grassDisk.position.y = 0.23;
  g.add(grassDisk);

  const basin = new THREE.Mesh(track(new THREE.CylinderGeometry(4.2, 4.5, 0.65, 28)), curbMat);
  basin.position.y = 0.56;
  g.add(basin);

  const pool = new THREE.Mesh(track(new THREE.CylinderGeometry(3.8, 3.8, 0.15, 28)), waterMat);
  pool.position.y = 0.85;
  g.add(pool);

  // Central pedestal supporting the iconic Cox's Bazar Dolphin Mor leaping dolphins sculpture.
  const ped = new THREE.Mesh(track(new THREE.CylinderGeometry(1.15, 1.5, 1.9, 12)), curbMat);
  ped.position.y = 1.6;
  ped.castShadow = true;
  g.add(ped);

  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const dGroup = new THREE.Group();
    dGroup.rotation.y = a;

    const arc = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.45, 2.1, -1.2),
      new THREE.Vector3(0.85, 3.6 + (i === 0 ? 0.9 : 0), -0.35),
      new THREE.Vector3(1.15, 4.45 + (i === 0 ? 1.15 : 0), 0.75),
      new THREE.Vector3(0.9, 3.4 + (i === 0 ? 0.8 : 0), 1.45),
    ]);
    const body = new THREE.Mesh(track(new THREE.TubeGeometry(arc, 14, 0.28, 8, false)), dolphinMat);
    body.castShadow = true;
    dGroup.add(body);

    const snout = new THREE.Mesh(track(new THREE.ConeGeometry(0.16, 0.72, 8)), dolphinMat);
    snout.position.set(0.9, 3.2 + (i === 0 ? 0.8 : 0), 1.65);
    snout.rotation.x = Math.PI * 0.78;
    dGroup.add(snout);

    const fin = new THREE.Mesh(track(new THREE.ConeGeometry(0.22, 0.56, 4)), dolphinMat);
    fin.position.set(1.05, 4.65 + (i === 0 ? 1.15 : 0), 0.55);
    fin.rotation.x = -0.35;
    dGroup.add(fin);

    g.add(dGroup);
  }

  // Zebra crosswalk stripes on 4 approaches + roadside sign.
  const stripeMat = track(new THREE.MeshBasicMaterial({ color: 0xf4f6f8, polygonOffset: true, polygonOffsetFactor: -2 }));
  const stripeGeo = track(new THREE.PlaneGeometry(0.55, 2.8));
  stripeGeo.rotateX(-Math.PI / 2);
  for (let side = 0; side < 4; side++) {
    const sg = new THREE.Group();
    sg.rotation.y = (side * Math.PI) / 2;
    for (let s = -2.4; s <= 2.4; s += 1.2) {
      const m = new THREE.Mesh(stripeGeo, stripeMat);
      m.position.set(s, 0.19, dm.outerRadius + 1.1);
      sg.add(m);
    }
    g.add(sg);
  }

  // Bilingual landmark signboard.
  const pole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.1, 0.12, 3.6, 6)), darkMetal);
  pole.position.set(dm.innerRadius - 0.8, 1.8, -dm.innerRadius + 1.8);
  g.add(pole);
  const signTex = track(createSignTexture('ডলফিন মোড় • কক্সবাজার', 'DOLPHIN MOR ROUNDABOUT', '#123e68', '#f8fafc', '#f5b041'));
  const board = new THREE.Mesh(track(new THREE.BoxGeometry(4.2, 1.15, 0.16)), track(new THREE.MeshLambertMaterial({ map: signTex })));
  board.position.set(dm.innerRadius - 0.8, 3.6, -dm.innerRadius + 1.8);
  g.add(board);

  return g;
}

type AnimatedWaterUniforms = {
  uTime: { value: number };
  uSunDir: { value: THREE.Vector3 };
  uSunColor: { value: THREE.Color };
  uSkyColor: { value: THREE.Color };
  uHorizonColor: { value: THREE.Color };
  uFogColor: { value: THREE.Color };
  uDayRatio: { value: number };
};

function createWaterShaderSharedUniforms(): AnimatedWaterUniforms {
  return {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.35, 0.82, 0.42).normalize() },
    uSunColor: { value: new THREE.Color(0xfff6e3) },
    uSkyColor: { value: new THREE.Color(0x7ac5f2) },
    uHorizonColor: { value: new THREE.Color(0x5da9da) },
    uFogColor: { value: new THREE.Color(0xc5e7f7) },
    uDayRatio: { value: 1.0 },
  };
}

function createFreshWaterMaterial(
  shared: AnimatedWaterUniforms,
  opts: {
    deepColor: number;
    midColor: number;
    edgeColor: number;
    seaColor: number;
    flowSpeed: number;
    uvScaleY: number;
    estuaryBlend: boolean;
    foamStrength: number;
    baseOpacity: number;
    confluenceZ?: number;
  },
  track: <T extends { dispose: () => void }>(item: T) => T,
): THREE.ShaderMaterial {
  return track(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: shared.uTime,
        uSunDir: shared.uSunDir,
        uSunColor: shared.uSunColor,
        uSkyColor: shared.uSkyColor,
        uHorizonColor: shared.uHorizonColor,
        uFogColor: shared.uFogColor,
        uDayRatio: shared.uDayRatio,
        uDeepColor: { value: new THREE.Color(opts.deepColor) },
        uMidColor: { value: new THREE.Color(opts.midColor) },
        uEdgeColor: { value: new THREE.Color(opts.edgeColor) },
        uSeaColor: { value: new THREE.Color(opts.seaColor) },
        uFlowSpeed: { value: opts.flowSpeed },
        uUvScaleY: { value: opts.uvScaleY },
        uEstuary: { value: opts.estuaryBlend ? 1.0 : 0.0 },
        uFoamStrength: { value: opts.foamStrength },
        uBaseOpacity: { value: opts.baseOpacity },
        uConfluenceZ: { value: opts.confluenceZ ?? -9999.0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform vec3 uSkyColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uFogColor;
        uniform float uDayRatio;
        uniform vec3 uDeepColor;
        uniform vec3 uMidColor;
        uniform vec3 uEdgeColor;
        uniform vec3 uSeaColor;
        uniform float uFlowSpeed;
        uniform float uUvScaleY;
        uniform float uEstuary;
        uniform float uFoamStrength;
        uniform float uBaseOpacity;
        uniform float uConfluenceZ;

        varying vec2 vUv;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;

        float fwHash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float fwNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(fwHash(i), fwHash(i + vec2(1.0, 0.0)), u.x),
            mix(fwHash(i + vec2(0.0, 1.0)), fwHash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        void main() {
          float centerDist = abs(vUv.x - 0.5) * 2.0;
          float bankMask = smoothstep(1.0, 0.62, centerDist);
          float depthProfile = clamp(1.0 - centerDist * centerDist, 0.0, 1.0);

          // Layered directional flowing ripples along the channel UV (+V = downstream).
          vec2 flowA = vec2(vUv.x * 5.2, vUv.y * uUvScaleY - uTime * uFlowSpeed);
          vec2 flowB = vec2(vUv.x * 11.5 + 1.7, vUv.y * (uUvScaleY * 1.9) - uTime * (uFlowSpeed * 1.48));
          vec2 flowC = vec2(vUv.x * 21.0 - 0.8, vUv.y * (uUvScaleY * 3.1) - uTime * (uFlowSpeed * 2.05));
          float n1 = fwNoise(flowA);
          float n2 = fwNoise(flowB);
          float n3 = fwNoise(flowC);

          float ripX = (n1 - 0.5) * 0.24 + (n2 - 0.5) * 0.16 + (n3 - 0.5) * 0.08;
          float ripZ = (fwNoise(flowA + vec2(3.1, 1.4)) - 0.5) * 0.2 + (n2 - 0.5) * 0.12;
          vec3 N = normalize(vWorldNormal + vec3(ripX, 0.0, ripZ));

          vec3 rawV = cameraPosition - vWorldPos;
          vec3 V = length(rawV) > 0.0001 ? normalize(rawV) : vec3(0.0, 1.0, 0.0);
          vec3 L = normalize(uSunDir);
          vec3 rawH = V + L;
          vec3 H = length(rawH) > 0.0001 ? normalize(rawH) : N;

          // Day/night tonal scaling so river stays deep slate-blue at night & clear blue-green by day.
          float dayGain = mix(0.28, 1.0, clamp(uDayRatio, 0.0, 1.0));
          vec3 waterCol = mix(uEdgeColor, uMidColor, smoothstep(0.0, 0.42, depthProfile));
          waterCol = mix(waterCol, uDeepColor, smoothstep(0.35, 0.92, depthProfile));

          // Seamless estuarine color transition into the Bay of Bengal turquoise-blue!
          if (uEstuary > 0.5) {
            float est = smoothstep(175.0, 325.0, vWorldPos.z);
            waterCol = mix(waterCol, uSeaColor, est * 0.88);
          }
          waterCol *= dayGain;

          // Fresnel sky reflection + subtle crisp sun glints on flowing ripples.
          float cosTheta = clamp(dot(N, V), 0.0, 1.0);
          float fresnel = 0.05 + 0.95 * pow(max(1.0 - cosTheta, 0.0001), 3.6);
          vec3 skyRefl = mix(uHorizonColor, uSkyColor, smoothstep(0.0, 0.65, max(V.y, 0.0)));
          waterCol = mix(waterCol, skyRefl, clamp(fresnel * 0.62, 0.0, 0.68));

          float ndh = max(dot(N, H), 0.0001);
          waterCol += uSunColor * (pow(ndh, 110.0) * 0.95 + pow(ndh, 18.0) * 0.14);

          // Flowing streaks, shoreline bank foam & waterfall confluence mixing froth.
          float streak = smoothstep(0.54, 0.9, n1 * 0.55 + n2 * 0.45);
          float bankFoam = smoothstep(0.62, 0.94, centerDist) * smoothstep(0.35, 0.85, n2 + 0.18) * 0.55;
          float confMask = 0.0;
          if (uConfluenceZ > -500.0) {
            float dConf = abs(vWorldPos.z - uConfluenceZ);
            confMask = smoothstep(14.0, 0.5, dConf) * smoothstep(0.28, 0.82, n2 + n3 * 0.45) * 0.72;
          }
          float totalFoam = clamp((streak * 0.34 + bankFoam + confMask) * uFoamStrength, 0.0, 1.0);
          vec3 foamCol = mix(vec3(0.76, 0.92, 0.96), vec3(0.96, 1.0, 1.0), n3) * mix(0.45, 1.0, dayGain);
          waterCol = mix(waterCol, foamCol, totalFoam);

          // Soft feathered shoreline & estuary tip transparency (no hard ribbon edge!).
          float tipFade = uEstuary > 0.5 ? smoothstep(370.0, 322.0, vWorldPos.z) : 1.0;
          float alpha = mix(0.18, uBaseOpacity, bankMask);
          alpha = max(alpha, totalFoam * 0.82) * tipFade;

          float dist = length(cameraPosition - vWorldPos);
          float fogFactor = smoothstep(290.0, 980.0, dist);
          waterCol = mix(waterCol, mix(uHorizonColor, uFogColor, 0.48), fogFactor * 0.82);

          gl_FragColor = vec4(waterCol, alpha);
        }
      `,
    }),
  );
}

function createCascadeShaderMaterial(
  shared: AnimatedWaterUniforms,
  opts: { speed: number; opacity: number; streakScaleX: number; streakScaleY: number; tint: number },
  track: <T extends { dispose: () => void }>(item: T) => T,
): THREE.ShaderMaterial {
  return track(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: shared.uTime,
        uSunColor: shared.uSunColor,
        uDayRatio: shared.uDayRatio,
        uSpeed: { value: opts.speed },
        uOpacity: { value: opts.opacity },
        uScale: { value: new THREE.Vector2(opts.streakScaleX, opts.streakScaleY) },
        uTint: { value: new THREE.Color(opts.tint) },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vNormal;
        void main() {
          vUv = uv;
          vNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uSunColor;
        uniform float uDayRatio;
        uniform float uSpeed;
        uniform float uOpacity;
        uniform vec2 uScale;
        uniform vec3 uTint;

        varying vec2 vUv;
        varying vec3 vNormal;

        float csHash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float csNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(csHash(i), csHash(i + vec2(1.0, 0.0)), u.x),
            mix(csHash(i + vec2(0.0, 1.0)), csHash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        void main() {
          // Tapered organic curtain edge (avoids flat rectangular waterfall strips).
          float edge = abs(vUv.x - 0.5) * 2.0;
          float nSide = csNoise(vec2(vUv.x * uScale.x, vUv.y * (uScale.y * 0.65) - uTime * (uSpeed * 0.85)));
          float nFine = csNoise(vec2(vUv.x * (uScale.x * 2.4) + 2.3, vUv.y * (uScale.y * 1.45) - uTime * (uSpeed * 1.35)));
          float alphaShape = smoothstep(1.02, 0.42, edge + (nSide - 0.5) * 0.36);

          // Aerated vertical white-water streaks surging downward.
          float streak = clamp(nSide * 0.58 + nFine * 0.56, 0.0, 1.0);
          float foamBand = smoothstep(0.36, 0.82, streak);
          float splashEnds = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.84, vUv.y);
          float baseFoam = (1.0 - splashEnds) * 0.68;

          float dayGain = mix(0.36, 1.0, clamp(uDayRatio, 0.0, 1.0));
          vec3 aquaCore = uTint * dayGain;
          vec3 whiteWater = mix(vec3(0.84, 0.96, 1.0), uSunColor * 0.25 + vec3(0.76, 0.8, 0.82), 0.35) * dayGain;
          vec3 col = mix(aquaCore, whiteWater, clamp(foamBand * 0.85 + baseFoam, 0.0, 1.0));

          float alpha = alphaShape * (0.42 + foamBand * 0.5 + baseFoam * 0.35) * uOpacity;
          if (alpha < 0.03) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `,
    }),
  );
}

function buildRiverRibbon(
  waterShared: AnimatedWaterUniforms,
  track: <T extends { dispose: () => void }>(item: T) => T,
): { mesh: THREE.Mesh; mat: THREE.ShaderMaterial } {
  const segsZ = 96;
  const zStart = -180; // Overlaps Sitakunda waterfall outflow confluence smoothly!
  const zEnd = 370; // Extends straight into the Bay of Bengal estuary!
  const positions = new Float32Array((segsZ + 1) * 2 * 3);
  const uvs = new Float32Array((segsZ + 1) * 2 * 2);
  const indices: number[] = [];

  for (let i = 0; i <= segsZ; i++) {
    const t = i / segsZ;
    const z = zStart + (zEnd - zStart) * t;
    const cx = riverCenterX(z);
    const flare = z > 185 ? THREE.MathUtils.smoothstep(z, 185, 345) * 22.0 : 0;
    const halfW = 10.9 + flare;
    const y = z > 225 ? THREE.MathUtils.lerp(RIVER_LEVEL, SEA_LEVEL + 0.04, THREE.MathUtils.smoothstep(z, 225, 320)) : RIVER_LEVEL;
    const v = i * 2;
    positions[v * 3] = cx - halfW;
    positions[v * 3 + 1] = y;
    positions[v * 3 + 2] = z;
    uvs[v * 2] = 0;
    uvs[v * 2 + 1] = t;

    positions[(v + 1) * 3] = cx + halfW;
    positions[(v + 1) * 3 + 1] = y;
    positions[(v + 1) * 3 + 2] = z;
    uvs[(v + 1) * 2] = 1;
    uvs[(v + 1) * 2 + 1] = t;

    if (i < segsZ) indices.push(v, v + 2, v + 1, v + 1, v + 2, v + 3);
  }

  const geo = track(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mat = createFreshWaterMaterial(
    waterShared,
    {
      deepColor: 0x0b4b63,
      midColor: 0x13788e,
      edgeColor: 0x39a8ad,
      seaColor: 0x1088a8,
      flowSpeed: 0.72,
      uvScaleY: 36.0,
      estuaryBlend: true,
      foamStrength: 0.62,
      baseOpacity: 0.88,
      confluenceZ: -173.0,
    },
    track,
  );
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 1;
  return { mesh, mat };
}

function buildBridgeGroup(track: <T extends { dispose: () => void }>(item: T) => T): THREE.Group {
  const group = new THREE.Group();
  const cx = riverCenterX(BRIDGE_DEF.centerZ);
  const cz = BRIDGE_DEF.centerZ;
  const deckY = BRIDGE_DEF.deckY;

  const deckMat = track(new THREE.MeshStandardMaterial({ color: 0x6f553b, roughness: 0.85 }));
  const railMat = track(new THREE.MeshStandardMaterial({ color: 0x54402b, roughness: 0.78 }));
  const stoneMat = track(new THREE.MeshStandardMaterial({ color: 0x767168, roughness: 0.9 }));

  const deck = new THREE.Mesh(track(new THREE.BoxGeometry(BRIDGE_DEF.lengthX, 0.58, BRIDGE_DEF.widthZ)), deckMat);
  deck.position.set(cx, deckY - 0.29, cz);
  deck.castShadow = true;
  deck.receiveShadow = true;
  group.add(deck);

  const railGeo = track(new THREE.BoxGeometry(BRIDGE_DEF.lengthX, 0.18, 0.28));
  const postGeo = track(new THREE.BoxGeometry(0.32, 1.0, 0.32));
  for (const side of [-1, 1]) {
    const rz = cz + side * (BRIDGE_DEF.widthZ * 0.5 - 0.2);
    const topRail = new THREE.Mesh(railGeo, railMat);
    topRail.position.set(cx, deckY + 0.9, rz);
    group.add(topRail);
    const midRail = new THREE.Mesh(railGeo, railMat);
    midRail.position.set(cx, deckY + 0.45, rz);
    group.add(midRail);
    for (let px = -BRIDGE_DEF.lengthX * 0.5 + 1.5; px <= BRIDGE_DEF.lengthX * 0.5 - 1.5; px += 4.5) {
      const post = new THREE.Mesh(postGeo, railMat);
      post.position.set(cx + px, deckY + 0.5, rz);
      group.add(post);
    }
  }

  const pierGeo = track(new THREE.CylinderGeometry(0.85, 1.05, 5.4, 8));
  for (const ox of [-11, 0, 11]) {
    for (const oz of [-2.1, 2.1]) {
      const pier = new THREE.Mesh(pierGeo, stoneMat);
      pier.position.set(cx + ox, deckY - 3.0, cz + oz);
      group.add(pier);
    }
  }
  return group;
}

function buildEastChannelRibbon(
  waterShared: AnimatedWaterUniforms,
  track: <T extends { dispose: () => void }>(item: T) => T,
): { mesh: THREE.Mesh; mat: THREE.ShaderMaterial } {
  const zMin = -265;
  const zMax = 180;
  const steps = 68;
  const halfWidth = 14.8;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const z = zMin + (zMax - zMin) * t;
    const cx = eastChannelCenterX(z);
    positions.push(cx - halfWidth, SEA_LEVEL + 0.08, z);
    positions.push(cx + halfWidth, SEA_LEVEL + 0.08, z);
    uvs.push(0, t, 1, t);
    if (i < steps) {
      const a = i * 2;
      indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const geo = track(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mat = createFreshWaterMaterial(
    waterShared,
    {
      deepColor: 0x0a4966,
      midColor: 0x107d9b,
      edgeColor: 0x2fb3b8,
      seaColor: 0x0d78a0,
      flowSpeed: 0.48,
      uvScaleY: 28.0,
      estuaryBlend: false,
      foamStrength: 0.46,
      baseOpacity: 0.9,
    },
    track,
  );
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 1;
  return { mesh, mat };
}

function buildBoxBridgeGroup(
  def: BridgeDef,
  track: <T extends { dispose: () => void }>(item: T) => T,
): THREE.Group {
  const group = new THREE.Group();
  const deckMat = track(new THREE.MeshStandardMaterial({ color: 0x6f5b46, roughness: 0.85 }));
  const railMat = track(new THREE.MeshStandardMaterial({ color: 0x4c4033, roughness: 0.78 }));
  const stoneMat = track(new THREE.MeshStandardMaterial({ color: 0x767168, roughness: 0.9 }));

  const deck = new THREE.Mesh(track(new THREE.BoxGeometry(def.lengthX, 0.58, def.widthZ)), deckMat);
  deck.position.set(def.centerX, def.deckY - 0.29, def.centerZ);
  deck.castShadow = true;
  deck.receiveShadow = true;
  group.add(deck);

  const railGeo = track(new THREE.BoxGeometry(def.lengthX, 0.18, 0.26));
  const postGeo = track(new THREE.BoxGeometry(0.3, 1.0, 0.3));
  for (const side of [-1, 1]) {
    const rz = def.centerZ + side * (def.widthZ * 0.5 - 0.2);
    const topRail = new THREE.Mesh(railGeo, railMat);
    topRail.position.set(def.centerX, def.deckY + 0.9, rz);
    group.add(topRail);
    const midRail = new THREE.Mesh(railGeo, railMat);
    midRail.position.set(def.centerX, def.deckY + 0.45, rz);
    group.add(midRail);
    for (let px = -def.lengthX * 0.5 + 2; px <= def.lengthX * 0.5 - 2; px += 4.8) {
      const post = new THREE.Mesh(postGeo, railMat);
      post.position.set(def.centerX + px, def.deckY + 0.5, rz);
      group.add(post);
    }
  }
  const pierGeo = track(new THREE.CylinderGeometry(0.85, 1.05, 6.2, 8));
  for (const ox of [-def.lengthX * 0.3, 0, def.lengthX * 0.3]) {
    for (const oz of [-2.0, 2.0]) {
      const pier = new THREE.Mesh(pierGeo, stoneMat);
      pier.position.set(def.centerX + ox, def.deckY - 3.3, def.centerZ + oz);
      group.add(pier);
    }
  }
  return group;
}

function buildAngledSeaBridgeGroup(
  def: AngledBridgeDef,
  track: <T extends { dispose: () => void }>(item: T) => T,
): THREE.Group {
  const group = new THREE.Group();
  const dx = def.to.x - def.from.x;
  const dz = def.to.z - def.from.z;
  const len = Math.hypot(dx, dz);
  const cx = (def.from.x + def.to.x) * 0.5;
  const cz = (def.from.z + def.to.z) * 0.5;
  const yaw = -Math.atan2(dz, dx);
  group.position.set(cx, def.deckY, cz);
  group.rotation.y = yaw;

  const deckMat = track(new THREE.MeshStandardMaterial({ color: 0x62676b, roughness: 0.84 }));
  const stripeMat = track(new THREE.MeshStandardMaterial({ color: def.provisional ? 0xe0a23b : 0xf1f5f9, roughness: 0.6 }));
  const railMat = track(new THREE.MeshStandardMaterial({ color: 0x9aa3ab, roughness: 0.5, metalness: 0.35 }));
  const pierMat = track(new THREE.MeshStandardMaterial({ color: 0x74777a, roughness: 0.9 }));

  const deck = new THREE.Mesh(track(new THREE.BoxGeometry(len + 6, 0.85, def.width)), deckMat);
  deck.position.y = -0.42;
  deck.castShadow = true;
  deck.receiveShadow = true;
  group.add(deck);

  const centerLine = new THREE.Mesh(track(new THREE.BoxGeometry(len + 4, 0.06, 0.28)), stripeMat);
  centerLine.position.y = 0.02;
  group.add(centerLine);

  const railGeo = track(new THREE.BoxGeometry(len + 6, 0.22, 0.3));
  const postGeo = track(new THREE.BoxGeometry(0.38, 1.15, 0.38));
  for (const side of [-1, 1]) {
    const rz = side * (def.width * 0.5 - 0.25);
    const topRail = new THREE.Mesh(railGeo, railMat);
    topRail.position.set(0, 1.0, rz);
    group.add(topRail);
    for (let px = -len * 0.5; px <= len * 0.5; px += 9) {
      const post = new THREE.Mesh(postGeo, railMat);
      post.position.set(px, 0.55, rz);
      group.add(post);
    }
  }

  const pierGeo = track(new THREE.CylinderGeometry(1.15, 1.45, 15.0, 10));
  const pierCount = Math.max(4, Math.floor(len / 26));
  for (let i = 1; i < pierCount; i++) {
    const px = -len * 0.5 + (len * i) / pierCount;
    for (const pz of [-def.width * 0.32, def.width * 0.32]) {
      const pier = new THREE.Mesh(pierGeo, pierMat);
      pier.position.set(px, -7.8, pz);
      group.add(pier);
    }
  }

  // Subtle amber beacons at bridge ends while marked provisional.
  if (def.provisional) {
    const beaconMat = track(new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
    const beaconGeo = track(new THREE.SphereGeometry(0.45, 10, 8));
    for (const ex of [-len * 0.5, len * 0.5]) {
      for (const side of [-1, 1]) {
        const b = new THREE.Mesh(beaconGeo, beaconMat);
        b.position.set(ex, 1.75, side * (def.width * 0.5 - 0.25));
        group.add(b);
      }
    }
  }

  return group;
}

function createRunwayTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 1024;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#33383e';
    ctx.fillRect(0, 0, c.width, c.height);
    // Subtle wear grain
    for (let i = 0; i < 4000; i++) {
      const shade = 44 + Math.floor(Math.random() * 20);
      ctx.fillStyle = `rgba(${shade},${shade + 2},${shade + 4},0.25)`;
      ctx.fillRect(Math.random() * c.width, Math.random() * c.height, 2, 4);
    }
    // Side edge lines
    ctx.fillStyle = '#eceff3';
    ctx.fillRect(16, 0, 8, c.height);
    ctx.fillRect(c.width - 24, 0, 8, c.height);
    // Threshold piano keys (both ends)
    for (const y of [22, c.height - 96]) {
      for (let i = 0; i < 6; i++) {
        ctx.fillRect(36 + i * 32, y, 18, 74);
      }
    }
    // Centerline dashes
    for (let y = 130; y < c.height - 130; y += 64) {
      ctx.fillRect(c.width * 0.5 - 5, y, 10, 36);
    }
    // Touchdown blocks
    for (const y of [160, c.height - 210]) {
      ctx.fillRect(52, y, 28, 52);
      ctx.fillRect(c.width - 80, y, 28, 52);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildAircraftModel(
  bodyHex: number,
  stripeHex: number,
  track: <T extends { dispose: () => void }>(item: T) => T,
): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = track(new THREE.MeshStandardMaterial({ color: bodyHex, roughness: 0.35, metalness: 0.25 }));
  const stripeMat = track(new THREE.MeshStandardMaterial({ color: stripeHex, roughness: 0.45, metalness: 0.2 }));
  const glassMat = track(new THREE.MeshStandardMaterial({ color: 0x1e3346, roughness: 0.15, metalness: 0.7 }));
  const darkMat = track(new THREE.MeshStandardMaterial({ color: 0x26292d, roughness: 0.8 }));

  const fuselage = new THREE.Mesh(track(new THREE.CylinderGeometry(1.55, 1.45, 15.5, 14)), bodyMat);
  fuselage.rotation.x = Math.PI * 0.5;
  fuselage.position.y = 2.1;
  fuselage.castShadow = true;
  g.add(fuselage);

  const nose = new THREE.Mesh(track(new THREE.ConeGeometry(1.55, 3.2, 14)), bodyMat);
  nose.rotation.x = Math.PI * 0.5;
  nose.position.set(0, 2.1, 9.3);
  g.add(nose);

  const cockpit = new THREE.Mesh(track(new THREE.BoxGeometry(1.6, 0.7, 1.9)), glassMat);
  cockpit.position.set(0, 2.95, 7.6);
  g.add(cockpit);

  const wing = new THREE.Mesh(track(new THREE.BoxGeometry(18.5, 0.38, 3.0)), bodyMat);
  wing.position.set(0, 2.5, 0.4);
  wing.castShadow = true;
  g.add(wing);

  const wingStripe = new THREE.Mesh(track(new THREE.BoxGeometry(18.6, 0.12, 0.8)), stripeMat);
  wingStripe.position.set(0, 2.72, 0.9);
  g.add(wingStripe);

  for (const ex of [-4.2, 4.2]) {
    const engine = new THREE.Mesh(track(new THREE.CylinderGeometry(0.55, 0.62, 2.4, 10)), darkMat);
    engine.rotation.x = Math.PI * 0.5;
    engine.position.set(ex, 2.0, 1.5);
    g.add(engine);
  }

  const tailFin = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 3.8, 3.0)), stripeMat);
  tailFin.position.set(0, 4.3, -6.5);
  g.add(tailFin);

  const hStab = new THREE.Mesh(track(new THREE.BoxGeometry(6.8, 0.25, 1.8)), bodyMat);
  hStab.position.set(0, 2.4, -6.9);
  g.add(hStab);

  return g;
}

function buildAirportGroup(
  def: AirportDef,
  maxAnisotropy: number,
  track: <T extends { dispose: () => void }>(item: T) => T,
): THREE.Group {
  const g = new THREE.Group();
  const runwayTex = track(createRunwayTexture());
  runwayTex.anisotropy = maxAnisotropy;
  const runwayMat = track(new THREE.MeshStandardMaterial({ map: runwayTex, roughness: 0.86, metalness: 0.04 }));
  const apronMat = track(new THREE.MeshStandardMaterial({ color: 0x70757a, roughness: 0.9 }));

  const runway = new THREE.Mesh(track(new THREE.BoxGeometry(def.runwayWidth, 0.22, def.runwayLength)), runwayMat);
  runway.position.set(def.cx, def.baseY + 0.04, def.cz);
  runway.receiveShadow = true;
  g.add(runway);

  const apron = new THREE.Mesh(track(new THREE.BoxGeometry(def.apronWidth, 0.2, def.apronDepth)), apronMat);
  apron.position.set(def.apronX, def.baseY + 0.02, def.apronZ);
  apron.receiveShadow = true;
  g.add(apron);

  const taxiway = new THREE.Mesh(track(new THREE.BoxGeometry(28, 0.21, 18)), apronMat);
  taxiway.position.set(def.cx + 22, def.baseY + 0.03, def.cz + 6);
  g.add(taxiway);

  // Parked twin-prop aircraft at apron.
  const plane = buildAircraftModel(0xf1f5f9, 0x1d5f85, track);
  plane.position.set(def.parkedPlane.x, def.baseY + 0.1, def.parkedPlane.z);
  plane.rotation.y = def.parkedPlane.yaw;
  g.add(plane);

  return g;
}

function buildRailwayTrackGroup(
  def: RailwayStationDef,
  track: <T extends { dispose: () => void }>(item: T) => T,
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(def.cx, def.baseY, def.cz);
  g.rotation.y = def.yaw;

  const ballastMat = track(new THREE.MeshStandardMaterial({ color: 0x6b665d, roughness: 0.96 }));
  const railMat = track(new THREE.MeshStandardMaterial({ color: 0x9aa2a8, roughness: 0.4, metalness: 0.72 }));
  const sleeperMat = track(new THREE.MeshStandardMaterial({ color: 0x4f3d2b, roughness: 0.92 }));
  const platMat = track(new THREE.MeshStandardMaterial({ color: 0x9e9a92, roughness: 0.85 }));

  const ballast = new THREE.Mesh(track(new THREE.BoxGeometry(def.trackLength, 0.22, 6.2)), ballastMat);
  ballast.position.set(0, 0.05, 11.2);
  g.add(ballast);

  const platform = new THREE.Mesh(track(new THREE.BoxGeometry(46, 0.9, 4.2)), platMat);
  platform.position.set(0, 0.45, 7.6);
  platform.receiveShadow = true;
  g.add(platform);

  const railGeo = track(new THREE.BoxGeometry(def.trackLength, 0.18, 0.14));
  for (const rz of [10.4, 12.0]) {
    const r = new THREE.Mesh(railGeo, railMat);
    r.position.set(0, 0.24, rz);
    g.add(r);
  }
  const sleeperGeo = track(new THREE.BoxGeometry(0.32, 0.12, 2.4));
  for (let sx = -def.trackLength * 0.48; sx <= def.trackLength * 0.48; sx += 2.4) {
    const s = new THREE.Mesh(sleeperGeo, sleeperMat);
    s.position.set(sx, 0.16, 11.2);
    g.add(s);
  }
  return g;
}

/**
 * Small enclosed architectural summit observatory / watch-room with a clearly visible ribbed roof dome
 * and deep retaining foundation skirt anchored below the lowest corner of the real mountain peak.
 * (Strictly NOT a temple.)
 */
function buildSummitDomeBuilding(
  b: SummitBuildingDef,
  track: <T extends { dispose: () => void }>(item: T) => T,
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(b.cx, b.baseY, b.cz);
  g.rotation.y = b.yaw;

  const hw = b.width * 0.5;
  const hd = b.depth * 0.5;
  const wallH = b.wallHeight;

  const foundationMat = track(new THREE.MeshStandardMaterial({ color: 0x5c5b55, roughness: 0.94, metalness: 0.04 }));
  const wallMat = track(new THREE.MeshStandardMaterial({ color: b.wallColor, roughness: 0.82, metalness: 0.03 }));
  const trimMat = track(new THREE.MeshStandardMaterial({ color: 0x6f7370, roughness: 0.72, metalness: 0.14 }));
  const domeMat = track(new THREE.MeshStandardMaterial({ color: b.domeColor, roughness: 0.38, metalness: 0.36 }));
  const ribMat = track(new THREE.MeshStandardMaterial({ color: 0xcbd5db, roughness: 0.44, metalness: 0.42 }));
  const frameMat = track(new THREE.MeshStandardMaterial({ color: 0x283238, roughness: 0.55, metalness: 0.5 }));
  const glassMat = track(new THREE.MeshStandardMaterial({ color: 0x355c78, roughness: 0.14, metalness: 0.72 }));
  const doorMat = track(new THREE.MeshStandardMaterial({ color: 0x364148, roughness: 0.52, metalness: 0.48 }));

  const addBox = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material) => {
    const m = new THREE.Mesh(track(new THREE.BoxGeometry(w, h, d)), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
  };

  // Deep stepped stone/concrete retaining foundation skirt extending strictly below lowest terrain corner.
  const skirtH = b.skirtDepth + 0.35;
  addBox(b.width + 1.4, skirtH, b.depth + 1.4, 0, -skirtH * 0.5 + 0.25, 0, foundationMat);
  // Crisp upper terrace cap apron around the room base.
  addBox(b.width + 2.2, 0.36, b.depth + 2.2, 0, 0.18, 0, trimMat);
  // Entry stone doorstep pad facing south (+Z in local frame).
  addBox(3.4, 0.26, 1.8, 0, 0.13, hd + 1.35, foundationMat);

  // Main enclosed architectural room volume.
  addBox(b.width, wallH, b.depth, 0, 0.36 + wallH * 0.5, 0, wallMat);

  // Corner concrete pilasters for realistic structural relief & shadow lines.
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addBox(0.55, wallH + 0.12, 0.55, sx * (hw - 0.12), 0.36 + wallH * 0.5, sz * (hd - 0.12), trimMat);
    }
  }

  // Front recessed steel door + weather lintel hood (facing south).
  addBox(1.88, 2.55, 0.18, 0, 0.36 + 1.275, hd + 0.08, frameMat);
  addBox(1.56, 2.38, 0.12, 0, 0.36 + 1.19, hd + 0.12, doorMat);
  addBox(2.4, 0.2, 0.85, 0, 0.36 + 2.75, hd + 0.42, trimMat);

  // Framed architectural windows on all 4 facades (2 flanking front door, 2 rear, 2 per side).
  const addWindowZ = (x: number, z: number, outSign: number) => {
    addBox(1.55, 1.32, 0.16, x, 0.36 + 2.05, z + outSign * 0.06, frameMat);
    addBox(1.3, 1.08, 0.1, x, 0.36 + 2.05, z + outSign * 0.1, glassMat);
    addBox(1.75, 0.12, 0.32, x, 0.36 + 1.36, z + outSign * 0.12, trimMat);
  };
  const addWindowX = (x: number, z: number, outSign: number) => {
    addBox(0.16, 1.32, 1.55, x + outSign * 0.06, 0.36 + 2.05, z, frameMat);
    addBox(0.1, 1.08, 1.3, x + outSign * 0.1, 0.36 + 2.05, z, glassMat);
    addBox(0.32, 0.12, 1.75, x + outSign * 0.12, 0.36 + 1.36, z, trimMat);
  };

  for (const wx of [-hw * 0.56, hw * 0.56]) {
    addWindowZ(wx, hd, 1);
    addWindowZ(wx, -hd, -1);
  }
  for (const wz of [-hd * 0.42, hd * 0.42]) {
    addWindowX(hw, wz, 1);
    addWindowX(-hw, wz, -1);
  }

  // Overhanging roof slab + low parapet cornice molding.
  const roofY = 0.36 + wallH;
  addBox(b.width + 0.9, 0.38, b.depth + 0.9, 0, roofY + 0.19, 0, trimMat);
  addBox(b.width + 0.5, 0.34, b.depth + 0.5, 0, roofY + 0.54, 0, wallMat);
  addBox(b.width + 0.72, 0.14, b.depth + 0.72, 0, roofY + 0.74, 0, trimMat);

  // Cylindrical drum collar with dark louvered band supporting the prominent architectural dome.
  const drumBaseY = roofY + 0.6;
  const drumRad = b.domeRadius * 0.92;
  const drum = new THREE.Mesh(track(new THREE.CylinderGeometry(drumRad, drumRad + 0.16, 1.15, 24)), wallMat);
  drum.position.y = drumBaseY + 0.575;
  drum.castShadow = true;
  drum.receiveShadow = true;
  g.add(drum);

  const drumBand = new THREE.Mesh(track(new THREE.CylinderGeometry(drumRad + 0.06, drumRad + 0.06, 0.24, 24)), frameMat);
  drumBand.position.y = drumBaseY + 0.68;
  g.add(drumBand);

  const collar = new THREE.Mesh(track(new THREE.CylinderGeometry(b.domeRadius + 0.18, b.domeRadius + 0.24, 0.22, 24)), trimMat);
  collar.position.y = drumBaseY + 1.18;
  collar.castShadow = true;
  g.add(collar);

  // Clearly visible smooth hemispherical dome + subtle vertical standing-seam ribs + weather cap.
  const domeGeo = track(new THREE.SphereGeometry(b.domeRadius, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.52));
  const dome = new THREE.Mesh(domeGeo, domeMat);
  dome.position.y = drumBaseY + 1.24;
  dome.scale.set(1, 0.92, 1);
  dome.castShadow = true;
  dome.receiveShadow = true;
  g.add(dome);

  const ribGeo = track(new THREE.TorusGeometry(b.domeRadius + 0.025, 0.045, 6, 20, Math.PI));
  for (let i = 0; i < 4; i++) {
    const rib = new THREE.Mesh(ribGeo, ribMat);
    rib.position.y = drumBaseY + 1.24;
    rib.rotation.y = (i / 4) * Math.PI;
    rib.scale.set(1, 0.92, 1);
    g.add(rib);
  }

  // Compact weatherproof roof cupola cap & subtle steel mast.
  const cupola = new THREE.Mesh(track(new THREE.CylinderGeometry(0.46, 0.62, 0.42, 14)), trimMat);
  cupola.position.y = drumBaseY + 1.24 + b.domeRadius * 0.92;
  cupola.castShadow = true;
  g.add(cupola);
  const cap = new THREE.Mesh(track(new THREE.ConeGeometry(0.58, 0.32, 14)), domeMat);
  cap.position.y = drumBaseY + 1.24 + b.domeRadius * 0.92 + 0.36;
  g.add(cap);
  const spire = new THREE.Mesh(track(new THREE.CylinderGeometry(0.03, 0.055, 1.45, 6)), frameMat);
  spire.position.y = drumBaseY + 1.24 + b.domeRadius * 0.92 + 1.15;
  g.add(spire);

  return g;
}

function buildWaterfallGroup(
  def: WaterfallDef,
  world: IslandWorld,
  wetRockMat: THREE.Material,
  waterShared: AnimatedWaterUniforms,
  track: <T extends { dispose: () => void }>(item: T) => T,
): {
  group: THREE.Group;
  mistGroup: THREE.Group;
  foamRings: THREE.Mesh[];
} {
  const group = new THREE.Group();
  const foamRings: THREE.Mesh[] = [];

  const cascadeWideMat = createCascadeShaderMaterial(
    waterShared,
    { speed: 1.45, opacity: 0.92, streakScaleX: 6.5, streakScaleY: 5.5, tint: 0x52c4d6 },
    track,
  );
  const cascadeFastMat = createCascadeShaderMaterial(
    waterShared,
    { speed: 2.1, opacity: 0.95, streakScaleX: 9.0, streakScaleY: 7.5, tint: 0xbaf2fc },
    track,
  );
  const streamMat = createFreshWaterMaterial(
    waterShared,
    {
      deepColor: 0x0e6b7f,
      midColor: 0x22a3b6,
      edgeColor: 0x6dd5de,
      seaColor: 0x1388a8,
      flowSpeed: 1.38,
      uvScaleY: 16.0,
      estuaryBlend: false,
      foamStrength: 0.92,
      baseOpacity: 0.9,
    },
    track,
  );
  const poolMat = createFreshWaterMaterial(
    waterShared,
    {
      deepColor: 0x0a5368,
      midColor: 0x168ea4,
      edgeColor: 0x4cc4cb,
      seaColor: 0x168ea4,
      flowSpeed: 0.34,
      uvScaleY: 3.0,
      estuaryBlend: false,
      foamStrength: 0.58,
      baseOpacity: 0.92,
    },
    track,
  );

  const foamMat = track(new THREE.MeshBasicMaterial({ color: 0xf1fcff, transparent: true, opacity: 0.68, depthWrite: false }));
  const mossRockMat = track(new THREE.MeshStandardMaterial({ color: 0x355731, roughness: 0.68, metalness: 0.05 }));
  const springStoneMat = track(new THREE.MeshStandardMaterial({ color: 0x6c8791, roughness: 0.42, metalness: 0.08 }));

  const addRibbon = (pts: THREE.Vector3[], width: number, mat: THREE.Material, yLift = 0) => {
    const curve = new THREE.CatmullRomCurve3(pts);
    const segs = Math.max(12, Math.ceil(curve.getLength() / 1.8));
    const positions = new Float32Array((segs + 1) * 2 * 3);
    const uvs = new Float32Array((segs + 1) * 2 * 2);
    const indices: number[] = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const p = curve.getPointAt(t);
      const tan = curve.getTangentAt(t);
      const rx = -tan.z;
      const rz = tan.x;
      const rLen = Math.hypot(rx, rz) || 1;
      const wMod = width * (0.94 + Math.sin(t * Math.PI * 3.0) * 0.08);
      const nx = (rx / rLen) * wMod * 0.5;
      const nz = (rz / rLen) * wMod * 0.5;
      const v = i * 2;
      positions[v * 3] = p.x - nx;
      positions[v * 3 + 1] = p.y + yLift;
      positions[v * 3 + 2] = p.z - nz;
      uvs[v * 2] = 0;
      uvs[v * 2 + 1] = t;
      positions[(v + 1) * 3] = p.x + nx;
      positions[(v + 1) * 3 + 1] = p.y + yLift;
      positions[(v + 1) * 3 + 2] = p.z + nz;
      uvs[(v + 1) * 2] = 1;
      uvs[(v + 1) * 2 + 1] = t;
      if (i < segs) indices.push(v, v + 2, v + 1, v + 1, v + 2, v + 3);
    }
    const geo = track(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 2;
    group.add(mesh);
  };

  /** Subdivides a stream polyline and snaps every sample safely above terrain while remaining downhill. */
  const buildTerrainStream = (rawWaypoints: Array<{ x: number; z: number }>, startY: number, endY: number): THREE.Vector3[] => {
    const out: THREE.Vector3[] = [];
    let prevY = startY;
    for (let i = 0; i < rawWaypoints.length - 1; i++) {
      const a = rawWaypoints[i];
      const b = rawWaypoints[i + 1];
      const dist = Math.hypot(b.x - a.x, b.z - a.z);
      const sub = Math.max(2, Math.ceil(dist / 3.5));
      for (let s = i === 0 ? 0 : 1; s <= sub; s++) {
        const lt = s / sub;
        const x = THREE.MathUtils.lerp(a.x, b.x, lt);
        const z = THREE.MathUtils.lerp(a.z, b.z, lt);
        const overallT = (i + lt) / Math.max(1, rawWaypoints.length - 1);
        const targetLin = THREE.MathUtils.lerp(startY, endY, overallT);
        const groundY = world.terrainHeightAt(x, z);
        const y = Math.min(prevY, Math.max(endY, Math.max(targetLin, groundY + 0.24)));
        prevY = y;
        out.push(new THREE.Vector3(x, y, z));
      }
    }
    return out;
  };

  // Sample strictly descending elevations along the mountain face so every stage flows downhill!
  const springY = Math.max(def.topY + 4.8, world.terrainHeightAt(WATERFALL_STAGES.spring.x, WATERFALL_STAGES.spring.z) + 0.55);
  const upperLipY = Math.max(def.poolY + 18.8, Math.min(springY - 3.2, world.terrainHeightAt(WATERFALL_STAGES.upperLip.x, WATERFALL_STAGES.upperLip.z) + 0.5));
  const midPoolY = Math.max(def.poolY + 9.2, Math.min(upperLipY - 5.2, world.terrainHeightAt(WATERFALL_STAGES.midShelfPool.x, WATERFALL_STAGES.midShelfPool.z) + 0.55));
  const lowerLipY = midPoolY - 0.14;
  const mainPoolY = def.poolY + 0.14;

  const springPos = new THREE.Vector3(WATERFALL_STAGES.spring.x, springY, WATERFALL_STAGES.spring.z);
  const upperLipPos = new THREE.Vector3(WATERFALL_STAGES.upperLip.x, upperLipY, WATERFALL_STAGES.upperLip.z);
  const midPoolPos = new THREE.Vector3(WATERFALL_STAGES.midShelfPool.x, midPoolY, WATERFALL_STAGES.midShelfPool.z);
  const lowerLipPos = new THREE.Vector3(WATERFALL_STAGES.lowerLip.x, lowerLipY, WATERFALL_STAGES.lowerLip.z);
  const mainPoolPos = new THREE.Vector3(def.poolX, mainPoolY, def.poolZ);

  // 1. Upper mountain spring source basin with mossy rock rim.
  const springRim = new THREE.Mesh(track(new THREE.RingGeometry(3.8, 5.4, 20)), springStoneMat);
  springRim.rotation.x = -Math.PI * 0.5;
  springRim.position.set(springPos.x, springPos.y + 0.05, springPos.z);
  group.add(springRim);
  const springBasin = new THREE.Mesh(track(new THREE.CircleGeometry(4.6, 20)), poolMat);
  springBasin.rotation.x = -Math.PI * 0.5;
  springBasin.position.set(springPos.x, springPos.y + 0.12, springPos.z);
  group.add(springBasin);

  // 2. Two curved upper tributaries + central headwater channel merging smoothly into upper ledge.
  addRibbon(
    buildTerrainStream(
      [
        { x: WATERFALL_STAGES.spring.x, z: WATERFALL_STAGES.spring.z },
        { x: 119.5, z: -211 },
        { x: WATERFALL_STAGES.upperLip.x, z: WATERFALL_STAGES.upperLip.z },
      ],
      springY + 0.08,
      upperLipY,
    ),
    3.6,
    streamMat,
  );
  addRibbon(
    buildTerrainStream(
      [
        { x: WATERFALL_STAGES.tributaryLeft.x, z: WATERFALL_STAGES.tributaryLeft.z },
        { x: 112.5, z: -208 },
        { x: WATERFALL_STAGES.upperLip.x - 1.2, z: WATERFALL_STAGES.upperLip.z - 0.5 },
      ],
      springY - 0.4,
      upperLipY + 0.04,
    ),
    2.1,
    streamMat,
  );
  addRibbon(
    buildTerrainStream(
      [
        { x: WATERFALL_STAGES.tributaryRight.x, z: WATERFALL_STAGES.tributaryRight.z },
        { x: 127.5, z: -207 },
        { x: WATERFALL_STAGES.upperLip.x + 1.4, z: WATERFALL_STAGES.upperLip.z - 0.4 },
      ],
      springY - 0.2,
      upperLipY + 0.04,
    ),
    2.2,
    streamMat,
  );

  // 3. First high ledge: layered multi-width cascade (main wide sheet + 2 offset surging white-water ribbons).
  addRibbon(
    [
      upperLipPos,
      new THREE.Vector3(123.0, (upperLipY + midPoolY) * 0.58, -193.0),
      new THREE.Vector3(124.8, midPoolY + 1.5, -186.2),
      midPoolPos.clone().add(new THREE.Vector3(0, 0.12, -2.5)),
    ],
    7.2,
    cascadeWideMat,
  );
  addRibbon(
    [
      upperLipPos.clone().add(new THREE.Vector3(-1.6, 0.05, 0.18)),
      new THREE.Vector3(121.6, (upperLipY + midPoolY) * 0.56, -192.4),
      new THREE.Vector3(123.1, midPoolY + 1.3, -185.7),
      midPoolPos.clone().add(new THREE.Vector3(-1.6, 0.14, -2.1)),
    ],
    2.9,
    cascadeFastMat,
  );
  addRibbon(
    [
      upperLipPos.clone().add(new THREE.Vector3(1.8, 0.05, 0.22)),
      new THREE.Vector3(124.6, (upperLipY + midPoolY) * 0.55, -192.1),
      new THREE.Vector3(126.4, midPoolY + 1.25, -185.5),
      midPoolPos.clone().add(new THREE.Vector3(1.7, 0.14, -2.0)),
    ],
    3.1,
    cascadeFastMat,
  );

  // 4. Middle rock shelf & intermediate plunge pool with bubbling foam rings.
  const midPool = new THREE.Mesh(track(new THREE.CircleGeometry(WATERFALL_STAGES.midShelfPool.radius + 1.2, 24)), poolMat);
  midPool.rotation.x = -Math.PI * 0.5;
  midPool.position.copy(midPoolPos);
  midPool.renderOrder = 1;
  group.add(midPool);

  const midFoamA = new THREE.Mesh(track(new THREE.RingGeometry(0.9, 4.6, 22)), foamMat);
  midFoamA.rotation.x = -Math.PI * 0.5;
  midFoamA.position.set(midPoolPos.x, midPoolPos.y + 0.12, midPoolPos.z - 0.6);
  group.add(midFoamA);
  foamRings.push(midFoamA);

  // 5. Lower ledge: multi-layered surging cascade plunging straight into the main Sitakunda basin.
  addRibbon(
    [
      lowerLipPos,
      new THREE.Vector3(124.8, (lowerLipY + mainPoolY) * 0.59, -170.6),
      new THREE.Vector3(def.poolX, mainPoolY + 1.8, def.poolZ - 4.3),
      mainPoolPos.clone().add(new THREE.Vector3(0, 0.16, -1.8)),
    ],
    9.4,
    cascadeWideMat,
  );
  addRibbon(
    [
      lowerLipPos.clone().add(new THREE.Vector3(-2.4, 0.08, 0.2)),
      new THREE.Vector3(122.4, (lowerLipY + mainPoolY) * 0.56, -170.1),
      new THREE.Vector3(def.poolX - 2.3, mainPoolY + 1.6, def.poolZ - 3.8),
      mainPoolPos.clone().add(new THREE.Vector3(-2.1, 0.2, -1.4)),
    ],
    3.4,
    cascadeFastMat,
  );
  addRibbon(
    [
      lowerLipPos.clone().add(new THREE.Vector3(2.3, 0.08, 0.2)),
      new THREE.Vector3(127.1, (lowerLipY + mainPoolY) * 0.55, -170.0),
      new THREE.Vector3(def.poolX + 2.2, mainPoolY + 1.55, def.poolZ - 3.9),
      mainPoolPos.clone().add(new THREE.Vector3(2.0, 0.2, -1.5)),
    ],
    3.8,
    cascadeFastMat,
  );

  // 6. Main plunge pool & dual animated boiling impact rings.
  const pool = new THREE.Mesh(track(new THREE.CircleGeometry(13.2, 30)), poolMat);
  pool.rotation.x = -Math.PI * 0.5;
  pool.position.set(def.poolX, mainPoolY, def.poolZ);
  pool.renderOrder = 1;
  group.add(pool);

  const mainFoamInner = new THREE.Mesh(track(new THREE.RingGeometry(1.2, 6.2, 24)), foamMat);
  mainFoamInner.rotation.x = -Math.PI * 0.5;
  mainFoamInner.position.set(def.poolX, mainPoolY + 0.14, def.poolZ - 0.8);
  group.add(mainFoamInner);
  foamRings.push(mainFoamInner);

  const mainFoamOuter = new THREE.Mesh(track(new THREE.RingGeometry(4.4, 8.6, 26)), foamMat);
  mainFoamOuter.rotation.x = -Math.PI * 0.5;
  mainFoamOuter.position.set(def.poolX, mainPoolY + 0.11, def.poolZ);
  group.add(mainFoamOuter);
  foamRings.push(mainFoamOuter);

  // 7. Continuous terrain-following outflow stream draining directly INTO the central river channel (zero gap!).
  const rawOutflow = getWaterfallOutflowWaypoints();
  const outflowPts = buildTerrainStream(rawOutflow, mainPoolY + 0.04, RIVER_LEVEL + 0.06);
  addRibbon(outflowPts, 8.4, streamMat);

  // White mixing-foam apron right where the waterfall outflow joins the central river!
  const endWp = rawOutflow[rawOutflow.length - 1];
  const confFoam = new THREE.Mesh(track(new THREE.CircleGeometry(5.6, 18)), foamMat);
  confFoam.rotation.x = -Math.PI * 0.5;
  confFoam.position.set(endWp.x + 1.5, RIVER_LEVEL + 0.09, endWp.z);
  group.add(confFoam);
  foamRings.push(confFoam);

  // Wet & mossy framing boulders along both ledges, middle shelf, plunge pool & outflow banks.
  const wfRockGeoA = track(buildErodedCoastalRock(2.7, 2.3, 1.4, 1.95));
  const wfRockGeoB = track(buildErodedCoastalRock(7.3, 1.5, 1.08, 1.6));
  const rockSpots: Array<[number, number, number, number, boolean]> = [
    [116.0, upperLipY - 0.6, -200, 1.32, true],
    [127.6, upperLipY - 0.5, -200, 1.22, true],
    [116.8, midPoolY - 0.25, -182, 1.62, false],
    [133.0, midPoolY - 0.15, -181, 1.7, true],
    [117.0, lowerLipY - 0.55, -175, 1.28, true],
    [132.8, lowerLipY - 0.45, -174, 1.35, false],
    [113.0, mainPoolY - 0.22, -166, 1.5, true],
    [135.4, mainPoolY - 0.15, -163, 1.62, false],
    [129.0, mainPoolY - 0.18, -153, 1.15, true],
    [117.8, mainPoolY - 0.22, -152, 1.02, false],
    [94.0, world.terrainHeightAt(94, -162) + 0.15, -162, 1.05, true],
    [62.0, world.terrainHeightAt(62, -177) + 0.15, -177, 1.12, false],
  ];
  for (let i = 0; i < rockSpots.length; i++) {
    const [rx, ry, rz, s, mossy] = rockSpots[i];
    const m = new THREE.Mesh(i % 2 === 0 ? wfRockGeoA : wfRockGeoB, mossy ? mossRockMat : wetRockMat);
    m.position.set(rx, ry, rz);
    m.rotation.set(0.08 * (i % 3), i * 1.1, -0.05 * (i % 2));
    m.scale.setScalar(s);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
  }

  // Safe photogenic rock overlook platform at WATERFALL_VIEWPOINT facing north toward the full cascade.
  const vpY = world.terrainHeightAt(WATERFALL_VIEWPOINT.x, WATERFALL_VIEWPOINT.z);
  const vpPad = new THREE.Mesh(track(new THREE.CylinderGeometry(4.6, 5.4, 0.42, 12)), wetRockMat);
  vpPad.position.set(WATERFALL_VIEWPOINT.x, vpY + 0.06, WATERFALL_VIEWPOINT.z);
  vpPad.receiveShadow = true;
  group.add(vpPad);

  // Rising spray & mist puffs at BOTH the middle rock shelf and the main plunge pool.
  const mistGroup = new THREE.Group();
  const mistMat = track(new THREE.MeshBasicMaterial({ color: 0xeaf8ff, transparent: true, opacity: 0.36, depthWrite: false }));
  const mistGeo = track(new THREE.SphereGeometry(2.5, 10, 8));
  for (let i = 0; i < 12; i++) {
    const isMid = i >= 7;
    const baseP = isMid ? midPoolPos : mainPoolPos;
    const a = (i / (isMid ? 5 : 7)) * Math.PI * 2;
    const rad = isMid ? 2.6 : 4.5;
    const puff = new THREE.Mesh(mistGeo, mistMat);
    puff.userData.baseY = baseP.y + 1.05;
    puff.userData.maxRise = isMid ? 3.2 : 4.8;
    puff.position.set(baseP.x + Math.cos(a) * rad, baseP.y + 1.4 + (i % 3) * 1.1, baseP.z + Math.sin(a) * rad * 0.8);
    puff.scale.setScalar(isMid ? 0.78 : 1.08);
    mistGroup.add(puff);
  }
  group.add(mistGroup);

  return { group, mistGroup, foamRings };
}

function buildCrashedAircraftGroup(
  def: CrashedAircraftDef,
  track: <T extends { dispose: () => void }>(item: T) => T,
): { group: THREE.Group; smokeGroup: THREE.Group } {
  const group = new THREE.Group();
  group.position.set(def.cx, def.baseY, def.cz);
  group.rotation.y = def.yaw;

  const hullMat = track(new THREE.MeshStandardMaterial({ color: 0xc8ccd0, roughness: 0.72, metalness: 0.25 }));
  const scorchMat = track(new THREE.MeshStandardMaterial({ color: 0x35312c, roughness: 0.96 }));
  const redMat = track(new THREE.MeshStandardMaterial({ color: 0x99352b, roughness: 0.65 }));

  // Scorched impact skid trench on jungle clearing.
  const skid = new THREE.Mesh(track(new THREE.BoxGeometry(24, 0.14, 7.5)), scorchMat);
  skid.position.set(-2.5, 0.04, 0);
  skid.receiveShadow = true;
  group.add(skid);

  // Tilted broken fuselage.
  const body = new THREE.Mesh(track(new THREE.CylinderGeometry(1.7, 1.5, 13.5, 12)), hullMat);
  body.rotation.z = Math.PI * 0.5 + 0.14;
  body.rotation.y = 0.08;
  body.position.set(1.5, 1.55, 0.4);
  body.castShadow = true;
  group.add(body);

  // Detached wing resting nearby.
  const wingL = new THREE.Mesh(track(new THREE.BoxGeometry(11.0, 0.34, 2.8)), hullMat);
  wingL.position.set(-1.5, 0.75, 5.2);
  wingL.rotation.set(0.18, 0.38, -0.08);
  wingL.castShadow = true;
  group.add(wingL);

  const wingR = new THREE.Mesh(track(new THREE.BoxGeometry(8.5, 0.34, 2.6)), hullMat);
  wingR.position.set(2.2, 1.65, -4.6);
  wingR.rotation.set(-0.22, -0.15, 0.06);
  wingR.castShadow = true;
  group.add(wingR);

  // Broken vertical tail fin.
  const tail = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 3.8, 3.0)), redMat);
  tail.position.set(-6.5, 1.9, -1.8);
  tail.rotation.set(0.1, 0.45, -0.25);
  group.add(tail);

  // Drifting subtle smoke puffs rising from the wreck.
  const smokeGroup = new THREE.Group();
  const smokeMat = track(new THREE.MeshBasicMaterial({ color: 0x4b4e52, transparent: true, opacity: 0.34, depthWrite: false }));
  const smokeGeo = track(new THREE.SphereGeometry(1.4, 8, 6));
  for (let i = 0; i < 5; i++) {
    const p = new THREE.Mesh(smokeGeo, smokeMat);
    p.position.set(3.2, 2.4 + i * 2.2, 0.2);
    p.scale.setScalar(0.8 + i * 0.32);
    smokeGroup.add(p);
  }
  group.add(smokeGroup);

  return { group, smokeGroup };
}

function buildDetailedBuilding(
  b: BuildingDef,
  track: <T extends { dispose: () => void }>(item: T) => T,
): THREE.Group {
  const g = new THREE.Group();
  const totalH = b.floors * b.floorHeight;
  const hw = b.width * 0.5;
  const hd = b.depth * 0.5;
  g.position.set(b.cx, b.baseY, b.cz);

  const wallMat = track(new THREE.MeshStandardMaterial({ color: b.wallColor, roughness: 0.82, metalness: 0.04 }));
  const trimMat = track(new THREE.MeshStandardMaterial({ color: b.trimColor, roughness: 0.72, metalness: 0.1 }));
  const roofMat = track(new THREE.MeshStandardMaterial({ color: b.roofColor, roughness: 0.86, metalness: 0.06 }));
  const glassMat = track(new THREE.MeshStandardMaterial({ color: 0x355873, roughness: 0.14, metalness: 0.65 }));
  const doorMat = track(new THREE.MeshStandardMaterial({ color: 0x2b2824, roughness: 0.62 }));

  const addBox = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material) => {
    const mesh = new THREE.Mesh(track(new THREE.BoxGeometry(w, h, d)), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
  };

  // Solid foundation skirt extends below ground so zero gaps appear.
  addBox(b.width + 0.5, 1.5, b.depth + 0.5, 0, -0.6, 0, trimMat);

  if (b.enterable && b.doorSide !== 'none') {
    const t = 0.52;
    const doorW = b.doorWidth ?? 2.4;
    const doorH = 2.6;
    const halfD = doorW * 0.5;
    addBox(b.width, 0.2, b.depth, 0, 0.1, 0, trimMat);

    const buildWallSide = (side: 'north' | 'south' | 'west' | 'east') => {
      const hasDoor = b.doorSide === side;
      if (side === 'north' || side === 'south') {
        const z = side === 'south' ? hd - t * 0.5 : -hd + t * 0.5;
        if (!hasDoor) {
          addBox(b.width, totalH, t, 0, totalH * 0.5, z, wallMat);
        } else {
          const sideW = hw - halfD;
          if (sideW > 0.2) {
            addBox(sideW, totalH, t, -halfD - sideW * 0.5, totalH * 0.5, z, wallMat);
            addBox(sideW, totalH, t, halfD + sideW * 0.5, totalH * 0.5, z, wallMat);
          }
          addBox(doorW, totalH - doorH, t, 0, doorH + (totalH - doorH) * 0.5, z, wallMat);
        }
      } else {
        const x = side === 'east' ? hw - t * 0.5 : -hw + t * 0.5;
        if (!hasDoor) {
          addBox(t, totalH, b.depth, x, totalH * 0.5, 0, wallMat);
        } else {
          const sideD = hd - halfD;
          if (sideD > 0.2) {
            addBox(t, totalH, sideD, x, totalH * 0.5, -halfD - sideD * 0.5, wallMat);
            addBox(t, totalH, sideD, x, totalH * 0.5, halfD + sideD * 0.5, wallMat);
          }
          addBox(t, totalH - doorH, doorW, x, doorH + (totalH - doorH) * 0.5, 0, wallMat);
        }
      }
    };
    buildWallSide('north');
    buildWallSide('south');
    buildWallSide('west');
    buildWallSide('east');
  } else {
    addBox(b.width, totalH, b.depth, 0, totalH * 0.5, 0, wallMat);
    const dz = b.doorSide === 'north' ? -hd - 0.08 : hd + 0.08;
    if (b.doorSide === 'north' || b.doorSide === 'south') addBox(2.2, 2.5, 0.16, 0, 1.25, dz, doorMat);
    else if (b.doorSide === 'east' || b.doorSide === 'west') addBox(0.16, 2.5, 2.2, b.doorSide === 'east' ? hw + 0.08 : -hw - 0.08, 1.25, 0, doorMat);
  }

  // Distinct Tourist Police Box detail (layered awning roof, beacon light, framed glass booth, bollards).
  if (b.style === 'policeBox') {
    addBox(b.width + 1.2, 0.25, b.depth + 1.2, 0, 0.12, 0, trimMat); // sidewalk plinth
    addBox(b.width + 0.9, 0.34, b.depth + 0.9, 0, totalH + 0.17, 0, roofMat); // overhanging awning
    addBox(b.width * 0.65, 0.45, b.depth * 0.65, 0, totalH + 0.5, 0, trimMat);
    const beacon = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.18, 0.22, 0.36, 10)),
      track(new THREE.MeshBasicMaterial({ color: 0x3b82f6 })),
    );
    beacon.position.set(0, totalH + 0.9, 0);
    g.add(beacon);
    // Protective red/white bollards in front.
    const bolMat = track(new THREE.MeshStandardMaterial({ color: 0xd9483b, roughness: 0.6 }));
    for (const bx of [-1.8, 0, 1.8]) {
      const bol = new THREE.Mesh(track(new THREE.CylinderGeometry(0.09, 0.11, 0.85, 8)), bolMat);
      bol.position.set(bx, 0.42, hd + 0.85);
      g.add(bol);
    }
  } else if (b.style === 'thatchHut' || b.style === 'woodHut') {
    const roofGeo = track(new THREE.ConeGeometry(Math.max(b.width, b.depth) * 0.78, 2.4, 4));
    roofGeo.rotateY(Math.PI * 0.25);
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.y = totalH + 1.1;
    roof.castShadow = true;
    g.add(roof);
  } else if (b.style === 'controlTower') {
    addBox(b.width * 1.18, 0.35, b.depth * 1.18, 0, totalH + 0.18, 0, trimMat);
    const cab = new THREE.Mesh(track(new THREE.CylinderGeometry(b.width * 0.62, b.width * 0.5, 3.0, 8)), glassMat);
    cab.position.y = totalH + 1.85;
    g.add(cab);
    const cap = new THREE.Mesh(track(new THREE.CylinderGeometry(b.width * 0.68, b.width * 0.68, 0.5, 8)), roofMat);
    cap.position.y = totalH + 3.5;
    g.add(cap);
    const mast = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.14, 4.6, 6)), trimMat);
    mast.position.y = totalH + 5.8;
    g.add(mast);
  } else if (b.style === 'hangar' || b.style === 'station') {
    // Arched roof (barrel hangar or Cox's Bazar oyster-shell inspired railway station canopy).
    const archGeo = track(new THREE.CylinderGeometry(b.width * 0.54, b.width * 0.54, b.depth + 2.4, 14, 1, false, 0, Math.PI));
    archGeo.rotateZ(Math.PI * 0.5);
    archGeo.rotateY(Math.PI * 0.5);
    const arch = new THREE.Mesh(archGeo, roofMat);
    arch.position.set(0, totalH, 0);
    arch.scale.set(1, b.style === 'station' ? 0.52 : 0.44, 1);
    arch.castShadow = true;
    g.add(arch);
  } else {
    addBox(b.width + 0.55, 0.48, b.depth + 0.55, 0, totalH + 0.24, 0, roofMat);
    if (b.floors >= 2) {
      const tank = new THREE.Mesh(track(new THREE.CylinderGeometry(0.95, 0.95, 1.5, 10)), trimMat);
      tank.position.set(hw * 0.45, totalH + 1.18, -hd * 0.45);
      g.add(tank);
    }
  }

  // Windows & hotel balconies.
  for (let f = 0; f < b.floors; f++) {
    const wy = f * b.floorHeight + 1.9;
    const winCount = b.style === 'policeBox' ? 2 : Math.max(2, Math.floor(b.width / 4.2));
    for (let wi = 0; wi < winCount; wi++) {
      const wx = -hw + (b.style === 'policeBox' ? 1.2 : 2.2) + (wi * (b.width - (b.style === 'policeBox' ? 2.4 : 4.4))) / Math.max(1, winCount - 1);
      if (f === 0 && b.doorSide === 'south' && Math.abs(wx) < (b.style === 'policeBox' ? 0.9 : 2.2)) continue;
      addBox(b.style === 'policeBox' ? 1.25 : 1.4, 1.2, 0.14, wx, wy, hd + 0.06, glassMat);
      addBox(b.style === 'policeBox' ? 1.25 : 1.4, 1.2, 0.14, wx, wy, -hd - 0.06, glassMat);
    }
    if (b.hasBalconies && f >= 1) {
      addBox(b.width * 0.88, 0.24, 1.25, 0, f * b.floorHeight + 0.12, hd + 0.62, trimMat);
      addBox(b.width * 0.88, 0.72, 0.16, 0, f * b.floorHeight + 0.56, hd + 1.18, roofMat);
    }
  }

  if (b.signBn || b.signEn) {
    const signTex = track(
      createSignTexture(
        b.signBn ?? b.label,
        b.signEn ?? b.label,
        b.style === 'policeBox' ? '#123d73' : '#1f3a52',
        '#f8fafc',
        '#e8a838',
      ),
    );
    const signMesh = new THREE.Mesh(
      track(new THREE.BoxGeometry(Math.min(b.width * 0.92, 8.2), b.style === 'policeBox' ? 0.95 : 1.45, 0.2)),
      track(new THREE.MeshLambertMaterial({ map: signTex })),
    );
    signMesh.position.set(0, b.style === 'policeBox' ? totalH + 0.18 : Math.min(totalH - 0.9, 4.4), hd + (b.style === 'policeBox' ? 0.55 : 0.22));
    g.add(signMesh);
  }

  return g;
}

function buildArmyPerimeter(
  world: IslandWorld,
  track: <T extends { dispose: () => void }>(item: T) => T,
): { group: THREE.Group; gateMesh: THREE.Mesh } {
  const group = new THREE.Group();
  const baseY = ARMY_CAMP_POI.elevation;
  const concreteMat = track(new THREE.MeshStandardMaterial({ color: 0x6c6e66, roughness: 0.88 }));
  const steelMat = track(new THREE.MeshStandardMaterial({ color: 0x3b403c, roughness: 0.48, metalness: 0.55 }));
  const fenceTex = track(createSecurityFenceTexture());
  const fenceMat = track(new THREE.MeshLambertMaterial({ map: fenceTex, transparent: true, side: THREE.DoubleSide }));
  const wireMat = track(new THREE.MeshBasicMaterial({ color: 0x9aa29d, wireframe: true }));
  const apronMat = track(new THREE.MeshStandardMaterial({ color: 0x565752, roughness: 0.9 }));

  const slab = new THREE.Mesh(track(new THREE.BoxGeometry(88, 2.2, 84)), apronMat);
  slab.position.set(ARMY_CAMP_POI.x, baseY - 1.05, ARMY_CAMP_POI.z);
  slab.receiveShadow = true;
  group.add(slab);

  const apron = new THREE.Mesh(track(new THREE.BoxGeometry(12, 0.16, 28)), concreteMat);
  apron.position.set(ARMY_CAMP_POI.x, baseY + 0.04, ARMY_CAMP_POI.z + 36);
  apron.receiveShadow = true;
  group.add(apron);

  for (const w of world.structures.armyWalls) {
    const baseMesh = new THREE.Mesh(track(new THREE.BoxGeometry(w.width, w.baseHeight + 1.2, w.depth)), concreteMat);
    baseMesh.position.set(w.cx, baseY + w.baseHeight * 0.5 - 0.6, w.cz);
    baseMesh.castShadow = true;
    baseMesh.receiveShadow = true;
    group.add(baseMesh);

    const fenceMesh = new THREE.Mesh(track(new THREE.BoxGeometry(w.width, w.fenceHeight, w.depth * 0.45)), fenceMat);
    fenceMesh.position.set(w.cx, baseY + w.baseHeight + w.fenceHeight * 0.5, w.cz);
    group.add(fenceMesh);

    const cap = new THREE.Mesh(track(new THREE.BoxGeometry(w.width + 0.15, 0.18, w.depth + 0.15)), steelMat);
    cap.position.set(w.cx, baseY + w.baseHeight + w.fenceHeight, w.cz);
    group.add(cap);

    if (w.hasBarbedWire) {
      const wireLen = Math.max(w.width, w.depth);
      const wireGeo = track(new THREE.CylinderGeometry(0.32, 0.32, wireLen, 6, 8));
      wireGeo.rotateZ(Math.PI * 0.5);
      if (w.depth > w.width) wireGeo.rotateY(Math.PI * 0.5);
      const wireMesh = new THREE.Mesh(wireGeo, wireMat);
      wireMesh.position.set(w.cx, baseY + w.baseHeight + w.fenceHeight + 0.35, w.cz);
      group.add(wireMesh);
    }
  }

  // Sliding steel main gate (starts slid open matching world.isGateOpen('army-main-gate')).
  const gd = world.structures.armyGate;
  const gateMesh = new THREE.Mesh(
    track(new THREE.BoxGeometry(gd.width, gd.height, gd.depth)),
    track(new THREE.MeshStandardMaterial({ color: 0x3b443a, roughness: 0.45, metalness: 0.6 })),
  );
  gateMesh.position.set(gd.cx + gd.width + 0.8, gd.baseY + gd.height * 0.5, gd.cz);
  gateMesh.castShadow = true;
  group.add(gateMesh);

  for (const [tx, tz] of [[-33, -31], [33, -31], [-33, 31], [33, 31]]) {
    const leg = new THREE.Mesh(track(new THREE.BoxGeometry(3.6, 8.2, 3.6)), steelMat);
    leg.position.set(ARMY_CAMP_POI.x + tx, baseY + 4.1, ARMY_CAMP_POI.z + tz);
    leg.castShadow = true;
    group.add(leg);
    const roof = new THREE.Mesh(track(new THREE.BoxGeometry(5.2, 0.7, 5.2)), concreteMat);
    roof.position.set(ARMY_CAMP_POI.x + tx, baseY + 8.35, ARMY_CAMP_POI.z + tz);
    group.add(roof);
  }

  const mastMat = track(new THREE.MeshStandardMaterial({ color: 0xd99e32, roughness: 0.45, metalness: 0.4 }));
  const mast = new THREE.Mesh(track(new THREE.CylinderGeometry(0.16, 0.58, 26, 8)), mastMat);
  mast.position.set(ARMY_CAMP_POI.x + 16, baseY + 13, ARMY_CAMP_POI.z - 25);
  group.add(mast);

  const ext = new THREE.Mesh(track(new THREE.BoxGeometry(10, 0.14, 10)), mastMat);
  ext.position.set(ARMY_CAMP_POI.x + 28, baseY + 0.08, ARMY_CAMP_POI.z + 24);
  group.add(ext);

  return { group, gateMesh };
}

function buildCompositeVehicle(
  v: AbandonedVehicleDef,
  track: <T extends { dispose: () => void }>(item: T) => T,
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(v.cx, v.baseY, v.cz);
  g.rotation.y = v.yaw;

  const bodyMat = track(new THREE.MeshStandardMaterial({ color: v.color, roughness: 0.42, metalness: 0.28 }));
  const darkMat = track(new THREE.MeshStandardMaterial({ color: 0x22252a, roughness: 0.78, metalness: 0.2 }));
  const rimMat = track(new THREE.MeshStandardMaterial({ color: 0xbac2cc, roughness: 0.28, metalness: 0.78 }));
  const glassMat = track(new THREE.MeshStandardMaterial({ color: 0x355873, roughness: 0.12, metalness: 0.7 }));
  const headMat = track(new THREE.MeshBasicMaterial({ color: 0xfff3c4 }));

  const addBox = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material) => {
    const m = new THREE.Mesh(track(new THREE.BoxGeometry(w, h, d)), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    g.add(m);
    return m;
  };
  const addWheel = (x: number, y: number, z: number, rad: number, thick: number) => {
    const tire = new THREE.Mesh(track(new THREE.CylinderGeometry(rad, rad, thick, 14)), darkMat);
    tire.rotation.z = Math.PI * 0.5;
    tire.position.set(x, y, z);
    tire.castShadow = true;
    g.add(tire);
    const rim = new THREE.Mesh(track(new THREE.CylinderGeometry(rad * 0.55, rad * 0.55, thick + 0.04, 10)), rimMat);
    rim.rotation.z = Math.PI * 0.5;
    rim.position.set(x, y, z);
    g.add(rim);
  };

  if (v.kind === 'tank') {
    addBox(4.4, 1.3, 6.8, 0, 0.9, 0, bodyMat);
    addBox(4.55, 0.22, 1.4, 0, 1.45, 2.5, darkMat); // glacis trim
    const turret = new THREE.Mesh(track(new THREE.CylinderGeometry(1.35, 1.65, 1.05, 10)), bodyMat);
    turret.position.set(0, 2.0, -0.35);
    turret.castShadow = true;
    g.add(turret);
    const barrel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.16, 0.2, 5.2, 10)), darkMat);
    barrel.rotation.x = Math.PI * 0.5;
    barrel.position.set(0, 2.05, 2.95);
    barrel.castShadow = true;
    g.add(barrel);
    addBox(0.75, 0.85, 6.9, -2.25, 0.45, 0, darkMat);
    addBox(0.75, 0.85, 6.9, 2.25, 0.45, 0, darkMat);
    for (const wz of [-2.6, -1.3, 0, 1.3, 2.6]) {
      addWheel(-2.25, 0.46, wz, 0.42, 0.78);
      addWheel(2.25, 0.46, wz, 0.42, 0.78);
    }
  } else if (v.kind === 'bus') {
    addBox(2.7, 2.65, 9.4, 0, 1.8, 0, bodyMat);
    addBox(2.78, 0.88, 8.9, 0, 2.25, 0, glassMat);
    addBox(2.76, 0.28, 9.5, 0, 0.58, 0, darkMat); // bumper rail
    addBox(2.3, 0.22, 6.8, 0, 3.2, -0.3, rimMat); // roof luggage rack
    for (const [wx, wz] of [[-1.32, 3.1], [1.32, 3.1], [-1.32, -3.1], [1.32, -3.1]]) addWheel(wx, 0.52, wz, 0.52, 0.42);
    for (const hx of [-0.9, 0.9]) addBox(0.32, 0.2, 0.1, hx, 0.95, 4.72, headMat);
  } else if (v.kind === 'cng') {
    addBox(1.85, 1.15, 2.9, 0, 0.92, -0.1, bodyMat);
    const roof = new THREE.Mesh(track(new THREE.CylinderGeometry(0.95, 0.95, 2.1, 10, 1, false, 0, Math.PI)), darkMat);
    roof.rotation.z = Math.PI * 0.5;
    roof.rotation.y = Math.PI * 0.5;
    roof.position.set(0, 1.55, -0.15);
    g.add(roof);
    addWheel(0, 0.34, 1.25, 0.34, 0.22);
    addWheel(-0.92, 0.34, -0.95, 0.34, 0.22);
    addWheel(0.92, 0.34, -0.95, 0.34, 0.22);
    addBox(0.22, 0.18, 0.1, 0, 0.78, 1.4, headMat);
  } else if (v.kind === 'boat') {
    const hull = new THREE.Mesh(track(new THREE.CylinderGeometry(1.15, 0.72, 5.4, 8)), bodyMat);
    hull.rotation.x = Math.PI * 0.5;
    hull.scale.set(1.0, 1.0, 0.55);
    hull.position.y = 0.36;
    g.add(hull);
    addBox(1.65, 0.14, 0.35, 0, 0.62, -1.1, darkMat);
    addBox(1.75, 0.14, 0.35, 0, 0.62, 0.6, darkMat);
    addBox(0.14, 0.14, 3.8, 0, 0.66, 0.2, rimMat);
  } else {
    const isJeep = v.kind === 'jeep';
    addBox(2.3, isJeep ? 0.98 : 0.78, isJeep ? 4.4 : 4.2, 0, 0.76, 0, bodyMat);
    addBox(2.05, 0.8, isJeep ? 2.4 : 2.1, 0, 1.55, -0.25, isJeep ? darkMat : bodyMat);
    addBox(2.1, 0.56, 1.85, 0, 1.56, -0.25, glassMat);
    addBox(2.38, 0.24, 0.35, 0, 0.48, isJeep ? 2.25 : 2.15, darkMat);
    for (const [wx, wz] of [[-1.18, 1.35], [1.18, 1.35], [-1.18, -1.35], [1.18, -1.35]]) addWheel(wx, 0.42, wz, 0.42, 0.3);
    for (const hx of [-0.75, 0.75]) addBox(0.28, 0.18, 0.1, hx, 0.85, isJeep ? 2.22 : 2.12, headMat);
  }
  return g;
}

function buildStreetProp(p: StreetPropDef, track: <T extends { dispose: () => void }>(item: T) => T): THREE.Group {
  const g = new THREE.Group();
  g.position.set(p.cx, p.baseY, p.cz);
  g.rotation.y = p.yaw;
  const metalMat = track(new THREE.MeshStandardMaterial({ color: 0x3b4046, roughness: 0.48, metalness: 0.62 }));
  const lightMat = track(new THREE.MeshBasicMaterial({ color: 0xfff3c4 }));
  const boothMat = track(new THREE.MeshStandardMaterial({ color: 0x5c6158, roughness: 0.82 }));
  const accentMat = track(new THREE.MeshStandardMaterial({ color: 0xd9483b, roughness: 0.52 }));

  if (p.kind === 'checkpointBooth') {
    const body = new THREE.Mesh(track(new THREE.BoxGeometry(2.8, 3.0, 2.8)), boothMat);
    body.position.y = 1.5;
    body.castShadow = true;
    g.add(body);
    const roof = new THREE.Mesh(track(new THREE.BoxGeometry(3.5, 0.35, 3.5)), metalMat);
    roof.position.y = 3.1;
    g.add(roof);
  } else if (p.kind === 'barrierArm') {
    const post = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, 1.2, 0.45)), metalMat);
    post.position.y = 0.6;
    g.add(post);
    const arm = new THREE.Mesh(track(new THREE.BoxGeometry(10.5, 0.22, 0.22)), accentMat);
    arm.position.set(0.2, 1.6, 0);
    arm.rotation.z = Math.PI * 0.42; // Raised upright because Army Camp gate is open!
    g.add(arm);
  } else if (p.kind === 'warningSign') {
    const post = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.08, 2.8, 6)), metalMat);
    post.position.y = 1.4;
    g.add(post);
    const tex = track(createSignTexture('RESTRICTED AREA', 'ARMY CAMP', '#c93a2b', '#ffffff', '#facc15'));
    const board = new THREE.Mesh(track(new THREE.BoxGeometry(3.0, 0.9, 0.12)), track(new THREE.MeshLambertMaterial({ map: tex })));
    board.position.y = 2.6;
    g.add(board);
  } else {
    const h = p.kind === 'searchlight' ? 6.6 : 6.2;
    const pole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.11, 0.18, h, 8)), metalMat);
    pole.position.y = h * 0.5;
    g.add(pole);
    if (p.kind === 'streetlight' || p.kind === 'searchlight') {
      const arm = new THREE.Mesh(track(new THREE.BoxGeometry(0.95, 0.12, 0.12)), metalMat);
      arm.position.set(0.45, h, 0);
      g.add(arm);
      const lamp = new THREE.Mesh(track(new THREE.BoxGeometry(0.65, 0.26, 0.42)), lightMat);
      lamp.position.set(0.82, h - 0.12, 0);
      g.add(lamp);
    }
  }
  return g;
}

function buildBeachFurniture(
  items: readonly BeachFurnitureDef[],
  world: IslandWorld,
  track: <T extends { dispose: () => void }>(item: T) => T,
): THREE.Group {
  const group = new THREE.Group();
  const poleMat = track(new THREE.MeshStandardMaterial({ color: 0x6f5538, roughness: 0.85 }));
  const canopyGeo = track(new THREE.ConeGeometry(2.15, 0.85, 10));
  const poleGeo = track(new THREE.CylinderGeometry(0.06, 0.08, 2.5, 6));
  const loungerGeo = track(new THREE.BoxGeometry(0.85, 0.35, 2.0));
  const benchGeo = track(new THREE.BoxGeometry(2.1, 0.48, 0.7));

  for (const item of items) {
    const y = Math.max(1.1, world.terrainHeightAt(item.cx, item.cz));
    const mat = track(new THREE.MeshStandardMaterial({ color: item.color, roughness: 0.85 }));
    if (item.kind === 'umbrella') {
      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.set(item.cx, y + 1.25, item.cz);
      group.add(pole);
      const top = new THREE.Mesh(canopyGeo, mat);
      top.position.set(item.cx, y + 2.55, item.cz);
      top.castShadow = true;
      group.add(top);
    } else if (item.kind === 'lounger') {
      const l = new THREE.Mesh(loungerGeo, mat);
      l.position.set(item.cx, y + 0.18, item.cz);
      l.rotation.y = item.yaw;
      group.add(l);
    } else if (item.kind === 'shelter') {
      const roof = new THREE.Mesh(track(new THREE.BoxGeometry(5.4, 0.32, 3.6)), mat);
      roof.position.set(item.cx, y + 2.7, item.cz);
      roof.castShadow = true;
      group.add(roof);
      for (const [px, pz] of [[-2.4, -1.5], [2.4, -1.5], [-2.4, 1.5], [2.4, 1.5]]) {
        const post = new THREE.Mesh(poleGeo, poleMat);
        post.position.set(item.cx + px, y + 1.25, item.cz + pz);
        group.add(post);
      }
    } else {
      const b = new THREE.Mesh(benchGeo, mat);
      b.position.set(item.cx, y + 0.24, item.cz);
      b.rotation.y = item.yaw;
      group.add(b);
    }
  }
  return group;
}

function buildSoftCloudCanopy(track: <T extends { dispose: () => void }>(item: T) => T): {
  group: THREE.Group;
  update: (timeSec: number, lighting: LightingSnapshot) => void;
} {
  // Soft feathered multi-lobe cloud layers (zero cubes, zero low-poly icosahedron chunks!).
  const group = new THREE.Group();
  const cloudTex = track(createCloudPuffTexture());
  const cumulusMat = track(
    new THREE.SpriteMaterial({ map: cloudTex, color: 0xfafcff, transparent: true, opacity: 0.72, depthWrite: false, fog: false }),
  );
  const cirrusMat = track(
    new THREE.SpriteMaterial({ map: cloudTex, color: 0xf0f6ff, transparent: true, opacity: 0.32, depthWrite: false, fog: false }),
  );

  type CloudEntry = { sprite: THREE.Sprite; speed: number; baseZ: number };
  const clouds: CloudEntry[] = [];

  for (let i = 0; i < 38; i++) {
    const isHigh = i >= 26;
    const sprite = new THREE.Sprite(isHigh ? cirrusMat : cumulusMat);
    const x = -760 + ((i * 211) % 1520);
    const z = -720 + ((i * 283) % 1440);
    const y = isHigh ? 235 + (i % 4) * 20 : 128 + (i % 4) * 24;
    const w = isHigh ? 280 + (i % 3) * 90 : 160 + (i % 5) * 38;
    const h = isHigh ? 48 + (i % 3) * 16 : 62 + (i % 4) * 18;
    sprite.position.set(x, y, z);
    sprite.scale.set(w, h, 1);
    group.add(sprite);
    clouds.push({ sprite, speed: isHigh ? 2.2 : 4.2 + (i % 3) * 1.15, baseZ: z });
  }

  return {
    group,
    update(timeSec: number, lighting: LightingSnapshot): void {
      cumulusMat.color.setHex(lighting.cloudColor);
      cirrusMat.color.setHex(lighting.cloudColor);
      cumulusMat.opacity = Math.min(0.88, lighting.cloudOpacity * 0.85);
      cirrusMat.opacity = Math.min(0.45, lighting.cloudOpacity * 0.4);
      const drift = lighting.windStrength;
      for (let i = 0; i < clouds.length; i++) {
        const c = clouds[i];
        let nx = c.sprite.position.x + c.speed * drift * 0.032;
        if (nx > 820) nx = -820;
        c.sprite.position.x = nx;
        c.sprite.position.z = c.baseZ + Math.sin(timeSec * 0.03 + i) * 6;
      }
    },
  };
}

function rainHash(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function buildRainSystem(track: <T extends { dispose: () => void }>(item: T) => T): {
  points: THREE.LineSegments;
  setDensityScale: (scale: number) => void;
  update: (timeSec: number, rainIntensity: number, windStrength?: number, windDirectionRad?: number) => void;
} {
  const count = 720;
  const spanX = 160;
  const spanZ = 160;
  const topY = 58;
  const fallSpeedBase = 26;
  const maxDt = 0.05;
  let activeCount = count;

  const baseX = new Float32Array(count);
  const baseZ = new Float32Array(count);
  const dropY = new Float32Array(count);
  const speedScale = new Float32Array(count);
  const streakLen = new Float32Array(count);
  // 2 vertices (head, tail) per rain streak = count * 2 * 3 floats.
  const positions = new Float32Array(count * 6);

  for (let i = 0; i < count; i++) {
    const rx = (rainHash(i * 3.17 + 1.0) - 0.5) * spanX;
    const ry = rainHash(i * 5.73 + 2.0) * topY;
    const rz = (rainHash(i * 7.91 + 3.0) - 0.5) * spanZ;
    baseX[i] = rx;
    dropY[i] = ry;
    baseZ[i] = rz;
    speedScale[i] = 0.85 + rainHash(i * 11.3 + 4.0) * 0.42;
    streakLen[i] = 1.45 + rainHash(i * 13.7 + 5.0) * 1.15;

    const p = i * 6;
    positions[p] = rx;
    positions[p + 1] = ry;
    positions[p + 2] = rz;
    positions[p + 3] = rx;
    positions[p + 4] = ry + streakLen[i];
    positions[p + 5] = rz;
  }

  const geo = track(new THREE.BufferGeometry());
  const posAttr = new THREE.BufferAttribute(positions, 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posAttr);
  geo.setDrawRange(0, activeCount * 2);

  // Cache bounding volume ONCE — never recompute geometry bounds per frame.
  const halfX = spanX * 0.5 + 12;
  const halfZ = spanZ * 0.5 + 12;
  geo.boundingBox = new THREE.Box3(
    new THREE.Vector3(-halfX, -4, -halfZ),
    new THREE.Vector3(halfX, topY + 6, halfZ),
  );
  geo.boundingSphere = new THREE.Sphere(
    new THREE.Vector3(0, topY * 0.5, 0),
    Math.hypot(halfX, topY * 0.5 + 6, halfZ),
  );

  const mat = track(
    new THREE.LineBasicMaterial({
      color: 0xd0e9f7,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    }),
  );
  const lines = new THREE.LineSegments(geo, mat);
  lines.frustumCulled = false;
  lines.visible = false;

  let prevTimeSec = -1;

  return {
    points: lines,
    setDensityScale(scale: number): void {
      activeCount = Math.max(240, Math.min(count, Math.round(count * scale)));
      geo.setDrawRange(0, activeCount * 2);
    },
    update(timeSec: number, rainIntensity: number, windStrength = 0.45, windDirectionRad = 0.42): void {
      const visible = rainIntensity > 0.04;
      lines.visible = visible;
      if (!visible) {
        prevTimeSec = timeSec;
        return;
      }

      const rawDt = prevTimeSec < 0 ? 0.016 : timeSec - prevTimeSec;
      prevTimeSec = timeSec;
      const dt = Math.max(0, Math.min(maxDt, rawDt));

      mat.opacity = 0.16 + Math.min(1, rainIntensity) * 0.54;
      const windMag = 2.6 + windStrength * 8.4;
      const windVx = Math.cos(windDirectionRad) * windMag;
      const windVz = Math.sin(windDirectionRad) * windMag;

      for (let i = 0; i < activeCount; i++) {
        const sp = speedScale[i];
        const fallVel = (fallSpeedBase + rainIntensity * 12.0) * sp;
        let x = baseX[i] + windVx * sp * dt;
        let y = dropY[i] - fallVel * dt;
        let z = baseZ[i] + windVz * sp * dt;

        if (y < 0) {
          y = topY + (y % topY);
          x = (rainHash(i * 3.17 + timeSec * 0.13) - 0.5) * spanX;
          z = (rainHash(i * 7.91 + timeSec * 0.17) - 0.5) * spanZ;
        }
        if (x > spanX * 0.5) x -= spanX;
        if (x < -spanX * 0.5) x += spanX;
        if (z > spanZ * 0.5) z -= spanZ;
        if (z < -spanZ * 0.5) z += spanZ;

        baseX[i] = x;
        dropY[i] = y;
        baseZ[i] = z;

        const len = streakLen[i] * (0.72 + rainIntensity * 0.58);
        const invSpeed = len / fallVel;
        const p = i * 6;
        positions[p] = x;
        positions[p + 1] = y;
        positions[p + 2] = z;
        positions[p + 3] = x - windVx * sp * invSpeed;
        positions[p + 4] = y + len;
        positions[p + 5] = z - windVz * sp * invSpeed;
      }

      posAttr.needsUpdate = true;
    },
  };
}

/** Lightweight pooled rain impact ripples around the player on terrain, roads, roofs & water. */
function buildRainRipplePool(
  world: IslandWorld,
  track: <T extends { dispose: () => void }>(item: T) => T,
): {
  group: THREE.Group;
  setDensityScale: (scale: number) => void;
  update: (timeSec: number, rainIntensity: number, px: number, pz: number) => void;
} {
  const maxRipples = 36;
  let activeRipples = maxRipples;
  const group = new THREE.Group();
  const geo = track(new THREE.RingGeometry(0.18, 0.28, 12));
  geo.rotateX(-Math.PI * 0.5);
  const mat = track(
    new THREE.MeshBasicMaterial({
      color: 0xdcf0fb,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  );

  const items: Array<{ mesh: THREE.Mesh; phase: number; ox: number; oz: number }> = [];
  for (let i = 0; i < maxRipples; i++) {
    const m = new THREE.Mesh(geo, mat);
    m.visible = false;
    group.add(m);
    items.push({
      mesh: m,
      phase: rainHash(i * 4.31) * 1.0,
      ox: (rainHash(i * 2.13 + 1) - 0.5) * 30,
      oz: (rainHash(i * 6.77 + 2) - 0.5) * 30,
    });
  }

  return {
    group,
    setDensityScale(scale: number): void {
      activeRipples = Math.max(10, Math.round(maxRipples * scale));
    },
    update(timeSec: number, rainIntensity: number, px: number, pz: number): void {
      const show = rainIntensity > 0.1;
      group.visible = show;
      if (!show) return;
      mat.opacity = Math.min(0.55, 0.14 + rainIntensity * 0.36);
      for (let i = 0; i < maxRipples; i++) {
        const it = items[i];
        if (i >= activeRipples) {
          it.mesh.visible = false;
          continue;
        }
        const cycle = (timeSec * (1.2 + rainIntensity * 0.7) + it.phase) % 1;
        it.mesh.visible = true;
        if (cycle < 0.08) {
          it.ox = (rainHash(i * 2.13 + Math.floor(timeSec * 3)) - 0.5) * 28;
          it.oz = (rainHash(i * 6.77 + Math.floor(timeSec * 3)) - 0.5) * 28;
        }
        const wx = px + it.ox;
        const wz = pz + it.oz;
        const wy = Math.max(SEA_LEVEL + 0.06, world.heightAt(wx, wz) + 0.16);
        it.mesh.position.set(wx, wy, wz);
        const s = 0.4 + cycle * 2.4;
        it.mesh.scale.set(s, 1, s);
      }
    },
  };
}

/** Lightweight pooled foot-contact mud/water splash particles (strictly walk/run triggered). */
function buildFootSplashPool(track: <T extends { dispose: () => void }>(item: T) => T): {
  group: THREE.Group;
  spawn: (x: number, y: number, z: number, kind: 'mud' | 'water' | 'wetSand') => void;
  update: (dtSec: number) => void;
} {
  const count = 42;
  const group = new THREE.Group();
  const geo = track(new THREE.SphereGeometry(0.065, 5, 4));
  const mudMat = track(new THREE.MeshBasicMaterial({ color: 0x5c4631, transparent: true, opacity: 0.85 }));
  const waterMat = track(new THREE.MeshBasicMaterial({ color: 0xdff4ff, transparent: true, opacity: 0.82 }));
  const sandMat = track(new THREE.MeshBasicMaterial({ color: 0x9c8663, transparent: true, opacity: 0.8 }));

  type Drop = { mesh: THREE.Mesh; vx: number; vy: number; vz: number; life: number; maxLife: number };
  const drops: Drop[] = [];
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(geo, waterMat);
    m.visible = false;
    group.add(m);
    drops.push({ mesh: m, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.35 });
  }
  let cursor = 0;

  return {
    group,
    spawn(x: number, y: number, z: number, kind: 'mud' | 'water' | 'wetSand'): void {
      const mat = kind === 'mud' ? mudMat : kind === 'wetSand' ? sandMat : waterMat;
      const burst = 6;
      for (let i = 0; i < burst; i++) {
        const d = drops[cursor];
        cursor = (cursor + 1) % count;
        const angle = (i / burst) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
        const speed = 0.75 + Math.random() * 0.85;
        d.mesh.material = mat;
        d.mesh.position.set(x + Math.cos(angle) * 0.16, y + 0.08, z + Math.sin(angle) * 0.16);
        d.mesh.scale.setScalar(kind === 'mud' ? 0.95 : 0.8);
        d.mesh.visible = true;
        d.vx = Math.cos(angle) * speed;
        d.vy = 1.4 + Math.random() * 0.9;
        d.vz = Math.sin(angle) * speed;
        d.life = 0.28 + Math.random() * 0.12;
        d.maxLife = d.life;
      }
    },
    update(dtSec: number): void {
      const dt = Math.min(0.05, Math.max(0, dtSec));
      for (let i = 0; i < count; i++) {
        const d = drops[i];
        if (d.life <= 0) continue;
        d.life -= dt;
        if (d.life <= 0) {
          d.mesh.visible = false;
          continue;
        }
        d.vy -= 7.8 * dt;
        d.mesh.position.x += d.vx * dt;
        d.mesh.position.y += d.vy * dt;
        d.mesh.position.z += d.vz * dt;
        d.mesh.scale.setScalar(Math.max(0.2, d.life / d.maxLife));
      }
    },
  };
}



function buildSkyDome(track: <T extends { dispose: () => void }>(item: T) => T): {
  mesh: THREE.Mesh;
  updateAtmosphere: (lighting: LightingSnapshot) => void;
} {
  // Smooth high-segment dome (64x36) kept strictly inside camera.far (1300) and centered on camera in vertex shader
  // so horizon gradients have zero polygonal kinks, zero parallax, and zero far-plane clipping at island edges.
  const geo = track(new THREE.SphereGeometry(1050, 64, 36));
  const uniforms = {
    uZenith: { value: new THREE.Color(0x2f88d6) },
    uHorizon: { value: new THREE.Color(0xc5e7f7) },
    uSunColor: { value: new THREE.Color(0xfff5dc) },
    uSunDir: { value: new THREE.Vector3(0.3, 0.9, 0.3).normalize() },
    uSunVisible: { value: 1.0 },
    uOvercast: { value: 0.0 },
    uDayRatio: { value: 1.0 },
    uLightning: { value: 0.0 },
  };
  const mat = track(
    new THREE.ShaderMaterial({
      uniforms,
      side: THREE.BackSide,
      depthTest: false,
      depthWrite: false,
      fog: false,
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = position;
          // Anchor dome to active camera so sun direction stays true & never clips camera.far.
          vec4 mvPosition = viewMatrix * vec4(position + cameraPosition, 1.0);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform vec3 uZenith;
        uniform vec3 uHorizon;
        uniform vec3 uSunColor;
        uniform vec3 uSunDir;
        uniform float uSunVisible;
        uniform float uOvercast;
        uniform float uDayRatio;
        uniform float uLightning;
        varying vec3 vDir;

        void main() {
          vec3 dir = normalize(vDir);
          vec3 sunN = normalize(uSunDir);
          float h = clamp(dir.y, 0.0, 1.0);

          // Rayleigh vertical sky gradient with smooth horizon haze band.
          float grad = pow(max(h, 1e-4), 0.56);
          vec3 sky = mix(uHorizon, uZenith, grad);
          float horizonBand = exp(-max(dir.y, 0.0) * 10.5);
          sky = mix(sky, uHorizon * (0.96 + 0.08 * uDayRatio), horizonBand * 0.44);

          // Below-horizon soft bounce so water/low pitch edges never show hard seams.
          if (dir.y < 0.0) {
            sky = mix(uHorizon * 0.9, uZenith * 0.38, clamp(-dir.y * 2.8, 0.0, 1.0));
          }

          // Smooth horizon visibility (no binary snap at sunrise/sunset) & clear sky mask.
          float horizonVis = smoothstep(-0.05, 0.045, sunN.y) * uSunVisible;
          float aboveHorizon = smoothstep(-0.006, 0.018, dir.y);
          float clearMask = (1.0 - smoothstep(0.12, 0.95, uOvercast)) * horizonVis;
          float elevLow = 1.0 - clamp(sunN.y * 1.55, 0.0, 1.0);

          // Precision-safe chord-length angular distance to sun (eliminates FP16 cos(theta) ~ 1.0 quantization
          // that caused polygonal/stair-stepped edges on mobile GPUs!).
          float chord = length(dir - sunN);
          float sunDot = max(dot(dir, sunN), 0.0);

          // Smooth atmospheric Mie scattering + sunrise/sunset horizon azimuth warmth (C-infinity falloff, zero rings).
          float wideAzimuth = pow(max(sunDot, 1e-4), 3.2) * exp(-abs(dir.y) * 5.0) * (0.12 + elevLow * 0.32) * (1.0 - uOvercast * 0.72) * horizonVis;
          float mieMid = (0.16 + elevLow * 0.14) / (1.0 + chord * chord * 22.0) * clearMask;
          // Tight natural atmospheric aureole right around the sun disc.
          float innerAureole = (exp(-chord * 44.0) * 0.58 + exp(-chord * 15.0) * 0.18) * clearMask * mix(0.35, 1.0, aboveHorizon);

          // Soft diffused sunlight patch through overcast / monsoon clouds (never punches hard circle through storm clouds).
          float cloudDiffused = exp(-chord * 4.2) * 0.18 * uOvercast * horizonVis * aboveHorizon;

          // Compact realistic solar disc (~1.6 deg angular diameter) with soft atmospheric limb darkening & HDR core
          // so ACESFilmicToneMapping rolls off cleanly into luminous warm-white without flat clipped edges.
          float sunRadius = 0.0142 + elevLow * 0.0014;
          float edgeSoft = mix(0.0022, 0.0085, uOvercast) + elevLow * 0.0016;
          float discMask = (1.0 - smoothstep(sunRadius - edgeSoft * 0.35, sunRadius + edgeSoft * 1.35, chord)) * aboveHorizon;
          float rNorm = clamp(chord / sunRadius, 0.0, 1.0);
          float mu = sqrt(max(1.0 - rNorm * rNorm, 0.0));
          float limb = 0.42 + 0.58 * pow(max(mu, 1e-4), 0.52);
          float discVis = (1.0 - smoothstep(0.18, 0.88, uOvercast)) * horizonVis;
          float discEnergy = discMask * limb * (2.65 - elevLow * 0.45) * discVis;

          // Slightly warmer limb/glow, crisp warm-white core.
          vec3 coreCol = mix(uSunColor, vec3(1.0, 0.985, 0.945), (1.0 - elevLow * 0.72) * mu * 0.65);
          sky += uSunColor * (wideAzimuth + mieMid + innerAureole + cloudDiffused) + coreCol * discEnergy;

          // Subtle storm lightning sheet illumination across overcast sky.
          sky += vec3(0.75, 0.86, 1.0) * (uLightning * (0.28 + 0.25 * horizonBand));

          gl_FragColor = vec4(sky, 1.0);

          // Match renderer ACESFilmicToneMapping & SRGBColorSpace so sky/sun align with terrain, fog & clouds
          // without linear-output hard-clipping rings.
          #include <tonemapping_fragment>
          #include <colorspace_fragment>

          // Micro Interleaved Gradient Noise dither (+-0.48/255) eliminates 8-bit sky/halo contour banding.
          float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
          gl_FragColor.rgb = clamp(gl_FragColor.rgb + ign * (0.96 / 255.0), 0.0, 1.0);
        }
      `,
    }),
  );
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -100;

  const updateAtmosphere = (lighting: LightingSnapshot): void => {
    uniforms.uZenith.value.setHex(lighting.skyZenith);
    uniforms.uHorizon.value.setHex(lighting.skyHorizon);
    uniforms.uSunColor.value.setHex(lighting.sunColor);
    const sd = lighting.sunDirection;
    uniforms.uSunDir.value.set(sd.x, sd.y, sd.z);
    if (uniforms.uSunDir.value.lengthSq() > 1e-6) {
      uniforms.uSunDir.value.normalize();
    } else {
      uniforms.uSunDir.value.set(0.3, 0.9, 0.3).normalize();
    }
    // Keep uSunVisible continuously driven by elevation so sunrise/sunset never pops abruptly.
    const smoothVis = Math.max(0, Math.min(1, (uniforms.uSunDir.value.y + 0.055) / 0.1));
    uniforms.uSunVisible.value = smoothVis;
    const overcast = Math.max(
      0,
      Math.min(1, (lighting.cloudCoverage - 0.5) / 0.46 + lighting.rainIntensity * 0.35),
    );
    uniforms.uOvercast.value = overcast;
    uniforms.uDayRatio.value = lighting.dayRatio;
    uniforms.uLightning.value = lighting.lightningFlash;
  };
  return { mesh, updateAtmosphere };
}

export type IslandSceneHandle = {
  update: (
    timeSec: number,
    lighting: LightingSnapshot,
    playerPos?: { x: number; z: number },
    guards?: readonly GuardVisualState[],
    fruits?: readonly FruitInstance[],
    stones?: readonly ThrownStone[],
  ) => void;
  setQuality: (profile: QualityProfile) => void;
  triggerFootSplash: (x: number, y: number, z: number, kind: 'mud' | 'water' | 'wetSand') => void;
  dispose: () => void;
};

export function createIslandScene(
  scene: THREE.Scene,
  world: IslandWorld,
  maxAnisotropy = 4,
  supportsVertexTextures = true,
): IslandSceneHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // Atmospheric Rayleigh/Mie sky dome with crisp integrated sun disc, soft feathered clouds, rain, ripples & splashes.
  const sky = buildSkyDome(track);
  group.add(sky.mesh);

  const clouds = buildSoftCloudCanopy(track);
  group.add(clouds.group);

  const rain = buildRainSystem(track);
  group.add(rain.points);

  const rainRipples = buildRainRipplePool(world, track);
  group.add(rainRipples.group);

  const footSplashes = buildFootSplashPool(track);
  group.add(footSplashes.group);

  // Synchronized dynamic shoreline, monsoon weather & wind uniforms shared across ocean, terrain, rocks, roads & foliage.
  const shoreline = track(createShorelineInteraction((x, z) => world.terrainHeightAt(x, z), WORLD_TERRAIN_SIZE));
  const weatherUniforms = createWeatherUniforms();
  const wind = createWindUniforms();

  // High-detail terrain with integrated Sitakunda & Khagrachhari ranges + PBR sand ripples & per-surface monsoon wetness.
  const terrain = buildTerrainMesh(world, shoreline, weatherUniforms, maxAnisotropy, track);
  group.add(terrain);

  // Realistic Bangladeshi paved roads by category (PBR normal/roughness + dynamic wet asphalt & puddles).
  const roadCategories: RoadCategory[] = ['highway', 'urban', 'secondary', 'rural', 'access'];
  const roadMaterials = new Map<RoadCategory, THREE.MeshStandardMaterial>();
  for (const cat of roadCategories) {
    const pbr = track(createAsphaltRoadPBRTextures(cat, maxAnisotropy));
    roadMaterials.set(cat, track(createWetAsphaltMaterial(pbr, weatherUniforms, cat === 'rural')));
  }
  const curbMat = track(new THREE.MeshStandardMaterial({ color: 0xcbc7be, roughness: 0.85 }));
  const sidewalkMat = track(new THREE.MeshStandardMaterial({ color: 0x9c988f, roughness: 0.9 }));
  const shoulderMat = track(new THREE.MeshStandardMaterial({ color: 0x867458, roughness: 0.96, polygonOffset: true, polygonOffsetFactor: 0 }));
  const drainMat = track(new THREE.MeshStandardMaterial({ color: 0x5c5b55, roughness: 0.72 }));
  const zebraTex = track(createZebraCrossingTexture());
  zebraTex.anisotropy = maxAnisotropy;
  const zebraMat = track(new THREE.MeshBasicMaterial({ map: zebraTex, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false }));
  const breakerMat = track(new THREE.MeshStandardMaterial({ color: 0xd9a82b, roughness: 0.65 }));

  for (const r of world.structures.pavedRoads) {
    const mat = roadMaterials.get(r.category) ?? roadMaterials.get('secondary')!;
    group.add(buildPavedRoadMesh(r, world, mat, curbMat, sidewalkMat, shoulderMat, drainMat, zebraMat, breakerMat, track));
  }
  for (const sign of world.structures.roadSigns) {
    group.add(buildRoadSign(sign, track));
  }
  group.add(buildDolphinMorLandmark(world.structures.dolphinMor, world, maxAnisotropy, track));

  // Animated GLSL freshwater rivers, East Tidal Channel, estuarine transitions & all 3 bridges.
  const waterShared = createWaterShaderSharedUniforms();
  const river = buildRiverRibbon(waterShared, track);
  group.add(river.mesh);
  group.add(buildBridgeGroup(track));

  const eastChannel = buildEastChannelRibbon(waterShared, track);
  group.add(eastChannel.mesh);
  group.add(buildBoxBridgeGroup(world.structures.eastChannelBridge, track));
  group.add(buildAngledSeaBridgeGroup(world.structures.largeIslandBridge, track));

  // Shared wet coastal/mountain rock material created early so waterfall ledges & overlook reuse it cleanly.
  const rockTexSet = track(createCoastalRockPBRTextures(maxAnisotropy, 2));
  const wetRockMat = track(createWetCoastalRockMaterial(shoreline, rockTexSet, weatherUniforms));

  // New expanded landmarks: Airport runway/apron/aircraft, provisional Railway Station tracks, Multi-stage Waterfall, Crashed Aircraft.
  group.add(buildAirportGroup(world.structures.airport, maxAnisotropy, track));
  group.add(buildRailwayTrackGroup(world.structures.railwayStation, track));
  const waterfallVisual = buildWaterfallGroup(world.structures.waterfall, world, wetRockMat, waterShared, track);
  group.add(waterfallVisual.group);
  const crashVisual = buildCrashedAircraftGroup(world.structures.crashedAircraft, track);
  group.add(crashVisual.group);

  // Army Camp open gate perimeter + buildings + Saint Martin jetty.
  const armyPerimeter = buildArmyPerimeter(world, track);
  group.add(armyPerimeter.group);
  const gateClosedX = world.structures.armyGate.cx;
  let gateSlide = world.isGateOpen(world.structures.armyGate.id) ? 1 : 0;

  // Composite armed military guard meshes flanking the open Army Camp entrance.
  const guardRigs = new Map<string, { def: ArmyGuardDef; rig: HumanoidRig }>();
  for (const gd of world.structures.armyGuards) {
    const rig = createHumanoidRig({
      suitHex: 0x4c5840,
      vestHex: 0x2f362a,
      skinHex: 0xc4956e,
      helmetHex: 0x3b4434,
      visorHex: 0x1b222c,
      withRifle: true,
      withBackpack: false,
    });
    rig.group.position.set(gd.cx, gd.baseY, gd.cz);
    rig.group.rotation.y = gd.yaw;
    group.add(rig.group);
    guardRigs.set(gd.id, { def: gd, rig });
  }

  for (const b of world.structures.buildings) {
    group.add(buildDetailedBuilding(b, track));
  }

  // Two distinct architectural dome-topped summit observatory/watch-room buildings (NOT temples!).
  for (const sb of world.summitBuildings) {
    group.add(buildSummitDomeBuilding(sb, track));
  }

  const j = world.structures.jetty;
  const jettyDeck = new THREE.Mesh(
    track(new THREE.BoxGeometry(j.length, 0.28, j.width)),
    track(new THREE.MeshStandardMaterial({ color: 0x7a5c3d, roughness: 0.88 })),
  );
  jettyDeck.position.set(j.cx, j.baseY, j.cz);
  jettyDeck.rotation.y = j.yaw;
  group.add(jettyDeck);

  // Composite rounded abandoned vehicles, street props & beach furniture.
  for (const v of world.structures.vehicles) group.add(buildCompositeVehicle(v, track));
  for (const sp of world.structures.streetProps) group.add(buildStreetProp(sp, track));
  group.add(buildBeachFurniture(world.structures.beachFurniture, world, track));

  // Advanced Gerstner-wave Bay of Bengal ocean shader synchronized with shoreline wet sand!
  const ocean = track(createWaterSurface(shoreline, supportsVertexTextures));
  group.add(ocean.mesh);

  // Integrated Bay of Bengal / Saint Martin underwater ecosystem (reef boulders, pebbles,
  // swaying seagrass/algae, schooling fish with GPU tail swim, & articulated intertidal crabs).
  const underwater = track(createUnderwaterEcosystem(world, maxAnisotropy, 16));
  group.add(underwater.group);

  // Shared species-specific PBR bark maps (128x256 seamless albedo + tangent normal + roughness)
  // with cracks, fissures, leaf scars, knots & lower moss aging for mobile GPU efficiency.
  const palmBarkPBR = track(createTropicalBarkPBRSet('palm', maxAnisotropy));
  const furrowedBarkPBR = track(createTropicalBarkPBRSet('furrowed', maxAnisotropy));
  const banyanBarkPBR = track(createTropicalBarkPBRSet('banyan', maxAnisotropy));
  const jackfruitBarkPBR = track(createTropicalBarkPBRSet('jackfruit', maxAnisotropy));
  const paleArjunBarkPBR = track(createTropicalBarkPBRSet('paleArjun', maxAnisotropy));

  const makeBarkMat = (pbr: typeof palmBarkPBR, normalScale = 1.15) =>
    track(
      new THREE.MeshStandardMaterial({
        map: pbr.map,
        normalMap: pbr.normalMap,
        normalScale: new THREE.Vector2(normalScale, normalScale),
        roughnessMap: pbr.roughnessMap,
        roughness: 1.0,
        metalness: 0.02,
      }),
    );

  const palmTrunkMat = makeBarkMat(palmBarkPBR, 1.05);
  const furrowedBarkMat = makeBarkMat(furrowedBarkPBR, 1.25);
  const banyanBarkMat = makeBarkMat(banyanBarkPBR, 1.3);
  const jackfruitBarkMat = makeBarkMat(jackfruitBarkPBR, 1.25);
  const paleArjunBarkMat = makeBarkMat(paleArjunBarkPBR, 1.15);

  // Collect every existing tree footprint for one shared soft dappled ground contact shadow pass.
  const contactShadows: Array<{ x: number; y: number; z: number; radius: number }> = [];
  const pushShadow = (p: PropPlacement, baseRadius: number) => {
    contactShadows.push({ x: p.x, y: p.y + 0.06, z: p.z, radius: baseRadius * p.scale });
  };

  // Natural Coconut Palms: 3 distinct bent/upright/swept variants with root flare, PBR ringed bark,
  // asymmetrical 14-frond 3-tier feathered crowns, 3D central rachis ribs, coconuts, translucency & wind sway.
  const palmFrondTex = track(createPalmFrondTexture());
  palmFrondTex.anisotropy = maxAnisotropy;
  const palmFrondMat = track(
    applyFoliageShader(
      new THREE.MeshStandardMaterial({ map: palmFrondTex, alphaTest: 0.36, side: THREE.DoubleSide, roughness: 0.68 }),
      wind,
      {
        heightRef: 11.0,
        amplitude: 0.28,
        trunkAmp: 0.08,
        speed: 1.45,
        translucency: 0.55,
        translucencyColor: 0xaad459,
        aoStrength: 0.22,
        aoBaseY: 6.2,
        key: 'coxs-palm-wind-v2',
      },
    ),
  );
  const palmRachisMat = track(
    applyFoliageShader(
      new THREE.MeshStandardMaterial({ color: 0x5c6d36, roughness: 0.8 }),
      wind,
      {
        heightRef: 11.0,
        amplitude: 0.28,
        trunkAmp: 0.08,
        speed: 1.45,
        key: 'coxs-palm-rachis-v1',
      },
    ),
  );
  const coconutMat = track(new THREE.MeshStandardMaterial({ color: 0x5c3e1e, roughness: 0.85 }));

  const splitByThird = (list: readonly PropPlacement[]) => {
    const out: PropPlacement[][] = [[], [], []];
    list.forEach((p, idx) => out[idx % 3].push(p));
    return out;
  };

  for (const [variant, list] of splitByThird(world.props.palms).entries()) {
    if (list.length === 0) continue;
    const { geometry: trunkGeo, crownTip } = buildNaturalPalmTrunk(variant);
    track(trunkGeo);
    const trunks = track(new THREE.InstancedMesh(trunkGeo, palmTrunkMat, list.length));
    trunks.castShadow = true;
    trunks.receiveShadow = true;
    applyInstances(trunks, list, [0xffffff, 0xeadbc7, 0xf4eadc]);
    group.add(trunks);

    const crowns = track(new THREE.InstancedMesh(track(buildNaturalPalmCrown(crownTip, variant)), palmFrondMat, list.length));
    crowns.castShadow = true;
    crowns.receiveShadow = true;
    applyInstances(crowns, list, [0xffffff, 0xdcf2cf, 0xe8f6df]);
    group.add(crowns);

    const rachis = track(new THREE.InstancedMesh(track(buildNaturalPalmRachis(crownTip, variant)), palmRachisMat, list.length));
    applyInstances(rachis, list, [0xffffff, 0xdae6c2]);
    group.add(rachis);

    const nuts = track(new THREE.InstancedMesh(track(buildPalmCoconutCluster(crownTip)), coconutMat, list.length));
    applyInstances(nuts, list, []);
    group.add(nuts);

    for (const p of list) pushShadow(p, 2.85);
  }

  // Separate realistic Jhau Bon (Casuarina): PBR furrowed bark, exposed buttress roots, slender forked
  // branching trunks & curved V-folded weeping needle sprays with backlit translucency.
  const casuarinaTex = track(createCasuarinaNeedleTexture());
  casuarinaTex.anisotropy = maxAnisotropy;
  if (world.props.casuarinas.length > 0) {
    const jhau = buildRealisticJhauTree();
    track(jhau.trunkGeo);
    track(jhau.canopyGeo);
    const trunks = track(new THREE.InstancedMesh(jhau.trunkGeo, furrowedBarkMat, world.props.casuarinas.length));
    trunks.castShadow = true;
    trunks.receiveShadow = true;
    applyInstances(trunks, world.props.casuarinas, [0xffffff, 0xe6d8c8, 0xd9cab8]);
    group.add(trunks);

    const jhauLeafMat = track(
      applyFoliageShader(
        new THREE.MeshStandardMaterial({ map: casuarinaTex, alphaTest: 0.28, side: THREE.DoubleSide, roughness: 0.78 }),
        wind,
        {
          heightRef: 11.5,
          amplitude: 0.24,
          trunkAmp: 0.06,
          speed: 1.75,
          translucency: 0.45,
          translucencyColor: 0x90be65,
          aoStrength: 0.26,
          aoBaseY: 3.0,
          key: 'coxs-jhau-wind-v2',
        },
      ),
    );
    const crowns = track(new THREE.InstancedMesh(jhau.canopyGeo, jhauLeafMat, world.props.casuarinas.length));
    crowns.castShadow = true;
    crowns.receiveShadow = true;
    applyInstances(crowns, world.props.casuarinas, [0xffffff, 0xd3edd2, 0xe0f3dc]);
    group.add(crowns);

    for (const p of world.props.casuarinas) pushShadow(p, 2.65);
  }

  // Iconic Bangladeshi Banyan (Bot): buttressed multi-stem PBR trunk, heavy asymmetric spreading boughs,
  // 12 curved aerial prop roots anchored to soil & layered umbrella tiers of veined curved 3D leaf sprays.
  const banyanLeafTex = track(createBroadleafClusterTexture('banyan'));
  banyanLeafTex.anisotropy = maxAnisotropy;
  if (world.props.banyans.length > 0) {
    const banyan = buildBanyanTree();
    track(banyan.trunkGeo);
    track(banyan.canopyGeo);
    const trunks = track(new THREE.InstancedMesh(banyan.trunkGeo, banyanBarkMat, world.props.banyans.length));
    trunks.castShadow = true;
    trunks.receiveShadow = true;
    applyInstances(trunks, world.props.banyans, [0xffffff, 0xeadfd0, 0xded2c2]);
    group.add(trunks);

    const banyanLeafMat = track(
      applyFoliageShader(
        new THREE.MeshStandardMaterial({ map: banyanLeafTex, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.76 }),
        wind,
        {
          heightRef: 8.6,
          amplitude: 0.14,
          trunkAmp: 0.025,
          speed: 1.32,
          translucency: 0.42,
          translucencyColor: 0x8bc04a,
          aoStrength: 0.34,
          aoBaseY: 3.4,
          key: 'coxs-banyan-leaf-v1',
        },
      ),
    );
    const crowns = track(new THREE.InstancedMesh(banyan.canopyGeo, banyanLeafMat, world.props.banyans.length));
    crowns.castShadow = true;
    crowns.receiveShadow = true;
    applyInstances(crowns, world.props.banyans, [0xffffff, 0xd8f0cb, 0xcbe8c2]);
    group.add(crowns);

    for (const p of world.props.banyans) pushShadow(p, 5.4);
  }

  // Ultra-dense Bangladeshi Bamboo Thickets with subtle culm sway, backlit leaf translucency & canopy AO.
  if (world.props.bamboo.length > 0) {
    const thicket = buildBambooThicketGeometry();
    track(thicket.culmGeo);
    track(thicket.leafGeo);
    const culmMat = track(
      applyFoliageShader(
        new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.04 }),
        wind,
        {
          heightRef: 9.2,
          amplitude: 0.16,
          trunkAmp: 0.06,
          speed: 1.48,
          aoStrength: 0.25,
          aoBaseY: 0.4,
          key: 'coxs-bamboo-culm-wind-v1',
        },
      ),
    );
    const culms = track(new THREE.InstancedMesh(thicket.culmGeo, culmMat, world.props.bamboo.length));
    culms.castShadow = true;
    culms.receiveShadow = true;
    applyInstances(culms, world.props.bamboo, [0xffffff, 0xe8f2d8, 0xd9e8c8], -0.15);
    group.add(culms);

    const bambooLeafMat = track(
      applyFoliageShader(
        new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.76 }),
        wind,
        {
          heightRef: 9.2,
          amplitude: 0.28,
          trunkAmp: 0.06,
          speed: 1.85,
          translucency: 0.6,
          translucencyColor: 0xb0d95a,
          aoStrength: 0.22,
          aoBaseY: 2.5,
          key: 'coxs-bamboo-leaf-wind-v2',
        },
      ),
    );
    const leaves = track(new THREE.InstancedMesh(thicket.leafGeo, bambooLeafMat, world.props.bamboo.length));
    leaves.castShadow = true;
    leaves.receiveShadow = true;
    applyInstances(leaves, world.props.bamboo, [0xffffff, 0xe5f5d5, 0xd5eac2], -0.15);
    group.add(leaves);

    for (const p of world.props.bamboo) pushShadow(p, 2.75);
  }

  // Coastal Keya (Pandanus): radiating stilt aerial prop roots + curved V-folded wind-swaying sword blades.
  if (world.props.keya.length > 0) {
    const keya = buildKeyaTree();
    track(keya.rootGeo);
    track(keya.bladeGeo);
    const keyaRoots = track(new THREE.InstancedMesh(keya.rootGeo, banyanBarkMat, world.props.keya.length));
    keyaRoots.castShadow = true;
    keyaRoots.receiveShadow = true;
    applyInstances(keyaRoots, world.props.keya, [0xffffff, 0xe6d8c8]);
    group.add(keyaRoots);

    const keyaBladeMat = track(
      applyFoliageShader(
        new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.74 }),
        wind,
        {
          heightRef: 3.1,
          amplitude: 0.16,
          speed: 1.95,
          translucency: 0.45,
          translucencyColor: 0xa2cf58,
          aoStrength: 0.18,
          aoBaseY: 0.5,
          key: 'coxs-keya-blade-v1',
        },
      ),
    );
    const keyaBlades = track(new THREE.InstancedMesh(keya.bladeGeo, keyaBladeMat, world.props.keya.length));
    keyaBlades.castShadow = true;
    keyaBlades.receiveShadow = true;
    applyInstances(keyaBlades, world.props.keya, [0xffffff, 0xdef0cf, 0xd1e6c2]);
    group.add(keyaBlades);

    for (const p of world.props.keya) pushShadow(p, 1.45);
  }

  // 3 Distinct Bangladeshi Broadleaf Species replacing generic cylinder+blob trees (zero count inflation!):
  //   0 = Rain Tree (Samanea saman)
  //   1 = Koroi (Albizia procera)
  //   2 = Arjun (Terminalia arjuna)
  if (world.props.broadleaf.length > 0) {
    const broadleafSpecs: Array<{
      variant: 0 | 1 | 2;
      barkMat: THREE.MeshStandardMaterial;
      texVariant: 'rainTree' | 'koroi' | 'arjun';
      heightRef: number;
      shadowRadius: number;
      tintPalette: number[];
    }> = [
      {
        variant: 0,
        barkMat: furrowedBarkMat,
        texVariant: 'rainTree',
        heightRef: 7.5,
        shadowRadius: 3.9,
        tintPalette: [0xffffff, 0xe4f2d4, 0xd4eac6],
      },
      {
        variant: 1,
        barkMat: furrowedBarkMat,
        texVariant: 'koroi',
        heightRef: 9.0,
        shadowRadius: 3.25,
        tintPalette: [0xffffff, 0xe8f4d2, 0xd8ecbe],
      },
      {
        variant: 2,
        barkMat: paleArjunBarkMat,
        texVariant: 'arjun',
        heightRef: 9.6,
        shadowRadius: 3.35,
        tintPalette: [0xffffff, 0xd6eed0, 0xc7e5c4],
      },
    ];

    const splitBroadleaf = splitByThird(world.props.broadleaf);
    for (let i = 0; i < broadleafSpecs.length; i++) {
      const list = splitBroadleaf[i];
      if (list.length === 0) continue;
      const spec = broadleafSpecs[i];
      const tree = buildBroadleafSpeciesTree(spec.variant);
      track(tree.trunkGeo);
      track(tree.canopyGeo);

      const trunks = track(new THREE.InstancedMesh(tree.trunkGeo, spec.barkMat, list.length));
      trunks.castShadow = true;
      trunks.receiveShadow = true;
      applyInstances(trunks, list, [0xffffff, 0xeadfd0, 0xded2c2]);
      group.add(trunks);

      const leafTex = track(createBroadleafClusterTexture(spec.texVariant));
      leafTex.anisotropy = maxAnisotropy;
      const leafMat = track(
        applyFoliageShader(
          new THREE.MeshStandardMaterial({ map: leafTex, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.76 }),
          wind,
          {
            heightRef: spec.heightRef,
            amplitude: 0.16,
            trunkAmp: 0.04,
            speed: 1.38 + i * 0.11,
            translucency: 0.48,
            translucencyColor: i === 2 ? 0x82b84a : 0x99cc52,
            aoStrength: 0.32,
            aoBaseY: 3.2,
            key: `coxs-broadleaf-${spec.texVariant}-v1`,
          },
        ),
      );
      const crowns = track(new THREE.InstancedMesh(tree.canopyGeo, leafMat, list.length));
      crowns.castShadow = true;
      crowns.receiveShadow = true;
      applyInstances(crowns, list, spec.tintPalette);
      group.add(crowns);

      for (const p of list) pushShadow(p, spec.shadowRadius);
    }
  }

  // Realistic Bangladeshi Mango (Aam) trees: PBR furrowed bark, exposed buttress roots, curved 3D elongated
  // leaf sprays & exact branch-attached MANGO_FRUIT_ANCHORS alignment.
  const mangoLeafTex = track(createMangoLeafClusterTexture());
  mangoLeafTex.anisotropy = maxAnisotropy;
  if (world.props.mangoes.length > 0) {
    const mangoGeo = buildMangoTree();
    track(mangoGeo.trunkGeo);
    track(mangoGeo.canopyGeo);
    const mTrunks = track(new THREE.InstancedMesh(mangoGeo.trunkGeo, furrowedBarkMat, world.props.mangoes.length));
    mTrunks.castShadow = true;
    mTrunks.receiveShadow = true;
    applyInstances(mTrunks, world.props.mangoes, [0xffffff, 0xe8d9c8, 0xdcccb8]);
    group.add(mTrunks);

    const mLeafMat = track(
      applyFoliageShader(
        new THREE.MeshStandardMaterial({ map: mangoLeafTex, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.72 }),
        wind,
        {
          heightRef: 6.5,
          amplitude: 0.16,
          trunkAmp: 0.035,
          speed: 1.55,
          translucency: 0.5,
          translucencyColor: 0xa2d054,
          aoStrength: 0.28,
          aoBaseY: 2.6,
          key: 'coxs-mango-wind-v2',
        },
      ),
    );
    const mCrowns = track(new THREE.InstancedMesh(mangoGeo.canopyGeo, mLeafMat, world.props.mangoes.length));
    mCrowns.castShadow = true;
    mCrowns.receiveShadow = true;
    applyInstances(mCrowns, world.props.mangoes, [0xffffff, 0xdcf0cb, 0xe8f5d6]);
    group.add(mCrowns);

    for (const p of world.props.mangoes) pushShadow(p, 3.6);
  }

  // Realistic Bangladeshi Jackfruit (Kathal) trees: PBR moss-aged bark, exposed buttress roots, curved 3D
  // broad glossy leaf sprays & exact cauliflory JACKFRUIT_FRUIT_ANCHORS alignment.
  const jackLeafTex = track(createJackfruitLeafClusterTexture());
  jackLeafTex.anisotropy = maxAnisotropy;
  if (world.props.jackfruits.length > 0) {
    const jackGeo = buildJackfruitTree();
    track(jackGeo.trunkGeo);
    track(jackGeo.canopyGeo);
    const jTrunks = track(new THREE.InstancedMesh(jackGeo.trunkGeo, jackfruitBarkMat, world.props.jackfruits.length));
    jTrunks.castShadow = true;
    jTrunks.receiveShadow = true;
    applyInstances(jTrunks, world.props.jackfruits, [0xffffff, 0xe6d8c8, 0xd8c8b6]);
    group.add(jTrunks);

    const jLeafMat = track(
      applyFoliageShader(
        new THREE.MeshStandardMaterial({ map: jackLeafTex, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.66 }),
        wind,
        {
          heightRef: 7.0,
          amplitude: 0.13,
          trunkAmp: 0.03,
          speed: 1.38,
          translucency: 0.42,
          translucencyColor: 0x8cc248,
          aoStrength: 0.32,
          aoBaseY: 2.8,
          key: 'coxs-jackfruit-wind-v2',
        },
      ),
    );
    const jCrowns = track(new THREE.InstancedMesh(jackGeo.canopyGeo, jLeafMat, world.props.jackfruits.length));
    jCrowns.castShadow = true;
    jCrowns.receiveShadow = true;
    applyInstances(jCrowns, world.props.jackfruits, [0xffffff, 0xcce8c6, 0xd6edd0]);
    group.add(jCrowns);

    for (const p of world.props.jackfruits) pushShadow(p, 3.75);
  }

  // Single shared soft dappled ground contact shadow InstancedMesh beneath every existing tree.
  // Zero extra shadow-map passes — keeps 3–5 GB RAM mobile GPUs fast while anchoring roots firmly.
  if (contactShadows.length > 0) {
    const shadowTex = track(createTreeContactShadowTexture());
    const shadowGeo = track(new THREE.PlaneGeometry(2.0, 2.0));
    shadowGeo.rotateX(-Math.PI * 0.5);
    const shadowMat = track(
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.58,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );
    const shadowMesh = track(new THREE.InstancedMesh(shadowGeo, shadowMat, contactShadows.length));
    const sDummy = new THREE.Object3D();
    for (let i = 0; i < contactShadows.length; i++) {
      const s = contactShadows[i];
      sDummy.position.set(s.x, s.y, s.z);
      sDummy.rotation.set(0, (i * 2.39996) % (Math.PI * 2), 0);
      sDummy.scale.set(s.radius, 1, s.radius);
      sDummy.updateMatrix();
      shadowMesh.setMatrixAt(i, sDummy.matrix);
    }
    shadowMesh.instanceMatrix.needsUpdate = true;
    group.add(shadowMesh);
  }

  // Dynamic live interactive fruit instances (attached -> falling -> grounded -> collected) + stone projectile pool.
  const maxFruits = 380;
  const mangoFruitGeo = track(buildMangoFruitGeometry());
  const jackFruitGeo = track(buildJackfruitGeometry());
  const fruitMat = track(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0.04 }));
  const mangoFruitMesh = track(new THREE.InstancedMesh(mangoFruitGeo, fruitMat, maxFruits));
  const jackFruitMesh = track(new THREE.InstancedMesh(jackFruitGeo, fruitMat, maxFruits));
  mangoFruitMesh.count = 0;
  jackFruitMesh.count = 0;
  mangoFruitMesh.frustumCulled = false;
  jackFruitMesh.frustumCulled = false;
  group.add(mangoFruitMesh);
  group.add(jackFruitMesh);

  const stonePool: THREE.Mesh[] = [];
  const stoneGeo = track(new THREE.DodecahedronGeometry(0.11, 0));
  const stoneMat = track(new THREE.MeshStandardMaterial({ color: 0x6b6a66, roughness: 0.92 }));
  for (let i = 0; i < 8; i++) {
    const sm = new THREE.Mesh(stoneGeo, stoneMat);
    sm.visible = false;
    group.add(sm);
    stonePool.push(sm);
  }

  // Forest floor realism: hanging canopy vines, fallen leaf litter, fallen branches, exposed roots & dedicated damp ferns.
  if (world.props.hangingVines.length > 0) {
    const vineMat = track(
      applyWindSway(
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88 }),
        wind,
        { heightRef: 3.5, amplitude: 0.22, speed: 1.45, key: 'coxs-vine-wind-v1' },
      ),
    );
    const vines = track(new THREE.InstancedMesh(track(buildHangingVineGeometry()), vineMat, world.props.hangingVines.length));
    applyInstances(vines, world.props.hangingVines, [0x3d5c2b, 0x4b6e33, 0x2f4922]);
    group.add(vines);
  }

  if (world.props.exposedRoots.length > 0) {
    const roots = track(
      new THREE.InstancedMesh(
        track(buildExposedRootGeometry()),
        track(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 })),
        world.props.exposedRoots.length,
      ),
    );
    applyInstances(roots, world.props.exposedRoots, [0x5c4632, 0x4a3827, 0x6b523b]);
    group.add(roots);
  }

  if (world.props.fallenBranches.length > 0) {
    const branches = track(
      new THREE.InstancedMesh(
        track(buildFallenBranchGeometry()),
        track(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.94 })),
        world.props.fallenBranches.length,
      ),
    );
    branches.receiveShadow = true;
    applyInstances(branches, world.props.fallenBranches, [0x523f2c, 0x443424, 0x614b35]);
    group.add(branches);
  }

  let litterMesh: THREE.InstancedMesh | null = null;
  if (world.props.forestLitter.length > 0) {
    const litterTex = track(createForestLitterTexture());
    litterTex.anisotropy = maxAnisotropy;
    const litterMat = track(
      new THREE.MeshStandardMaterial({
        map: litterTex,
        transparent: true,
        opacity: 0.92,
        roughness: 0.94,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    );
    litterMesh = track(new THREE.InstancedMesh(track(buildForestLitterGeometry()), litterMat, world.props.forestLitter.length));
    applyInstances(litterMesh, world.props.forestLitter, [0xffffff, 0xe8dcc8, 0xd8cdb8], 0.04);
    group.add(litterMesh);
  }

  // 4 Distinct weathered multi-octave eroded boulder geometries with normal/roughness PBR maps
  // + dynamic intertidal wetness band synchronized with shorelineInteraction!
  const dryRockMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: rockTexSet.map,
      normalMap: rockTexSet.normalMap,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughnessMap: rockTexSet.roughnessMap,
      roughness: 0.96,
      metalness: 0.04,
    }),
  );
  const rockGeos = [
    track(buildErodedCoastalRock(1.7, 1.28, 0.76, 1.08)),
    track(buildErodedCoastalRock(4.3, 0.92, 0.92, 1.25)),
    track(buildErodedCoastalRock(9.1, 1.48, 0.58, 0.94)),
    track(buildErodedCoastalRock(13.5, 0.72, 0.54, 0.82)),
  ];

  for (const [gi, groupList] of splitByThird(world.props.rocks).entries()) {
    if (groupList.length === 0) continue;
    const m = track(new THREE.InstancedMesh(rockGeos[gi], dryRockMat, groupList.length));
    m.castShadow = true;
    m.receiveShadow = true;
    applyInstances(m, groupList, [0x827e75, 0x6f6b63, 0x918c81, 0x605d56], 0.28);
    group.add(m);
  }

  // Coastal & intertidal wet beach rocks (darken dynamically as waves wash over them!).
  for (const [gi, groupList] of splitByThird(world.props.beachRocks).entries()) {
    if (groupList.length === 0) continue;
    const m = track(new THREE.InstancedMesh(rockGeos[(gi + 1) % rockGeos.length], wetRockMat, groupList.length));
    m.castShadow = true;
    m.receiveShadow = true;
    applyInstances(m, groupList, [0x7c766c, 0x656159, 0x898276, 0x54514b], 0.22);
    group.add(m);
  }

  if (world.props.riverStones.length > 0) {
    const stones = track(new THREE.InstancedMesh(rockGeos[3], wetRockMat, world.props.riverStones.length));
    applyInstances(stones, world.props.riverStones, [0x7c7b72, 0x6b675c, 0x8d887a], 0.04);
    group.add(stones);
  }

  // Realistic 4-category tropical shrub system (replaces single solid icosahedron blob!):
  // - broadleaf, spreading, palmLike (young pandanus), jungle — 2 distinct structural variants each
  // - Shared PBR woody bark stems, alpha-cutout veined leaf sprays, sculpted 3D midribbed leaves
  // - Deterministic biome-aware classification, non-uniform size/proportion/color variation
  // - Root-anchored wind sway, interior AO, backlit translucency & zero-pixel GPU distance LOD
  const shrubQualityEntries: Array<{ mesh: THREE.InstancedMesh; total: number }> = [];
  if (world.props.bushes.length > 0) {
    const shrubCount = Math.min(world.props.bushes.length, SHRUB_INSTANCE_CEILING);
    const shrubBuckets: Record<ShrubCategory, Array<Array<{ prop: PropPlacement; index: number }>>> = {
      broadleaf: [[], []],
      spreading: [[], []],
      palmLike: [[], []],
      jungle: [[], []],
    };
    const shrubAllByCat: Record<ShrubCategory, Array<{ prop: PropPlacement; index: number }>> = {
      broadleaf: [],
      spreading: [],
      palmLike: [],
      jungle: [],
    };

    for (let i = 0; i < shrubCount; i++) {
      const prop = world.props.bushes[i];
      const cat = classifyShrubCategory(i, prop.tint, {
        elevation: prop.y + 0.1,
        slope: world.slopeAt(prop.x, prop.z),
        distFromCenter: Math.hypot(prop.x, prop.z),
        islandRadius: world.radius,
      });
      const variant = (i % 2) as 0 | 1;
      const entry = { prop, index: i };
      shrubBuckets[cat][variant].push(entry);
      shrubAllByCat[cat].push(entry);
    }

    // Shared bark material reusing furrowedBarkPBR (zero extra bark texture allocations on mobile).
    const shrubWoodMat = track(
      applyShrubShader(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: furrowedBarkPBR.map,
          normalMap: furrowedBarkPBR.normalMap,
          normalScale: new THREE.Vector2(0.85, 0.85),
          roughnessMap: furrowedBarkPBR.roughnessMap,
          roughness: 1.0,
          metalness: 0.02,
          vertexColors: true,
        }),
        wind,
        {
          heightRef: 1.45,
          amplitude: 0.075,
          speed: 1.65,
          fadeStart: 46.0,
          fadeEnd: 56.0,
          translucency: 0.0,
          aoStrength: 0.32,
          key: 'coxs-shrub-wood-v1',
        },
      ),
    );

    const shrubLeafMatNear = track(
      applyShrubShader(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          vertexColors: true,
          side: THREE.DoubleSide,
          roughness: 0.72,
          metalness: 0.0,
        }),
        wind,
        {
          heightRef: 1.45,
          amplitude: 0.115,
          speed: 1.78,
          fadeStart: 44.0,
          fadeEnd: 54.0,
          translucency: 0.44,
          aoStrength: 0.36,
          key: 'coxs-shrub-leaf-near-v1',
        },
      ),
    );

    const shrubLeafMatLod = track(
      applyShrubShader(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          vertexColors: true,
          side: THREE.DoubleSide,
          roughness: 0.78,
          metalness: 0.0,
        }),
        wind,
        {
          heightRef: 1.45,
          amplitude: 0.09,
          speed: 1.55,
          fadeInStart: 40.0,
          fadeInEnd: 52.0,
          fadeStart: 140.0,
          fadeEnd: 195.0,
          translucency: 0.25,
          aoStrength: 0.3,
          key: 'coxs-shrub-leaf-lod-v1',
        },
      ),
    );

    const shrubSprayTex: Record<'broadleaf' | 'spreading' | 'jungle', THREE.CanvasTexture> = {
      broadleaf: track(createShrubLeafClusterTexture('broadleaf')),
      spreading: track(createShrubLeafClusterTexture('spreading')),
      jungle: track(createShrubLeafClusterTexture('jungle')),
    };
    shrubSprayTex.broadleaf.anisotropy = maxAnisotropy;
    shrubSprayTex.spreading.anisotropy = maxAnisotropy;
    shrubSprayTex.jungle.anisotropy = maxAnisotropy;

    const makeSprayMat = (tex: THREE.CanvasTexture, key: string, lod: boolean) =>
      track(
        applyShrubShader(
          new THREE.MeshStandardMaterial({
            color: 0xffffff,
            map: tex,
            alphaTest: lod ? 0.32 : 0.36,
            vertexColors: true,
            side: THREE.DoubleSide,
            roughness: lod ? 0.8 : 0.74,
            metalness: 0.0,
          }),
          wind,
          lod
            ? {
                heightRef: 1.45,
                amplitude: 0.09,
                speed: 1.55,
                fadeInStart: 40.0,
                fadeInEnd: 52.0,
                fadeStart: 140.0,
                fadeEnd: 195.0,
                translucency: 0.24,
                aoStrength: 0.3,
                key,
              }
            : {
                heightRef: 1.45,
                amplitude: 0.115,
                speed: 1.78,
                fadeStart: 44.0,
                fadeEnd: 54.0,
                translucency: 0.38,
                aoStrength: 0.36,
                key,
              },
        ),
      );

    const shrubSprayNearMats = {
      broadleaf: makeSprayMat(shrubSprayTex.broadleaf, 'coxs-shrub-spray-bl-v1', false),
      spreading: makeSprayMat(shrubSprayTex.spreading, 'coxs-shrub-spray-sp-v1', false),
      jungle: makeSprayMat(shrubSprayTex.jungle, 'coxs-shrub-spray-jg-v1', false),
    };
    const shrubSprayLodMats = {
      broadleaf: makeSprayMat(shrubSprayTex.broadleaf, 'coxs-shrub-spray-bl-lod-v1', true),
      spreading: makeSprayMat(shrubSprayTex.spreading, 'coxs-shrub-spray-sp-lod-v1', true),
      jungle: makeSprayMat(shrubSprayTex.jungle, 'coxs-shrub-spray-jg-lod-v1', true),
    };

    const sDummy = new THREE.Object3D();
    const sColor = new THREE.Color();
    const populateShrubMesh = (
      mesh: THREE.InstancedMesh,
      items: ReadonlyArray<{ prop: PropPlacement; index: number }>,
      category: ShrubCategory,
      tintColor: boolean,
    ) => {
      for (let k = 0; k < items.length; k++) {
        const { prop, index } = items[k];
        const variant = (index % 2) as 0 | 1;
        const xf = computeShrubInstanceTransform(
          prop.scale,
          prop.yaw,
          prop.leanX,
          prop.leanZ,
          prop.tint,
          category,
          index + variant * 17,
        );
        sDummy.position.set(prop.x, prop.y + 0.08, prop.z);
        sDummy.rotation.set(xf.leanX, xf.yaw, xf.leanZ);
        sDummy.scale.set(xf.scaleX, xf.scaleY, xf.scaleZ);
        sDummy.updateMatrix();
        mesh.setMatrixAt(k, sDummy.matrix);
        if (tintColor) {
          sColor.setHex(xf.tintHex);
          sColor.offsetHSL(xf.hueShift, xf.satShift, xf.lightShift);
        } else {
          sColor.setHex(0xffffff);
        }
        mesh.setColorAt(k, sColor);
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
    };

    for (const cat of SHRUB_CATEGORIES) {
      for (const variant of [0, 1] as const) {
        const list = shrubBuckets[cat][variant];
        if (list.length === 0) continue;
        const geoSet = buildShrubGeometry(cat, variant);
        track(geoSet.woodGeo);
        if (geoSet.sprayGeo) track(geoSet.sprayGeo);
        track(geoSet.accentLeafGeo);

        const woodMesh = track(new THREE.InstancedMesh(geoSet.woodGeo, shrubWoodMat, list.length));
        woodMesh.receiveShadow = true;
        populateShrubMesh(woodMesh, list, cat, false);
        group.add(woodMesh);
        shrubQualityEntries.push({ mesh: woodMesh, total: list.length });

        if (geoSet.sprayGeo && cat !== 'palmLike') {
          const sprayMesh = track(
            new THREE.InstancedMesh(geoSet.sprayGeo, shrubSprayNearMats[cat], list.length),
          );
          sprayMesh.castShadow = true;
          sprayMesh.receiveShadow = true;
          populateShrubMesh(sprayMesh, list, cat, true);
          group.add(sprayMesh);
          shrubQualityEntries.push({ mesh: sprayMesh, total: list.length });
        }

        const leafMesh = track(new THREE.InstancedMesh(geoSet.accentLeafGeo, shrubLeafMatNear, list.length));
        leafMesh.castShadow = cat === 'palmLike';
        leafMesh.receiveShadow = true;
        populateShrubMesh(leafMesh, list, cat, true);
        group.add(leafMesh);
        shrubQualityEntries.push({ mesh: leafMesh, total: list.length });
      }

      const allCat = shrubAllByCat[cat];
      if (allCat.length === 0) continue;
      const lodSet = buildShrubLodGeometry(cat);
      track(lodSet.foliageGeo);
      const lodMat =
        lodSet.textured && cat !== 'palmLike' ? shrubSprayLodMats[cat] : shrubLeafMatLod;
      const lodMesh = track(new THREE.InstancedMesh(lodSet.foliageGeo, lodMat, allCat.length));
      populateShrubMesh(lodMesh, allCat, cat, true);
      group.add(lodMesh);
      shrubQualityEntries.push({ mesh: lodMesh, total: allCat.length });
    }
  }

  // Ultra-detailed individual 3D grass blade clusters:
  // - 3 genuinely distinct sculpted variants per Bangladesh vegetation form (zero copy-paste!)
  // - Dedicated applyGrassShader: async per-blade wind, player footstep bend, rain/moisture sheen,
  //   deep blade AO, backlit sunlight translucency & smooth cross-fade distance LOD for mobile GPUs.
  const speciesVariants = createGroundSpeciesVariantGeometries();
  const speciesLod = createGroundGrassLodGeometries();
  (Object.keys(speciesVariants) as VegetationForm[]).forEach((k) => {
    speciesVariants[k].forEach((g) => track(g));
    track(speciesLod[k]);
  });

  const grassNearMat = track(
    applyGrassShader(
      new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.78 }),
      wind,
      {
        heightRef: 1.1,
        amplitude: 0.16,
        speed: 2.35,
        fadeStart: 38.0,
        fadeEnd: 58.0,
        playerPush: 0.68,
        translucency: 0.52,
        aoStrength: 0.4,
        key: 'coxs-grass-near-v2',
      },
    ),
  );
  const grassLodMat = track(
    applyGrassShader(
      new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.84 }),
      wind,
      {
        heightRef: 1.1,
        amplitude: 0.13,
        speed: 1.95,
        fadeInStart: 34.0,
        fadeInEnd: 54.0,
        fadeStart: 108.0,
        fadeEnd: 155.0,
        playerPush: 0.0,
        translucency: 0.28,
        aoStrength: 0.3,
        key: 'coxs-grass-lod-v2',
      },
    ),
  );

  const vegByForm = new Map<VegetationForm, typeof world.props.vegetation>();
  for (const v of world.props.vegetation) {
    const arr = vegByForm.get(v.form);
    if (arr) arr.push(v);
    else vegByForm.set(v.form, [v]);
  }

  const vegMeshes: Array<{ mesh: THREE.InstancedMesh; total: number }> = [];
  const dummy = new THREE.Object3D();
  const vColor = new THREE.Color();
  const populateVegMesh = (mesh: THREE.InstancedMesh, list: typeof world.props.vegetation) => {
    for (let i = 0; i < list.length; i++) {
      const v = list[i];
      dummy.position.set(v.x, v.y, v.z);
      dummy.rotation.set(v.leanX * 0.5, v.yaw, v.leanZ * 0.5);
      dummy.scale.set(v.width, v.height, v.width);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      vColor.setHex(v.colorHex);
      // Natural hue/saturation/lightness shift across green, olive, yellow-green & dry tones.
      vColor.offsetHSL((v.tint - 0.5) * 0.055, (v.tint - 0.5) * 0.1, (v.tint - 0.5) * 0.13);
      mesh.setColorAt(i, vColor);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  };

  for (const [form, list] of vegByForm.entries()) {
    if (list.length === 0) continue;

    // Split high-detail near tier across 3 distinct blade cluster geometries.
    const buckets: Array<typeof world.props.vegetation> = [[], [], []];
    for (let i = 0; i < list.length; i++) buckets[i % 3].push(list[i]);
    for (let vi = 0; vi < 3; vi++) {
      const sub = buckets[vi];
      if (sub.length === 0) continue;
      const nearMesh = track(new THREE.InstancedMesh(speciesVariants[form][vi], grassNearMat, sub.length));
      nearMesh.receiveShadow = true;
      populateVegMesh(nearMesh, sub);
      group.add(nearMesh);
      vegMeshes.push({ mesh: nearMesh, total: sub.length });
    }

    // Single lightweight distant LOD InstancedMesh covering the same locations smoothly.
    const lodMesh = track(new THREE.InstancedMesh(speciesLod[form], grassLodMat, list.length));
    populateVegMesh(lodMesh, list);
    group.add(lodMesh);
    vegMeshes.push({ mesh: lodMesh, total: list.length });
  }

  if (world.props.fernClusters.length > 0) {
    const ferns = track(new THREE.InstancedMesh(speciesVariants.fern[0], grassNearMat, world.props.fernClusters.length));
    ferns.receiveShadow = true;
    applyInstances(ferns, world.props.fernClusters, [0x3b6c2c, 0x4b7f36, 0x2f5a24]);
    group.add(ferns);
    vegMeshes.push({ mesh: ferns, total: world.props.fernClusters.length });
  }

  if (world.props.reeds.length > 0) {
    const reedMat = track(
      applyGrassShader(
        new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.78 }),
        wind,
        {
          heightRef: 1.5,
          amplitude: 0.19,
          speed: 1.95,
          fadeStart: 58.0,
          fadeEnd: 112.0,
          playerPush: 0.72,
          translucency: 0.48,
          aoStrength: 0.34,
          key: 'coxs-reed-wind-v2',
        },
      ),
    );
    const reeds = track(new THREE.InstancedMesh(speciesVariants.sedge[1], reedMat, world.props.reeds.length));
    reeds.receiveShadow = true;
    applyInstances(reeds, world.props.reeds, [0x65803f, 0x7d964b, 0x556f34]);
    group.add(reeds);
  }

  // Soil surface micro-details:
  // 1) Tiny stones, pebbles & fine gravel clusters nestled into exposed earth & riverbanks
  // 2) Small irregular soil clumps/clods grounding open soil & pathways
  // 3) Subtle wind-swaying wildflower sprays tucked softly into meadows
  {
    const detHash = (n: number) => {
      const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
      return s - Math.floor(s);
    };

    // Merged 4-pebble low-poly gravel cluster geometry (3 draw calls total for all micro-details!).
    const pebParts: THREE.BufferGeometry[] = [];
    const pebOffsets: Array<[number, number, number, number]> = [
      [0, 0.02, 0, 0.075],
      [0.14, 0.015, 0.08, 0.052],
      [-0.12, 0.012, 0.11, 0.048],
      [0.05, 0.014, -0.15, 0.06],
    ];
    for (let k = 0; k < pebOffsets.length; k++) {
      const [ox, oy, oz, rad] = pebOffsets[k];
      const pg = new THREE.DodecahedronGeometry(rad, 0);
      pg.scale(1.18, 0.52 + (k % 2) * 0.14, 0.96);
      pg.translate(ox, oy, oz);
      pebParts.push(pg);
    }
    const soilPebGeo = track(mergeGeometriesSimple(pebParts));

    const clodParts: THREE.BufferGeometry[] = [];
    const clodOffsets: Array<[number, number, number, number]> = [
      [0, 0.03, 0, 0.095],
      [0.16, 0.022, -0.06, 0.068],
      [-0.11, 0.024, 0.13, 0.074],
    ];
    for (let k = 0; k < clodOffsets.length; k++) {
      const [ox, oy, oz, rad] = clodOffsets[k];
      const cg = new THREE.IcosahedronGeometry(rad, 0);
      cg.scale(1.24, 0.55, 1.04);
      cg.rotateY(k * 1.3);
      cg.translate(ox, oy, oz);
      clodParts.push(cg);
    }
    const soilClodGeo = track(mergeGeometriesSimple(clodParts));

    const pebList: PropPlacement[] = [];
    const clodList: PropPlacement[] = [];
    const flowerList: Array<{ x: number; y: number; z: number; yaw: number; scale: number; col: number }> = [];

    const maxPebs = 460;
    const maxClods = 340;
    const maxFlowers = 210;
    const spanSoil = 275;
    const flowerPalette = [0xe4d57c, 0xeee9da, 0xc9b4d4, 0xdcb464];

    for (let i = 0; i < 4200 && (pebList.length < maxPebs || clodList.length < maxClods || flowerList.length < maxFlowers); i++) {
      const sx = (detHash(i * 1.73 + 1.1) * 2 - 1) * spanSoil;
      const sz = (detHash(i * 2.91 + 4.7) * 2 - 1) * spanSoil;
      if (world.isRoad(sx, sz) || world.isRiverWater(sx, sz) || world.isInsideStructureFootprint(sx, sz)) continue;
      if (Math.hypot(sx - ARMY_CAMP_POI.x, sz - ARMY_CAMP_POI.z) < ARMY_CAMP_POI.plateauRadius) continue;
      const sy = world.terrainHeightAt(sx, sz);
      if (sy < 0.7 || sy > 36.0) continue;
      const slope = world.slopeAt(sx, sz);
      if (slope > 0.62) continue;

      const roll = detHash(i * 4.19 + 8.3);
      const yaw = detHash(i * 6.07 + 2.9) * Math.PI * 2;
      const sc = 0.75 + detHash(i * 7.51 + 5.1) * 1.15;

      if (pebList.length < maxPebs && (slope > 0.14 || sy < 3.2 || roll < 0.35)) {
        pebList.push({ x: sx, y: sy - 0.012, z: sz, yaw, scale: sc, leanX: 0, leanZ: 0, tint: roll });
      } else if (clodList.length < maxClods && sy > 1.8 && slope < 0.42 && roll < 0.7) {
        clodList.push({ x: sx, y: sy - 0.016, z: sz, yaw, scale: sc * 0.9, leanX: 0, leanZ: 0, tint: roll });
      } else if (
        flowerList.length < maxFlowers &&
        sy > 2.2 &&
        sy < 18.0 &&
        slope < 0.28 &&
        world.surfaceAt(sx, sz) !== 'forest'
      ) {
        flowerList.push({
          x: sx,
          y: sy - 0.01,
          z: sz,
          yaw,
          scale: 0.78 + roll * 0.55,
          col: flowerPalette[i % flowerPalette.length],
        });
      }
    }

    if (pebList.length > 0) {
      const pebMat = track(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, metalness: 0.04 }));
      const pebMesh = track(new THREE.InstancedMesh(soilPebGeo, pebMat, pebList.length));
      pebMesh.receiveShadow = true;
      applyInstances(pebMesh, pebList, [0x7d766b, 0x6b6357, 0x8e8373, 0x5c544a]);
      group.add(pebMesh);
    }

    if (clodList.length > 0) {
      const clodMat = track(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.96, metalness: 0.0 }));
      const clodMesh = track(new THREE.InstancedMesh(soilClodGeo, clodMat, clodList.length));
      clodMesh.receiveShadow = true;
      applyInstances(clodMesh, clodList, [0x5e4731, 0x4d3a27, 0x6f553b, 0x7a543c]);
      group.add(clodMesh);
    }

    if (flowerList.length > 0) {
      // Slender rooted stems + 3 angled petal heads per meadow wildflower spray.
      const fParts: THREE.BufferGeometry[] = [];
      for (let p = 0; p < 3; p++) {
        const ang = (p / 3) * Math.PI * 2 + 0.3;
        const ox = Math.cos(ang) * 0.1;
        const oz = Math.sin(ang) * 0.1;
        const h = 0.24 + (p % 2) * 0.08;
        const seedU = (p + 1) * 0.27;

        const stem = new THREE.CylinderGeometry(0.008, 0.013, h, 4, 1, true);
        stem.translate(ox, h * 0.5, oz);
        const sPos = stem.attributes.position;
        const sUv = new Float32Array(sPos.count * 2);
        const sCol = new Float32Array(sPos.count * 3);
        for (let vi = 0; vi < sPos.count; vi++) {
          const t = Math.max(0, Math.min(1, sPos.getY(vi) / h));
          sUv[vi * 2] = seedU;
          sUv[vi * 2 + 1] = t;
          // Muted olive-green base brightening toward upper stem (multiplied by instanceColor).
          sCol[vi * 3] = 0.34 + t * 0.24;
          sCol[vi * 3 + 1] = 0.48 + t * 0.26;
          sCol[vi * 3 + 2] = 0.24 + t * 0.16;
        }
        stem.setAttribute('uv', new THREE.BufferAttribute(sUv, 2));
        stem.setAttribute('color', new THREE.BufferAttribute(sCol, 3));
        fParts.push(stem);

        const bud = new THREE.OctahedronGeometry(0.048, 0);
        bud.scale(1.15, 0.55, 1.15);
        bud.translate(ox, h, oz);
        const bCount = bud.attributes.position.count;
        const uvArr = new Float32Array(bCount * 2);
        const bCol = new Float32Array(bCount * 3);
        for (let vi = 0; vi < bCount; vi++) {
          uvArr[vi * 2] = seedU;
          uvArr[vi * 2 + 1] = 1.0;
          bCol[vi * 3] = 1.0;
          bCol[vi * 3 + 1] = 1.0;
          bCol[vi * 3 + 2] = 1.0;
        }
        bud.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
        bud.setAttribute('color', new THREE.BufferAttribute(bCol, 3));
        fParts.push(bud);
      }
      const flowerGeo = track(mergeGeometriesSimple(fParts, true, true));
      const flowerMat = track(
        applyGrassShader(
          new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72, vertexColors: true }),
          wind,
          {
            heightRef: 0.42,
            amplitude: 0.11,
            speed: 2.15,
            fadeStart: 32.0,
            fadeEnd: 52.0,
            playerPush: 0.55,
            translucency: 0.38,
            aoStrength: 0.18,
            key: 'coxs-wildflower-v2',
          },
        ),
      );
      const fMesh = track(new THREE.InstancedMesh(flowerGeo, flowerMat, flowerList.length));
      const fD = new THREE.Object3D();
      const fC = new THREE.Color();
      for (let i = 0; i < flowerList.length; i++) {
        const fl = flowerList[i];
        fD.position.set(fl.x, fl.y, fl.z);
        fD.rotation.set(0, fl.yaw, 0);
        fD.scale.setScalar(fl.scale);
        fD.updateMatrix();
        fMesh.setMatrixAt(i, fD.matrix);
        fC.setHex(fl.col);
        fMesh.setColorAt(i, fC);
      }
      fMesh.instanceMatrix.needsUpdate = true;
      if (fMesh.instanceColor) fMesh.instanceColor.needsUpdate = true;
      fMesh.computeBoundingSphere();
      group.add(fMesh);
    }
  }

  scene.add(group);

  let prevUpdateTime = -1;
  const fDummy = new THREE.Object3D();
  const fColor = new THREE.Color();

  return {
    setQuality(profile: QualityProfile): void {
      ocean.setWaveDetail(profile.waveDetail);
      underwater.setMaxActiveAnimals(profile.maxActiveAnimals);
      rain.setDensityScale(profile.vegetationScale);
      rainRipples.setDensityScale(profile.vegetationScale);
      for (const entry of vegMeshes) {
        entry.mesh.count = Math.min(entry.total, Math.max(12, Math.floor(entry.total * profile.vegetationScale)));
      }
      for (const entry of shrubQualityEntries) {
        entry.mesh.count = Math.min(entry.total, Math.max(1, Math.floor(entry.total * profile.vegetationScale)));
      }
      if (litterMesh) {
        litterMesh.count = Math.max(24, Math.floor(world.props.forestLitter.length * profile.vegetationScale));
      }
    },
    triggerFootSplash(x: number, y: number, z: number, kind: 'mud' | 'water' | 'wetSand'): void {
      footSplashes.spawn(x, y, z, kind);
    },
    update(
      timeSec: number,
      lighting: LightingSnapshot,
      playerPos?: { x: number; y?: number; z: number },
      guards?: readonly GuardVisualState[],
      fruits?: readonly FruitInstance[],
      stones?: readonly ThrownStone[],
    ): void {
      const dt = prevUpdateTime < 0 ? 0.016 : Math.min(0.05, Math.max(0, timeSec - prevUpdateTime));
      prevUpdateTime = timeSec;

      sky.updateAtmosphere(lighting);

      // Sync shared monsoon weather uniforms across terrain, rocks, and roads.
      weatherUniforms.uRainIntensity.value = lighting.rainIntensity;
      weatherUniforms.uGroundWetness.value = lighting.groundWetness;
      weatherUniforms.uRoadWetness.value = lighting.roadWetness;
      weatherUniforms.uForestWetness.value = lighting.forestWetness;
      weatherUniforms.uPuddleLevel.value = lighting.puddleLevel;
      weatherUniforms.uWeatherTime.value = timeSec;
      weatherUniforms.uDayRatio.value = lighting.dayRatio;

      // Sync shared shoreline swash + GPU wind, foliage translucency, rain wetness & character push uniforms.
      shoreline.update(timeSec, lighting.windStrength);
      wind.uWindTime.value = timeSec;
      wind.uWindPower.value = lighting.windStrength;
      wind.uSunDir.value
        .set(lighting.sunDirection.x, lighting.sunDirection.y, lighting.sunDirection.z)
        .normalize();
      wind.uDayRatio.value = lighting.dayRatio;
      wind.uGroundWetness.value = lighting.groundWetness;
      wind.uRainIntensity.value = lighting.rainIntensity;
      wind.uWaterLevel.value = Math.max(SEA_LEVEL, RIVER_LEVEL);
      if (playerPos) {
        const py = playerPos.y ?? world.terrainHeightAt(playerPos.x, playerPos.z);
        wind.uPlayerPos.value.set(playerPos.x, py, playerPos.z);
      }

      clouds.update(timeSec, lighting);
      rain.update(timeSec, lighting.rainIntensity, lighting.windStrength, lighting.windDirectionRad);
      if (playerPos) {
        rain.points.position.set(playerPos.x, 0, playerPos.z);
        rainRipples.update(timeSec, lighting.rainIntensity, playerPos.x, playerPos.z);
      }
      footSplashes.update(dt);

      // Sync animated GLSL freshwater river, estuary, east channel & waterfall shaders.
      waterShared.uTime.value = timeSec;
      waterShared.uSunDir.value
        .set(lighting.sunDirection.x, Math.max(0.16, lighting.sunDirection.y), lighting.sunDirection.z)
        .normalize();
      waterShared.uSunColor.value.setHex(lighting.sunColor);
      waterShared.uSkyColor.value.setHex(lighting.skyZenith);
      waterShared.uHorizonColor.value.setHex(lighting.skyHorizon);
      waterShared.uFogColor.value.setHex(lighting.fogColor);
      waterShared.uDayRatio.value = lighting.dayRatio;

      waterfallVisual.foamRings.forEach((ring, idx) => {
        const pulse = 1.0 + Math.sin(timeSec * 2.6 + idx * 1.4) * 0.085;
        ring.scale.set(pulse, pulse, 1);
      });
      waterfallVisual.mistGroup.children.forEach((child, idx) => {
        const baseY = (child.userData.baseY as number | undefined) ?? world.structures.waterfall.poolY + 1.4;
        const maxRise = (child.userData.maxRise as number | undefined) ?? 3.8;
        child.position.y = baseY + ((timeSec * 0.92 + idx * 0.72) % maxRise);
      });
      crashVisual.smokeGroup.children.forEach((child, idx) => {
        const phase = (timeSec * 0.45 + idx * 0.8) % 4.0;
        child.position.y = 2.2 + phase * 2.6;
        child.position.x = 3.2 + Math.sin(timeSec * 0.7 + idx) * 0.6;
      });
      ocean.update(timeSec, lighting);
      underwater.update(timeSec, dt, playerPos);

      // Sync live attached/falling/grounded Mango & Jackfruit instances + flying thrown stones.
      if (fruits) {
        let mCount = 0;
        let jCount = 0;
        for (let i = 0; i < fruits.length; i++) {
          const f = fruits[i];
          if (f.state === 'collected') continue;
          fDummy.position.set(f.x, f.y, f.z);
          fDummy.rotation.set(0, f.rotY, f.rotZ);
          fDummy.scale.setScalar(f.scale);
          fDummy.updateMatrix();
          fColor.setHex(f.colorHex);
          if (f.kind === 'mango' && mCount < maxFruits) {
            mangoFruitMesh.setMatrixAt(mCount, fDummy.matrix);
            mangoFruitMesh.setColorAt(mCount, fColor);
            mCount++;
          } else if (f.kind === 'jackfruit' && jCount < maxFruits) {
            jackFruitMesh.setMatrixAt(jCount, fDummy.matrix);
            jackFruitMesh.setColorAt(jCount, fColor);
            jCount++;
          }
        }
        mangoFruitMesh.count = mCount;
        jackFruitMesh.count = jCount;
        mangoFruitMesh.instanceMatrix.needsUpdate = true;
        if (mangoFruitMesh.instanceColor) mangoFruitMesh.instanceColor.needsUpdate = true;
        jackFruitMesh.instanceMatrix.needsUpdate = true;
        if (jackFruitMesh.instanceColor) jackFruitMesh.instanceColor.needsUpdate = true;
      }

      if (stones) {
        for (let i = 0; i < stonePool.length; i++) {
          const sm = stonePool[i];
          const s = stones[i];
          if (!s) {
            sm.visible = false;
            continue;
          }
          sm.visible = true;
          sm.position.set(s.x, s.y, s.z);
          sm.rotation.set(s.age * 9, s.age * 7, 0);
        }
      }

      // Smoothly slide Army Camp main steel gate matching logical gate state.
      const gateOpen = world.isGateOpen(world.structures.armyGate.id);
      const targetSlide = gateOpen ? 1 : 0;
      gateSlide += (targetSlide - gateSlide) * 0.08;
      armyPerimeter.gateMesh.position.x = gateClosedX + gateSlide * (world.structures.armyGate.width + 0.8);

      // Sync armed military guard rigs.
      if (guards) {
        for (const gs of guards) {
          const entry = guardRigs.get(gs.id);
          if (!entry) continue;
          entry.rig.group.visible = gs.alive;
          if (!gs.alive) continue;
          entry.rig.group.position.set(gs.x, gs.y, gs.z);
          entry.rig.group.rotation.y = gs.yaw;
          entry.rig.setStride(timeSec, gs.speedNorm, gs.alerted);
          entry.rig.setMuzzleFlash(gs.firing);
        }
      }
    },
    dispose(): void {
      scene.remove(group);
      for (const entry of guardRigs.values()) entry.rig.dispose();
      guardRigs.clear();
      for (const d of disposables) d.dispose();
    },
  };
}
