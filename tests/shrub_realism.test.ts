import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { IslandWorld } from '../src/systems/world/islandWorld.ts';
import {
  buildShrubGeometry,
  buildShrubLodGeometry,
  classifyShrubCategory,
  computeShrubInstanceTransform,
  SHRUB_CATEGORIES,
  SHRUB_INSTANCE_CEILING,
  type ShrubCategory,
} from '../src/engine/render/realisticShrubs.ts';

function triangleCount(geo: THREE.BufferGeometry): number {
  const pos = geo.attributes.position;
  return geo.index ? geo.index.count / 3 : pos.count / 3;
}

function assertValidGeometry(geo: THREE.BufferGeometry, label: string): void {
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  const uv = geo.attributes.uv;
  const color = geo.attributes.color;

  assert.ok(pos && pos.count >= 3, `${label}: must have position vertices`);
  assert.ok(norm && norm.count === pos.count, `${label}: normals must match positions`);
  assert.ok(uv && uv.count === pos.count, `${label}: UVs must match positions`);
  assert.ok(color && color.count === pos.count, `${label}: vertex colors must match positions`);
  assert.equal(pos.count % 3, 0, `${label}: non-indexed triangle stream expected`);

  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();
  const cross = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    assert.ok(Number.isFinite(pos.getX(i)) && Number.isFinite(pos.getY(i)) && Number.isFinite(pos.getZ(i)), `${label}: finite position at ${i}`);
    assert.ok(Number.isFinite(norm.getX(i)) && Number.isFinite(norm.getY(i)) && Number.isFinite(norm.getZ(i)), `${label}: finite normal at ${i}`);
    assert.ok(Number.isFinite(uv.getX(i)) && Number.isFinite(uv.getY(i)), `${label}: finite UV at ${i}`);
    assert.ok(Number.isFinite(color.getX(i)) && Number.isFinite(color.getY(i)) && Number.isFinite(color.getZ(i)), `${label}: finite color at ${i}`);
  }

  let minArea = Infinity;
  let degenerateCount = 0;
  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i);
    b.fromBufferAttribute(pos, i + 1);
    c.fromBufferAttribute(pos, i + 2);
    ab.subVectors(b, a);
    ac.subVectors(c, a);
    const area = cross.crossVectors(ab, ac).length() * 0.5;
    if (area < minArea) minArea = area;
    if (area <= 1e-8) degenerateCount++;
  }
  assert.equal(degenerateCount, 0, `${label}: found ${degenerateCount} degenerate triangles (minArea=${minArea})`);
}

test('Shrub geometry: all 4 categories x 2 variants + LODs are valid, non-degenerate, grounded, and distinct', () => {
  for (const cat of SHRUB_CATEGORIES) {
    const v0 = buildShrubGeometry(cat, 0);
    const v1 = buildShrubGeometry(cat, 1);
    const lod = buildShrubLodGeometry(cat);

    assertValidGeometry(v0.woodGeo, `${cat}[0].wood`);
    assertValidGeometry(v1.woodGeo, `${cat}[1].wood`);
    assertValidGeometry(v0.accentLeafGeo, `${cat}[0].accentLeaf`);
    assertValidGeometry(v1.accentLeafGeo, `${cat}[1].accentLeaf`);
    assertValidGeometry(lod.foliageGeo, `${cat}.lod`);

    if (cat === 'palmLike') {
      assert.equal(v0.sprayGeo, null, 'palmLike uses individual sword blades, not spray cards');
      assert.equal(v1.sprayGeo, null, 'palmLike uses individual sword blades, not spray cards');
      assert.equal(lod.textured, false, 'palmLike LOD uses vertex-colored arching blades');
    } else {
      assert.ok(v0.sprayGeo && v1.sprayGeo, `${cat} must provide cupped alpha-cutout leaf sprays`);
      assertValidGeometry(v0.sprayGeo, `${cat}[0].spray`);
      assertValidGeometry(v1.sprayGeo, `${cat}[1].spray`);
      assert.equal(lod.textured, true, `${cat} LOD uses matching leaf-cluster texture`);
    }

    // Ground anchoring: woody base extends slightly below y=0 to prevent floating on slopes.
    const box0 = v0.woodGeo.boundingBox!;
    const box1 = v1.woodGeo.boundingBox!;
    assert.ok(box0.min.y <= -0.05, `${cat}[0] wood base anchored (minY=${box0.min.y.toFixed(3)})`);
    assert.ok(box1.min.y <= -0.05, `${cat}[1] wood base anchored (minY=${box1.min.y.toFixed(3)})`);

    // Variant 0 and Variant 1 must be structurally distinct (different vertex counts or bounds).
    const leafDiff =
      v0.accentLeafGeo.attributes.position.count !== v1.accentLeafGeo.attributes.position.count ||
      Math.abs(box0.max.y - box1.max.y) > 0.05 ||
      Math.abs(box0.max.x - box1.max.x) > 0.05;
    assert.equal(leafDiff, true, `${cat}: variant 0 and variant 1 must differ structurally`);

    // Distant LOD must use strictly fewer triangles than full near-range geometry.
    const nearTris =
      triangleCount(v0.woodGeo) +
      triangleCount(v0.accentLeafGeo) +
      (v0.sprayGeo ? triangleCount(v0.sprayGeo) : 0);
    const lodTris = triangleCount(lod.foliageGeo);
    assert.ok(
      lodTris < nearTris * 0.45,
      `${cat}: LOD (${lodTris} tris) must be <45% of near (${nearTris} tris) for mobile GPU performance`,
    );

    // Botanical proportion check: spreading shrubs must be genuinely wider than tall.
    if (cat === 'spreading') {
      const spBox = v0.sprayGeo!.boundingBox!;
      const width = Math.max(spBox.max.x - spBox.min.x, spBox.max.z - spBox.min.z);
      const height = spBox.max.y - spBox.min.y;
      assert.ok(
        width >= height * 1.75,
        `spreading shrub must be wider than tall (width=${width.toFixed(2)}, height=${height.toFixed(2)})`,
      );
    }

    v0.woodGeo.dispose();
    v0.sprayGeo?.dispose();
    v0.accentLeafGeo.dispose();
    v1.woodGeo.dispose();
    v1.sprayGeo?.dispose();
    v1.accentLeafGeo.dispose();
    lod.foliageGeo.dispose();
  }
});

test('Shrub classification & instance variation: covers all 4 categories, non-uniform scaling, <= 3000 ceiling', () => {
  const world = new IslandWorld();
  assert.ok(world.props.bushes.length >= 750, `expected >= 750 bushes, got ${world.props.bushes.length}`);
  assert.ok(
    world.props.bushes.length <= SHRUB_INSTANCE_CEILING,
    `bush count (${world.props.bushes.length}) must stay <= ${SHRUB_INSTANCE_CEILING}`,
  );

  const counts: Record<ShrubCategory, number> = {
    broadleaf: 0,
    spreading: 0,
    palmLike: 0,
    jungle: 0,
  };
  const ratios: number[] = [];
  const heights: number[] = [];

  for (let i = 0; i < world.props.bushes.length; i++) {
    const b = world.props.bushes[i];
    const cat = classifyShrubCategory(i, b.tint, {
      elevation: b.y + 0.1,
      slope: world.slopeAt(b.x, b.z),
      distFromCenter: Math.hypot(b.x, b.z),
      islandRadius: world.radius,
    });
    counts[cat]++;
    const xf = computeShrubInstanceTransform(b.scale, b.yaw, b.leanX, b.leanZ, b.tint, cat, i);
    assert.ok(xf.scaleX > 0.25 && xf.scaleY > 0.25 && xf.scaleZ > 0.25, 'valid positive shrub scale');
    assert.ok(Number.isFinite(xf.hueShift) && Number.isFinite(xf.lightShift), 'finite color variation');
    ratios.push(xf.scaleX / xf.scaleY);
    heights.push(xf.scaleY);
  }

  for (const cat of SHRUB_CATEGORIES) {
    assert.ok(counts[cat] >= 30, `expected meaningful presence of ${cat} shrubs across island, got ${counts[cat]}`);
  }

  // Verify genuine non-uniform aspect & maturity variation (not uniform clones).
  const minRatio = Math.min(...ratios);
  const maxRatio = Math.max(...ratios);
  const minH = Math.min(...heights);
  const maxH = Math.max(...heights);
  assert.ok(maxRatio - minRatio > 0.5, `aspect ratio spread (${(maxRatio - minRatio).toFixed(2)}) confirms non-uniform shapes`);
  assert.ok(maxH / minH > 2.0, `height ratio (${(maxH / minH).toFixed(2)}) confirms small/medium/large maturity mix`);

  // Verify concealment & grass compatibility remain preserved.
  const bush = world.props.bushes[0];
  assert.ok(world.getConcealmentAt(bush.x, bush.z) >= 0.4, 'shrubs retain stealth concealment');
  assert.ok(world.props.vegetation.length >= 2600, 'existing grass system preserved untouched');
});
