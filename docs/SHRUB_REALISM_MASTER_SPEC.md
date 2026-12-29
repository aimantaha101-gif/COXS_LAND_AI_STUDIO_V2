# COX'S LAND — Shrub Realism Master Specification

> **MANDATORY READ BEFORE MODIFYING SHRUBS, BUSHES, OR UNDERSTORY FOLIAGE.**
> Any future developer or AI assistant MUST read this document before modifying `src/engine/render/realisticShrubs.ts`, `createShrubLeafClusterTexture` in `src/engine/render/textures.ts`, the shrub instancing block in `src/engine/render/islandScene.ts`, or `tests/shrub_realism.test.ts`.
>
> **Target Approved Branch:** `feature/environment-first-22-2026-12-29` (do **not** modify or merge into `main` without explicit owner authorization).

---

## 1. Original Visual Problem
Previously, all `920` placed shrubs (`world.props.bushes`) rendered inside `src/engine/render/islandScene.ts` using:
- **Single primitive blob geometry:** `buildOrganicCanopyGeometry([[0.95, 1.25, 0.72, 1.15, 0, 0.45], [0.7, 1.1, 0.68, 1.0, 0.55, 0.35]])` (two displaced `IcosahedronGeometry(detail=1)` lumps stacked together).
- **Opaque untextured material:** `new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88 })` with zero alpha cutout, zero leaf texture, zero veins, and flat plastic-green shading (`[0x3d6f30, 0x4d823a, 0x325e28]`).
- **Zero woody structure:** No stems, no forked branches, and no root grounding connecting the plant to terrain.
- **Zero category or shape variety:** All `920` shrubs shared **one** identical silhouette uniformly scaled via `dummy.scale.setScalar(item.scale)`.
- **Zero wind sway, interior AO, or translucency:** Completely rigid blobs frozen during monsoon storms.
- **No distance LOD or quality scaling:** `bushes` were not registered in `setQuality()` (`medium`/`high`/`ultra`).

This document replaces that legacy placeholder permanently.

---

## 2. Exact Desired Appearance
Every shrub in COX'S LAND must read as a **realistic, dense, naturally growing tropical shrub** belonging to the same visual craft bar as the island's upgraded trees and 3D grass:
- Visibly forked woody stems and basal roots grounded firmly into the soil.
- Layered foliage combining cupped alpha-cutout leaf-cluster sprays **and** individually sculpted 3D oval-pointed or sword-shaped leaves with central midribs and natural curvature.
- Distinct botanical silhouettes across categories and variants (small, medium, large, low-wide, tall-narrow, irregular spreading, and dense jungle thickets).
- Darker interior/lower foliage and lighter sun-facing outer foliage with muted natural green/olive tones (zero neon plastic green).
- Cohesive monsoon wind sway (woody stems and leaves moving together as one plant), damp rain darkening, and backlit sunlight translucency.

---

## 3. All Four Shrub Categories (`src/engine/render/realisticShrubs.ts`)

| Category | Role & Silhouette | Variants | Measured Near Tris (`v0` / `v1`) | LOD Tris | Savings | Island Count (`920` total) |
| --- | --- | --- | --- | --- | --- | --- |
| **`broadleaf`** | Natural multi-stem broadleaf shrub with dense layered oval-pointed leaves & irregular crown | `v0`: fuller mound; `v1`: taller narrow upright | `700` (`wood 444 + spray 112 + leaf 144`) / `586` | `40` | `93.8%` | `216` |
| **`spreading`** | Low coastal/riverbank spreading shrub — genuinely **wider than tall** (`width/height >= 1.75`) | `v0`: broad coastal mat; `v1`: asymmetric bank spreader | `728` (`wood 448 + spray 112 + leaf 168`) / `624` | `40` | `94.1%` | `371` |
| **`palmLike`** | Compact young pandanus/palm-like shrub with short woody base, basal prop roots & **no spray billboards** | `v0`: `19` upright arching sword blades; `v1`: `23` wider arching blades | `524` (`wood 144 + spray 0 + leaf 380`) / `628` | `72` | `87.5%` | `234` |
| **`jungle`** | Dense multi-tier asymmetric tropical understory shrub with deep shaded interior cavity | `v0`: broad dense thicket; `v1`: leaning slope shrub | `822` (`wood 518 + spray 136 + leaf 168`) / `708` | `48` | `93.7%` | `99` |

---

## 4. Leaf Geometry and Material Requirements
1. **Individually Sculpted 3D Leaves (`buildSculptedShrubLeaf`):**
   - Botanical oval-pointed envelope (widest at `t ~ 0.35..0.44`, minimum tip width `>= 0.08` to eliminate degenerate triangles).
   - Raised V-folded central midrib crease (`midribV + ridgeCrease`), lengthwise arch, wavy edge variation, gentle helical twist, and per-vertex darker base → brighter tip shading.
2. **Pandanus/Palm-Like Sword Blades (`buildPandanusSwordBlade`):**
   - Long narrow strap-like tapering blades arranged in golden-angle phyllotaxis (`2.39996 rad` + jitter) to avoid artificial radial flower symmetry.
   - Raised central keel, tip droop, side drift, natural twist, and occasional aged/browned outer lower blades.
3. **Alpha-Cutout Cupped Foliage Sprays (`buildCurvedShrubSpray` + `createShrubLeafClusterTexture`):**
   - 256×256 procedural `CanvasTexture` (`SRGBColorSpace`, `maxAnisotropy`) for `broadleaf`, `spreading`, and `jungle` with branching woody twig skeletons, short petioles, individually distinguishable oval/pointed leaves, pale midribs, lateral veins, dark overlap rims, and muted tropical greens/olives.
   - Mounted on curved, arched, V-folded `PlaneGeometry` meshes (`alphaTest: 0.36` near / `0.32` LOD, `side: THREE.DoubleSide`, per-vertex interior-to-outer color shading).
4. **Shared PBR Woody Bark:**
   - Reuses existing `furrowedBarkPBR` (`map`, `normalMap`, `roughnessMap`) combined with root-to-tip vertex color darkening (`0x3a2d20 → 0x5e4d37`) so zero new bark texture memory is allocated.
5. **Wind, AO, Wetness & Translucency (`applyShrubShader`):**
   - Root-anchored multi-frequency wind sway applied uniformly across wood stems, sprays, and sculpted leaves so branches and foliage move together as one plant.
   - Interior/base ambient occlusion darkening (`aoStrength: 0.30..0.36`), monsoon rain wetness darkening (`uGroundWetness`), and backlit sunlight leaf translucency (`uShrubTrans`, attenuated by rain/night).

---

## 5. Size and Silhouette Variation
`computeShrubInstanceTransform(...)` applies **deterministic non-uniform per-instance scaling** and natural tint shifts (never uniform cloning):
- Measured **`scaleY` range:** `0.355 .. 1.938` (`5.46×` small/medium/large maturity mix).
- Measured **`scaleX / scaleY` aspect ratio range:** `0.630 .. 1.907` (tall-narrow upright shapes through wide-spreading coastal mats).
- Subtle organic slope-safe tilt (`leanX`, `leanZ`) plus `yaw` rotation and subtle HSL shift within muted natural category palettes.
- **Transform Consistency Fix:** `populateShrubMesh` derives `variant = index % 2` from the original bush index so every shrub's near-range meshes and distant LOD mesh share the exact same scale, tilt, and position with zero transition pop.

---

## 6. Placement and Biome Rules
- **100% Preserved Placement:** Uses existing `world.props.bushes` (`920` deterministic placements; `SHRUB_INSTANCE_CEILING = 3000`). Zero changes to roads, rivers, waterfalls, trees, grass coverage, buildings, terrain, or `IslandWorld.getConcealmentAt()`.
- **Biome-Aware Classification (`classifyShrubCategory`):**
  - Near coast / low elevation (`elevation < 5.4` or `distFromCenter > islandRadius * 0.68`): `46%` `spreading`, `30%` `palmLike`, `24%` `broadleaf`.
  - Deep mountain / steep slopes (`elevation > 11.5` or `slope > 0.28`): `52%` `jungle`, `32%` `broadleaf`, `10%` `spreading`, `6%` `palmLike`.
  - Mid-elevation open lands & forest edges: `38%` `broadleaf`, `26%` `spreading`, `22%` `jungle`, `14%` `palmLike`.

---

## 7. Performance and LOD Requirements
Target: Android devices with ~3–5 GB RAM (Capacitor/WebGL).
- **Shared Geometries & Materials:** 8 near geometry sets + 4 LOD geometries, 1 reused bark PBR set (`furrowedBarkPBR`), 3 `256×256` alpha-cutout spray textures.
- **GPU Distance LOD (`applyShrubShader`):**
  - Near wood: fades `46m .. 56m`.
  - Near sprays & sculpted 3D leaves: fades `44m .. 54m`.
  - Distant LOD silhouette: fades in `40m .. 52m`, fades out `140m .. 195m`.
  - Out-of-range vertices (`lodScale <= 0.01`) collapse to zero-area degenerate triangles (`transformed = vec3(0.0)`), costing **0 rasterized pixels** on mobile GPUs with zero per-frame JS loops or allocations.
- **Quality Scaling (`setQuality`):**
  - Registered in `shrubQualityEntries` inside `islandScene.ts`, clamped safely via `Math.min(entry.total, Math.max(1, Math.floor(entry.total * profile.vegetationScale)))`.
  - **Codebase Reality Note:** `src/core/config.ts` currently supports **`medium` (`0.72×`), `high` (`0.90×`), and `ultra` (`1.00×`)** — there is **no `low` preset** in this repository snapshot.
- **Android Hardware Profiling:** **PENDING** (no physical 3–5 GB RAM Android device available in this container).

---

## 8. Testing Requirements (`tests/shrub_realism.test.ts`)
Automated tests verify:
- All 4 categories × 2 variants (`8` near architectures) + `4` LOD geometries build cleanly in Node without DOM/WebGL.
- Finite positions, normals, UVs, and vertex colors on every geometry.
- **Zero degenerate zero-area triangles** (`area <= 1e-8`) across every `woodGeo`, `sprayGeo`, `accentLeafGeo`, and `lodGeo`.
- Ground contact anchoring (`woodGeo.boundingBox.min.y <= -0.05`).
- Structural difference between `v0` and `v1` of every category.
- `spreading` shrubs are genuinely wider than tall (`width >= height * 1.75`); `palmLike` has `sprayGeo === null`.
- Distant LOD uses `< 45%` of near triangle count (measured `87.5%..94.1%` reduction).
- Full `IslandWorld` classification covers all 4 categories, stays `<= SHRUB_INSTANCE_CEILING` (`3,000`), confirms non-uniform aspect spread (`> 0.5`) and maturity range (`> 2.0×`), and preserves `getConcealmentAt` + `world.props.vegetation`.

---

## 9. Current Implementation Details
- Every single one of the `920` instances in `world.props.bushes` now renders through the new 4-category × 2-variant system in `src/engine/render/islandScene.ts`.
- The legacy `buildOrganicCanopyGeometry` call for `bushes` is completely replaced (no remaining shrub instances use the old blob mesh).
- All previous upgrades (Trees, Individual 3D Grass Blades, ~43% Grass Coverage, Soil & Grass Separation, Sun/Sky Dome fix, Underwater Ecosystem, Independent Auto-Run `RUN` fix) remain preserved untouched.

---

## 10. Modified & Created Source Files
- **Created:** `src/engine/render/realisticShrubs.ts`
- **Modified:** `src/engine/render/textures.ts` (added `ShrubTextureVariant` & `createShrubLeafClusterTexture`)
- **Modified:** `src/engine/render/islandScene.ts` (replaced legacy `bushGeo` block, wired imports & `shrubQualityEntries` inside `setQuality`)
- **Created:** `tests/shrub_realism.test.ts`
- **Created:** `docs/SHRUB_REALISM_MASTER_SPEC.md` (this file)
- **Modified:** `docs/SESSION_HANDOFF.md`, `docs/DEVELOPMENT_STATUS.md`, `AGENTS.md`

---

## 11. Verified and Unverified Features (Honest Status — 2026-12-29)
- **IMPLEMENTED:** All 4 shrub categories, 8 near architectures, 4 LOD silhouettes, 3 leaf-cluster alpha-cutout textures, woody stem PBR reuse, wind/AO/wetness/translucency shader, biome-aware classification, non-uniform scaling, quality-preset scaling, and unit tests.
- **VERIFIED (Automated):**
  - `npm run typecheck` — exited `0`.
  - `npm run typecheck:core` — exited `0`.
  - `npm test` — **`82/82` passed** (`0` failed, `28.24s`), including both new tests in `tests/shrub_realism.test.ts`.
  - `npm run build` — succeeded in `5.63s` (`dist/assets/three-DfowG_iZ.js 513.66 kB`, `dist/assets/index-BIBXC5Hu.js 899.90 kB`).
  - `npm run verify` — exited `0` (reported pre-existing baseline manifest diffs).
  - `compile_applet` — run at end of turn.
- **PARTIALLY VERIFIED:** Live 3D shader compilation/visual fidelity across close-up, mid-distance, third-person gameplay, and lighting transitions has **not** been visually inspected in a browser preview in this container.
- **PENDING:**
  - Live Preview screenshot inspection of all 4 categories (close-up leaves, branches, ground contact, lighting transitions).
  - Physical 3–5 GB RAM Android GPU/FPS/memory profiling.
  - Adding a `"lint"` script in `package.json` (`lint_applet` exits `1`: `Script not found "lint"`).
  - Inspecting GitHub Actions run `52549063907` and latest CI run on `feature/environment-first-22-2026-12-29` (no network/GitHub CLI access in this container).
- **BLOCKED:**
  - **Git remote HEAD check, diff review against `ea5fbeda60298f9885d0ad655e2150bd88767ad5`, commit, push to `feature/environment-first-22-2026-12-29`, commit URL, and GitHub Actions verification** could **not** be executed because this container has no `.git` repository, no `gh` CLI, and no GitHub credentials. All changes are saved locally on disk only.

---

## 12. Remaining Tasks
1. Visually inspect rendered shrubs in a live WebGL Preview / Android build across all 4 categories (`broadleaf`, `spreading`, `palmLike`, `jungle`), tuning leaf size, alphaTest, spray density, or branch thickness if any close-up silhouette feels sparse or overly stiff.
2. Benchmark draw calls, vertex transform time, and RAM on a physical 3–5 GB RAM Android device; consider reducing `wood` tubular/radial segments if profiling shows near-range vertex pressure.
3. Optionally remove the now-unused `buildOrganicCanopyGeometry` helper inside `src/engine/render/islandScene.ts` after confirming no external branch relies on it.
4. Commit and push all modified/created files from a Git-authenticated environment to `feature/environment-first-22-2026-12-29` and verify GitHub Actions passes.

---

## 13. Future Development Instructions
- Always preserve the 4 distinct botanical categories and `<= SHRUB_INSTANCE_CEILING` (`3,000`).
- Keep `src/engine/render/realisticShrubs.ts` pure Three.js (no DOM / React / `document` imports) so `tests/shrub_realism.test.ts` continues running directly in Node.
- Keep `woodMesh`, `sprayMesh`, `leafMesh`, and `lodMesh` wind/LOD uniforms synchronized so woody stems and foliage never detach during monsoon gusts or cross-fades.
- Keep `variant = index % 2` identical between near and LOD population passes.
- If adding flowering coastal shrubs or berry accents later, attach them as small sculpted accent clusters anchored to real branch tips inside a new variant without bloating LOD triangle counts.

---

## 14. WARNING — DO NOT REINTRODUCE CARTOON-LIKE FOLIAGE
> **CRITICAL DO NOT REVERT:**
> Never replace `realisticShrubs.ts` with `IcosahedronGeometry`, `SphereGeometry`, `buildOrganicCanopyGeometry`, or untextured solid-green blobs.
> Never use flat rectangular leaves, symmetrical flower-star radial blade patterns, plastic neon greens, or uniform cloning of a single shrub silhouette.
> **Every shrub in COX'S LAND must remain a multi-part woody + veined-leaf/blade botanical plant with real species-inspired variation and distance LOD.**
