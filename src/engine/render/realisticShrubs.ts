// Realistic Procedural Tropical Shrub System for COX'S LAND.
// Replaces the single blobby icosahedron placeholder with 4 distinct botanical categories,
// 2 genuine structural variants each (8 unique near architectures), woody branching stems,
// alpha-cutout cupped leaf-cluster sprays, individual sculpted midribbed 3D leaves,
// deterministic non-uniform size/silhouette variation, and mobile-safe distance LODs.
//
// Permanent specification: docs/SHRUB_REALISM_MASTER_SPEC.md
// Only src/engine/render imports Three.js.
import * as THREE from 'three';
import type { WindUniforms } from './realisticVegetation.ts';

export type ShrubCategory = 'broadleaf' | 'spreading' | 'palmLike' | 'jungle';

export const SHRUB_CATEGORIES: readonly ShrubCategory[] = [
  'broadleaf',
  'spreading',
  'palmLike',
  'jungle',
] as const;

/** Preserved world-wide ceiling on shrub instances for mobile memory/frame discipline. */
export const SHRUB_INSTANCE_CEILING = 3000;

export type ShrubGeometrySet = {
  category: ShrubCategory;
  variant: 0 | 1;
  /** Opaque forked woody stems, branches & basal roots anchored at y <= -0.08. */
  woodGeo: THREE.BufferGeometry;
  /** Cupped, arched V-folded alpha-cutout foliage sprays (null for palmLike sword-blade shrubs). */
  sprayGeo: THREE.BufferGeometry | null;
  /** Individually sculpted 3D midribbed leaves (or full arching sword blades for palmLike). */
  accentLeafGeo: THREE.BufferGeometry;
};

export type ShrubLodGeometrySet = {
  category: ShrubCategory;
  /** Lightweight distant silhouette geometry with vertex colors & UVs for seamless cross-fade. */
  foliageGeo: THREE.BufferGeometry;
  /** True when foliageGeo uses an alpha-cutout spray texture (false for vertex-colored blades). */
  textured: boolean;
};

export type ShrubBiomeContext = {
  elevation: number;
  slope: number;
  distFromCenter: number;
  islandRadius: number;
};

export type ShrubInstanceTransform = {
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  yaw: number;
  leanX: number;
  leanZ: number;
  tintHex: number;
  hueShift: number;
  satShift: number;
  lightShift: number;
};

function detHash(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function mergeSimple(
  geos: THREE.BufferGeometry[],
  includeUv: boolean,
  includeColor: boolean,
): THREE.BufferGeometry {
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
    if (uvs) {
      if (g.attributes.uv) {
        uvs.set(g.attributes.uv.array as Float32Array, offset * 2);
      }
    }
    if (colors) {
      if (g.attributes.color) {
        colors.set(g.attributes.color.array as Float32Array, offset * 3);
      } else {
        for (let i = 0; i < count * 3; i++) colors[offset * 3 + i] = 1;
      }
    }
    offset += count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  if (uvs) merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  if (colors) merged.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

/** Paint uniform or height-shaded vertex colors onto a geometry. */
function paintVertexColors(
  geo: THREE.BufferGeometry,
  innerCol: THREE.Color,
  outerCol: THREE.Color,
  bias = 0.0,
): THREE.BufferGeometry {
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const t = Math.max(0, Math.min(1, bias + (i / Math.max(1, pos.count - 1)) * 0.25));
    tmp.lerpColors(innerCol, outerCol, t);
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

/** Builds a curved tapered woody stem segment using CatmullRomCurve3 + TubeGeometry. */
function buildWoodyBranch(
  points: THREE.Vector3[],
  baseRadius: number,
  tipRadius: number,
  tubularSegs: number,
  radialSegs: number,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const vertsPerRing = radialSegs + 1;
  const vertCount = (tubularSegs + 1) * vertsPerRing;
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const colors = new Float32Array(vertCount * 3);
  const indices: number[] = [];

  const rootCol = new THREE.Color(0x3a2d20);
  const tipCol = new THREE.Color(0x5e4d37);
  const tmpCol = new THREE.Color();
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    curve.getPointAt(t, p);
    const radius = baseRadius * (1 - t) + tipRadius * t;
    const normal = frames.normals[i];
    const binormal = frames.binormals[i];
    tmpCol.lerpColors(rootCol, tipCol, t);

    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const theta = u * Math.PI * 2;
      const cs = Math.cos(theta);
      const sn = Math.sin(theta);
      n.x = cs * normal.x + sn * binormal.x;
      n.y = cs * normal.y + sn * binormal.y;
      n.z = cs * normal.z + sn * binormal.z;
      const idx = i * vertsPerRing + j;
      positions[idx * 3] = p.x + radius * n.x;
      positions[idx * 3 + 1] = p.y + radius * n.y;
      positions[idx * 3 + 2] = p.z + radius * n.z;
      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = t * 2.0;
      colors[idx * 3] = tmpCol.r;
      colors[idx * 3 + 1] = tmpCol.g;
      colors[idx * 3 + 2] = tmpCol.b;
    }
  }

  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * vertsPerRing + j;
      const b = (i + 1) * vertsPerRing + j;
      const c = (i + 1) * vertsPerRing + (j + 1);
      const d = i * vertsPerRing + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an individually sculpted 3D oval-pointed or elongated tropical shrub leaf:
 * - Natural rounded-to-pointed botanical outline (NOT a flat rectangle!)
 * - Visible V-folded central midrib crease
 * - Lengthwise arch + subtle cupping + organic twist
 * - Darker petiole/base fading to lighter outer blade via vertex colors
 * - Guaranteed non-zero width even near tips so triangles remain non-degenerate
 */
function buildSculptedShrubLeaf(opts: {
  width: number;
  length: number;
  arch: number;
  cup: number;
  twist: number;
  pointedness: number; // 0.6 = broad oval, 1.15 = elongated pointed lance
  baseCol: THREE.Color;
  midCol: THREE.Color;
  tipCol: THREE.Color;
  segsY?: number;
  leafSeed?: number;
}): THREE.BufferGeometry {
  const segsY = opts.segsY ?? 3;
  const segsX = 2; // center midrib ridge + left/right margins
  const geo = new THREE.PlaneGeometry(opts.width, opts.length, segsX, segsY);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const colors = new Float32Array(pos.count * 3);
  const tmp = new THREE.Color();
  const seed = opts.leafSeed ?? 0.5;

  for (let i = 0; i < pos.count; i++) {
    const rawX = pos.getX(i);
    const rawY = pos.getY(i) + opts.length * 0.5; // 0 at petiole -> length at tip
    const t = Math.max(0, Math.min(1, rawY / Math.max(0.01, opts.length)));
    const nx = opts.width > 0 ? rawX / (opts.width * 0.5) : 0; // -1, 0, +1

    // Smooth botanical oval-pointed envelope (widest around t ~ 0.35..0.44, non-zero tip width >= 0.07).
    const profile =
      Math.pow(Math.max(0.02, Math.sin(Math.PI * Math.pow(t, opts.pointedness * 0.85))), 0.72);
    const widthScale = Math.max(0.08, profile);

    const x = rawX * widthScale;
    const midribV = -Math.abs(nx) * opts.cup * (0.35 + 0.65 * Math.sin(Math.PI * t));
    const ridgeCrease = (1 - Math.abs(nx)) * opts.cup * 0.22;
    const zArch = opts.arch * t * t;
    const waveEdge = Math.abs(nx) * Math.sin(t * Math.PI * 2.2 + seed * 6.28) * opts.cup * 0.16;

    const twistAngle = opts.twist * t;
    const cs = Math.cos(twistAngle);
    const sn = Math.sin(twistAngle);
    const zRaw = midribV + ridgeCrease + zArch + waveEdge;

    pos.setXYZ(i, x * cs - zRaw * sn, rawY - opts.arch * 0.18 * t * t * t, x * sn + zRaw * cs);
    // Encode seed in uv.x and height frac in uv.y for subtle per-leaf wind flutter.
    uv.setXY(i, seed, t);

    if (t < 0.5) tmp.lerpColors(opts.baseCol, opts.midCol, t * 2);
    else tmp.lerpColors(opts.midCol, opts.tipCol, (t - 0.5) * 2);
    // Subtle darker midrib shadow contrast in center vs brighter outer margin.
    const marginBoost = 0.94 + Math.abs(nx) * 0.1;
    colors[i * 3] = Math.min(1, tmp.r * marginBoost);
    colors[i * 3 + 1] = Math.min(1, tmp.g * marginBoost);
    colors[i * 3 + 2] = Math.min(1, tmp.b * marginBoost);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a long, narrow, arching, V-folded sword blade for compact palm-like / young pandanus shrubs.
 * Features a raised central midrib ridge, gentle helical twist, and natural tip droop.
 */
function buildPandanusSwordBlade(opts: {
  width: number;
  length: number;
  arch: number;
  sideDrift: number;
  twist: number;
  keel: number;
  baseCol: THREE.Color;
  midCol: THREE.Color;
  tipCol: THREE.Color;
  segsY: number;
  seed: number;
}): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(opts.width, opts.length, 2, opts.segsY);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const colors = new Float32Array(pos.count * 3);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const rawX = pos.getX(i);
    const rawY = pos.getY(i) + opts.length * 0.5;
    const t = Math.max(0, Math.min(1, rawY / Math.max(0.01, opts.length)));
    const nx = opts.width > 0 ? rawX / (opts.width * 0.5) : 0;

    // Strap-like tapering blade widest near base/lower third, pointed cleanly at tip (>= 0.06).
    const taper = Math.max(0.06, 0.96 - Math.pow(t, 1.35) * 0.9);
    const x = rawX * taper;
    const vFold = -Math.abs(nx) * opts.keel * (1 - t * 0.35);
    const droopY = rawY - opts.arch * Math.pow(t, 2.35) * 0.38;
    const forwardZ = opts.arch * Math.pow(t, 1.75) + vFold;
    const driftX = opts.sideDrift * t * t;

    const ang = opts.twist * t;
    const cs = Math.cos(ang);
    const sn = Math.sin(ang);
    const fx = x * cs - forwardZ * sn + driftX;
    const fz = x * sn + forwardZ * cs;

    pos.setXYZ(i, fx, droopY, fz);
    uv.setXY(i, opts.seed, t);

    if (t < 0.45) tmp.lerpColors(opts.baseCol, opts.midCol, t / 0.45);
    else tmp.lerpColors(opts.midCol, opts.tipCol, (t - 0.45) / 0.55);
    const midribShade = Math.abs(nx) < 0.1 ? 1.06 : 0.95;
    colors[i * 3] = Math.min(1, tmp.r * midribShade);
    colors[i * 3 + 1] = Math.min(1, tmp.g * midribShade);
    colors[i * 3 + 2] = Math.min(1, tmp.b * midribShade);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a cupped, arched V-folded alpha-cutout foliage spray card tinted by radial/height depth
 * so inner shrub foliage sits naturally darker than sun-facing outer leaves.
 */
function buildCurvedShrubSpray(opts: {
  width: number;
  height: number;
  arch: number;
  vFold: number;
  twist: number;
  innerCol: THREE.Color;
  outerCol: THREE.Color;
  depthMix: number;
  segsX?: number;
  segsY?: number;
}): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(opts.width, opts.height, opts.segsX ?? 2, opts.segsY ?? 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const lx = pos.getX(i);
    const ly = pos.getY(i);
    const nx = opts.width > 0 ? lx / (opts.width * 0.5) : 0;
    const ny = opts.height > 0 ? ly / (opts.height * 0.5) : 0;
    const zArch = -opts.arch * (ny * ny * 0.65 + nx * nx * 0.35);
    const zCup = -Math.abs(nx) * opts.vFold;
    const ang = opts.twist * ny;
    const cs = Math.cos(ang);
    const sn = Math.sin(ang);
    const zz = zArch + zCup;
    pos.setXYZ(i, lx * cs - zz * sn, ly, lx * sn + zz * cs);
  }
  geo.computeVertexNormals();
  return paintVertexColors(geo, opts.innerCol, opts.outerCol, opts.depthMix);
}

/** Helper to attach a small cluster of sculpted 3D oval leaves directly around a branch tip. */
function appendLeafRosette(
  target: THREE.BufferGeometry[],
  origin: THREE.Vector3,
  dir: THREE.Vector3,
  count: number,
  seed: number,
  size: { w: number; l: number; arch: number; cup: number; pointed: number },
  palette: { base: THREE.Color; mid: THREE.Color; tip: THREE.Color },
): void {
  const baseYaw = Math.atan2(dir.x, dir.z);
  for (let k = 0; k < count; k++) {
    const h1 = detHash(seed * 7.3 + k * 2.1);
    const h2 = detHash(seed * 3.9 + k * 5.7);
    const leaf = buildSculptedShrubLeaf({
      width: size.w * (0.84 + h1 * 0.36),
      length: size.l * (0.82 + h2 * 0.42),
      arch: size.arch * (0.75 + h1 * 0.5),
      cup: size.cup * (0.8 + h2 * 0.4),
      twist: (h1 - 0.5) * 0.55,
      pointedness: size.pointed,
      baseCol: palette.base,
      midCol: palette.mid,
      tipCol: palette.tip,
      segsY: 3,
      leafSeed: h1,
    });
    const pitch = 0.35 + h2 * 0.72;
    const yaw = baseYaw + (k / count) * Math.PI * 2 + (h1 - 0.5) * 0.65;
    leaf.rotateX(pitch);
    leaf.rotateY(yaw);
    leaf.translate(
      origin.x + Math.sin(yaw) * 0.04,
      origin.y + (h2 - 0.3) * 0.08,
      origin.z + Math.cos(yaw) * 0.04,
    );
    target.push(leaf);
  }
}

/**
 * Generates one of the 8 distinct high-detail near-range shrub geometries
 * (4 botanical categories x 2 distinct structural variants).
 */
export function buildShrubGeometry(category: ShrubCategory, variant: 0 | 1): ShrubGeometrySet {
  const woodParts: THREE.BufferGeometry[] = [];
  const sprayParts: THREE.BufferGeometry[] = [];
  const leafParts: THREE.BufferGeometry[] = [];
  const seed = SHRUB_CATEGORIES.indexOf(category) * 31.7 + variant * 13.1 + 1.3;

  if (category === 'broadleaf') {
    // Variant 0: fuller irregular woody mound; Variant 1: taller narrower asymmetric upright shrub.
    const stemCount = variant === 0 ? 6 : 5;
    const innerShade = new THREE.Color(0x5d6850);
    const outerLit = new THREE.Color(0xffffff);
    const leafPal = {
      base: new THREE.Color(0x28471f),
      mid: new THREE.Color(0x416d2b),
      tip: new THREE.Color(0x628c3a),
    };

    for (let i = 0; i < stemCount; i++) {
      const s1 = detHash(seed + i * 2.7);
      const s2 = detHash(seed + i * 4.3 + 9.1);
      const yaw = (i / stemCount) * Math.PI * 2 + (s1 - 0.5) * 0.58;
      const spread = variant === 0 ? 0.52 + s2 * 0.42 : 0.34 + s2 * 0.28;
      const height = variant === 0 ? 0.92 + s1 * 0.48 : 1.18 + s1 * 0.56;

      const root = new THREE.Vector3(Math.cos(yaw) * 0.07, -0.14, Math.sin(yaw) * 0.07);
      const mid = new THREE.Vector3(Math.cos(yaw) * spread * 0.46, height * 0.48, Math.sin(yaw) * spread * 0.46);
      const tip = new THREE.Vector3(
        Math.cos(yaw + (s2 - 0.5) * 0.35) * spread,
        height,
        Math.sin(yaw + (s2 - 0.5) * 0.35) * spread,
      );
      woodParts.push(buildWoodyBranch([root, mid, tip], 0.048, 0.017, 5, 5));

      // Secondary lateral fork shooting asymmetrically outward.
      const forkYaw = yaw + (i % 2 === 0 ? 0.62 : -0.68);
      const forkTip = new THREE.Vector3(
        mid.x + Math.cos(forkYaw) * (0.28 + s1 * 0.26),
        mid.y + 0.28 + s2 * 0.24,
        mid.z + Math.sin(forkYaw) * (0.28 + s1 * 0.26),
      );
      woodParts.push(buildWoodyBranch([mid, forkTip], 0.026, 0.011, 3, 4));

      // Inner shaded cupped spray near fork junction + outer sunlit spray at branch tip.
      const innerSpray = buildCurvedShrubSpray({
        width: variant === 0 ? 0.88 : 0.76,
        height: variant === 0 ? 0.82 : 0.78,
        arch: 0.22,
        vFold: 0.14,
        twist: (i % 2 === 0 ? 1 : -1) * 0.2,
        innerCol: innerShade,
        outerCol: outerLit,
        depthMix: 0.18,
      });
      innerSpray.rotateX(-0.48 + (s1 - 0.5) * 0.55);
      innerSpray.rotateY(yaw + 0.35);
      innerSpray.translate(mid.x * 0.92, mid.y + 0.12, mid.z * 0.92);
      sprayParts.push(innerSpray);

      const outerSpray = buildCurvedShrubSpray({
        width: variant === 0 ? 1.02 : 0.88,
        height: variant === 0 ? 0.9 : 0.86,
        arch: 0.28,
        vFold: 0.16,
        twist: (s2 - 0.5) * 0.35,
        innerCol: innerShade,
        outerCol: outerLit,
        depthMix: 0.65,
      });
      outerSpray.rotateX(-0.72 + (s2 - 0.5) * 0.48);
      outerSpray.rotateY(forkYaw);
      outerSpray.translate(tip.x * 0.92, tip.y - 0.02, tip.z * 0.92);
      sprayParts.push(outerSpray);

      // Individually sculpted 3D oval-pointed accent leaves at outer branch tips.
      appendLeafRosette(
        leafParts,
        tip,
        tip.clone().sub(mid),
        2,
        seed + i * 11.1,
        { w: 0.17, l: 0.32, arch: 0.08, cup: 0.036, pointed: 0.78 },
        leafPal,
      );
    }

    // Irregular asymmetric upper crown cluster breaking any domed symmetry.
    for (let k = 0; k < 2; k++) {
      const a = k * 2.4 + variant * 1.1;
      const crownSpray = buildCurvedShrubSpray({
        width: variant === 0 ? 0.96 : 0.82,
        height: variant === 0 ? 0.86 : 0.92,
        arch: 0.25,
        vFold: 0.14,
        twist: (k === 0 ? 1 : -1) * 0.18,
        innerCol: innerShade,
        outerCol: outerLit,
        depthMix: 0.82,
      });
      crownSpray.rotateX(-0.92 + k * 0.36);
      crownSpray.rotateY(a);
      crownSpray.translate(Math.cos(a) * 0.18, variant === 0 ? 1.18 + k * 0.14 : 1.48 + k * 0.16, Math.sin(a) * 0.18);
      sprayParts.push(crownSpray);
    }

    return {
      category,
      variant,
      woodGeo: mergeSimple(woodParts, true, true),
      sprayGeo: mergeSimple(sprayParts, true, true),
      accentLeafGeo: mergeSimple(leafParts, true, true),
    };
  }

  if (category === 'spreading') {
    // Low coastal/riverbank spreading shrub — genuinely WIDER than tall (width/height >= 1.75).
    const stemCount = variant === 0 ? 7 : 6;
    const innerShade = new THREE.Color(0x616b51);
    const outerLit = new THREE.Color(0xffffff);
    const leafPal = {
      base: new THREE.Color(0x3a5226),
      mid: new THREE.Color(0x557135),
      tip: new THREE.Color(0x748f48),
    };

    for (let i = 0; i < stemCount; i++) {
      const s1 = detHash(seed + i * 3.1 + 2.2);
      const s2 = detHash(seed + i * 5.9 + 1.4);
      const asym = variant === 1 ? (i < 3 ? 1.24 : 0.78) : 0.92 + s1 * 0.26;
      const yaw = (i / stemCount) * Math.PI * 2 + (s1 - 0.5) * 0.48;
      const reach = (0.98 + s2 * 0.52) * asym;
      const peakY = 0.28 + s1 * 0.26;

      const root = new THREE.Vector3(Math.cos(yaw) * 0.08, -0.12, Math.sin(yaw) * 0.08);
      const elbow = new THREE.Vector3(Math.cos(yaw) * reach * 0.48, peakY * 0.65, Math.sin(yaw) * reach * 0.48);
      const tip = new THREE.Vector3(Math.cos(yaw) * reach, peakY * (0.72 + s2 * 0.4), Math.sin(yaw) * reach);
      woodParts.push(buildWoodyBranch([root, elbow, tip], 0.042, 0.014, 4, 5));

      const sideYaw = yaw + (i % 2 === 0 ? 0.54 : -0.54);
      const subTip = new THREE.Vector3(
        elbow.x + Math.cos(sideYaw) * 0.46,
        elbow.y + 0.14 + s1 * 0.12,
        elbow.z + Math.sin(sideYaw) * 0.46,
      );
      woodParts.push(buildWoodyBranch([elbow, subTip], 0.022, 0.01, 3, 4));

      // Low sideways-growing cupped sprays hugging soil contour.
      const lowSpray = buildCurvedShrubSpray({
        width: 0.94,
        height: 0.72,
        arch: 0.22,
        vFold: 0.12,
        twist: (s1 - 0.5) * 0.3,
        innerCol: innerShade,
        outerCol: outerLit,
        depthMix: 0.26 + (i % 2) * 0.35,
      });
      lowSpray.rotateX(-1.12 + (s2 - 0.5) * 0.32);
      lowSpray.rotateY(yaw);
      lowSpray.translate(tip.x * 0.85, tip.y + 0.06, tip.z * 0.85);
      sprayParts.push(lowSpray);

      const midSpray = buildCurvedShrubSpray({
        width: 0.84,
        height: 0.64,
        arch: 0.18,
        vFold: 0.1,
        twist: (s2 - 0.5) * 0.25,
        innerCol: innerShade,
        outerCol: outerLit,
        depthMix: 0.68,
      });
      midSpray.rotateX(-1.05 + (s1 - 0.5) * 0.26);
      midSpray.rotateY(sideYaw);
      midSpray.translate(subTip.x * 0.88, subTip.y + 0.06, subTip.z * 0.88);
      sprayParts.push(midSpray);

      appendLeafRosette(
        leafParts,
        tip,
        tip.clone().sub(elbow),
        2,
        seed + i * 9.3,
        { w: 0.13, l: 0.25, arch: 0.07, cup: 0.028, pointed: 0.68 },
        leafPal,
      );
    }

    return {
      category,
      variant,
      woodGeo: mergeSimple(woodParts, true, true),
      sprayGeo: mergeSimple(sprayParts, true, true),
      accentLeafGeo: mergeSimple(leafParts, true, true),
    };
  }

  if (category === 'palmLike') {
    // Compact palm-like / young pandanus shrub:
    // short fibrous central woody base + angled basal prop roots + golden-angle arching V-folded sword blades.
    // Irregular phyllotaxis avoids artificial flower-star symmetry!
    const stemH = variant === 0 ? 0.42 : 0.58;
    const mainStem = buildWoodyBranch(
      [
        new THREE.Vector3(0, -0.14, 0),
        new THREE.Vector3(variant === 0 ? 0.03 : -0.04, stemH * 0.5, 0.02),
        new THREE.Vector3(variant === 0 ? -0.02 : 0.05, stemH, -0.02),
      ],
      0.115,
      0.088,
      4,
      6,
    );
    woodParts.push(mainStem);

    // 5 small stilt/prop roots anchoring woody base firmly into sandy/coastal soil.
    const rootCount = variant === 0 ? 4 : 5;
    for (let r = 0; r < rootCount; r++) {
      const a = (r / rootCount) * Math.PI * 2 + detHash(seed + r * 3.3) * 0.5;
      const spread = 0.28 + detHash(seed + r * 5.1) * 0.14;
      woodParts.push(
        buildWoodyBranch(
          [
            new THREE.Vector3(Math.cos(a) * 0.07, stemH * 0.52, Math.sin(a) * 0.07),
            new THREE.Vector3(Math.cos(a) * (spread * 0.6), stemH * 0.22, Math.sin(a) * (spread * 0.6)),
            new THREE.Vector3(Math.cos(a) * spread, -0.13, Math.sin(a) * spread),
          ],
          0.028,
          0.015,
          3,
          4,
        ),
      );
    }

    const bladeCount = variant === 0 ? 19 : 23;
    const golden = 2.399963229728653;
    const youngBase = new THREE.Color(0x284b20);
    const youngMid = new THREE.Color(0x4c7c32);
    const youngTip = new THREE.Color(0x7ca249);
    const agedBase = new THREE.Color(0x3a4923);
    const agedMid = new THREE.Color(0x5b6c30);
    const agedTip = new THREE.Color(0x887941);

    for (let i = 0; i < bladeCount; i++) {
      const tOrder = i / (bladeCount - 1); // 0 = lower outer arching blades, 1 = younger upright inner blades
      const h1 = detHash(seed + i * 2.9);
      const h2 = detHash(seed + i * 6.7 + 3.1);
      const yaw = i * golden + (h1 - 0.5) * 0.34;
      const aged = tOrder < 0.26 && h2 > 0.45;
      const len =
        variant === 0
          ? 0.72 + (1 - Math.abs(tOrder - 0.42)) * 0.52 + h1 * 0.2
          : 0.92 + (1 - Math.abs(tOrder - 0.38)) * 0.58 + h1 * 0.24;
      const width = 0.068 + (1 - tOrder * 0.28) * 0.044;
      const tiltOut = (1 - tOrder) * (variant === 0 ? 0.92 : 1.08) + 0.14 + (h2 - 0.5) * 0.18;

      const blade = buildPandanusSwordBlade({
        width,
        length: len,
        arch: 0.28 + (1 - tOrder) * 0.46 + h2 * 0.14,
        sideDrift: (h1 - 0.5) * 0.18,
        twist: (h2 - 0.5) * 0.42,
        keel: 0.022 + (1 - tOrder) * 0.008,
        baseCol: aged ? agedBase : youngBase,
        midCol: aged ? agedMid : youngMid,
        tipCol: aged ? agedTip : youngTip,
        segsY: 5,
        seed: h1,
      });
      blade.rotateX(tiltOut);
      blade.rotateY(yaw);
      const crownOffset = 0.055 * (1 - tOrder);
      blade.translate(
        Math.sin(yaw) * crownOffset,
        stemH * (0.68 + tOrder * 0.28),
        Math.cos(yaw) * crownOffset,
      );
      leafParts.push(blade);
    }

    return {
      category,
      variant,
      woodGeo: mergeSimple(woodParts, true, true),
      sprayGeo: null,
      accentLeafGeo: mergeSimple(leafParts, true, true),
    };
  }

  // Category D: 'jungle' — dense multi-tier asymmetric tropical understory shrub.
  const stemCount = variant === 0 ? 7 : 6;
  const innerShade = new THREE.Color(0x46543d);
  const outerLit = new THREE.Color(0xf6f9ec);
  const leafPal = {
    base: new THREE.Color(0x1b3c18),
    mid: new THREE.Color(0x2f5f24),
    tip: new THREE.Color(0x4f7f32),
  };

  for (let i = 0; i < stemCount; i++) {
    const s1 = detHash(seed + i * 3.7 + 4.4);
    const s2 = detHash(seed + i * 6.1 + 1.8);
    const yaw = (i / stemCount) * Math.PI * 2 + (s1 - 0.5) * 0.65;
    const leanBias = variant === 1 ? 0.28 : 0.0;
    const reach = (variant === 0 ? 0.68 : 0.54) + s2 * 0.44;
    const height = (variant === 0 ? 1.15 : 1.48) + s1 * 0.58;

    const root = new THREE.Vector3(Math.cos(yaw) * 0.08, -0.15, Math.sin(yaw) * 0.08);
    const mid = new THREE.Vector3(
      Math.cos(yaw) * reach * 0.45 + leanBias * 0.35,
      height * 0.5,
      Math.sin(yaw) * reach * 0.45,
    );
    const tip = new THREE.Vector3(
      Math.cos(yaw + (s2 - 0.5) * 0.4) * reach + leanBias,
      height,
      Math.sin(yaw + (s2 - 0.5) * 0.4) * reach,
    );
    woodParts.push(buildWoodyBranch([root, mid, tip], 0.056, 0.018, 5, 5));

    const forkYaw = yaw + (i % 2 === 0 ? 0.72 : -0.66);
    const forkTip = new THREE.Vector3(
      mid.x + Math.cos(forkYaw) * (0.36 + s1 * 0.26),
      mid.y + 0.36 + s2 * 0.28,
      mid.z + Math.sin(forkYaw) * (0.36 + s1 * 0.26),
    );
    woodParts.push(buildWoodyBranch([mid, forkTip], 0.03, 0.012, 3, 4));

    // Dense deep-shadowed lower interior spray.
    const innerSpray = buildCurvedShrubSpray({
      width: 1.02,
      height: 0.96,
      arch: 0.26,
      vFold: 0.16,
      twist: (i % 2 === 0 ? 1 : -1) * 0.24,
      innerCol: innerShade,
      outerCol: outerLit,
      depthMix: 0.1,
    });
    innerSpray.rotateX(-0.42 + (s1 - 0.5) * 0.52);
    innerSpray.rotateY(yaw + 0.22);
    innerSpray.translate(mid.x * 0.85, mid.y + 0.05, mid.z * 0.85);
    sprayParts.push(innerSpray);

    // Outer layered overhanging jungle foliage spray.
    const outerSpray = buildCurvedShrubSpray({
      width: 1.18,
      height: 1.06,
      arch: 0.32,
      vFold: 0.18,
      twist: (s2 - 0.5) * 0.36,
      innerCol: innerShade,
      outerCol: outerLit,
      depthMix: 0.62,
    });
    outerSpray.rotateX(-0.68 + (s2 - 0.5) * 0.5);
    outerSpray.rotateY(forkYaw);
    outerSpray.translate(tip.x * 0.9, tip.y - 0.06, tip.z * 0.9);
    sprayParts.push(outerSpray);

    appendLeafRosette(
      leafParts,
      tip,
      tip.clone().sub(mid),
      2,
      seed + i * 13.7,
      { w: 0.22, l: 0.42, arch: 0.11, cup: 0.044, pointed: 0.96 },
      leafPal,
    );
  }

  // Asymmetric multi-tiered upper sprays creating deep jungle silhouette.
  for (let k = 0; k < 3; k++) {
    const a = k * 2.15 + variant * 0.9;
    const crownSpray = buildCurvedShrubSpray({
      width: 1.12,
      height: 1.0,
      arch: 0.28,
      vFold: 0.15,
      twist: (k % 2 === 0 ? 1 : -1) * 0.22,
      innerCol: innerShade,
      outerCol: outerLit,
      depthMix: 0.72 + k * 0.1,
    });
    crownSpray.rotateX(-0.88 + (k % 2) * 0.42);
    crownSpray.rotateY(a);
    crownSpray.translate(Math.cos(a) * 0.32, 1.4 + k * 0.16, Math.sin(a) * 0.32);
    sprayParts.push(crownSpray);
  }

  return {
    category,
    variant,
    woodGeo: mergeSimple(woodParts, true, true),
    sprayGeo: mergeSimple(sprayParts, true, true),
    accentLeafGeo: mergeSimple(leafParts, true, true),
  };
}

/**
 * Builds lightweight distant-LOD silhouette geometry (~65-80% fewer triangles)
 * per shrub category for smooth Android GPU rendering beyond 45m.
 */
export function buildShrubLodGeometry(category: ShrubCategory): ShrubLodGeometrySet {
  const parts: THREE.BufferGeometry[] = [];
  const innerShade = new THREE.Color(0x526047);
  const outerLit = new THREE.Color(0xffffff);

  if (category === 'palmLike') {
    const baseCol = new THREE.Color(0x284b20);
    const midCol = new THREE.Color(0x4f7e34);
    const tipCol = new THREE.Color(0x7ca249);
    const golden = 2.399963229728653;
    for (let i = 0; i < 9; i++) {
      const tOrder = i / 8;
      const blade = buildPandanusSwordBlade({
        width: 0.125,
        length: 0.96 + (1 - tOrder) * 0.42,
        arch: 0.36 + (1 - tOrder) * 0.34,
        sideDrift: 0,
        twist: 0.12 * (i % 2 === 0 ? 1 : -1),
        keel: 0.018,
        baseCol,
        midCol,
        tipCol,
        segsY: 2,
        seed: i * 0.11,
      });
      blade.rotateX((1 - tOrder) * 0.95 + 0.18);
      blade.rotateY(i * golden);
      blade.translate(0, 0.08, 0);
      parts.push(blade);
    }
    return { category, foliageGeo: mergeSimple(parts, true, true), textured: false };
  }

  const count = category === 'spreading' ? 4 : category === 'broadleaf' ? 4 : 5;
  const w = category === 'spreading' ? 1.55 : category === 'jungle' ? 1.65 : 1.38;
  const h = category === 'spreading' ? 0.78 : category === 'jungle' ? 1.58 : 1.34;
  const centerY = category === 'spreading' ? 0.34 : category === 'jungle' ? 0.78 : 0.66;

  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI + (i % 2) * 0.32;
    const card = buildCurvedShrubSpray({
      width: w,
      height: h,
      arch: 0.24,
      vFold: 0.16,
      twist: 0.14 * (i % 2 === 0 ? 1 : -1),
      innerCol: innerShade,
      outerCol: outerLit,
      depthMix: 0.35 + (i / count) * 0.5,
      segsX: 2,
      segsY: 2,
    });
    card.rotateX(category === 'spreading' ? -1.05 : -0.3 + (i % 2) * 0.45);
    card.rotateY(a);
    card.translate(Math.cos(a * 2.1) * 0.18, centerY, Math.sin(a * 2.1) * 0.18);
    parts.push(card);
  }

  // Horizontal cap spray keeps elevated/aerial silhouettes cohesive at far range.
  const cap = buildCurvedShrubSpray({
    width: w * 1.04,
    height: w * 0.96,
    arch: 0.28,
    vFold: 0.12,
    twist: 0.1,
    innerCol: innerShade,
    outerCol: outerLit,
    depthMix: 0.78,
    segsX: 2,
    segsY: 2,
  });
  cap.rotateX(-Math.PI * 0.5);
  cap.translate(0, category === 'spreading' ? 0.48 : centerY + 0.38, 0);
  parts.push(cap);

  return { category, foliageGeo: mergeSimple(parts, true, true), textured: true };
}

/**
 * Deterministic biome-aware shrub category selection preserving existing placement coordinates:
 * - Low coastal/sandy margins favor low spreading shrubs & compact young pandanus (palmLike).
 * - Steep/high mountain & deep forest interiors favor dense jungle & broadleaf shrubs.
 * - Mid-elevation open lands mix broadleaf, spreading, and occasional palmLike shrubs.
 */
export function classifyShrubCategory(
  index: number,
  tint: number,
  ctx: ShrubBiomeContext,
): ShrubCategory {
  const r = detHash(index * 1.73 + tint * 19.7);
  const nearCoast = ctx.elevation < 5.4 || ctx.distFromCenter > ctx.islandRadius * 0.68;
  if (nearCoast) {
    if (r < 0.46) return 'spreading';
    if (r < 0.76) return 'palmLike';
    return 'broadleaf';
  }
  const deepMountainOrJungle = ctx.elevation > 11.5 || ctx.slope > 0.28;
  if (deepMountainOrJungle) {
    if (r < 0.52) return 'jungle';
    if (r < 0.84) return 'broadleaf';
    return r < 0.94 ? 'spreading' : 'palmLike';
  }
  // Mid-elevation inland open areas & forest edges: rich balanced mix.
  if (r < 0.38) return 'broadleaf';
  if (r < 0.64) return 'spreading';
  if (r < 0.86) return 'jungle';
  return 'palmLike';
}

const SHRUB_PALETTES: Record<ShrubCategory, readonly number[]> = {
  broadleaf: [0xdde9cd, 0xcfdfbb, 0xe8eed4, 0xc8d9b4],
  spreading: [0xdbe2c4, 0xc8d6ae, 0xe2e4c9, 0xbfd0a6],
  palmLike: [0xe6f0d6, 0xd4e6be, 0xdfe9ca, 0xcbe0b2],
  jungle: [0xcbdcb9, 0xbcd1ab, 0xd6e3c2, 0xb5caa4],
};

/**
 * Computes deterministic non-uniform size, crown proportion, subtle lean, and natural
 * green/olive foliage variation — never uniform scaling of a single clone.
 */
export function computeShrubInstanceTransform(
  baseScale: number,
  baseYaw: number,
  baseLeanX: number,
  baseLeanZ: number,
  baseTint: number,
  category: ShrubCategory,
  index: number,
): ShrubInstanceTransform {
  const h1 = detHash(index * 2.13 + baseTint * 11.3);
  const h2 = detHash(index * 4.71 + baseTint * 7.9);
  const h3 = detHash(index * 8.39 + baseTint * 13.1);

  // Small / medium / large maturity mix + distinct low-wide vs tall-narrow aspect variation.
  const maturity = 0.68 + h1 * 0.72; // 0.68x .. 1.40x
  let aspectW = 0.84 + h2 * 0.38;
  let aspectH = 0.82 + h3 * 0.42;
  if (category === 'spreading') {
    aspectW *= 1.12;
    aspectH *= 0.86;
  } else if (category === 'palmLike') {
    aspectW *= 0.94;
    aspectH *= 1.04;
  }

  const sBase = Math.max(0.45, baseScale) * maturity * 0.82;
  const palette = SHRUB_PALETTES[category];
  const pIdx = Math.min(palette.length - 1, Math.floor(h2 * palette.length));

  return {
    scaleX: sBase * aspectW,
    scaleY: sBase * aspectH,
    scaleZ: sBase * (aspectW * (0.9 + h1 * 0.22)),
    yaw: baseYaw,
    leanX: baseLeanX * 0.65 + (h2 - 0.5) * 0.09,
    leanZ: baseLeanZ * 0.65 + (h3 - 0.5) * 0.09,
    tintHex: palette[pIdx],
    hueShift: (h3 - 0.5) * 0.05,
    satShift: (h1 - 0.5) * 0.11,
    lightShift: (h2 - 0.5) * 0.11,
  };
}

export type ShrubShaderOptions = {
  heightRef: number;
  amplitude: number;
  speed: number;
  fadeStart: number;
  fadeEnd: number;
  fadeInStart?: number;
  fadeInEnd?: number;
  translucency?: number;
  aoStrength?: number;
  key: string;
};

/**
 * Mobile-safe GPU shrub shader extending MeshStandardMaterial:
 * - Root-anchored wind sway (roots stay pinned at y <= 0)
 * - Smooth distance fade LOD collapsing out-of-range vertices to zero-area degenerate triangles
 * - Interior/base ambient occlusion darkening + backlit sunlit leaf translucency
 * - Subtle monsoon rain wetness darkening & sheen
 */
export function applyShrubShader(
  material: THREE.MeshStandardMaterial,
  wind: WindUniforms,
  opts: ShrubShaderOptions,
): THREE.MeshStandardMaterial {
  const fadeInStart = opts.fadeInStart ?? -1.0;
  const fadeInEnd = opts.fadeInEnd ?? -1.0;
  const translucency = opts.translucency ?? 0.36;
  const aoStrength = opts.aoStrength ?? 0.34;

  material.customProgramCacheKey = () => opts.key;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = wind.uWindTime;
    shader.uniforms.uWindPower = wind.uWindPower;
    shader.uniforms.uSunDir = wind.uSunDir;
    shader.uniforms.uDayRatio = wind.uDayRatio;
    shader.uniforms.uGroundWetness = wind.uGroundWetness;
    shader.uniforms.uRainIntensity = wind.uRainIntensity;
    shader.uniforms.uShrubHRef = { value: opts.heightRef };
    shader.uniforms.uShrubAmp = { value: opts.amplitude };
    shader.uniforms.uShrubSpeed = { value: opts.speed };
    shader.uniforms.uShrubFadeStart = { value: opts.fadeStart };
    shader.uniforms.uShrubFadeEnd = { value: opts.fadeEnd };
    shader.uniforms.uShrubFadeInStart = { value: fadeInStart };
    shader.uniforms.uShrubFadeInEnd = { value: fadeInEnd };
    shader.uniforms.uShrubTrans = { value: translucency };
    shader.uniforms.uShrubAo = { value: aoStrength };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform float uWindTime;
         uniform float uWindPower;
         uniform float uShrubHRef;
         uniform float uShrubAmp;
         uniform float uShrubSpeed;
         uniform float uShrubFadeStart;
         uniform float uShrubFadeEnd;
         uniform float uShrubFadeInStart;
         uniform float uShrubFadeInEnd;
         uniform float uShrubAo;
         varying float vShrubAo;
         varying float vShrubHeightT;
         varying vec3 vShrubWorldPos;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         {
           vec3 instOrigin = vec3(0.0);
           #ifdef USE_INSTANCING
             instOrigin = instanceMatrix[3].xyz;
           #endif
           float distCam = distance(instOrigin, cameraPosition);
           float outScale = 1.0 - smoothstep(uShrubFadeStart, uShrubFadeEnd, distCam);
           float inScale = uShrubFadeInStart >= 0.0
             ? smoothstep(uShrubFadeInStart, uShrubFadeInEnd, distCam)
             : 1.0;
           float lodScale = outScale * inScale;

           if (lodScale <= 0.01) {
             // Collapse out-of-range shrubs to zero-area degenerate triangles (0 rasterized pixels on mobile GPU).
             transformed = vec3(0.0);
             vShrubAo = 1.0;
             vShrubHeightT = 0.0;
             vShrubWorldPos = instOrigin;
           } else {
             float hFlex = clamp(transformed.y / max(0.2, uShrubHRef), 0.0, 1.35);
             float radOut = clamp(length(transformed.xz) / max(0.35, uShrubHRef * 0.72), 0.0, 1.0);
             vShrubHeightT = clamp(hFlex, 0.0, 1.0);
             vShrubAo = 1.0 - uShrubAo * (1.0 - clamp(hFlex * 0.58 + radOut * 0.54, 0.0, 1.0));

             float windScale = 0.35 + uWindPower * 0.85;
             float phase = dot(instOrigin.xz, vec2(0.31, 0.27)) + dot(transformed.xz, vec2(1.4, 1.1));
             float sway = sin(uWindTime * uShrubSpeed + phase)
                        + 0.4 * sin(uWindTime * (uShrubSpeed * 1.9) + phase * 1.65);
             float flex2 = hFlex * hFlex;
             transformed.x += sway * flex2 * uShrubAmp * windScale;
             transformed.z += cos(uWindTime * (uShrubSpeed * 0.88) + phase * 1.2) * flex2 * uShrubAmp * 0.6 * windScale;
             transformed.y *= mix(0.22, 1.0, lodScale);

             vec4 sPos = vec4(transformed, 1.0);
             #ifdef USE_INSTANCING
               sPos = instanceMatrix * sPos;
             #endif
             vShrubWorldPos = (modelMatrix * sPos).xyz;
           }
         }`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform vec3 uSunDir;
         uniform float uDayRatio;
         uniform float uGroundWetness;
         uniform float uRainIntensity;
         uniform float uShrubTrans;
         varying float vShrubAo;
         varying float vShrubHeightT;
         varying vec3 vShrubWorldPos;`,
      )
      .replace(
        '#include <dithering_fragment>',
        `#include <dithering_fragment>
         {
           float wet = clamp(uGroundWetness, 0.0, 1.0);
           gl_FragColor.rgb *= clamp(vShrubAo, 0.42, 1.0) * mix(1.0, 0.78, wet);
           if (uShrubTrans > 0.001 && uDayRatio > 0.06) {
             vec3 vDir = normalize(cameraPosition - vShrubWorldPos);
             vec3 sDir = normalize(uSunDir);
             float back = pow(clamp(dot(-vDir, sDir), 0.0, 1.0), 2.6);
             float elev = clamp(sDir.y * 1.6 + 0.28, 0.0, 1.0);
             float rainAtten = 1.0 - clamp(uRainIntensity * 0.62, 0.0, 0.62);
             gl_FragColor.rgb += vec3(0.54, 0.68, 0.24) * back * elev * rainAtten * uDayRatio * uShrubTrans * (0.35 + 0.65 * vShrubHeightT);
           }
         }`,
      );
  };
  return material;
}
