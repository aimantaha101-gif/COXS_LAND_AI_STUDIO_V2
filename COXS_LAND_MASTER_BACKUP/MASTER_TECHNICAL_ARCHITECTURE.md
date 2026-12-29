# COX'S LAND — Master Technical Architecture

- **Snapshot Date:** 2026-12-29 (End of Part 3/3)
- **Language / Stack:** TypeScript, Vite, React (HUD/UI), Three.js (3D rendering), Web Audio API, IndexedDB, Capacitor (Android packaging target).

---

## 1. Strict Layered Architecture

```
src/core/      ── Pure TypeScript (NO React, NO DOM, NO Three.js)
src/data/      ── Pure TypeScript static registries & audio maps
src/systems/   ── Pure TypeScript simulation (NO React, NO DOM, NO Three.js)
   ├── combat/     (combatEventFactory, combatEventDispatcher, combatResolver)
   ├── gameplay/   (gameplayManager, armyCampRaid, fruitInteraction, survivalTools, weaponCatalog)
   ├── match/      (matchClock, teamVictory)
   ├── player/     (playerSystem)
   ├── settings/   (gameSettings, settingsStorage)
   ├── teamwar/    (teamSurvivalSystem, botTeamAI, campRaidSystem, sharedResourceSystem, ...)
   └── world/      (mapCoordinates, islandWorld, worldStructures, bangladeshGroundVegetation)
src/engine/    ── Browser & WebGL isolation layer (Three.js lives strictly inside src/engine/render/)
   ├── audio.ts, assetStore.ts, idbStore.ts, perf.ts
   └── render/     (renderer, islandScene, realisticVegetation, materialLibrary,
                    textures, waterSurface, shorelineInteraction, humanoidMesh, combatVfx)
src/ui/        ── React HUD, controls, settings, live map overlay
src/app.ts     ── Central runtime orchestrator wiring pure systems ↔ engine ↔ UI store
```

Verified by `npm run typecheck:core`, ensuring pure-TS domain logic never imports DOM, React, or Three.js.

---

## 2. Single Source of Truth Data Flow
1. **Coordinates & Geography:** `mapCoordinates.ts` defines confirmed landmarks + provisional `RS-A*`/`LI-A*`/`BR-A*` candidates (`approved: false`).
2. **Terrain & Environment Queries:** `IslandWorld` exposes deterministic `terrainHeightAt(x, z)`, `forestDensityAt(x, z)`, `hasCoverBetween(...)`, and `getConcealmentAt(x, z)`. Geometry, collision boxes, guard AI vision, combat LOS, fruit bounces, and `MapOverlay.tsx` all query this same source.
3. **Frame Tick & Clamping:** Both `src/app.ts` and `islandScene.ts` clamp per-frame elapsed delta to `<= 0.05s` to prevent tunneling and rain/physics spikes.
4. **Guards Unity:** `worldStructures.armyGuards` feeds both rendered guard meshes in `islandScene.ts` and `ArmyCampRaidSystem` inside `GameplayManager`. Patrol positions, combat hits, kills, and saved state stay 1:1 synchronized.

---

## 3. Combat Event & Resolution Pipeline (Item 01 + Part 2 + Part 3)
```
Player Fire Input (src/app.ts)
  → resolveCombatShot() (src/systems/combat/combatResolver.ts)
      ├── Reads weaponCatalog.ts (rangeMeters, movePenalty, computeFalloffDamage)
      ├── Checks cover LOS (IslandWorld.hasCoverBetween)
      ├── Emits versioned v1 events via combatEventFactory.ts
      └── Dispatches via CombatEventDispatcher (validation, dedupe, single-death guard, visualOnly isolation)
  → Side Effects:
      ├── Gameplay: ArmyCampRaidSystem.applyGuardDamage() / defeatGuard()
      └── Presentation Only (isolated):
          ├── hud.hitmarker pulse (src/app.ts → src/ui/App.tsx)
          └── combatVfx.spawnTracer() / spawnImpact() (src/engine/render/combatVfx.ts)

Guard Fire Input (src/app.ts)
  → Cover LOS check → GameplayManager.applyPlayerDamage(8)
      ├── Armor absorbs 40% while armor > 0
      ├── Clamps health [0..100], flips alive = false at 0
      ├── Triggers playerHitIntensity recoil (setHitReaction) or death pose (setDeathPose)
      └── Spawns red tracer + visualOnly 'flesh' impact event
```

---

## 4. Persistence (`SaveSection` in IndexedDB)
`src/core/save.ts` orchestrates versioned `SaveSection` persistence in `src/engine/idbStore.ts`:
- `PlayerSystem` saves position/yaw/movement state.
- `TeamSurvivalSystem` saves headless team war state.
- **`GameplayManager` (`id = 'gameplay.core'`, `version = 1`, added Part 2, extended Part 3)** persists & clamps:
  - Match clock elapsed time
  - Player vitals: `health`, `armor`, `alive`, `stamina`, `hunger`, `thirst`
  - Loadout active slot & ammo counts
  - Army Camp raid/alert/crate/guard states
  - Survival tool durabilities, dug holes, campfires, harvested trees/grass, buried remains
- Settings & mobile layout editor persist in `localStorage` via `settingsStorage.ts` with corrupted-JSON recovery.

---

## 5. Mobile & 3–5 GB RAM Android Budget Measures
- **Pooled VFX (`combatVfx.ts`):** Pre-allocated pools (`MAX_TRACERS = 14`, `MAX_PUFFS = 22`), shared `IcosahedronGeometry`, zero per-frame allocations inside `update()`, full `dispose()`.
- **UI Rendering Hygiene:** Zero `backdrop-filter`, zero `@keyframes pulse`, `Perf` stats overlay hidden by default behind a toggle button.
- **Bundle Splitting (`vite.config.ts`):** `manualChunks: { three: ['three'] }` outputs:
  - `dist/index.html` `0.53 kB` (gzip `0.32 kB`)
  - `dist/assets/index-EXR-1m2b.css` `8.11 kB` (gzip `2.22 kB`)
  - `dist/assets/web-B1iGdUbp.js` `0.96 kB` (gzip `0.43 kB`)
  - `dist/assets/three-BOzJ0kFL.js` `513.65 kB` (gzip `128.92 kB`)
  - `dist/assets/index-hxJu7pMT.js` `809.45 kB` (gzip `248.11 kB`)
- **Remaining Optimization Opportunity:** `islandScene.ts` (3,385 lines) should be modularized into cohesive sub-modules (`sky.ts`, `roads.ts`, `buildings.ts`, `weather.ts`, `waterfall.ts`) and lazy-split further to shrink the `809.45 kB` `index` chunk.

---

## 6. Explicitly Unbuilt Boundaries
- `MultiplayerAuthority` exists only as a TypeScript interface in `src/systems/teamwar/types.ts` (`isRemoteServer = false`). No server-authoritative backend exists.
- Lightning Strike Danger Zones exist only as a documented specification in `AGENTS.md` Section 3.
