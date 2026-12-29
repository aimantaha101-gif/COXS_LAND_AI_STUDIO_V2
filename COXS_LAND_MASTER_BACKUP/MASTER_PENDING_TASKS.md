# COX'S LAND — Master Pending Tasks

- **Updated:** 2026-12-29 (End of Part 3/3)
- **Resolved Across Parts 2 & 3:** `P0-02` (unified Army Camp guards), `P0-04` (`GameplayManager` `SaveSection`), `P0-05` (`WORLD.islandRadius = 380`), `P0-06` (`0.05s` delta clamp), `P1-01` (`combatResolver.ts` with range falloff & cover LOS), `P1-03` (player HP/armor/defeat/respawn + starvation/dehydration drain), `P1-05` (pooled `combatVfx.ts` tracers/impacts), partial `P1-04` (`setHitReaction`/`setDeathPose`), partial `P1-08` (HUD `hp-chip`, `armor-chip`, crosshair/hitmarker, `Reload`/`Swap`, defeat overlay), `P3-03` (`Perf` telemetry hidden by default behind toggle), partial `P3-01` (Vite `three` manual chunk split).

---

## P0 — Critical Reconciliation & Owner Sign-Off
| ID | Task | Status | Primary Files | Next Action |
|---|---|---|---|---|
| P0-01 | Reconcile AI Studio snapshot with remote GitHub branches & PRs | **BLOCKED (No `.git` in container)** | All files; esp. `src/app.ts`, `humanoidMesh.ts`, `src/systems/combat/*`, `renderer.ts` | Push via inline GitHub button to `integration/complete-project-integration-2026-12-29`, fetch remote branches, run 3-way diff before merging. |
| P0-03 | Owner approval of provisional map placements | **PROVISIONAL (`approved: false`)** | `src/systems/world/mapCoordinates.ts` (`RS-A*`, `LI-A*`, `BR-A*`), `src/ui/MapOverlay.tsx` | Review on full map; flip `approved: true` or swap to `RS-B/C`, `LI-B/C`, `BR-B/C`. |

## P1 — High-Priority Gameplay, Combat & Visual Depth
| ID | Task | Status | Primary Files | Next Action |
|---|---|---|---|---|
| P1-02 | Real 3D raycast, body-part hitboxes (headshots/limbs) & ADS/scope | **MISSING** | `src/app.ts`, `src/engine/render/renderer.ts`, `src/engine/render/humanoidMesh.ts` | Replace horizontal cone dot check with 3D ray-vs-hitbox checks respecting cover boxes. |
| P1-04 | Detailed humanoid hands/fingers/feet, weapon-class meshes & stance poses | **PARTIAL** (`setHitReaction` & `setDeathPose` done) | `src/engine/render/humanoidMesh.ts`, `src/engine/render/renderer.ts` | Check remote `feature/detailed-humanoid-hands-feet` first; add hands/feet, crouch/prone/swim/reload poses & weapon mesh switching. |
| P1-06 | Weapon world loot pickups & armory unlock (unlock other 22 weapons) | **MISSING** | `src/systems/gameplay/weaponCatalog.ts`, `gameplayManager.ts`, `armyCampRaid.ts` | Spawn deterministic loot crates across town/airport/Army Camp allowing weapon swaps. |
| P1-07 | Crouch, prone, vault & stamina-exhausted sprint gating | **MISSING** | `src/systems/player/playerSystem.ts`, `src/ui/MobileControls.tsx`, `src/ui/App.tsx` | Add stances affecting speed, hitbox height, concealment, and sprint stamina gating. |
| P1-08 | Drag-editable mobile combat buttons (`CROUCH`, `PRONE`, `ADS`, `INVENTORY`) + damage direction ring | **PARTIAL** (`Reload`/`Swap`/HP/armor/crosshair/hitmarker done) | `src/ui/MobileControls.tsx`, `src/ui/App.tsx`, `src/systems/settings/gameSettings.ts` | Move `Reload`/`Swap` into draggable layout editor + add stance/ADS/damage-direction UI. |
| P1-09 | Render `TeamSurvivalSystem` 9 AI bots & 5 team camps | **HEADLESS ONLY** | `src/systems/teamwar/teamSurvivalSystem.ts`, `src/engine/render/renderer.ts`, `src/app.ts` | Instantiate bot rigs and camp props driven by `teamWar.teams`. |

## P2 — World Systems, Audio Assets, Vehicles, Aircraft & Inventory
| ID | Task | Status | Primary Files | Next Action |
|---|---|---|---|---|
| P2-01 | Real WAV audio files (`0/37` present + 9 missing cues) | **MISSING** (synth fallback active) | `public/audio/`, `src/data/audioAssetMap.ts`, `docs/AUDIO_ASSET_MANIFEST.md` | Place verified WAVs under `public/audio/<folder>/`, flip `status: 'present'`, re-run `tests/audio.test.ts`. |
| P2-02 | Drivable Vehicle Interaction System & Bangladesh Bus detailing | **MISSING** (6 static primitive props only) | Missing `vehicleInteraction.ts`, `islandScene.ts`, `armyCampRaid.ts` (`tankBay`) | Check remote branches first; implement enter/exit, physics, fuel, water spray & bus livery. |
| P2-03 | Detailed Aircraft Models & Animated Flyover System | **MISSING** (1 parked + 1 wreck only) | Missing `aircraftModels.ts`, `islandScene.ts` | Check remote branches first; add detailed meshes, flight paths & spatial flyover audio. |
| P2-04 | 3D Wildlife & Animals (hyenas, birds, fish, deer/crabs) | **HEADLESS ONLY** (2 hyena structs) | `src/systems/gameplay/survivalTools.ts`, `islandScene.ts` | Build instanced/rigged birds, fish, and night hyenas synced to simulation state. |
| P2-05 | 3D Visual wiring for `SurvivalToolsSystem` (`chopTree`, `cutGrass`, `digHole`, `campfire`, `burial`) | **HEADLESS ONLY** | `src/systems/gameplay/survivalTools.ts`, `islandScene.ts` | Render stumps, cleared patches, campfire flames/smoke, dug holes & burial markers. |
| P2-06 | Inventory, backpack, armor/helmet pickups, medkits, bandages & throwables | **PARTIAL** (HP/armor/starvation drain done) | New `src/systems/inventory/*`, `gameplayManager.ts`, `src/ui/*` | Add pure-TS inventory & pickup consumables hooking into `healPlayer` / armor replenishment. |
| P2-07 | Airport interiors, runway night lighting & owner-approved cultural landmarks | **PARTIAL / MISSING** | `src/systems/world/worldStructures.ts`, `islandScene.ts` | Add runway lights & terminal props; confirm with owner before adding any temples/mosques. |

## P3 — Modularity, Tooling, Multiplayer, Future Specs & Real-Device QA
| ID | Task | Status | Primary Files | Next Action |
|---|---|---|---|---|
| P3-01 | Refactor `islandScene.ts` monolith (3,385 lines) to further shrink `index` chunk (`809.45 kB`) | **PARTIAL** (`three` split to `513.65 kB`) | `src/engine/render/islandScene.ts`, `vite.config.ts` | Extract `sky.ts`, `roads.ts`, `buildings.ts`, `weather.ts`, `waterfall.ts`. |
| P3-02 | Add `"lint"` script in `package.json` | **MISSING** (`lint_applet` exits 1) | `package.json` | Configure ESLint/TypeScript linting script and verify `npm run lint` exits 0. |
| P3-04 | Server-authoritative Multiplayer Backend | **MISSING** (interfaces only) | `src/systems/teamwar/types.ts`, `src/core/combatContracts.ts` | Implement backend transport, matchmaking, room sync & anti-cheat validation. |
| P3-05 | Lightning Strike Danger Zones | **FUTURE SPEC ONLY** | `AGENTS.md` Section 3 | **DO NOT IMPLEMENT** until explicitly requested by owner. |
| P3-06 | Live browser visual QA & physical 3–5 GB RAM Android device profiling | **NOT EXECUTED** | Entire app / Capacitor Android build | Capture real screenshots, verify FPS/draw calls/RAM/thermals across low/mid/high Android hardware. |
