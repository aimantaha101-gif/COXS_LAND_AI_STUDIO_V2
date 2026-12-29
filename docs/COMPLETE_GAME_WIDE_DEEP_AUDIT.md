# COX'S LAND — Complete Game-Wide Deep Audit (Part 1/3)

- **Audit Date:** 2026-12-29
- **Workspace Audited:** Current AI Studio workspace snapshot of `aimantaha101-gif/COXS_LAND_AI_STUDIO`
- **Git / GitHub Status:** **NO `.git` directory, NO `gh` CLI, and NO GitHub credentials exist inside this container.** Remote branches, commits, pull requests, and backup branches could **not** be queried directly from this environment.
- **Verification Principle:** Every status below is derived from **actual source code, runtime wiring in `src/app.ts`, rendering in `src/engine/render/*`, and automated tests** — never from documentation alone.
- **Standard Preserved:** `AGENTS.md` (Global Ultra-Detail Standard + documented-only Future Lightning Strike Danger Zones spec) is preserved completely untouched.

---

## Status Legend
- **COMPLETE (Verified in Code + Wired + Tested):** Real implementation exists in source code, is wired into runtime, and has automated test coverage. (Does *not* claim physical Android device benchmark or live WebGL visual review unless explicitly stated.)
- **PARTIAL:** Working foundation exists in code, but missing visuals, physics, assets, controls, persistence, or full wiring.
- **HEADLESS ONLY:** Pure-TS simulation exists and may pass unit tests, but has **no 3D rendering or player interaction** wired in runtime.
- **MISSING:** Not implemented in the inspected codebase.
- **NOT APPLICABLE / EXPLICITLY EXCLUDED:** Intentionally absent per existing code comments/rules.

---

## 1. Category-by-Category Deep Audit

### 1.1 Environment & World Expansion
- **Status:** **COMPLETE (Core World + Map Coordinates; Provisional Candidates Awaiting Approval)**
- **Files:** `src/systems/world/islandWorld.ts` (1,611 lines), `src/systems/world/mapCoordinates.ts` (328 lines), `src/systems/world/worldStructures.ts` (1,300 lines), `src/ui/MapOverlay.tsx` (781 lines)
- **Actual Code Evidence:**
  - Single-source-of-truth coordinate registry (`WORLD_TERRAIN_SIZE = 1600`, `EXPANDED_OCEAN_BOUND = 760`, `EXPANDED_ISLAND_RADIUS = 380`).
  - Confirmed districts/landmarks in `CORE_COORDS` & `worldStructures.ts`: Spawn Anchor `(42, 355)`, Dolphin Mor `(-112, 135)`, Kolatoli `(-145, 162)`, Sugandha `(-175, 112)`, Laboni `(-195, 62)`, Market District `(-232, 128)`, Residential West `(-292, 54)`, Army Camp `(56, -120)`, Sitakunda Mountain `(108, -238)`, Sitakunda Waterfall `(126, -186)`, Khagrachhari Mountain `(-145, -468)`, Airport `(-405, -125)`, Dense Jungle `(412, -92)`, Crashed Aircraft `(418, -102)`, Saint Martin offshore islet `(340, 270)`.
  - Provisional candidates still marked `PROVISIONAL_SELECTIONS.approved = false`: Railway Station `RS-A*` (`-252, -32`), Large Island `LI-A*` (`-455, 385`), Sea Bridge `BR-A*` (`-258, 222` → `-362, 326`).
  - `MapOverlay.tsx` bakes real shaded-relief minimap & interactive zoom/pan full map directly from `IslandWorld`.
- **Gap / Next Step:** Owner approval needed for `RS-A*` / `LI-A*` / `BR-A*`. Sync legacy `WORLD.islandRadius = 250` in `src/core/config.ts` with `EXPANDED_ISLAND_RADIUS = 380`.

### 1.2 Terrain & Mountains
- **Status:** **COMPLETE (Code + Tests)**
- **Files:** `src/systems/world/islandWorld.ts`, `src/engine/render/islandScene.ts` (`buildTerrainMesh`), `tests/world.test.ts`, `tests/mountain_realism.test.ts`
- **Actual Code Evidence:**
  - Deterministic multi-scale FBM relief in `terrainHeightAt(x, z)` / raw height queries without spikes.
  - Sitakunda & Khagrachhari mountains each host one enclosed ribbed-dome observatory building (`summit-sitakunda`, `summit-khagrachhari`) with retaining foundation skirt (`buildSummitDomeBuilding`).
  - Flat Army Camp plateau (`elevation: 14.0m`, `plateauRadius: 58m`).
- **Gap / Next Step:** No in-engine visual screenshot inspection performed in this headless audit; browser/Android visual check pending.

### 1.3 Trees (Bangladesh Species & Fruit Interaction)
- **Status:** **COMPLETE (Code + Tests)**
- **Files:** `src/systems/world/bangladeshGroundVegetation.ts` (120 lines), `src/engine/render/realisticVegetation.ts` (854 lines), `src/systems/gameplay/fruitInteraction.ts` (356 lines), `src/engine/render/islandScene.ts`
- **Actual Code Evidence:**
  - 10 tree archetype specs: `coconutPalm`, `casuarina` (Jhau), `banyan`, `mango`, `jackfruit`, `bamboo`, `rainTree`, `koroi`, `arjun`, `keya`.
  - GPU vertex-shader wind sway injected into tree/foliage materials.
  - Pure-TS `FruitInteractionSystem` wired in `GameplayManager` and synced live in `islandScene.ts` (instanced attached/falling/grounded Mango & Jackfruit + pooled thrown stones).
  - Bamboo clumps constrained to 30–40 stems per cluster in `tests/mountain_realism.test.ts`.
- **Gap / Next Step:** Tree chopping (`SurvivalToolsSystem.chopTree`) is headless-only — felled trees do not disappear or leave stumps in `islandScene.ts`.

### 1.4 Grass, Understory & Forest Floor
- **Status:** **COMPLETE (Code + Tests)**
- **Files:** `src/systems/world/bangladeshGroundVegetation.ts`, `src/systems/world/islandWorld.ts`, `src/engine/render/islandScene.ts`, `tests/phase456.test.ts`, `tests/mountain_realism.test.ts`
- **Actual Code Evidence:**
  - 54-entry Bangladesh ground vegetation catalog across `beach` (10), `roadside` (24), and `jungle` (20) biomes with `maxHeight <= 1.38m`.
  - Vegetation concealment (`world.getConcealmentAt`) actively shrinks armed guard detection range in `src/app.ts` (`34m` down to `~15m`), with zero concealment on roads/water/Army Camp concrete pad.
- **Gap / Next Step:** Grass cutting (`SurvivalToolsSystem.cutGrass`) is headless-only with zero visual removal.

### 1.5 Rain, Monsoon Weather & Dynamic Sky/Lighting
- **Status:** **COMPLETE (Code + Tests; Future Lightning Damage Spec Only)**
- **Files:** `src/systems/match/matchClock.ts` (350 lines), `src/engine/render/islandScene.ts` (`buildRainSystem`, `buildRainRipplePool`, `buildFootSplashPool`, `buildSoftCloudCanopy`, `buildSkyDome`), `src/app.ts`
- **Actual Code Evidence:**
  - 72% day / 28% night match-tied cycle (10–20 min selectable, default 15 min) starting at sunrise.
  - Full deterministic monsoon sequence: `clear → cloudy → lightRain → heavyRain → thunderstorm → postRainDamp → drying`.
  - Differential wetness uniforms (`uGroundWetness`, `uRoadWetness`, `uForestWetness`, `uPuddleLevel`, `uRainIntensity`) synced to terrain, rocks, and roads every frame.
  - Rain streaks, pooled ripples, surface-aware foot splashes, lightning flash synced to `env.thunder`, and post-rain drip audio trigger.
  - Dynamic sunlight elevation updates shadow direction and length (`sunHeight = max(11, y * 190)` in `renderer.ts`).
- **Gap / Next Step:** **Lightning Strike Danger Zones** (damage/shelter/telegraph) are documented only in `AGENTS.md` and **not implemented** (per instruction: do not implement until explicitly requested).

### 1.6 Water (Ocean, River, Estuary & Shoreline)
- **Status:** **COMPLETE (Code + Tests)**
- **Files:** `src/engine/render/waterSurface.ts` (297 lines), `src/engine/render/shorelineInteraction.ts` (165 lines), `src/engine/render/islandScene.ts` (`buildRiverRibbon`, `buildEastChannelRibbon`), `src/engine/render/materialLibrary.ts` (549 lines), `src/engine/render/textures.ts` (815 lines)
- **Actual Code Evidence:**
  - 4-wave directional Gerstner ocean shader with baked world heightmap `DataTexture`, breaking surf, and synchronized swash run-up / dark wet-sand shoreline shader.
  - Animated GLSL freshwater river, estuary, and east tidal channel ribbons.
  - Buoyant swimming physics in `PlayerSystem` reaching Saint Martin offshore islet.

### 1.7 Waterfall (Sitakunda Multi-Stage Waterfall)
- **Status:** **COMPLETE (Code + Tests)**
- **Files:** `src/systems/world/islandWorld.ts` (`WATERFALL_POI`, `WATERFALL_STAGES`, `WATERFALL_VIEWPOINT`, `getWaterfallOutflowWaypoints`), `src/engine/render/islandScene.ts` (`buildWaterfallGroup`), `tests/phase456.test.ts`, `tests/mountain_realism.test.ts`
- **Actual Code Evidence:**
  - Multi-stage cascade with summit spring basin, middle rock shelf pool, main plunge pool, pulsing foam rings, rising mist group, and continuous outflow routed cleanly around the Army Camp plateau into the central river.
  - Distance-attenuated spatial audio (`water.riverFlow` loop panned toward waterfall vs river).

### 1.8 Temples / Religious Buildings
- **Status:** **MISSING / EXPLICITLY EXCLUDED ON SUMMITS**
- **Files:** `src/engine/render/islandScene.ts` line 1273 (`buildSummitDomeBuilding`)
- **Actual Code Evidence:**
  - Code explicitly states: `"(Strictly NOT a temple.)"` — the two summit dome buildings are enclosed observatory/watch-rooms.
  - Grep across `src/` found **zero** temples, mosques, shrines, pagodas, or mandirs anywhere in the codebase.
- **Next Step:** Confirm with owner whether Cox's Bazar/Sitakunda temples/mosques should be added as future landmarks (never convert the summit observatories without explicit instruction).

### 1.9 Roads, Signage, Buildings & Bridges
- **Status:** **COMPLETE (Roads/Buildings/Central+East Bridges) / PARTIAL (Provisional Sea Bridge)**
- **Files:** `src/systems/world/worldStructures.ts`, `src/engine/render/islandScene.ts` (`buildPavedRoadMesh`, `buildRoadSign`, `buildDolphinMorLandmark`, `buildDetailedBuilding`, `buildBridgeGroup`, `buildBoxBridgeGroup`, `buildAngledSeaBridgeGroup`, `buildRailwayTrackGroup`)
- **Actual Code Evidence:**
  - Category-accurate Bangladeshi roads (`highway`, `urban`, `secondary`, `rural`, `access`) with PBR asphalt/dirt textures, curbs, drainage channels, zebra crossings, wet-asphalt darkening, and bilingual signage.
  - Dolphin Mor roundabout with sculpted 3D leaping dolphins & Tourist Police Box.
  - Town districts (`dolphinMor`, `kolatoli`, `sugandha`, `laboni`, `market`, `residential`) with enterable doorways, Saint Martin huts, Army Camp perimeter + 7 facilities + sliding gate.
  - Central river bridge, east channel bridge, and provisional angled sea bridge (`BR-A*`) connecting to `LI-A*` + provisional railway station (`RS-A*`).
  - Solid AABB collision boxes & ballistic cover queries (`hasSegmentBlockedByBoxes` / `world.hasCoverBetween`).

### 1.10 Vehicles (Ground & Water)
- **Status:** **PARTIAL (Static Abandoned Props Only — NO Drivable Physics)**
- **Files:** `src/systems/world/worldStructures.ts` (lines 941–955), `src/engine/render/islandScene.ts` (`buildCompositeVehicle`, lines 2062–2150), `src/systems/gameplay/armyCampRaid.ts` (`tankBay`)
- **Actual Code Evidence:**
  - 6 static primitive-built abandoned props (`veh-tank-1`, `veh-bus-1`, `veh-jeep-1`, `veh-car-1`, `veh-cng-1`, `veh-boat-1`) with solid AABB collision boxes.
  - **MISSING:** `src/systems/gameplay/vehicleInteraction.ts` (does NOT exist in this workspace), drivable physics, wheel spin/steering, enter/exit seating, fuel consumption loop, vehicle water spray, camera chase modes, and Bangladesh bus exterior livery/detailing textures (currently a plain red-brown box `0xc2543e`).
  - `armyCampRaid.ts` defines a `tankBay` state (`unlocked`, `fuel`, `occupiedBy`, `topSpeed: 7.5`) that is never connected to any driving system or UI.

### 1.11 Aircraft & Flyover System
- **Status:** **PARTIAL (Static Parked Plane + Crash Wreck Only — NO Flyover)**
- **Files:** `src/engine/render/islandScene.ts` (`buildAircraftModel` lines 1146–1197, `buildCrashedAircraftGroup` lines 1756–1814)
- **Actual Code Evidence:**
  - 1 static parked twin-prop aircraft at the airport apron built from primitive cylinder/cone/box meshes.
  - 1 crashed aircraft wreck in the East Dense Jungle (`418, -102`) with detached wings, broken tail fin, scorched skid trench, and 5 rising smoke spheres.
  - **MISSING:** `src/engine/render/aircraftModels.ts` (does NOT exist in this workspace), detailed Bangladesh/passenger aircraft models, animated flyover/landing/takeoff paths, aircraft audio integration, and parachute/drop-plane gameplay.

### 1.12 Airport
- **Status:** **COMPLETE (Static Structure + Ground Collisions)**
- **Files:** `src/systems/world/worldStructures.ts` (lines 1018–1081), `src/engine/render/islandScene.ts` (`createRunwayTexture`, `buildAirportGroup`, lines 1107–1231)
- **Actual Code Evidence:**
  - Positioned at `(-405, -125)` with `230m × 28m` N–S runway (`CanvasTexture`), apron, taxiway, 1 parked twin-prop plane, plus 3 airport buildings: **Terminal** (`apt-terminal`, enterable), **ATC Control Tower** (`apt-tower`, 4 floors), and **Hangar** (`apt-hangar`, enterable 10m door).
- **Gap / Next Step:** Interior props, runway edge lights/approach lighting at night, moving ground equipment/aircraft, and loot spawns inside terminal/hangar.

### 1.13 Wildlife & Animals
- **Status:** **HEADLESS ONLY (2 Night Hyenas in State Only — Zero 3D Models)**
- **Files:** `src/systems/gameplay/survivalTools.ts` (`HyenaState`, lines 31–37, 210–245), `src/systems/gameplay/gameplayManager.ts` (lines 68–71), `src/core/config.ts` (`maxActiveAnimals: 12–16`)
- **Actual Code Evidence:**
  - `GameplayManager` spawns 2 headless hyenas (`hyena-1`, `hyena-2`) that switch states (`hidden`, `prowling`, `investigating`, `scavenging`, `fleeing`) at night.
  - **ZERO** 3D animal meshes, rigs, animations, or wildlife spawns (birds, seagulls, fish, deer, dogs, crabs, insects) exist anywhere in `src/engine/render/`.
  - Fishing (`catchFish`) is instant RNG text feedback only — no visual fish, fishing rod, or bobber.

### 1.14 Player Movement, Physics & Stances
- **Status:** **PARTIAL (Walk/Run/Jump/Swim Working; No Crouch/Prone/Slide)**
- **Files:** `src/systems/player/playerSystem.ts` (493 lines), `src/ui/autoRunController.ts` (80 lines), `src/ui/input.ts` (34 lines)
- **Actual Code Evidence:**
  - Camera-relative movement (applied once in `src/app.ts`), walk (`4.5 m/s`), run (`8.0 m/s`), auto-run lock, swim (`3.0 m/s`), jump (`6.5 m/s`), gravity (`18 m/s²`), smooth yaw turning, circle & vertical-bounded AABB collisions, 5-point conservative foot-contact grounding (`sampleFootContactHeight`), and save/load support (`SaveSection`).
  - **MISSING:** Crouch, prone, vault/climb, stamina-gated sprint exhaustion (currently stamina drains in `GameplayManager` but does **not** actually slow or stop running/swimming in `PlayerSystem`!), and fall damage.

### 1.15 Character Models & Animation
- **Status:** **PARTIAL (Basic Articulated Rig Only)**
- **Files:** `src/engine/render/humanoidMesh.ts` (150 lines), `src/engine/render/renderer.ts`
- **Actual Code Evidence:**
  - Shared procedural rig for player & 3 Army Camp guards: pelvis, 2-segment legs + block boots, torso + vest + pouches, optional backpack, neck/head/helmet/visor, 2-segment arms, fixed assault rifle mesh + octahedron muzzle flash.
  - Basic sinusoidal `setStride(timeSec, speedNorm, aimRaised)` and `setMuzzleFlash(visible)`.
  - **MISSING:** Detailed hands/fingers, detailed ankles/feet, weapon-specific meshes (player always holds an assault rifle mesh even when pistol or hatchet is selected!), swim/jump/fall/crouch/prone/reload animations, hit-reaction poses, death/ragdoll poses, and rendering for the 9 `TeamSurvivalSystem` bot participants.

### 1.16 Combat System
- **Status:** **PARTIAL (Item 01 Event Schema & Dispatcher Complete; Items 02–11 Pending)**
- **Files:** `src/core/combatContracts.ts` (189 lines), `src/systems/combat/combatEventFactory.ts` (561 lines), `src/systems/combat/combatEventDispatcher.ts` (258 lines), `src/app.ts`, `tests/combat-architecture.test.ts` (326 lines)
- **Actual Code Evidence:**
  - **Item 01 COMPLETE:** Versioned `v1` schemas (`hit`, `death`, `explosion`, `impact`), strict validation & vector normalization, `visualOnly` safety & isolation from authoritative consumers, duplicate `eventId` rejection, single death transition per `(matchId, targetId)`, out-of-order sequence detection, per-consumer error isolation, bounded TTL cleanup, and live wiring in `src/app.ts` for player-vs-guard shots.
  - Hit check in `src/app.ts` is simplified cone-dot horizontal aim (`dot > 0.86 || d < 3.6`) with cover LOS check (`world.hasCoverBetween`), hardcoded `bodyPart: 'chest'` (no real raycast/hitbox/headshot!), and guard shots only drain `-3.5` stamina with `visualOnly: true` (no player HP bar or player death state!).
  - **MISSING (Items 02–11):** `combatResolver.ts`, real 3D raycast & body-part hitboxes, recoil/spread/ADS/scope physics, bullet tracers/projectiles, impact decals/sparks/dust/blood VFX, hit-reaction & death poses, player HP/armor/downed/respawn, explosives/grenades, and authoritative server combat resolution.

### 1.17 Weapons
- **Status:** **PARTIAL (24-Weapon Data Catalog Complete; Runtime Only Equips 2 Starter Slots)**
- **Files:** `src/systems/gameplay/weaponCatalog.ts` (87 lines), `src/systems/gameplay/gameplayManager.ts`
- **Actual Code Evidence:**
  - 24 fictional weapon definitions across 6 classes (`pistol`, `rifle`, `sniper`, `shotgun`, `closeRange`, `support`) with stats, rarity, reload/fire-rate/range/falloff helper (`computeFalloffDamage`).
  - **Gaps:**
    - `GameplayManager` hardcodes only 2 starter weapons (`WEAPON_CATALOG[0]` Harbor Sidearm + `WEAPON_CATALOG[4]` Driftwood Carbine); **no world loot pickups or armory weapon swap** exist to obtain the other 22 weapons.
    - `computeFalloffDamage` is **not** called during player gunfire in `src/app.ts` (full flat `def.damage` is applied at any range).
    - `def.spreadRad` and `def.movePenalty` are **not** applied to aim or player speed.
    - No weapon-specific 3D meshes, attachments, scopes, or reload animations.

### 1.18 Survival Systems & Army Camp Raid
- **Status:** **PARTIAL (Core Logic Wired; Visuals, Effects & Persistence Incomplete)**
- **Files:** `src/systems/gameplay/gameplayManager.ts`, `src/systems/gameplay/survivalTools.ts`, `src/systems/gameplay/armyCampRaid.ts`, `src/systems/gameplay/fruitInteraction.ts`
- **Actual Code Evidence:**
  - Working & wired: MatchClock, `hunger`/`thirst`/`stamina` progression, fruit throw/knockdown/pickup (with full 3D rendering), zone fishing (`catchFish`), bounded shovel digging (`digHole`), Army Camp alarm/loot/extraction text interactions.
  - **Gaps:**
    - `hunger === 0` / `thirst === 0` / `stamina === 0` produce **zero gameplay consequence** (no health drain, slowdown, or death).
    - `chopTree`, `cutGrass`, `fillHole`, `lightCampfire`, `recordEliminatedRemains`, `buryRemains` exist in `SurvivalToolsSystem` with unit tests but **zero UI trigger or 3D representation**.
    - `GameplayManager` does **not** implement `SaveSection`, so vitals, ammo, campfires, dug holes, fruits, and Army Camp raid progress reset on reload.
    - `TeamSurvivalSystem` (5 teams, 10 participants, raids, shared resources, camp defenses) runs headless with **no 3D camps, no bot avatars, and no team HUD**.

### 1.19 Inventory & Equipment
- **Status:** **MISSING**
- **Actual Code Evidence:**
  - No inventory grid, backpack capacity, item stacks, loot drop entities, medical kits/bandages, food/water pouch items, helmets, armor vests, throwables (grenades/smoke/flashbang), or tool hotbar exist anywhere in `src/`.
  - `weaponCatalog.ts` only tracks a 2-slot `loadout[]` array; `survivalTools.ts` holds 5 fixed tool durability records without selectable equip UI.

### 1.20 HUD, Map & Settings UI
- **Status:** **PARTIAL (Functional Core HUD + Live Map + Settings; Missing Combat/Mobile Actions)**
- **Files:** `src/ui/App.tsx` (308 lines), `src/ui/MapOverlay.tsx` (781 lines), `src/ui/SettingsPanel.tsx` (466 lines), `src/ui/styles.css`
- **Actual Code Evidence:**
  - Working: Live minimap & interactive full map (with pan/zoom & provisional candidate overlays), 3-tier quality toggle (`MEDIUM` / `HIGH` / `ULTRA`), Settings panel (Camera, Character appearance, Audio, Mobile Layout editor with overlap resolution, `localStorage` persistence), toast feedback, match outcome overlay, WebGL context-lost & error banners.
  - **Gaps:**
    - **No player Health bar, Armor bar, crosshair/reticle, hitmarker, damage directional indicator, compass bar, kill feed, or weapon icon/ammo widget.**
    - Raw telemetry (`FPS · draws · tris`) is displayed in the live game HUD (useful for profiling, should be toggleable/hidden behind debug option for final clean UI).

### 1.21 Mobile Joystick & Touch Controls
- **Status:** **PARTIAL (Joystick + Auto-Run + Edit Mode Working; Missing Core Combat/Utility Buttons)**
- **Files:** `src/ui/MobileControls.tsx` (237 lines), `src/systems/settings/gameSettings.ts` (289 lines), `src/systems/settings/settingsStorage.ts` (45 lines)
- **Actual Code Evidence:**
  - Pointer-captured analog joystick with deadzone, `RUN` auto-run toggle, `JUMP`, `USE`, `FIRE`, drag-to-reposition edit mode with overlap nudging, opacity/scale persistence.
  - **Missing mobile buttons:** `RELOAD`, `SWAP WEAPON`, `CROUCH`, `PRONE`, `ADS / SCOPE`, `INVENTORY`, `VEHICLE ENTER/EXIT`, and dedicated camera-look zone polish. (Reload `R`, Swap `Tab`, Map `M` currently work via keyboard or HUD button only.)

### 1.22 Audio System & Assets
- **Status:** **PARTIAL (Engine & Registry Complete; 0/37 Real WAV Files Present)**
- **Files:** `src/engine/audio.ts` (552 lines), `src/data/audioRegistry.ts` (215 lines), `src/data/audioAssetMap.ts` (152 lines), `public/audio/README.md`
- **Actual Code Evidence:**
  - Well-structured Web Audio manager with 3 buses (`music`, `sfx`, `ambience`), panning (`computePan`), distance attenuation, preload caching, and procedural synth fallbacks.
  - Runtime triggers wired for footsteps (surface-aware), jump/land/swim, river/waterfall loop, rain/heavy rain/wind/roof-leaves/jungle loops, thunder (lightning-synced), post-rain drip, rifle/pistol/shotgun/knife/empty-click/reload, and victory/defeat music.
  - **CRITICAL GAP:** `public/audio/` contains **zero `.wav` files** — only `README.md`! All 37 entries in `LOCAL_AUDIO_ASSETS` have `status: 'awaiting_file'` and 9 additional cues are `status: 'missing'`. Audio currently plays procedural synth fallbacks only.

### 1.23 VFX (Visual Effects)
- **Status:** **PARTIAL (Weather/Water/Smoke Complete; Combat VFX Missing)**
- **Files:** `src/engine/render/islandScene.ts` (`buildRainSystem`, `buildRainRipplePool`, `buildFootSplashPool`, `buildCrashedAircraftGroup`, `buildWaterfallGroup`), `src/engine/render/humanoidMesh.ts`
- **Actual Code Evidence:**
  - Working: Rain streaks (`LineSegments`), pooled rain ripples, pooled mud/water/wet-sand foot splashes, waterfall foam rings & mist, crashed aircraft smoke spheres, basic octahedron muzzle flash.
  - **Missing:** Bullet tracers, shell casings, impact sparks/dust/wood/water/flesh particles, blood/non-graphic hit puffs, explosion fireball/shockwave/debris, campfire flames & smoke, thrown grenade arcs, and lightning bolt geometry (currently sky/ambient flash only).

### 1.24 Multiplayer & Networking
- **Status:** **MISSING (Local Interfaces Only — Zero Network Transport)**
- **Files:** `src/systems/teamwar/types.ts` (`MultiplayerAuthority` interface), `src/systems/teamwar/teamSurvivalSystem.ts` (`readonly isRemoteServer = false`), `src/core/combatContracts.ts` (`'server_authoritative'` reserved enum value), `src/systems/standins.ts` (`PlayerRoster`)
- **Actual Code Evidence:**
  - **NO** WebSocket, WebRTC, REST matchmaking, lobby, Firebase, Cloud SQL, or authoritative server exists anywhere in the project.
  - All validation runs locally in-browser (`isRemoteServer = false`, `authority = 'local_client'`).

### 1.25 Performance, Architecture & Persistence
- **Status:** **PARTIAL (Good Pure-TS & Instancing Discipline; Monolithic Scene & Bundle Size)**
- **Files:** `tsconfig.core.json`, `src/engine/perf.ts`, `src/core/config.ts`, `src/core/game.ts`, `src/core/save.ts`, `src/engine/idbStore.ts`, `src/engine/render/islandScene.ts` (3,386 lines)
- **Actual Code Evidence:**
  - **Strengths:** Strict `typecheck:core` compiles `src/core/`, `src/data/`, and `src/systems/` with `"types": []` (zero React/DOM/Three.js leaks). Heavy use of `InstancedMesh` for vegetation, trees, litter, fallen branches, exposed roots, fruits. Proper `dispose()` tracking.
  - **Issues Found:**
    1. **Bundle size:** Single Vite JS bundle `dist/assets/index-*.js` is **1,310.17 kB** (`373.72 kB` gzip) — no dynamic imports/code-splitting.
    2. **Monolith:** `src/engine/render/islandScene.ts` is **3,386 lines (137 KB)** combining sky, ocean, terrain, roads, buildings, airport, railway, waterfall, crashed aircraft, vegetation, rain, clouds, ripples, splashes, and main update loop.
    3. **Delta clamp mismatch:** `src/app.ts` clamps simulation `elapsed` to `0.25s`, while `islandScene.ts` clamps render `dt` to `0.05s`.
    4. **Save drift:** `GameplayManager` is not registered as a `SaveSection`; only `PlayerSystem` and `TeamSurvivalSystem` persist to IndexedDB.
    5. **Legacy config drift:** `src/core/config.ts` still declares `WORLD.islandRadius = 250` while the active expanded island is `380` (`oceanBound = 760`).
    6. **Missing `"lint"` script:** `package.json` has no `"lint"` script (`npm run lint` / `lint_applet` fails with `Script not found "lint"`).
    7. **Manifest drift:** `npm run verify` fails with 17 changed baseline files against `MANIFEST.txt`.
    8. **Not benchmarked on physical mobile devices:** Automated tests run in Node.js only; no Android/mobile FPS/memory/thermal measurement has been executed in this container.

---

## 2. Duplicate / Competing / Disconnected Implementations

| Domain | Implementation A | Implementation B / C | Conflict / Drift Risk | Recommended Consolidation |
|---|---|---|---|---|
| **Army Camp Guards** | `src/systems/world/worldStructures.ts` → `armyGuards` (3 guards, rendered & patrolled in `src/app.ts`) | `src/systems/gameplay/armyCampRaid.ts` → `guards` (6 guards + 3 reinforcements, never rendered or damaged by player fire!) | **HIGH** — Killing all 3 visible guards in `app.ts` does NOT update `armyCamp.guards` or raid objectives! | Unify around one canonical guard list fed from `worldStructures.armyGuards` (or spawn `armyCampRaid.guards` into `islandScene` + route all damage through `CombatEventDispatcher`). |
| **Combat / Damage Rules** | `src/systems/combat/combatEventDispatcher.ts` (`v1` Item 01 — live player vs guard in `src/app.ts`) | `src/systems/teamwar/teamCombatRules.ts` (headless team-war friendly-fire & camp-defense rules) | **MEDIUM** — Separate damage APIs and event models. | Route `TeamCombatRules` resolutions into `CombatEventDispatcher` during Item 02 (`combatResolver.ts`). |
| **World Query / Player Roster / Clock** | Active: `IslandWorld`, `PlayerSystem`, `MatchClock` | Legacy stand-ins: `src/systems/standins.ts` (`flatWorld`, `noonClock`, `PlayerRoster`) | **LOW** — Still imported by `tests/core.test.ts`; risk of accidental use by new code. | Keep strictly documented as test-only stand-ins or migrate `tests/core.test.ts` cleanly later. |
| **World Radius Constants** | `src/core/config.ts` → `WORLD.islandRadius = 250` | `src/systems/world/islandWorld.ts` → `EXPANDED_ISLAND_RADIUS = 380` & `EXPANDED_OCEAN_BOUND = 760` | **MEDIUM** — `PlayerSystem` defaults `worldBound` to `265` unless caller explicitly overrides it. | Unify single constant source in `mapCoordinates.ts` / `config.ts`. |
| **Delta Time Clamping** | `src/app.ts` → `Math.min(elapsed, 0.25)` | `src/engine/render/islandScene.ts` → `Math.min(dt, 0.05)` | **LOW–MEDIUM** — Large frame spikes advance sim 5× further than animation FX. | Align with fixed timestep cap (e.g., `<= 0.05s` per visual step). |
