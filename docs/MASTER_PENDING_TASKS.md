# COX'S LAND — Master Pending Tasks (Part 1/3)

- **Audit Date:** 2026-12-29
- **Source Basis:** Verified directly against source code in the current AI Studio snapshot (no remote Git/GitHub access available).
- **Branch/Commit Note:** Local container has no `.git` repo; verify each item against remote `aimantaha101-gif/COXS_LAND_AI_STUDIO` branches during Part 2 sync.

---

## P0 — Critical Reconciliation, Blockers & Architecture Integrity

| ID | Task | Current Real Status | Primary File Paths | Branch / Commit | Next Concrete Action |
|---|---|---|---|---|---|
| P0-01 | Reconcile AI Studio snapshot with GitHub remote branches & PRs | **BLOCKED (No `.git` in container)** | All files; esp. `src/app.ts`, `src/systems/combat/*`, `src/engine/render/humanoidMesh.ts` | Remote `feature/combat-integration-2026-12-29`, `feature/detailed-humanoid-hands-feet`, `feature/body-hit-reaction` (unverified) | Sync via GitHub button into a safe branch, fetch all refs, run 3-way diff before any merge. |
| P0-02 | Unify duplicate Army Camp guard lists | **DISCONNECTED (2 separate arrays)** | `src/systems/world/worldStructures.ts` (3 guards), `src/app.ts` (`guards[]`), `src/systems/gameplay/armyCampRaid.ts` (6+3 guards) | Local snapshot | Consolidate to one canonical guard registry so combat kills update Army Camp raid objectives accurately. |
| P0-03 | Owner approval for provisional map placements | **PROVISIONAL (`approved: false`)** | `src/systems/world/mapCoordinates.ts` (`RS-A*`, `LI-A*`, `BR-A*`), `src/ui/MapOverlay.tsx` | Local snapshot | Review `RS-A*`/`LI-A*`/`BR-A*` on full map; flip `approved: true` or pick alternate candidates (`RS-B/C`, `LI-B/C`, `BR-B/C`). |
| P0-04 | Add `SaveSection` persistence for `GameplayManager` | **MISSING** | `src/systems/gameplay/gameplayManager.ts`, `src/app.ts` | Local snapshot | Persist vitals, match clock, loadout ammo, campfires, dug holes, fruit state, and Army Camp raid progress. |
| P0-05 | Reconcile `WORLD.islandRadius` legacy constant drift | **DRIFT (`250` vs `380`)** | `src/core/config.ts`, `src/systems/player/playerSystem.ts`, `src/systems/world/islandWorld.ts` | Local snapshot | Derive player/world default bounds from the single source in `mapCoordinates.ts`. |
| P0-06 | Align simulation vs visual delta clamping | **DRIFT (`0.25s` vs `0.05s`)** | `src/app.ts`, `src/engine/render/islandScene.ts` | Local snapshot | Cap per-step visual/simulation delta consistently (`<= 0.05s`) to prevent spike tunneling. |

---

## P1 — Combat System Remaining Items (Items 02–11) & Player Gameplay

*(Item 01 — Event Schema, Validation, Dispatcher, `src/app.ts` wiring & tests — is **COMPLETE** in this snapshot.)*

| ID | Task | Current Real Status | Primary File Paths | Branch / Commit | Next Concrete Action |
|---|---|---|---|---|---|
| P1-01 | Combat Resolver + unified damage/falloff/spread pipeline | **MISSING** | New `src/systems/combat/combatResolver.ts`, `src/systems/teamwar/teamCombatRules.ts`, `src/systems/gameplay/weaponCatalog.ts`, `src/app.ts` | Remote `feature/combat-architecture-foundation` (check first!) | Implement/merge resolver calling `computeFalloffDamage`, weapon spread, and feeding `CombatEventDispatcher`. |
| P1-02 | Real 3D raycast, body-part hitboxes (head/chest/limbs) & ADS/scope | **MISSING** (cone dot check, hardcoded `'chest'`) | `src/app.ts`, `src/engine/render/renderer.ts`, `src/engine/render/humanoidMesh.ts` | Local snapshot | Replace horizontal cone dot check with 3D ray-vs-hitbox checks respecting cover boxes. |
| P1-03 | Player Health, Armor, Downed/Death & Respawn | **MISSING** (guards only drain stamina) | `src/systems/gameplay/gameplayManager.ts`, `src/app.ts`, `src/ui/App.tsx` | Local snapshot | Add real HP/armor state, lethal damage handling, damage direction HUD, and defeat/respawn loop. |
| P1-04 | Detailed Humanoid Hands/Feet, Weapon Meshes & Hit/Death Poses | **MISSING** (150-line basic rig; fixed rifle mesh) | `src/engine/render/humanoidMesh.ts`, `src/engine/render/renderer.ts` | Remote `feature/detailed-humanoid-hands-feet`, `feature/body-hit-reaction` (check first!) | Merge/implement hands, feet, crouch/prone/swim/reload poses, `setHitReaction`, `setDeathPose`, and weapon-class meshes. |
| P1-05 | Combat VFX (tracers, impact sparks/dust/water, blood/hit puffs, explosions) | **MISSING** | New `src/engine/render/combatVfx.ts` (or equivalent), `src/app.ts` (`offCombatImpactFx`) | Local snapshot | Connect pooled VFX consumers to `CombatEventDispatcher` `'impact'`, `'hit'`, `'explosion'` events. |
| P1-06 | Weapon world loot pickups & armory unlock (unlock other 22 weapons) | **MISSING** (only 2 starter weapons usable) | `src/systems/gameplay/weaponCatalog.ts`, `src/systems/gameplay/gameplayManager.ts`, `src/systems/gameplay/armyCampRaid.ts` | Local snapshot | Spawn deterministic loot crates across town/airport/army camp allowing weapon swaps. |
| P1-07 | Crouch, Prone, Vault & Stamina-Exhaustion Enforcement | **MISSING** | `src/systems/player/playerSystem.ts`, `src/ui/MobileControls.tsx`, `src/ui/App.tsx` | Local snapshot | Add stance states affecting speed, hitbox height, concealment, and stamina-depleted sprint gating. |
| P1-08 | Combat & Utility HUD + Mobile Buttons | **PARTIAL** (missing HP, crosshair, hitmarker, reload/swap/crouch/prone/ADS) | `src/ui/App.tsx`, `src/ui/MobileControls.tsx`, `src/systems/settings/gameSettings.ts`, `src/ui/styles.css` | Local snapshot | Add mobile buttons and combat HUD widgets while keeping layout editor overlap-safe. |
| P1-09 | Render `TeamSurvivalSystem` bots (9 avatars) & 5 team camps | **HEADLESS ONLY** | `src/systems/teamwar/teamSurvivalSystem.ts`, `src/engine/render/renderer.ts`, `src/app.ts` | Local snapshot | Render team camp props and bot humanoid rigs driven by `teamWar.teams` state. |

---

## P2 — World Systems, Audio Assets, Vehicles, Aircraft & Wildlife

| ID | Task | Current Real Status | Primary File Paths | Branch / Commit | Next Concrete Action |
|---|---|---|---|---|---|
| P2-01 | Supply & integrate real audio WAV files (37 expected + 9 missing) | **0/37 PRESENT** (synth fallback only) | `public/audio/`, `src/data/audioAssetMap.ts`, `src/data/audioRegistry.ts`, `docs/AUDIO_ASSET_MANIFEST.md` | Local snapshot | Place verified WAVs under `./audio/<folder>/`, flip `status: 'present'`, re-run `tests/audio.test.ts`. |
| P2-02 | Drivable Vehicle Interaction System & Bangladesh Bus exterior detailing | **MISSING** (6 static primitive props only) | Missing `src/systems/gameplay/vehicleInteraction.ts`, `src/engine/render/islandScene.ts`, `src/systems/gameplay/armyCampRaid.ts` (`tankBay`) | Check remote branches first! | Implement/merge enter/exit, physics, steering, fuel, water spray, and Bangladeshi bus livery textures. |
| P2-03 | Detailed Aircraft Models & Animated Flyover System | **MISSING** (1 primitive parked plane + crash wreck) | Missing `src/engine/render/aircraftModels.ts`, `src/engine/render/islandScene.ts` | Check remote branches first! | Implement/merge detailed aircraft meshes, flyover flight paths, and spatial flyover audio. |
| P2-04 | 3D Wildlife & Animals (hyenas, birds/seagulls, fish visuals, deer/crabs) | **HEADLESS ONLY** (2 hyena state structs) | `src/systems/gameplay/survivalTools.ts`, `src/engine/render/islandScene.ts`, `src/core/config.ts` | Local snapshot | Build instanced/rigged birds, aquatic fish, and night hyena meshes synced to `SurvivalToolsSystem`. |
| P2-05 | Visual wiring for Survival Tools (`chopTree`, `cutGrass`, `digHole`, `campfire`, `burial`) | **HEADLESS / NO 3D VISUALS** | `src/systems/gameplay/survivalTools.ts`, `src/engine/render/islandScene.ts`, `src/systems/gameplay/gameplayManager.ts` | Local snapshot | Add stumps/cleared grass, campfire flame+smoke VFX, visible hole decals, burial marker, and UI triggers. |
| P2-06 | Inventory, Backpack, Equipment (armor/helmets/medkits/throwables) & Survival Consequence | **MISSING** | New `src/systems/inventory/*`, `src/systems/gameplay/gameplayManager.ts`, `src/ui/*` | Local snapshot | Design pure-TS inventory/equipment system; make hunger/thirst=0 drain HP/stamina realistically. |
| P2-07 | Airport interiors, runway night lighting & optional religious landmarks (temples/mosques) | **PARTIAL / MISSING** | `src/systems/world/worldStructures.ts`, `src/engine/render/islandScene.ts` | Local snapshot | Add runway lights & terminal/hangar props; confirm with owner before placing any temples/mosques. |

---

## P3 — Infrastructure, Future Specs, Optimization & Real-Device QA

| ID | Task | Current Real Status | Primary File Paths | Branch / Commit | Next Concrete Action |
|---|---|---|---|---|---|
| P3-01 | Refactor `islandScene.ts` monolith (3,386 lines) & code-split `1,310 kB` bundle | **PENDING** | `src/engine/render/islandScene.ts`, `vite.config.ts` | Local snapshot | Extract cohesive render modules (`sky.ts`, `roads.ts`, `buildings.ts`, `weather.ts`, `waterfall.ts`) and lazy-split heavy chunks. |
| P3-02 | Add `"lint"` script in `package.json` | **MISSING** (`lint_applet` fails) | `package.json` | Local snapshot | Add a real ESLint/lint script compatible with TypeScript + React. |
| P3-03 | Clean HUD telemetry toggle | **ALWAYS VISIBLE** | `src/ui/App.tsx` | Local snapshot | Move `FPS · draws · tris` behind a dev/settings toggle for clean production UI. |
| P3-04 | Server-authoritative Multiplayer Backend | **MISSING** (interfaces only) | `src/systems/teamwar/types.ts`, `src/core/combatContracts.ts` | Future phase | Implement authoritative backend transport, matchmaking, room sync, and anti-cheat validation. |
| P3-05 | Lightning Strike Danger Zones (DO NOT IMPLEMENT until requested) | **FUTURE SPEC ONLY** | Documented in `AGENTS.md` Section 3 | Future phase | Keep unimplemented until explicitly requested by owner. |
| P3-06 | Real browser visual QA + Physical Android FPS/thermal/memory benchmark | **NOT RUN** | Entire app / Capacitor Android build | Post-integration | Execute visual screenshots, gameplay playthrough, and low/mid/high Android device profiling. |
