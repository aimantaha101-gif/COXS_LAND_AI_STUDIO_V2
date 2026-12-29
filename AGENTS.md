# AGENTS.md — COX'S LAND Permanent Global Ultra-Detail Standard

This document defines the mandatory, permanent engineering and visual quality standard for every development session on **COX'S LAND** (`aimantaha101-gif/COXS_LAND_AI_STUDIO`).

## 1. Global Ultra-Detail Standard (Mandatory Across Every System)
This standard applies across **every system** of COX'S LAND — not only terrain:
- **Terrain & Mountains:** Deterministic multi-scale FBM relief (broad, medium, fine layers), high-resolution geometry matching the single `terrainHeightAt(x, z)` source of truth, world-space strata, slope-based rock exposure, elevation/gully shading, and recalculated vertex normals. Never relocate Sitakunda Mountain, Khagrachhari Mountain, the Sitakunda Army Camp plateau, or the Sitakunda waterfall without explicit owner instruction.
- **Rivers, Waterfalls & Water:** Synchronized ocean swells, dynamic wet-sand shorelines, flowing river and east tidal channel surfaces, multi-stage Sitakunda waterfall (summit spring basin, tributaries, upper/lower cascades, middle rock shelf pool, main plunge pool, continuous outflow stream routed cleanly around the Army Camp plateau, and unobstructed rock overlook terrace).
- **Monsoon Weather & Wet-Environment Standard:**
  - Full deterministic match-tied sequence: `clear → cloudy → lightRain → heavyRain → thunderstorm → postRainDamp → drying`.
  - Differential surface wetness & drying curves: paved asphalt dries fastest (`roadWetness`), soil/grass medium (`groundWetness`), shaded jungle/forest floors stay damp longest (`forestWetness`), depressions retain shrinking puddles (`puddleLevel`).
  - Dynamic rain streaks (`THREE.LineSegments` with clamped delta time and cached bounds), pooled rain impact ripples, mud/water/wet-sand foot splashes strictly synced to player movement, storm visibility reduction, distant thunder synced to lightning flash peaks, and post-rain canopy drip audio.
- **Road-Realism Standard:**
  - Category-accurate Bangladeshi roads derived from `worldStructures.ts` (`highway`, `urban`, `secondary`, `rural`, `access`) with PBR asphalt/dirt textures, roughness/normal variation, dynamic wet-asphalt darkening and puddle sheen, sidewalks/curbs, center markings, zebra crossings, drainage, speed breakers, signage, and bridges with guardrails.
- **Bangladesh Trees, Vegetation & Fruit Interaction Standard:**
  - Preserve natural coconut palm silhouettes (`buildNaturalPalmTrunk`/`buildNaturalPalmCrown`).
  - Jhau / Casuarina trees must use fine needle-like hanging branchlets on forked irregular trunks (never round broadleaf blobs).
  - Mango (*Aam*) and Jackfruit (*Kathal*) trees must use species-accurate elongated/broad leaf textures and branch- or trunk-anchored fruits (`MANGO_FRUIT_ANCHORS` / `JACKFRUIT_FRUIT_ANCHORS`) with zero floating spheres.
  - Pure-TS fruit interaction (`FruitInteractionSystem`): stone-throwing ballistics, knock-down, bounce settling on `terrainHeightAt`, and collectible nutrition pickups.
  - All ground flora species (54-entry catalog) must stay naturally proportioned (`maxHeight <= 1.38m`).
- **Tropical Jungle & Mountain-Forest Standard:**
  - Continuous FBM forest density gradient (`forestDensityAt`) from sparse outer transition edges to dense mountain and East Jungle interiors, fading cleanly around roads, building pads, the Army Camp compound, and the Sitakunda waterfall overlook sightline.
  - Layered understory details: damp ferns, hanging canopy vines, exposed roots, fallen branches, and instanced forest leaf litter scaled by quality profile.
- **Dynamic Sunlight, Atmospheric Scattering & Shadows Standard:**
  - Driven continuously by `MatchClock` and `sunDirection`.
  - GLSL Rayleigh/Mie atmospheric scattering sky dome with crisp integrated solar disc and soft corona (no oversized cartoon white halo sphere).
  - Sun-facing sides receive stronger direct illumination; shadow direction remains strictly opposite the sun; sunrise/sunset produce genuinely long shadows while high noon keeps shadows short beneath objects.
  - Balanced ACES tone-mapping exposure across day, golden hour, overcast monsoon, and night; shadow frustum and map size scale per `QualityProfile`.
- **Environmental Interaction, Cover & Concealment Standard:**
  - Wind-responsive trees, fronds, vines, grass, and reeds via GPU vertex shaders.
  - Solid buildings, compound walls, and closed gates provide real line-of-sight and ballistic cover (`hasSegmentBlockedByBoxes` / `IslandWorld.hasCoverBetween`) for both player gunfire and armed guard AI.
  - Vegetation concealment (`IslandWorld.getConcealmentAt`) derived from placed bushes, ferns, bamboo, broadleaf canopy, and tall grass reduces guard detection range, while paved roads, bridges, water, and the open Army Camp concrete pad give zero concealment.
  - Proximity-attenuated spatial environmental audio for river flow, Sitakunda waterfall cascade, monsoon rain, wind, thunder, post-rain drips, and surface-dependent footsteps.
  - Note: Vehicles in `worldStructures.ts` are currently static abandoned props; vehicle water spray must only be added once drivable vehicle physics are implemented.
- **Buildings, Interiors, Props, Vehicles, Characters, Weapons, UI, Audio, Physics & Networking:**
  - Solid architectural geometry, interiors, and environmental props from `worldStructures.ts` with matching collision boxes, enterable doorways, curbs, and landmarks.
  - Grounded articulated humanoid rigs with responsive locomotion and weapon attachments.
  - Crisp mobile-safe responsive HUD, minimap, and full interactive map rendered live from `IslandWorld` and `mapCoordinates.ts` (never decorative placeholders; keep provisional `RS-A*`, `LI-A*`, `BR-A*` flagged as awaiting approval).
  - Conservative multi-point grounding, slope-aware movement, deterministic collision resolution, and zero floating/sinking.
  - Pure TypeScript simulation inside `src/core/` and `src/systems/` (zero React, DOM, or Three.js dependencies); isolate Three.js strictly inside `src/engine/render/`.

## 2. Core Principles
1. **No Decorative Fake Detail:** Every visible detail must align with real structure, material response, collision/physics, and gameplay behavior.
2. **Single Source of Truth:** Geometry, collision, physics, AI navigation, and maps must query the exact same world functions and coordinate registry.
3. **Determinism First:** Seeded PRNG/hash noise must be used for world generation, vegetation, terrain relief, and weather particles so builds and tests remain reproducible.
4. **Mobile Performance Discipline:** Maintain smooth mobile frame rates via `InstancedMesh`, texture atlases, LODs, spatial chunking, cached bounding volumes, clamped delta times (`<= 0.05s`), shadow frustum scaling, particle pooling, proper `dispose()`, and zero per-frame allocations inside animation loops.
5. **Strict Architecture Boundaries:** Pure TypeScript only inside `src/core/` and `src/systems/`; isolate Three.js strictly inside `src/engine/render/`. Always run typechecks, automated tests, and production builds after edits.
6. **Honesty in Reporting:** Never claim visual preview inspection, physical mobile device benchmarking, drivable vehicle physics, or Git commits/pushes occurred unless actually executed and verified in this environment.
7. **RUN & Auto-Run Movement Contract:** Always read `docs/RUN_AUTO_RUN_SYSTEM_MASTER.md` before modifying `RUN`, Auto-Run, or joystick controls (`src/ui/autoRunController.ts`, `src/ui/MobileControls.tsx`, `src/ui/App.tsx`). Never revert `RUN` to a speed-multiplier-only toggle — it must remain an independent forward Auto-Run command that cancels permanently on joystick touch/use (returning to normal walking speed) until `RUN` is pressed again.
8. **Shrub Realism Standard:** Always read `docs/SHRUB_REALISM_MASTER_SPEC.md` before modifying shrubs (`src/engine/render/realisticShrubs.ts`, `createShrubLeafClusterTexture`, `world.props.bushes` rendering). Never revert shrubs to untextured solid icosahedron/sphere blobs, flat rectangular leaves, or uniform cloning; preserve all 4 categories (`broadleaf`, `spreading`, `palmLike`, `jungle`), `<= 3,000` instance ceiling, woody stems, sculpted/veined leaves, non-uniform scaling, and distance LODs.

## 3. FUTURE FEATURE SPECIFICATION — Lightning Strike Danger Zones (DOCUMENTED ONLY · NOT YET IMPLEMENTED)
> **STATUS: FUTURE SPECIFICATION — DO NOT IMPLEMENT UNTIL EXPLICITLY REQUESTED.**
> Current builds include only atmospheric visual lightning flashes and synced distant thunder audio during `detailedWeather === 'thunderstorm'`. No lightning damage or strike-zone gameplay exists yet.

When scheduled for implementation, Lightning Strike Danger Zones must meet these design requirements:
1. **Localized Temporary Danger Zones:** During `thunderstorm` windows, deterministically spawn temporary circular strike zones (e.g., 8–16m radius) across exposed terrain using match seed + storm clock — never covering the entire map simultaneously and never spawning inside solid enclosed buildings.
2. **Clear Warning Indicators & Audio Cues:**
   - Pre-strike telegraph window (e.g., 2.5–4.0s) combining diegetic ground charge glow/static crackle particles, distant-to-near rolling thunder cues, and subtle directional HUD warning indicator when a player stands inside or near an active warning zone.
   - Distinct visual strike bolt + ground flash + shockwave audio synced precisely to impact timestamp.
3. **Exposed vs. Sheltered Classification:**
   - **Sheltered (Protected):** Players standing inside **solid enclosed buildings with a roof** (derived directly from real `worldStructures.ts` building footprints/volumes) are protected from direct lightning damage.
   - **Exposed (NOT Protected):** **Trees, coconut palms, bamboo, bushes, ferns, and open canopies MUST NEVER count as shelter** (in fact, tall isolated trees and open ridges remain exposed hazards).
   - **Future Vehicles:** Once drivable vehicles exist, evaluate **enclosed metal vehicles** (bus/car/jeep/tank) as potential Faraday-style shelter vs. open boats/CNGs remaining partially or fully exposed.
4. **Damage & Fairness Safeguards:**
   - Direct impact on an exposed player inside the zone deals severe health damage (clearly fatal only at low health or critical direct-center hit; tunable balance curve).
   - Display clear, brief player notification on entering a warning zone and upon sheltered survival vs. strike hit.
   - Assign a unique `strikeId` and enforce per-player hit tracking + short post-strike cooldown immunity so a single strike or overlapping frame tick can **never** apply repeated unfair damage.
