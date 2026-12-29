// Three.js Underwater Ecosystem & Intertidal Marine Life Renderer for COX'S LAND:
// - Composite multi-part realistic fish rigs (streamlined lofted body, forked caudal fin,
//   dorsal & pectoral fins, procedural diamond fish-scale texture, GPU tail-swim undulation)
// - Articulated intertidal crabs (beveled carapace, raised eye stalks, independent waving pincers,
//   8 bent walking legs with alternating lateral scuttle gait, slope-aligned grounding)
// - Instanced seabed coral/limestone reef boulders, gravel pebbles, and current-swaying seagrass/algae
// - Zero per-frame heap allocations inside update(), strict QualityProfile scaling, full dispose().
// Only src/engine/render imports Three.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { IslandWorld } from '../../systems/world/islandWorld.ts';
import {
  CRAB_SPECIES,
  FISH_SPECIES,
  MarineEcosystemSystem,
  type CrabState,
} from '../../systems/world/marineEcosystem.ts';

export type UnderwaterEcosystemHandle = {
  group: THREE.Group;
  system: MarineEcosystemSystem;
  setMaxActiveAnimals: (maxActiveAnimals: number) => void;
  update: (timeSec: number, dtSec: number, playerPos?: { x: number; z: number }) => void;
  dispose: () => void;
};

type CrabRig = {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  leftClawPivot: THREE.Group;
  rightClawPivot: THREE.Group;
  legs: THREE.Group[];
  disposables: Array<{ dispose: () => void }>;
};

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _normal = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();

/** Procedural overlapping diamond fish-scale albedo & subtle dorsal counter-shading texture (SRGB). */
function createFishScaleTexture(maxAnisotropy: number): THREE.DataTexture {
  const w = 128;
  const h = 64;
  const data = new Uint8Array(w * h * 4);

  for (let y = 0; y < h; y++) {
    const v = y / (h - 1);
    // Counter-shading: darker dorsal ridge (v near 1), silvery belly (v near 0).
    const counter = 0.72 + Math.sin(v * Math.PI) * 0.16 + (1 - v) * 0.24;
    for (let x = 0; x < w; x++) {
      const u = x / (w - 1);
      const row = Math.floor(v * 14);
      const sx = (u * 24 + (row % 2) * 0.5) % 1;
      const sy = (v * 14) % 1;
      const d = Math.hypot(sx - 0.5, (sy - 0.5) * 1.15);
      const scaleRim = d > 0.42 && d < 0.52 ? 0.86 : 1.0 + (0.42 - Math.min(0.42, d)) * 0.18;
      // Subtle iridescent lateral line along mid-flank.
      const lat = Math.exp(-Math.pow((v - 0.52) / 0.08, 2)) * 0.14;
      const lum = Math.min(1, Math.max(0.45, counter * scaleRim + lat));
      const idx = (y * w + x) * 4;
      data[idx] = Math.round(lum * 255);
      data[idx + 1] = Math.round(Math.min(1, lum * 1.02) * 255);
      data[idx + 2] = Math.round(Math.min(1, lum * 1.05) * 255);
      data[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = Math.max(1, Math.min(4, maxAnisotropy));
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds a streamlined composite fish BufferGeometry oriented along +Z (snout at +0.5, forked tail at -0.5).
 * Includes dorsal fin, forked caudal tail fin, and paired pectoral fins with vertex colors.
 */
function buildRealisticFishGeometry(
  baseColorHex: number,
  bellyColorHex: number,
  finColorHex: number,
): THREE.BufferGeometry {
  const dorsalCol = new THREE.Color(baseColorHex);
  const bellyCol = new THREE.Color(bellyColorHex);
  const finCol = new THREE.Color(finColorHex);

  // 1. Tapered lofted fusiform body (snout -> thick shoulders -> slim caudal peduncle)
  const rings = 9;
  const segs = 10;
  const bodyPos: number[] = [];
  const bodyUv: number[] = [];
  const bodyCol: number[] = [];
  const bodyIdx: number[] = [];
  const tmpC = new THREE.Color();

  for (let r = 0; r <= rings; r++) {
    const t = r / rings; // 0 = snout (+0.5), 1 = tail base (-0.36)
    const z = 0.5 - t * 0.86;
    const widthProfile = Math.sin(Math.pow(t, 0.72) * Math.PI) * 0.5;
    const heightProfile = Math.sin(Math.pow(t, 0.68) * Math.PI) * 0.52;
    const rx = Math.max(0.015, widthProfile * 0.24);
    const ry = Math.max(0.025, heightProfile * 0.92);

    for (let s = 0; s <= segs; s++) {
      const a = (s / segs) * Math.PI * 2;
      const nx = Math.sin(a);
      const ny = Math.cos(a);
      bodyPos.push(nx * rx, ny * ry, z);
      bodyUv.push(t, 1 - (ny * 0.5 + 0.5));
      tmpC.lerpColors(bellyCol, dorsalCol, Math.min(1, Math.max(0, ny * 0.5 + 0.5)));
      bodyCol.push(tmpC.r, tmpC.g, tmpC.b);
    }
  }

  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < segs; s++) {
      const a = r * (segs + 1) + s;
      const b = a + 1;
      const c = a + segs + 1;
      const d = c + 1;
      bodyIdx.push(a, c, b, b, c, d);
    }
  }

  const bodyGeo = new THREE.BufferGeometry();
  bodyGeo.setAttribute('position', new THREE.Float32BufferAttribute(bodyPos, 3));
  bodyGeo.setAttribute('uv', new THREE.Float32BufferAttribute(bodyUv, 2));
  bodyGeo.setAttribute('color', new THREE.Float32BufferAttribute(bodyCol, 3));
  bodyGeo.setIndex(bodyIdx);
  bodyGeo.computeVertexNormals();

  // Helper for crisp double-sided fin triangles with fin tint.
  const makeFin = (verts: number[], indices: number[]): THREE.BufferGeometry => {
    const g = new THREE.BufferGeometry();
    const cols: number[] = [];
    const uvs: number[] = [];
    for (let i = 0; i < verts.length / 3; i++) {
      cols.push(finCol.r, finCol.g, finCol.b);
      uvs.push(0.5, 0.5);
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  };

  // 2. Forked caudal tail fin
  const tailGeo = makeFin(
    [
      0, 0.05, -0.31,
      0, -0.05, -0.31,
      0, 0.34, -0.62,
      0, 0.0, -0.46,
      0, -0.34, -0.62,
    ],
    [0, 2, 3, 0, 3, 1, 1, 3, 4],
  );

  // 3. Swept dorsal fin
  const dorsalGeo = makeFin(
    [
      0, 0.22, 0.16,
      0, 0.48, -0.04,
      0, 0.34, -0.22,
      0, 0.16, -0.18,
    ],
    [0, 1, 2, 0, 2, 3],
  );

  // 4. Paired pectoral fins
  const pectGeo = makeFin(
    [
      0.09, -0.04, 0.24,
      0.28, -0.12, 0.06,
      0.1, -0.11, 0.07,
      -0.09, -0.04, 0.24,
      -0.28, -0.12, 0.06,
      -0.1, -0.11, 0.07,
    ],
    [0, 1, 2, 3, 5, 4],
  );

  // 5. Small anal/pelvic stabilizer fin
  const analGeo = makeFin(
    [
      0, -0.18, -0.06,
      0, -0.33, -0.21,
      0, -0.12, -0.24,
    ],
    [0, 1, 2],
  );

  const merged = mergeGeometries([bodyGeo, tailGeo, dorsalGeo, pectGeo, analGeo], false);
  bodyGeo.dispose();
  tailGeo.dispose();
  dorsalGeo.dispose();
  pectGeo.dispose();
  analGeo.dispose();
  if (!merged) {
    throw new Error('Failed to merge composite fish geometry');
  }
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Builds an articulated multi-part intertidal crab rig (carapace + eye stalks + 2 hinged pincers + 8 bent legs).
 * Bottom-center pivoted at y = 0 so it grounds cleanly on terrainHeightAt(x, z).
 */
function buildArticulatedCrabRig(
  shellHex: number,
  clawHex: number,
  legHex: number,
  scale: number,
): CrabRig {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  const root = new THREE.Group();
  root.scale.setScalar(scale);

  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 0.075;
  root.add(bodyPivot);

  const shellMat = track(new THREE.MeshStandardMaterial({ color: shellHex, roughness: 0.44, metalness: 0.08 }));
  const clawMat = track(new THREE.MeshStandardMaterial({ color: clawHex, roughness: 0.36, metalness: 0.12 }));
  const legMat = track(new THREE.MeshStandardMaterial({ color: legHex, roughness: 0.62, metalness: 0.04 }));
  const eyeMat = track(new THREE.MeshStandardMaterial({ color: 0x0e1012, roughness: 0.14, metalness: 0.25 }));

  // Beveled hexagonal flattened carapace
  const carapaceGeo = track(new THREE.CylinderGeometry(0.115, 0.138, 0.068, 6));
  carapaceGeo.scale(1.22, 1.0, 0.88);
  const carapace = new THREE.Mesh(carapaceGeo, shellMat);
  carapace.castShadow = false;
  carapace.receiveShadow = true;
  bodyPivot.add(carapace);

  // Subtle dorsal ridge shell plate
  const ridgeGeo = track(new THREE.BoxGeometry(0.16, 0.025, 0.1));
  const ridge = new THREE.Mesh(ridgeGeo, shellMat);
  ridge.position.set(0, 0.032, -0.01);
  bodyPivot.add(ridge);

  // Raised eye stalks + dark beads
  const stalkGeo = track(new THREE.CylinderGeometry(0.008, 0.01, 0.045, 5));
  const eyeGeo = track(new THREE.SphereGeometry(0.013, 6, 5));
  for (const side of [-1, 1] as const) {
    const stalk = new THREE.Mesh(stalkGeo, shellMat);
    stalk.position.set(side * 0.048, 0.046, 0.095);
    stalk.rotation.x = 0.25;
    stalk.rotation.z = -side * 0.15;
    bodyPivot.add(stalk);

    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(side * 0.052, 0.068, 0.104);
    bodyPivot.add(eye);
  }

  // Articulated pincers (chelipeds)
  const armGeo = track(new THREE.BoxGeometry(0.032, 0.026, 0.09));
  const pincerGeo = track(new THREE.BoxGeometry(0.042, 0.036, 0.072));
  const buildClaw = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.11, -0.005, 0.085);
    const arm = new THREE.Mesh(armGeo, clawMat);
    arm.position.set(side * 0.02, 0, 0.038);
    arm.rotation.y = side * -0.4;
    pivot.add(arm);

    const pincer = new THREE.Mesh(pincerGeo, clawMat);
    pincer.position.set(side * 0.012, 0.006, 0.095);
    pincer.rotation.y = side * 0.32;
    pivot.add(pincer);
    bodyPivot.add(pivot);
    return pivot;
  };
  const leftClawPivot = buildClaw(-1);
  const rightClawPivot = buildClaw(1);

  // 8 articulated bent walking legs (4 per side)
  const upperLegGeo = track(new THREE.BoxGeometry(0.095, 0.016, 0.018));
  const lowerLegGeo = track(new THREE.BoxGeometry(0.016, 0.088, 0.016));
  const legs: THREE.Group[] = [];

  for (const side of [-1, 1] as const) {
    for (let k = 0; k < 4; k++) {
      const lp = new THREE.Group();
      const zOff = 0.055 - k * 0.042;
      lp.position.set(side * 0.135, -0.012, zOff);
      lp.rotation.y = side * (0.28 - k * 0.22);

      const upper = new THREE.Mesh(upperLegGeo, legMat);
      upper.position.set(side * 0.045, 0.006, 0);
      upper.rotation.z = side * 0.24;
      lp.add(upper);

      const lower = new THREE.Mesh(lowerLegGeo, legMat);
      lower.position.set(side * 0.09, -0.036, 0);
      lower.rotation.z = side * -0.28;
      lp.add(lower);

      bodyPivot.add(lp);
      legs.push(lp);
    }
  }

  return { root, bodyPivot, leftClawPivot, rightClawPivot, legs, disposables };
}

/** Builds a weathered submerged coral/limestone reef boulder geometry (Saint Martin feel). */
function buildCoralReefRockGeometry(): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(0.75, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const n = 0.8 + 0.32 * Math.sin(vx * 3.1 + vz * 2.4) * Math.cos(vy * 3.6);
    pos.setXYZ(i, vx * n * 1.18, Math.max(-0.22, vy * n * 0.62), vz * n);
  }
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/** Builds a curved 3-blade swaying seagrass clump pivoted at bottom-center (y = 0). */
function buildSeagrassClumpGeometry(): THREE.BufferGeometry {
  const blades: THREE.BufferGeometry[] = [];
  const specs = [
    { angle: 0, h: 0.72, w: 0.075, bend: 0.16 },
    { angle: 2.1, h: 0.58, w: 0.068, bend: 0.14 },
    { angle: 4.2, h: 0.8, w: 0.072, bend: 0.18 },
  ];

  for (const s of specs) {
    const segs = 4;
    const verts: number[] = [];
    const idx: number[] = [];
    const cx = Math.cos(s.angle);
    const cz = Math.sin(s.angle);
    const rx = -cz;
    const rz = cx;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const hw = s.w * (1 - t * 0.82);
      const y = t * s.h;
      const sway = t * t * s.bend;
      verts.push(cx * sway - rx * hw, y, cz * sway - rz * hw);
      verts.push(cx * sway + rx * hw, y, cz * sway + rz * hw);
      if (i < segs) {
        const v = i * 2;
        idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    blades.push(g);
  }

  const merged = mergeGeometries(blades, false);
  for (const b of blades) b.dispose();
  if (!merged) throw new Error('Failed to merge seagrass clump');
  merged.computeBoundingSphere();
  return merged;
}

/** Builds a rounded cluster of submerged pebbles grounded at y = 0. */
function buildPebbleClusterGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const offsets: Array<[number, number, number, number]> = [
    [0, 0.06, 0, 0.24],
    [0.24, 0.05, 0.16, 0.17],
    [-0.22, 0.04, 0.14, 0.15],
  ];
  for (const [ox, oy, oz, rad] of offsets) {
    const g = new THREE.DodecahedronGeometry(rad, 0);
    g.scale(1.25, 0.55, 1.0);
    g.translate(ox, oy, oz);
    parts.push(g);
  }
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) throw new Error('Failed to merge pebble cluster');
  merged.computeVertexNormals();
  merged.computeBoundingSphere();
  return merged;
}

export function createUnderwaterEcosystem(
  world: IslandWorld,
  maxAnisotropy: number,
  initialMaxActiveAnimals = 16,
): UnderwaterEcosystemHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const system = new MarineEcosystemSystem(world, 'coxs-marine-v1', initialMaxActiveAnimals);

  // 1. Instanced Seabed Reef & Aquatic Flora (only 4 GPU draw calls total!).
  const corals = system.seabedProps.filter((p) => p.kind === 'coral_rock');
  const pebbles = system.seabedProps.filter((p) => p.kind === 'pebble_patch');
  const grass = system.seabedProps.filter((p) => p.kind === 'seagrass');
  const algae = system.seabedProps.filter((p) => p.kind === 'algae_tuft');

  const fillStaticInstanced = (
    list: typeof corals,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
  ) => {
    if (list.length === 0) return;
    const mesh = track(new THREE.InstancedMesh(geo, mat, list.length));
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.rotation.set(0, p.rotY, 0);
      _dummy.scale.setScalar(p.scale);
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
      _color.setHex(p.colorHex);
      mesh.setColorAt(i, _color);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    group.add(mesh);
  };

  const coralGeo = track(buildCoralReefRockGeometry());
  const coralMat = track(new THREE.MeshStandardMaterial({ vertexColors: false, roughness: 0.88, metalness: 0.04 }));
  fillStaticInstanced(corals, coralGeo, coralMat);

  const pebbleGeo = track(buildPebbleClusterGeometry());
  const pebbleMat = track(new THREE.MeshStandardMaterial({ vertexColors: false, roughness: 0.72, metalness: 0.06 }));
  fillStaticInstanced(pebbles, pebbleGeo, pebbleMat);

  // Underwater current sway uniforms shared by seagrass & algae via GPU onBeforeCompile.
  const uMarineTime = { value: 0 };
  const makeCurrentFloraMat = (cacheKey: string, roughness: number): THREE.MeshStandardMaterial => {
    const mat = track(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness, metalness: 0.02 }));
    mat.customProgramCacheKey = () => cacheKey;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uMarineTime = uMarineTime;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\nuniform float uMarineTime;`)
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           float hWeight = max(0.0, transformed.y);
           vec4 instOrigin = vec4(0.0, 0.0, 0.0, 1.0);
           #ifdef USE_INSTANCING
             instOrigin = instanceMatrix * instOrigin;
           #endif
           float phase = uMarineTime * 1.45 + instOrigin.x * 0.25 + instOrigin.z * 0.21;
           transformed.x += sin(phase) * hWeight * 0.14;
           transformed.z += cos(phase * 0.78) * hWeight * 0.09;`,
        );
    };
    return mat;
  };

  const grassGeo = track(buildSeagrassClumpGeometry());
  const grassMat = makeCurrentFloraMat('coxs-seagrass-surge-v1', 0.65);
  const algaeMat = makeCurrentFloraMat('coxs-algae-surge-v1', 0.76);
  fillStaticInstanced(grass, grassGeo, grassMat);
  fillStaticInstanced(algae, grassGeo, algaeMat);

  // 2. Composite Multi-Part Fish Meshes with procedural diamond scales + GPU tail-swim undulation.
  const scaleTex = track(createFishScaleTexture(maxAnisotropy));
  const fishUniforms: Array<{ uSwimPhase: { value: number }; uSwimAmp: { value: number } }> = [];
  const fishMeshes: THREE.Mesh[] = [];
  const fishGeoCache = new Map<string, THREE.BufferGeometry>();

  for (const f of system.fish) {
    const spec = FISH_SPECIES[f.species];
    let geo = fishGeoCache.get(f.species);
    if (!geo) {
      geo = track(buildRealisticFishGeometry(spec.baseColorHex, spec.bellyColorHex, spec.finColorHex));
      fishGeoCache.set(f.species, geo);
    }

    const uSwimPhase = { value: f.tailPhase };
    const uSwimAmp = { value: 0.12 };
    fishUniforms.push({ uSwimPhase, uSwimAmp });

    const mat = track(
      new THREE.MeshStandardMaterial({
        map: scaleTex,
        vertexColors: true,
        roughness: f.species === 'ilish_juvenile' || f.species === 'chanda' ? 0.24 : 0.34,
        metalness: f.species === 'ilish_juvenile' ? 0.42 : 0.22,
        side: THREE.DoubleSide,
      }),
    );
    mat.customProgramCacheKey = () => `coxs-fish-swim-${f.species}`;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uSwimPhase = uSwimPhase;
      shader.uniforms.uSwimAmp = uSwimAmp;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\nuniform float uSwimPhase;\nuniform float uSwimAmp;`)
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           // Stronger lateral undulation toward the tail (z < 0), stiff snout (z > 0.35).
           float tailFlex = clamp((0.35 - transformed.z) / 0.95, 0.0, 1.0);
           transformed.x += sin(uSwimPhase + transformed.z * 5.4) * tailFlex * tailFlex * uSwimAmp;`,
        );
    };

    const mesh = new THREE.Mesh(geo, mat);
    mesh.scale.set(
      spec.bodyWidth * 4.2 * f.scaleJitter,
      spec.bodyHeight * 1.15 * f.scaleJitter,
      spec.bodyLength * f.scaleJitter,
    );
    mesh.position.set(f.x, f.y, f.z);
    mesh.rotation.order = 'YXZ';
    mesh.renderOrder = 0;
    group.add(mesh);
    fishMeshes.push(mesh);
  }

  // 3. Articulated Intertidal Crab Rigs.
  const crabRigs: CrabRig[] = [];
  for (const c of system.crabs) {
    const spec = CRAB_SPECIES[c.species];
    const rig = buildArticulatedCrabRig(spec.shellColorHex, spec.clawColorHex, spec.legColorHex, spec.scale);
    rig.root.position.set(c.x, c.y, c.z);
    group.add(rig.root);
    crabRigs.push(rig);
  }

  const updateCrabRig = (rig: CrabRig, c: CrabState) => {
    rig.root.position.set(c.x, c.y - c.hidingAmount * 0.038, c.z);

    // Align crab carapace smoothly to local beach/rock slope normal, then apply facing yaw.
    _normal.set(-c.slopeX, 1.0, -c.slopeZ).normalize();
    _quat.setFromUnitVectors(_up, _normal);
    rig.root.quaternion.copy(_quat);
    rig.bodyPivot.rotation.y = c.yaw;
    rig.bodyPivot.position.y = 0.075 - c.hidingAmount * 0.025;

    // Independent pincer waving.
    rig.leftClawPivot.rotation.x = Math.sin(c.leftClawWave) * 0.24 - 0.14;
    rig.leftClawPivot.rotation.z = Math.cos(c.leftClawWave * 0.7) * 0.12;
    rig.rightClawPivot.rotation.x = Math.sin(c.rightClawWave) * 0.26 - 0.14;
    rig.rightClawPivot.rotation.z = -Math.cos(c.rightClawWave * 0.72) * 0.12;

    // Alternating lateral walking leg gait driven by c.gaitPhase.
    const amp = Math.min(0.42, c.speed * 0.36);
    for (let k = 0; k < rig.legs.length; k++) {
      const side = k < 4 ? -1 : 1;
      const legIdx = k % 4;
      const alt = (legIdx + (side === 1 ? 1 : 0)) % 2 === 0 ? 1 : -1;
      rig.legs[k].rotation.z = Math.sin(c.gaitPhase + legIdx * 1.15) * amp * alt;
      rig.legs[k].rotation.x = Math.cos(c.gaitPhase + legIdx * 1.15) * amp * 0.4 * side;
    }
  };

  return {
    group,
    system,
    setMaxActiveAnimals(maxActiveAnimals: number): void {
      system.setMaxActiveAnimals(maxActiveAnimals);
    },
    update(timeSec: number, dtSec: number, playerPos?: { x: number; z: number }): void {
      uMarineTime.value = timeSec;
      system.update(dtSec, playerPos);

      const { maxActiveFish, maxActiveCrabs } = system.limits;

      for (let i = 0; i < fishMeshes.length; i++) {
        const visible = i < maxActiveFish;
        const mesh = fishMeshes[i];
        mesh.visible = visible;
        if (!visible) continue;
        const f = system.fish[i];
        mesh.position.set(f.x, f.y, f.z);
        mesh.rotation.set(f.pitch, f.yaw, f.bankRoll);
        fishUniforms[i].uSwimPhase.value = f.tailPhase;
        fishUniforms[i].uSwimAmp.value = Math.min(0.24, 0.08 + f.speed * 0.065);
      }

      for (let i = 0; i < crabRigs.length; i++) {
        const visible = i < maxActiveCrabs;
        const rig = crabRigs[i];
        rig.root.visible = visible;
        if (!visible) continue;
        updateCrabRig(rig, system.crabs[i]);
      }
    },
    dispose(): void {
      for (const r of crabRigs) {
        for (const d of r.disposables) d.dispose();
      }
      for (const d of disposables) d.dispose();
    },
  };
}
