# COX'S LAND — Master File Location Index

- **Snapshot Date:** 2026-12-29 (End of Part 3/3)
- **Status Key:** `WIRED` (active runtime) · `PARTIAL` (active with missing depth) · `HEADLESS` (pure-TS only, no 3D visuals) · `LEGACY` (compat/tests) · `TYPES/DATA` (schemas/registries) · `MISSING` (referenced elsewhere, absent on disk)

---

## 1. Entry, Config & Orchestration
| Path | Status | Responsibility |
|---|---|---|
| `index.html` | WIRED | HTML entry point |
| `src/main.tsx` | WIRED | Mounts React `<App />` |
| `src/app.ts` | WIRED | Central runtime orchestrator (Part 2–3: `0.05s` clamp, unified guards, `combatResolver`, `SaveSection` reconciliation, HP/armor/defeat/respawn, `combatVfx` & `hitmarker` wiring) |
| `src/platform/lifecycle.ts` | WIRED | Pause/resume/exit lifecycle hooks |
| `vite.config.ts` | WIRED | Vite config with `manualChunks: { three: ['three'] }` (Part 3) |
| `capacitor.config.ts` | TYPES/DATA | Capacitor mobile packaging config |
| `package.json`, `tsconfig.json`, `tsconfig.core.json` | TYPES/DATA | Scripts & strict layer-purity typecheck configs (note: no `"lint"` script) |

## 2. Core Layer (`src/core/` — Pure TS, Zero React/DOM/Three.js)
| Path | Status | Responsibility |
|---|---|---|
| `src/core/combatContracts.ts` | WIRED | Versioned `v1` combat event schema (`hit`, `death`, `explosion`, `impact`) |
| `src/core/commands.ts` | WIRED | Ordered command queue |
| `src/core/config.ts` | WIRED | `QUALITY` profiles (`medium`/`high`/`ultra`), **`WORLD.islandRadius = 380`** (aligned Part 2) |
| `src/core/contracts.ts` | TYPES/DATA | Shared interfaces (`GameSystem`, `SaveSection`, `WorldQuery`, `MoveState`, `PlayerState`) |
| `src/core/events.ts` | WIRED | Typed event bus with error isolation |
| `src/core/game.ts` | WIRED | Simulation lifecycle, pause, save orchestration |
| `src/core/ids.ts` | WIRED | Deterministic ID generator |
| `src/core/loop.ts` | WIRED | Fixed-step helper |
| `src/core/random.ts` | WIRED | Seeded PRNG |
| `src/core/save.ts` | WIRED | Safe IndexedDB save/load orchestrator |
| `src/core/store.ts` | WIRED | External HUD store |

## 3. Data & Registries (`src/data/`)
| Path | Status | Responsibility |
|---|---|---|
| `src/data/assets.ts` | TYPES/DATA | Asset manifest placeholder |
| `src/data/audioAssetMap.ts` | PARTIAL (`0/37 WAV`) | Maps 37 expected WAVs (`awaiting_file`) + 9 missing cues |
| `src/data/audioRegistry.ts` | WIRED | Event keys, buses, surface-to-footstep mapping |

## 4. Engine & Rendering (`src/engine/` — Three.js Isolated Here)
| Path | Status | Responsibility |
|---|---|---|
| `src/engine/assetStore.ts` | WIRED | Cached loader with retry/placeholder |
| `src/engine/audio.ts` | WIRED (Synth Fallback) | Web Audio buses, panning, loops, preload, synth fallbacks |
| `src/engine/idbStore.ts` | WIRED | IndexedDB persistence wrapper |
| `src/engine/perf.ts` | WIRED | Rolling FPS/worst-ms + `shouldDraw` cap |
| `src/engine/render/combatVfx.ts` | **WIRED (NEW Part 3)** | Pooled tracers (`MAX_TRACERS=14`) & impact puffs (`MAX_PUFFS=22`), zero per-frame allocs, proper `dispose()` |
| `src/engine/render/humanoidMesh.ts` | PARTIAL (Enhanced Part 3) | Tactical humanoid rig + fixed rifle + **`setHitReaction(intensity)`** & **`setDeathPose(dead)`** (missing detailed hands/feet & weapon-class meshes) |
| `src/engine/render/islandScene.ts` | WIRED (Monolith, 3,385 lines) | Terrain, ocean, sky, clouds, rain, ripples, splashes, roads, signs, Dolphin Mor, buildings, airport, parked plane, crash wreck, railway*, waterfall, summit domes, vegetation, fruits, static vehicles, guard rigs |
| `src/engine/render/materialLibrary.ts` | WIRED | PBR + synchronized wet-sand/monsoon shaders |
| `src/engine/render/realisticVegetation.ts` | WIRED | Coconut palms, Jhau, Mango, Jackfruit, Banyan, litter & GPU wind shader |
| `src/engine/render/renderer.ts` | WIRED (Enhanced Part 3) | WebGLRenderer, ACES exposure, PMREM, sun/shadow frustum, camera orbit/zoom, character customizer, **`combatVfx` integration**, **`playerHitIntensity`/`playerDead`** forwarding |
| `src/engine/render/shorelineInteraction.ts` | WIRED | Synchronized swash wave-front equation & uniforms |
| `src/engine/render/textures.ts` | WIRED | Procedural PBR road/terrain textures + baked heightmap `DataTexture` |
| `src/engine/render/waterSurface.ts` | WIRED | 4-wave Gerstner ocean shader & height sampling |

## 5. Systems (`src/systems/` — Pure TS, Zero React/DOM/Three.js)

### Combat (`src/systems/combat/`)
| Path | Status | Responsibility |
|---|---|---|
| `src/systems/combat/combatEventDispatcher.ts` | WIRED (Item 01) | Validation, dedupe, single-death guard, out-of-order check, `visualOnly` isolation, TTL cleanup |
| `src/systems/combat/combatEventFactory.ts` | WIRED (Item 01) | Event factories, validation, vector normalization, `classifyHitSide`, `classifyRangeBand` |
| `src/systems/combat/combatResolver.ts` | **WIRED (NEW Part 2)** | Unified pure-TS gunfire resolver using `computeFalloffDamage`, `rangeMeters`, `movePenalty`, cover LOS, and `CombatEventDispatcher` |

### Gameplay (`src/systems/gameplay/`)
| Path | Status | Responsibility |
|---|---|---|
| `src/systems/gameplay/armyCampRaid.ts` | WIRED (Unified Part 2) | Accepts canonical `initialGuards` from `worldStructures.armyGuards` (default 6 for standalone tests); exposes `getGuard`, `applyGuardDamage`, `defeatGuard`, `syncGuardPosition` |
| `src/systems/gameplay/fruitInteraction.ts` | WIRED | Stone throwing ballistics, fruit knock-down, bounce & nutrition pickups |
| `src/systems/gameplay/gameplayManager.ts` | WIRED (Enhanced Part 2–3) | `SaveSection` (`gameplay.core`), `health`/`armor`/`alive`, 40% armor absorption, `applyPlayerDamage`, `healPlayer`, `respawnPlayer`, starvation/dehydration HP drain, clock, loadout, raid, fruits, tools |
| `src/systems/gameplay/survivalTools.ts` | PARTIAL / HEADLESS | Tools, chop/cut/dig/fill/campfire/fishing/burial + 2 headless hyenas |
| `src/systems/gameplay/weaponCatalog.ts` | PARTIAL | 24 fictional weapon definitions + `computeFalloffDamage` (only 2 starter slots usable; no loot pickups) |

### Match, Player, Settings & Team War
| Path | Status | Responsibility |
|---|---|---|
| `src/systems/match/matchClock.ts` | WIRED | 72/28 day/night cycle, monsoon sequence, differential wetness, sun vector |
| `src/systems/match/teamVictory.ts` | WIRED | Last Team Standing rules, minute-10 floor, tiebreakers |
| `src/systems/player/playerSystem.ts` | WIRED | Physics, walk/run/jump/swim, circle+AABB collision, 5-pt grounding, `SaveSection` |
| `src/systems/settings/gameSettings.ts` | WIRED | Settings defaults, sanitization, overlap nudging, audio categories |
| `src/systems/settings/settingsStorage.ts` | WIRED | `localStorage` persistence with corrupted-JSON recovery |
| `src/systems/standins.ts` | LEGACY | `flatWorld`, `noonClock`, `PlayerRoster` (used by `tests/core.test.ts`) |
| `src/systems/teamwar/*.ts` (10 files) | HEADLESS | `teamSurvivalSystem`, `botRoleBehaviors`, `botTeamAI`, `campManager`, `campRaidSystem`, `raidDecisionSystem`, `sharedResourceSystem`, `teamCombatRules`, `teamManager`, `types` |

### World (`src/systems/world/`)
| Path | Status | Responsibility |
|---|---|---|
| `src/systems/world/bangladeshGroundVegetation.ts` | WIRED | 54-entry ground flora catalog (`<=1.38m`) + 10 tree archetype specs |
| `src/systems/world/islandWorld.ts` | WIRED | Deterministic FBM terrain, water/river/east channel, waterfall outflow, cover, concealment, flora placement, chunks |
| `src/systems/world/mapCoordinates.ts` | WIRED | Single source of truth for confirmed coords + provisional `RS-A*`, `LI-A*`, `BR-A*` (`approved: false`) |
| `src/systems/world/worldStructures.ts` | WIRED | Roads, signs, buildings, Army Camp, canonical 3 `armyGuards`, airport, railway*, 6 static vehicles, bridges, crash site |

## 6. UI Layer (`src/ui/`)
| Path | Status | Responsibility |
|---|---|---|
| `src/ui/App.tsx` | WIRED (Enhanced Part 3) | Root UI, `hp-chip`, `armor-chip`, `crosshair` + `.hit`, `Reload`/`Swap`, toggleable `Perf` (default hidden), Defeat/Respawn overlay, keyboard bindings, canvas drag-orbit |
| `src/ui/autoRunController.ts` | WIRED | Auto-run state & lateral steering |
| `src/ui/ErrorBoundary.tsx` | WIRED | React error boundary |
| `src/ui/input.ts` | WIRED | Joystick deadzone & camera-relative rotation |
| `src/ui/MapOverlay.tsx` | WIRED | Live shaded-relief minimap & interactive zoom/pan full map |
| `src/ui/MobileControls.tsx` | PARTIAL | Joystick, `RUN`, `JUMP`, `USE`, `FIRE`, drag layout editor (hidden while dead; missing crouch/prone/ADS/inventory) |
| `src/ui/SettingsPanel.tsx` | WIRED | Camera, Character, Audio, and Layout Editor tabs |
| `src/ui/styles.css` | WIRED (Enhanced Part 3) | Mobile-safe styling (zero `backdrop-filter`, zero `@keyframes pulse`) |

## 7. Automated Tests (`tests/` — 13 Files, 75 Subtests)
- `tests/audio.test.ts`
- `tests/combat-architecture.test.ts`
- `tests/core.test.ts`
- `tests/expansion.test.ts`
- `tests/mountain_realism.test.ts`
- **`tests/part2_integration.test.ts` (NEW Part 2 — 4 tests)**
- **`tests/part3_qa.test.ts` (NEW Part 3 — 3 tests)**
- `tests/phase456.test.ts`
- `tests/phase7_12.test.ts`
- `tests/player.test.ts`
- `tests/settings.test.ts`
- `tests/teamwar.test.ts`
- `tests/world.test.ts`

## 8. Documentation & Rules
- `AGENTS.md` (67 lines — **preserved untouched**)
- `docs/`: `ARCHITECTURE.md`, `AUDIO_ASSET_MANIFEST.md`, `CHANGELOG.md`, `COMBAT_MASTER_STATUS_AND_RESUME_PLAN.md`, `COMPLETE_GAME_WIDE_DEEP_AUDIT.md`, `CONTRACTS.md`, `DECISIONS.md`, `DEVELOPMENT_STATUS.md`, `INTEGRATION.md`, `KNOWN_ISSUES.md`, `MASTER_BRANCH_AND_COMMIT_MAP.md`, `MASTER_FILE_LOCATION_INDEX.md`, `MASTER_PENDING_TASKS.md`, `PART_2_INTEGRATION_REPORT.md`, `PROJECT_BRIEF.md`, `SESSION_HANDOFF.md`, `TEST_RESULTS.md`, `packages/01-foundation.md`, `packages/02-player-controls.md`, `packages/04-team-war.md`.
- `COXS_LAND_MASTER_BACKUP/` (12 master backup files) + `COXS_LAND_COMPLETE_MASTER_BACKUP.zip`.
- `scripts/make-master-zip.mjs`, `scripts/verify-manifest.mjs`, `MANIFEST.txt`.

## 9. Referenced Elsewhere But MISSING in This Snapshot
- `src/systems/gameplay/vehicleInteraction.ts`
- `src/engine/render/aircraftModels.ts`
- `public/audio/*/*.wav` (`0/37` real WAV files present)
- `tests/hit-reaction.test.ts`, `tests/impact-vfx.test.ts`, `tests/blood-vfx.test.ts`, `tests/weapon-arsenal.test.ts`, `tests/vehicle-interaction.test.ts`
- `.git/` directory
