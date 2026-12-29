# COX'S LAND — Session Handoff

## Complete Shrub Realism Repair & Master Spec (2026-12-29)

> Read `docs/SHRUB_REALISM_MASTER_SPEC.md` before changing any shrub geometry, textures, LODs, or placement code.

### Implemented & Saved Locally (On Disk)
- **Replaced Legacy Solid Blob Shrubs (`src/engine/render/islandScene.ts`, `src/engine/render/realisticShrubs.ts`, `src/engine/render/textures.ts`):**
  - Root cause found: all `920` `world.props.bushes` instances used a single untextured solid-green `buildOrganicCanopyGeometry` icosahedron blob (`islandScene.ts:3474`) with zero branches, zero leaf cutouts, zero wind sway, zero LOD, and uniform scaling.
  - Added 4 distinct botanical categories × 2 structural variants (`8` near architectures) + `4` lightweight distance LOD geometries (`87.5%..94.1%` fewer triangles), reusing `furrowedBarkPBR` for zero extra bark texture memory:
    - `broadleaf` (`216` instances, `700`/`586` tris → `40` LOD)
    - `spreading` (`371` instances, `width/height >= 1.75`, `728`/`624` tris → `40` LOD)
    - `palmLike` (`234` instances, young pandanus with prop roots & golden-angle arching sword blades, `sprayGeo === null`, `524`/`628` tris → `72` LOD)
    - `jungle` (`99` instances, dense asymmetric understory, `822`/`708` tris → `48` LOD)
  - Added `createShrubLeafClusterTexture('broadleaf' | 'spreading' | 'jungle')` (`256×256` procedural alpha-cutout textures with woody twig forks, veined oval/pointed leaves, dark inner shading, muted olive/green palettes).
  - Added `applyShrubShader` (synchronized root-pinned wind sway across wood + sprays + sculpted leaves, interior AO, monsoon wetness darkening, backlit translucency, and zero-pixel degenerate GPU distance LOD culling) + `shrubQualityEntries` scaling in `setQuality` (safe `Math.min(entry.total, ...)` clamp). Note: `src/core/config.ts` supports `medium`/`high`/`ultra` (no `low` preset).
  - Added deterministic non-uniform scaling (`scaleY: 0.355..1.938`, aspect ratio `0.630..1.907`) and matched `variant = index % 2` identically between near and LOD passes. Preserved `920` placements (`<= 3,000` ceiling), `getConcealmentAt`, grass coverage, trees, roads, rivers, waterfalls, buildings, and terrain untouched.
- **Tests & Documentation:**
  - Created `tests/shrub_realism.test.ts` (finite attributes, zero degenerate triangles, grounding, category proportions, variant uniqueness, LOD savings, biome counts, non-uniform scaling, concealment & grass preservation).
  - Created `docs/SHRUB_REALISM_MASTER_SPEC.md` (all 14 required sections) and updated `docs/SESSION_HANDOFF.md`, `docs/DEVELOPMENT_STATUS.md`, and `AGENTS.md`.

### Verification Results (2026-12-29)
- `npm run typecheck && npm run typecheck:core && npm test && npm run build`: **Passed** (`82/82` tests passing in `28.24s`; `dist/assets/three-DfowG_iZ.js 513.66 kB`, `dist/assets/index-BIBXC5Hu.js 899.90 kB`, `✓ built in 5.63s`).
- `npm run verify`: Exited `0` (pre-existing baseline manifest diffs).
- `lint_applet`: Exited `1` (`error: Script not found "lint"` — no `"lint"` script in `package.json`).
- **Not Executed:** Live browser Preview visual QA screenshots of rendered shrubs and physical 3–5 GB RAM Android device benchmarking.
- **Git / GitHub / CI Status (`BLOCKED`):** No `.git` repository, `gh` CLI, or GitHub credentials exist in this container. Remote HEAD (`ea5fbeda60298f9885d0ad655e2150bd88767ad5`), branch `feature/environment-first-22-2026-12-29`, commit/push, and GitHub Actions run `52549063907` could **not** be checked or executed. Changes are saved locally on disk only.

---

## Independent RUN & Auto-Run Fix + Master Doc (2026-12-29)

> **Supersedes the earlier "RUN / Sprint Manual-Modifier Fix" entry below.** Read `docs/RUN_AUTO_RUN_SYSTEM_MASTER.md` before changing any `RUN`, Auto-Run, or joystick code.

### Implemented & Saved Locally (On Disk)
- **Independent Auto-Run `RUN` System (`src/ui/autoRunController.ts`, `src/ui/MobileControls.tsx`, `src/ui/App.tsx`, `tests/expansion.test.ts`):**
  - Replaced the superseded manual-sprint-modifier behavior with the exact 6-rule independent forward Auto-Run command (`INPUT_EPS = 0.01`):
    1. Pressing `RUN` automatically runs forward (`x = 0, z = -1, run = true, autoRunActive = true`) without joystick input.
    2. Touching or using the joystick immediately cancels Auto-Run (`active = false, autoRunActive = false`), including dead-center touches inside the deadzone via `onJoystickEngage` → `autoRunRef.current.cancel()`.
    3. While using the joystick, the character moves manually at **normal walking speed** (`run = false`, even if `Shift` is held).
    4. Releasing the joystick stops the character (`x = 0, z = 0, run = false`).
    5. Releasing the joystick does **NOT** automatically restart Auto-Run (`autoRunActive = false`).
    6. Pressing `RUN` again restarts automatic forward running.
  - Added `onJoystickEngage?: () => void` on `MobileControls` (`handleStickDown`), updated `RUN` button `aria-label` to `'Auto-running forward (tap to stop)' : 'Tap to auto-run forward'`, and synced React highlight state inside `syncInput()` via `setAutoRunActive`.
  - Preserved `PlayerSystem`, `src/app.ts`, camera rotation, yaw turning, collision, and gravity untouched (zero duplicate movement calculations).
  - Updated `tests/expansion.test.ts` to assert idle, all 6 required behaviors, dead-center `cancel()`, joystick+`Shift` walk speed, keyboard walk/`Shift` sprint, `Shift` alone idle, toggle off, and `reset()`.
- **Master Documentation & Permanent Guardrails:**
  - Created `docs/RUN_AUTO_RUN_SYSTEM_MASTER.md` (10 required sections, transition table, root causes, input priority, checklist, status matrix, permanent warning against reverting to speed-multiplier-only `RUN`).
  - Updated `docs/SESSION_HANDOFF.md`, `docs/DEVELOPMENT_STATUS.md`, and `AGENTS.md` with references to `docs/RUN_AUTO_RUN_SYSTEM_MASTER.md`.

### Verification Results (2026-12-29)
- `npm run typecheck && npm run typecheck:core && npm test && npm run build`: **Passed** (`80/80` tests passing in `23.80s`; `dist/assets/three-DfowG_iZ.js 513.66 kB`, `dist/assets/index-hVnwvs8O.js 877.81 kB`, `✓ built in 5.55s`).
- `lint_applet`: Exited 1 (`error: Script not found "lint"` — no `"lint"` script in `package.json`).
- **Not Executed:** Live mobile browser interactive touch QA (including simultaneous joystick + camera drag) and physical 3–5 GB RAM Android device benchmarking.
- **Git / GitHub / CI Status (`BLOCKED`):** Target branch `feature/environment-first-22-2026-12-29` could **not** be verified, committed, or pushed because no `.git` repository, `gh` CLI, or GitHub credentials exist in this container. GitHub Actions status was not verified. All changes are saved locally on disk only.

---

## Master Development, ~43% Grass Coverage & Verification (2026-12-29)

### Implemented & Saved Locally (On Disk)
- ~~**RUN / Sprint Manual-Modifier Fix (`src/ui/autoRunController.ts`, `src/ui/MobileControls.tsx`, `tests/expansion.test.ts`):**~~ *(SUPERSEDED by the Independent RUN & Auto-Run Fix section above — see `docs/RUN_AUTO_RUN_SYSTEM_MASTER.md`.)*
- **~43% Island-Wide Macro Grass Coverage & Separate Footprint Measurement (`src/systems/world/islandWorld.ts`, `tests/expansion.test.ts`):**
  - Exported single-source-of-truth `GRASS_MACRO_COVERAGE_THRESHOLD = 0.5`, `grassMacroCoverageAt(x, z)`, and `measureGrassCoverage(world, step)`.
  - Replaced silent probabilistic grass thinning inside `generateProps()` with strict macro-mask adherence on eligible dry land (excluding roads, water, structures, Army Camp plateau, wet beach `h < 0.85`, cliffs `slope > 0.62`), raising mobile-safe 3D tuft counts from `3,411` to **`8,270`** (`targetVeg = 4200`, `targetMtnGrass = 3600`, `rockTuftCap = 240`, `rootTuftCap = 360`), all strictly `<= 1.38m`.
  - Measured separately via `measureGrassCoverage(world, 6)`:
    - Total dry land: `474,840 m²` · Eligible land: `360,360 m²`
    - Macro placement mask: **`43.41%`** of total land (`57.20%` of eligible land) — dead center of 40–45% target
    - Actual 3D tuft blade footprint: **`16,470 m²`** (**`3.47%`** of total land, **`4.57%`** of eligible land; up from `3,975 m²` / `0.84%`) — natural soil remains visible between clusters.
- **Grass Wind / Player-Push Mobile GPU Polish (`src/engine/render/realisticVegetation.ts`):**
  - Refined root-anchored radial push bending (`hT * (0.45 + 0.55 * hT)`) and collapsed out-of-range (`lodScale <= 0.01`) vertices to zero-area degenerate triangles so mobile GPUs discard them in 0 pixels. Persistent flattened trails are **not** implemented.
- **Waterfall Reference Check:** `springRockMat` / `springRockMats` are not present in this snapshot (`islandScene.ts` uses valid local `springStoneMat`).
- **Graphics Settings Note:** `src/core/config.ts` maintains `medium` (`0.72×`), `high` (`0.90×`), and `ultra` (`1.00×`); no `low` preset exists in this codebase.

### Verification Results (2026-12-29)
- `npm run typecheck && npm run typecheck:core && npm test && npm run build`: **Passed** (`80/80` tests passing in `24.60s`; `dist/assets/three-DfowG_iZ.js 513.66 kB`, `dist/assets/index-D6rFr1VS.js 877.56 kB`, `✓ built in 4.87s`).
- `npm run verify`: Exited 0 listing modified files against baseline `MANIFEST.txt`.
- `lint_applet`: Exited 1 (`error: Script not found "lint"` — no `"lint"` script in `package.json`).
- **Not Executed:** Live browser visual QA (grass/wind/player-push/sun screenshots) and physical 3–5 GB RAM Android device benchmarking.
- **Git / GitHub / CI Status (`BLOCKED`):** No `.git` repository, `gh` CLI, or GitHub credentials exist in this container. No remote branch check, commit, push, or GitHub Actions run inspection could be performed here. All changes are saved locally on disk.

---

## Sun Polygonal Artifact Investigation & Realistic Sun Rendering Fix (2026-12-29)

### Root Causes Identified (`src/engine/render/islandScene.ts` — `buildSkyDome`)
There is no separate 3D sun sphere mesh; the sun disc and halo are rendered procedurally inside `buildSkyDome`. Five compounding technical causes produced the polygonal/low-resolution/banded appearance:
1. **FP16/angular precision collapse on `dot(dir, sunN)` near `1.0`:** The old disc used `smoothstep(0.9985, 0.99945, sunDot)` — an edge span of only `0.00095`, smaller than a single FP16 step (`~0.00098`) near `1.0` on mobile GPUs — quantizing the solar disc and corona into stair-stepped/polygonal edges.
2. **Missing `#include <tonemapping_fragment>` and `#include <colorspace_fragment>`:** Three.js `ShaderMaterial` supplies linear RGB color uniforms, so omitting those chunks bypassed `ACESFilmicToneMapping` and `SRGBColorSpace` encoding. The sky appeared un-gamma-corrected next to ACES-mapped clouds/terrain, and `disc = 1.25` hard-clipped per channel into a flat solid circle with harsh color-banding rings.
3. **Low-segment origin-fixed sky dome + `camera.far` clipping:** `SphereGeometry(1080, 28, 18)` (only ~12.9° × 10° quads) stayed fixed at world `(0, 0, 0)` while players roam to `±380m` with `camera.far = 1300` (`380 + 1080 = 1460 > 1300`), causing parallax shift, gradient kinks, and far-plane clipping holes at island edges.
4. **8-bit color banding & unguarded `pow(0.0, ...)`:** Smooth sky/halo gradients lacked dithering (producing visible concentric bands on 8-bit displays), and unguarded `pow(h, ...)`, `pow(sunDot, ...)`, and `pow(mu, ...)` risk undefined NaN seam/edge pixels on strict mobile WebGL drivers.
5. **Binary horizon snap:** `uSunVisible` switched instantaneously `1.0 → 0.0` at `sunY = -0.06` instead of fading smoothly across the horizon with physical horizon occlusion.

### Fix Implemented & Saved Locally (On Disk)
- **`src/engine/render/islandScene.ts` (`buildSkyDome`):**
  - Upgraded sky dome geometry to smooth `SphereGeometry(1050, 64, 36)` (inside `camera.far = 1300`), rendered strictly first (`renderOrder = -100`, `depthTest: false`, `depthWrite: false`, `fog: false`) and centered on the active camera in the vertex shader (`viewMatrix * vec4(position + cameraPosition, 1.0)`).
  - Replaced `dot(dir, sunN)` disc edge math with **precision-safe chord-length angular distance** (`chord = length(dir - sunN)`), rendering a compact realistic solar disc (`~1.6°` diameter) with **Eddington-style limb darkening** and HDR warm-white core (`2.65` linear peak).
  - Replaced `pow(sunDot, 72.0)` corona with smooth `C∞` exponential inner aureole + optical inverse-square Mie veil + broad sunrise/sunset horizon azimuth scatter + overcast cloud-diffused glow (`cloudDiffused`).
  - Added smooth physical horizon visibility & occultation (`smoothstep(-0.05, 0.045, sunN.y)` and `smoothstep(-0.006, 0.018, dir.y)`), guarded all `pow()` bases with `max(..., 1e-4)`, included `#include <tonemapping_fragment>` + `#include <colorspace_fragment>` (matching `three@0.180.0` built-in sky shaders), and added micro Interleaved Gradient Noise (`±0.48 / 255`) anti-banding dither.
  - Preserved `MatchClock`, `renderer.ts`, `clouds`, `waterSurface.ts`, and all earlier work untouched (single static sky draw call, zero per-frame allocations).

### Verification Results (2026-12-29)
- `npm run typecheck && npm run typecheck:core && npm test && npm run build`: **Passed** (`79/79` tests passing in `13.69s`; `dist/assets/three-DfowG_iZ.js 513.66 kB`, `dist/assets/index-0LXbW6v6.js 877.47 kB`, `✓ built in 4.82s`).
- `compile_applet` / `lint_applet`: Checked after doc update (note: `package.json` has no `"lint"` script so `lint_applet` exits 1 with `error: Script not found "lint"`).
- **Visual / Device QA Not Executed:** Live browser before/after screenshots and physical 3–5 GB RAM Android GPU benchmarking were not executed in this container.
- **Git / GitHub Status:** No `.git` repository, `gh` CLI, or GitHub credentials exist in this container — no branch checkout, commit, or remote push was executed. All modified files are saved locally on disk.

---

## Ultra-Realistic Soil & Grass Separation System (2026-12-29)

### Implemented & Saved Locally (On Disk)
- **Seamless Micro-Detail Soil PBR Maps (`src/engine/render/materialLibrary.ts`):**
  - Added `createSoilDetailPBRTextures(maxAnisotropy, repeat = 40)` generating seamless 256×256 tileable maps (`map` sRGB, tangent-space `normalMap` linear, `roughnessMap` linear) with organic soil clumps, 54 edge-wrapped pebbles/gravel, subtle dry-soil hairline cracks, crevice AO, and dry loam (`0.95`) vs stone (`~0.64`) roughness contrast.
- **Anti-Tiling Soil & Grass Separation Terrain Shader (`src/engine/render/materialLibrary.ts`):**
  - Upgraded `createTerrainWetSandMaterial(shoreline, sandTextures, weather, soilTextures?)` (cache key `'coxs-terrain-soil-separation-v4'`, backward-compatible optional 4th argument) with `vTerrainWorldNorm` varying and `uSoilDetailMap`/`uSoilRoughMap` samplers.
  - Dual-scale rotated world-space sampling (`wp * 0.135` + rotated `wp * 0.041`) to remove repeating tile grids, smoothly fading fine micro-detail across `26m..115m`.
  - Natural inland multi-tone earth modulation (ochre, dark humus, reddish Bangladesh hill earth on sloped terrain), dry-soil micro-cracks visible in dry weather and disappearing when rain wets the soil, subtle moss tint strictly inside irregular meadow pockets, capillary damp darkening along riverbanks/streams even on dry days, and full dry-loam (`0.92`) → damp (`0.50`) → mud (`0.32`) → wet rock (`0.28`) → puddle (`0.09`) roughness response. Preserved shallow seabed caustics, Sitakunda waterfall moss, and monsoon puddle ripples.
- **True Soil Vertex Stratification & Instanced Ground Micro-Details (`src/engine/render/islandScene.ts`):**
  - Replaced solid green-carpet inland vertex colors (`coastGrass`/`lushGrass`) with authentic multi-tone soil colors (`sandySoil`, `ochreSoil`, `loamSoil`, `mineralSoil`, `reddishEarth` on hill slopes, `forestHumus`, `alluvialMud` along riverbanks/east channel, `compactedPath` near roads, `mossyEarth` strictly in irregular meadow grass-pocket transitions).
  - Wired `soilTexSet = track(createSoilDetailPBRTextures(maxAnisotropy, 44))` into `createTerrainWetSandMaterial`.
  - Added 3 deterministic, grounded, mobile-budgeted `InstancedMesh` layers (skipping roads, water, structures, and the Army Camp concrete pad): soil stones/pebbles & gravel clusters (`<=460`), irregular soil clumps/clods (`<=340`), and rooted meadow wildflower sprays with tapered green-olive stems, height-based wind UVs, and vertex-colored pastel heads (`<=210`, `applyGrassShader` key `'coxs-wildflower-v2'`).

### Verification Results (2026-12-29)
- `npm run typecheck && npm run typecheck:core && npm test && npm run build`: **Passed** (`79/79` tests passing in `14.71s`; `dist/assets/three-DfowG_iZ.js 513.66 kB`, `dist/assets/index-CslLVRN4.js 874.86 kB`, `✓ built in 5.52s`).
- `compile_applet` / `lint_applet`: Checked after doc updates (note: `package.json` has no `"lint"` script so `lint_applet` exits 1 with `error: Script not found "lint"`).
- **Git / GitHub Status:** No `.git` repository, `gh` CLI, or GitHub credentials exist in this container — no branch checkout, commit, or remote push was executed. All modified files are saved locally on disk.

---

## Ultra-Realistic Individual 3D Grass Blade Detailing & Tree System (2026-12-29)

### Implemented & Saved Locally (On Disk)
- **Ultra-Realistic Individual 3D Grass Blade System:**
  - **Sculpted 3D Individual Blades (`src/engine/render/realisticVegetation.ts`):** Replaced uniform `buildCurvedBlade` clusters with `buildDetailedBlade` (root base, lower sheath swell, dual-axis curvature, helical twist, raised V-fold central midrib ridge, wavy edge variation, optional damaged/kinked dry blades, and soil-stained root-to-tip maturity vertex colors with zero neon greens).
  - **3 Distinct Cluster Variants + Mobile Distant LOD (`src/engine/render/realisticVegetation.ts`):** Added `createGroundSpeciesVariantGeometries()` (3 distinct cluster silhouettes per `VegetationForm`: `tuft`, `runner`, `clump`, `tallGrass`, `sedge`, `fern`) and `createGroundGrassLodGeometries()` (~70% fewer triangles for smooth zero-pop distance transitions on 3–5 GB RAM Android GPUs).
  - **Dedicated `applyGrassShader` (`src/engine/render/realisticVegetation.ts`):** Asynchronous per-blade wind sway driven by per-blade `uv.x` seeds & rolling field gust waves; real-time radial character-footstep bending around `uPlayerPos` (projected accurately into rotated instance-local space); rain & shoreline wetness darkening + world-space specular sheen highlights (backface-flipped for `DoubleSide`); deep blade/root AO; backlit golden-olive subsurface translucency attenuated by rain/night; and smooth cross-fade distance LOD tapering.
  - **Organic Patchy Placement & Micro-Tuft Grounding (`src/systems/world/islandWorld.ts`):** Added deterministic `grassPatchDensity(x, z)` FBM patchiness creating thick meadow clusters, sparse slopes, and visible bare-soil gaps, plus rock-edge (`<=180`) and tree-root (`<=240`) micro-tufts strictly preserving `height <= 1.38m` and skipping roads/water/structures/Army Camp concrete pad.
  - **Renderer Wiring (`src/engine/render/islandScene.ts`):** Wired 3-variant high-detail near tier (`fadeStart: 38, fadeEnd: 58`, `receiveShadow = true`) + lightweight distant LOD tier (`fadeIn: 34..54, fadeOut: 108..155`), upgraded `ferns` & riverbank `reeds` onto `applyGrassShader`, and synced `uPlayerPos`, `uGroundWetness`, `uRainIntensity`, and `uWaterLevel` inside `update()` with zero per-frame allocations.
- **Ultra-Detailed Realistic Tree System (earlier same session, preserved intact):**
  - Seamless 128×256 PBR bark maps (`createTropicalBarkPBRSet`: `palm`, `furrowed`, `banyan`, `jackfruit`, `paleArjun`), veined 256×256 broadleaf cutout textures (`createBroadleafClusterTexture`), and `createTreeContactShadowTexture()` in `src/engine/render/textures.ts`.
  - `applyFoliageShader` (multi-tier wind, translucency, canopy AO), `buildCurvedLeafSpray`, `buildNaturalPalmRachis`, `buildBanyanTree` (12 curved aerial prop roots), `buildBroadleafSpeciesTree` (Rain Tree / Koroi / Arjun split without count inflation), `buildKeyaTree` (stilt prop roots), upgraded Jhau/Mango/Jackfruit (preserving exact fruit anchors), bamboo culm sway, and shared ground contact shadow `InstancedMesh`.

### Verification Results (2026-12-29)
- `npm run typecheck && npm run typecheck:core && npm test && npm run build`: **Passed** (`79/79` tests passing; `dist/assets/three-DfowG_iZ.js 513.66 kB`, `dist/assets/index-fCJjy3cU.js 865.91 kB`).
- `lint_applet`: Exited 1 with `error: Script not found "lint"` (baseline: no `"lint"` script in `package.json`).

---

## Open-World Realism Pass — Underwater Ecosystem, Seabed Caustics & Soil Strata (2026-12-29)

### Implemented & Saved Locally
- **Pure-TS Marine Ecosystem (`src/systems/world/marineEcosystem.ts`):**
  - Researched locally plausible Bay of Bengal / Cox's Bazar / Saint Martin species (`ilish_juvenile`, `koral`, `chanda`, `coral_damselfish`, `mullet`, `ghost_crab`, `mud_crab`).
  - Deterministic submerged habitat placement (`coral_rock`, `pebble_patch`, `seagrass`, `algae_tuft`) strictly below `SEA_LEVEL - 0.35`.
  - Fish boids schooling, burst acceleration, smooth turning/banking, and hard seabed/surface depth containment.
  - Intertidal crabs with lateral scuttle physics, independent pincer waving, player proximity flee/hide behavior, and strict `terrainHeightAt` grounding.
  - Respects existing `QUALITY.maxActiveAnimals` (`medium: 12`, `high: 14`, `ultra: 16`) without adding or removing presets.
- **Three.js Underwater Renderer (`src/engine/render/underwaterEcosystem.ts`):**
  - Composite multi-part fish geometry (lofted fusiform body, forked caudal fin, dorsal, pectoral & anal fins) + procedural diamond scale texture + GPU vertex tail-swim shader.
  - Articulated crab rigs (hexagonal carapace, eye stalks, independent hinged pincers, 8 bent walking legs with alternating gait, slope-aligned grounding).
  - Instanced reef boulders, pebble clusters, and current-swaying seagrass/algae (`4` draw calls total), zero per-frame allocations inside `update()`, proper `dispose()`.
- **Seabed Sun Caustics (`src/engine/render/materialLibrary.ts`):**
  - Added `uDayRatio` to `WeatherUniforms` and injected animated shallow-water caustic ridges & sand-ripple shading into `createTerrainWetSandMaterial` (zero extra render passes).
- **Soil & Riverbank Sediment Stratification (`src/engine/render/islandScene.ts`):**
  - Wired `createUnderwaterEcosystem` into `createIslandScene` (`setQuality`, `update`, `dispose` tracked automatically).
  - Enriched terrain vertex palette with distinct `mineralSoil`, `alluvialMud` along riverbanks and east tidal channel, and deeper `forestHumus`.
- **Tests (`tests/underwater_ecosystem.test.ts`):** 4 new tests covering determinism, submerged habitat bounds, 10s fish containment, crab grounding/lateral flee/claw independence, and quality budget scaling.

### Missing Inputs & Git/GitHub Limitation (Honest Status)
- **`COXS_LAND_REFERENCE_PHOTOS.zip`** was **not present** in this container, so zero photographs were inspected.
- **5 requested specification/audit docs** (`OPEN_WORLD_PRODUCTION_QUALITY_MASTER_PLAN_2026-12-29.md`, `UNDERWATER_ECOSYSTEM_MARINE_LIFE_SPEC_2026-12-29.md`, `OCEAN_COASTAL_WATER_ENGINEERING_AUDIT_2026-12-29.md`, `ENVIRONMENT_TERRAIN_SOIL_ENGINEERING_AUDIT_2026-12-29.md`, `WATERFALL_CAMP_VEGETATION_JOYSTICK_DEEP_REWORK.md`) were **not present** in `/docs/`.
- **No `.git` directory, `gh` CLI, or GitHub credentials** exist inside this container. No branch could be verified or checked out, no Git commit was created, no push was executed, and no remote commit SHA exists. All modified files are saved locally on disk.
- **Not Executed:** Live browser visual QA screenshots and physical 3–5 GB RAM Android device benchmarking.

### Next Steps Once Connected to GitHub & Reference Photos
1. Export/sync via the AI Studio GitHub integration into your active working branch and verify remote push.
2. Provide `COXS_LAND_REFERENCE_PHOTOS.zip` and the 5 missing `docs/` specs if further photo-referenced reconstruction is desired.
3. Capture live grass/tree/underwater/shoreline/waterfall screenshots and benchmark on a 3–5 GB RAM Android device.
4. Continue pending open-world items: drivable vehicles + Bangladesh bus livery, animated aircraft flyover, rendered bots/hyenas, detailed humanoid hands/feet, 3D raycast hitboxes, weapon loot, real WAV audio (`0/37`), and splitting `islandScene.ts`.
