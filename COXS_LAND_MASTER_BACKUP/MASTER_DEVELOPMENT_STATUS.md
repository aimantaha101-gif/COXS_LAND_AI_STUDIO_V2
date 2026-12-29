# COX'S LAND — Master Development Status

- **Updated:** 2026-12-29 (End of Part 3/3)
- **Automated Verification:** `npm run typecheck`, `npm run typecheck:core`, `npm test` (**75/75 passed, 0 failed**), `npm run build` (**PASS**)
- **Standard Compliance:** `AGENTS.md` Global Ultra-Detail Standard preserved completely untouched.
- **Git / GitHub Status:** No `.git`, `gh`, or GitHub credentials in container — remote branches unverified and not pushed.

---

## 1. Completed & Verified in Code + Automated Tests (75/75)

### World, Terrain, Water & Weather
- Expanded coastal island (`WORLD.islandRadius = 380` aligned with `EXPANDED_ISLAND_RADIUS = 380`).
- Single-source-of-truth coordinate registry (`src/systems/world/mapCoordinates.ts`) and deterministic multi-scale FBM terrain (`src/systems/world/islandWorld.ts`).
- Sitakunda Mountain, Khagrachhari Mountain, summit dome observatories (explicitly non-temple), flat Sitakunda Army Camp plateau (`14.0m`).
- Multi-stage Sitakunda waterfall (summit spring basin, tributaries, upper/lower cascades, middle shelf pool, main plunge pool, continuous outflow stream routed cleanly around Army Camp plateau, unobstructed overlook terrace).
- 4-wave Gerstner ocean shader (`waterSurface.ts`), synchronized wet-sand shoreline (`shorelineInteraction.ts`), flowing river and east tidal channel surfaces.
- Deterministic 7-stage monsoon weather sequence (`clear → cloudy → lightRain → heavyRain → thunderstorm → postRainDamp → drying`) with differential surface drying (`roadWetness`, `groundWetness`, `forestWetness`, `puddleLevel`), rain streaks (`THREE.LineSegments`), pooled ripples, mud/water/wet-sand foot splashes, storm visibility reduction, lightning flashes synced to thunder audio, and post-rain canopy drips.
- GLSL Rayleigh/Mie atmospheric scattering sky dome with crisp integrated solar disc & soft corona, dynamic sun/shadow direction & length tied to `MatchClock`, ACES tone mapping.

### Vegetation, Roads & Structures
- 10 tree archetypes preserving coconut palm silhouettes, Jhau/Casuarina needle branchlets, Mango (*Aam*) and Jackfruit (*Kathal*) with branch-/trunk-anchored fruits (`MANGO_FRUIT_ANCHORS` / `JACKFRUIT_FRUIT_ANCHORS`), and continuous FBM mountain jungle density gradient (`forestDensityAt`).
- 54-entry Bangladesh ground flora catalog (`maxHeight <= 1.38m`), understory ferns, vines, exposed roots, fallen branches, and instanced leaf litter scaled by quality profile.
- `FruitInteractionSystem` (stone-throwing ballistics, knock-down, bounce settling on `terrainHeightAt`, collectible nutrition pickups).
- Category-accurate Bangladeshi roads (`highway`, `urban`, `secondary`, `rural`, `access`) with PBR asphalt/dirt textures, wet sheen, curbs/sidewalks, center markings, zebra crossings, drainage, speed breakers, signage, Dolphin Mor, town districts, central & east bridges with guardrails, and airport structures.

### Combat, Player Survival & Core Architecture (Items 01 + Part 2 + Part 3)
- **Combat Event Schema Item 01:** `combatContracts.ts`, `combatEventFactory.ts`, `combatEventDispatcher.ts` with validation, dedupe, single-death guard, out-of-order check, `visualOnly` isolation, TTL cleanup, and error isolation.
- **Unified Pure-TS Combat Resolver (`combatResolver.ts`):** Connected to `weaponCatalog.ts` (`computeFalloffDamage`, `rangeMeters`, `movePenalty`), cover LOS (`hasCoverBetween`), `combatEventFactory.ts`, and `CombatEventDispatcher`.
- **Unified Army Camp Guards:** Single canonical guard list (`worldStructures.armyGuards` ↔ `ArmyCampRaidSystem` ↔ `src/app.ts`) keeping patrol coords, hits, deaths, and saves 1:1 synced.
- **`GameplayManager` `SaveSection` (`id = 'gameplay.core'`, `version = 1`):** Persists & clamps match clock, vitals (`health`, `armor`, `alive`, `stamina`, `hunger`, `thirst`), loadout ammo/slot, Army Camp raid/alert/crates/guards, and survival tool states into IndexedDB.
- **Player Health, Armor, Defeat & Respawn (Part 3):**
  - `LocalVitals` extended with `health` (`0..100`), `armor` (`0..100`, absorbs 40% incoming damage), `alive` (`boolean`).
  - `applyPlayerDamage(amount)`, `healPlayer(amount)` (cannot revive dead player), `respawnPlayer()`.
  - Starvation/dehydration consequence: `hunger <= 0` drains `1.1` HP/s; `thirst <= 0` drains `1.4` HP/s while alive.
  - Guard gunfire deals real damage (`8` dmg/shot) with red tracer and `'flesh'` visual-only impact.
- **Humanoid Hit-Reaction & Death Poses (Part 3):** Backward-compatible `setHitReaction(intensity)` and `setDeathPose(dead)` on `HumanoidRig` (`src/engine/render/humanoidMesh.ts`).
- **Pooled Mobile-Safe Combat VFX (Part 3):** `src/engine/render/combatVfx.ts` (`MAX_TRACERS = 14`, `MAX_PUFFS = 22`, shared `IcosahedronGeometry`, zero per-frame allocations in `update()`, proper `dispose()`), hooked to `CombatEventDispatcher`.
- **Consistent Delta Clamp:** Both `src/app.ts` and `islandScene.ts` clamp per-frame delta to `<= 0.05s`.

### UI, Map, Controls & Bundle Optimization
- Live shaded-relief minimap & interactive zoom/pan full map (`MapOverlay.tsx`).
- Clean mobile-safe HUD (`src/ui/App.tsx`, `src/ui/styles.css`): `hp-chip`, conditional `armor-chip`, centered `crosshair` with `.hit` flash, quick `Reload` and `Swap` buttons, toggleable `Perf` button (**hidden by default** for clean UI), Defeat/Respawn overlay (`Respawn at Beach Camp`), zero `backdrop-filter` / zero `@keyframes pulse`.
- `MobileControls.tsx` auto-hidden while defeated.
- Vite `three` manual chunk split (`vite.config.ts`), separating `three-BOzJ0kFL.js` (`513.65 kB`) from `index-hxJu7pMT.js` (`809.45 kB`), down from a single `1,318.49 kB` chunk.

---

## 2. Partial (Implemented Partially — Needs Follow-Up)
- **Provisional Map Candidates (`approved: false`):** `RS-A*`, `LI-A*`, `BR-A*` in `mapCoordinates.ts` awaiting owner approval.
- **Humanoid Rig (`humanoidMesh.ts`):** Basic tactical limbs + fixed rifle + `setHitReaction` + `setDeathPose`. Still missing detailed hands/fingers/feet, weapon-type mesh switching, crouch/prone/swim/reload poses.
- **Weapon Catalog (`weaponCatalog.ts`):** 24 fictional weapons defined; only 2 starter slots equipped/usable (no world loot pickups yet to unlock the other 22).
- **Audio Engine (`engine/audio.ts`):** Complete Web Audio bus/loop/spatial engine, but **`0/37` real WAV files** present under `public/audio/` (synth fallbacks only).
- **Vehicles (`worldStructures.ts` / `islandScene.ts`):** 6 static primitive props (`tank`, `bus`, `jeep`, `car`, `cng`, `boat`). No drivable physics, fuel, water spray, or Bangladesh bus livery textures.
- **Aircraft:** 1 primitive parked plane + 1 crash wreck. No animated flyover system or spatial flyover audio.
- **Mobile Controls (`MobileControls.tsx`):** Joystick, `RUN`, `JUMP`, `USE`, `FIRE` + drag layout editor (`Reload` & `Swap` are quick HUD buttons, not yet draggable inside edit mode). Missing `CROUCH`, `PRONE`, `ADS`, `INVENTORY`.
- **`islandScene.ts` Monolith:** Still 3,385 lines; `index` JS chunk is `809.45 kB` (down from `1,318.49 kB` after splitting `three`).

---

## 3. Headless-Only (Pure-TS Simulation Exists, Zero 3D Rendering)
- **`TeamSurvivalSystem` (`src/systems/teamwar/`):** 5 teams, 9 AI bots, team camps, camp raids, loot stealing, shared resource upkeep (`isRemoteServer = false`).
- **`SurvivalToolsSystem` (`src/systems/gameplay/survivalTools.ts`):** 2 night hyenas, tree chopping, grass cutting, hole digging/filling, campfires, fishing, burial marker.

---

## 4. Missing / Not Yet Implemented
- Inventory, backpack, helmets/armor pickups, medkits, bandages, throwables.
- True 3D raycast & body-part hitboxes (headshots, limbs) and ADS/scope view (currently horizontal cone check with default `'chest'`).
- 3D wildlife/animals (birds/seagulls, fish visuals, deer/crabs, rigged night hyenas).
- Temples/mosques/religious landmarks (none exist; summit domes are explicitly non-temple observatories).
- Server-authoritative multiplayer backend, matchmaking, room sync, anti-cheat.
- `package.json` `"lint"` script (`lint_applet` currently exits 1 with `Script not found "lint"`).
- Live browser visual preview QA (screenshots/playthrough).
- Physical 3–5 GB RAM Android device FPS/memory/thermal benchmarking.

---

## 5. Future Specification Only — Do NOT Implement Yet
- **Lightning Strike Danger Zones** (`AGENTS.md` Section 3): Documented specification only. Current builds only include atmospheric visual lightning flashes + synced distant thunder audio during `thunderstorm`. Do **not** implement damage or strike zones until explicitly requested by the owner.
