# COX'S LAND — Master File Location Index (Part 1/3)

- **Audit Date:** 2026-12-29
- **Total Files Indexed:** All application, test, script, config, and documentation files in current snapshot (~23,371 lines prior to Part 1 audit docs).
- **Wiring Status Key:**
  - `WIRED`: Active in runtime via `src/app.ts` / `src/main.tsx` / `src/ui/App.tsx`.
  - `PARTIAL`: Loaded in runtime, but some exports/features are unlinked or headless-only.
  - `HEADLESS`: Simulated in pure TS with zero 3D visual representation.
  - `LEGACY`: Kept for test/compatibility; superseded by newer systems.
  - `TYPES/DATA`: Pure contracts, registries, or static catalogs.
  - `MISSING`: Expected from prior docs/prompts, **not present** in this snapshot.

---

## 1. Entry & Orchestration
| Path | Lines | Layer / Purity | Status | Responsibility |
|---|---:|---|---|---|
| `index.html` | — | Web Entry | WIRED | HTML entry point |
| `src/main.tsx` | 14 | React Entry | WIRED | Mounts `<App />` |
| `src/app.ts` | 777 | Runtime Orchestrator | WIRED | Connects `Game`, `IslandWorld`, `PlayerSystem`, `TeamSurvivalSystem`, `GameplayManager`, `CombatEventDispatcher`, `AudioManager`, renderer, guards, footsteps, weather audio |
| `src/platform/lifecycle.ts` | 27 | Platform | WIRED | Pause/resume/exit hooks |

## 2. Core Layer (`src/core/` — Pure TS, Zero React/DOM/Three.js)
| Path | Lines | Status | Responsibility |
|---|---:|---|---|
| `src/core/combatContracts.ts` | 189 | WIRED (Item 01) | Versioned `v1` combat event schema (`hit`, `death`, `explosion`, `impact`) |
| `src/core/commands.ts` | 37 | WIRED | Ordered command queue |
| `src/core/config.ts` | 59 | PARTIAL (Drift) | `QUALITY` profiles (`medium`/`high`/`ultra`); legacy `WORLD.islandRadius = 250` |
| `src/core/contracts.ts` | 128 | TYPES/DATA | Shared interfaces (`GameSystem`, `SaveSection`, `WorldQuery`, `MoveState`, `PlayerState`) |
| `src/core/events.ts` | 29 | WIRED | Typed event bus with error isolation |
| `src/core/game.ts` | 72 | WIRED | Simulation lifecycle, pause, save hooks |
| `src/core/ids.ts` | 22 | WIRED | Deterministic ID generator |
| `src/core/loop.ts` | 24 | WIRED | Fixed-step helper |
| `src/core/random.ts` | 17 | WIRED | Seeded PRNG |
| `src/core/save.ts` | 107 | PARTIAL | Safe save/load orchestrator (missing `GameplayManager` section) |
| `src/core/store.ts` | 16 | WIRED | Minimal external store (`hud`) |

## 3. Data & Registries (`src/data/` — Pure TS)
| Path | Lines | Status | Responsibility |
|---|---:|---|---|
| `src/data/assets.ts` | 5 | TYPES/DATA | Asset manifest placeholder |
| `src/data/audioAssetMap.ts` | 152 | PARTIAL (`0/37 WAV`) | Maps 37 expected WAVs (`awaiting_file`) + 9 missing cues |
| `src/data/audioRegistry.ts` | 215 | WIRED | Event keys, buses, surface-to-footstep mapping |

## 4. Engine & Rendering (`src/engine/` — Three.js Isolated Here)
| Path | Lines | Status | Responsibility |
|---|---:|---|---|
| `src/engine/assetStore.ts` | 45 | WIRED | Cached loader with retry/placeholder |
| `src/engine/audio.ts` | 552 | WIRED (Synth Fallback) | Web Audio buses, panning, loops, preload, synth fallbacks |
| `src/engine/idbStore.ts` | 37 | WIRED | IndexedDB save storage |
| `src/engine/perf.ts` | 21 | WIRED | Rolling FPS/worst-ms + `shouldDraw` cap |
| `src/engine/render/humanoidMesh.ts` | 150 | PARTIAL | Basic tactical humanoid rig + fixed rifle; no hands/feet/hit/death poses |
| `src/engine/render/islandScene.ts` | 3,385 | WIRED (Monolith) | Terrain, ocean, sky, clouds, rain, ripples, splashes, roads, signs, Dolphin Mor, buildings, airport, parked plane, crashed aircraft, railway, waterfall, summit domes, vegetation, fruits, static vehicles, guard rigs |
| `src/engine/render/materialLibrary.ts` | 549 | WIRED | PBR + synchronized wet-sand/monsoon shaders |
| `src/engine/render/realisticVegetation.ts` | 854 | WIRED | Procedural palms, jhau, mango, jackfruit, banyan, forest litter & wind shader |
| `src/engine/render/renderer.ts` | 386 | WIRED | WebGLRenderer, ACES tone mapping, PMREM, sun/shadow frustum, camera orbit/zoom, character customization |
| `src/engine/render/shorelineInteraction.ts` | 165 | WIRED | Synchronized swash wave-front equation & uniforms |
| `src/engine/render/textures.ts` | 815 | WIRED | Procedural PBR road/terrain textures + baked heightmap `DataTexture` |
| `src/engine/render/waterSurface.ts` | 297 | WIRED | 4-wave Gerstner ocean shader & wave height sampling |

## 5. Systems (`src/systems/` — Pure TS, Zero React/DOM/Three.js)

### Combat (`src/systems/combat/`)
| Path | Lines | Status | Responsibility |
|---|---:|---|---|
| `src/systems/combat/combatEventDispatcher.ts` | 258 | WIRED (Item 01) | Validation gate, dedupe, single-death guard, out-of-order check, `visualOnly` isolation, error isolation, TTL cleanup |
| `src/systems/combat/combatEventFactory.ts` | 561 | WIRED (Item 01) | Factories, validation, vector normalization, `classifyHitSide`, `classifyRangeBand` |

### Gameplay (`src/systems/gameplay/`)
| Path | Lines | Status | Responsibility |
|---|---:|---|---|
| `src/systems/gameplay/armyCampRaid.ts` | 193 | PARTIAL (Split Guards) | Raid alert/alarm/crates/extraction + unlinked 6+3 guards + unused `tankBay` |
| `src/systems/gameplay/fruitInteraction.ts` | 356 | WIRED | Stone throwing ballistics, fruit knockdown, bounce & nutrition pickups |
| `src/systems/gameplay/gameplayManager.ts` | 269 | PARTIAL (No Save) | Orchestrates clock, vitals, 2-slot loadout, context action, raid, fruits, tools |
| `src/systems/gameplay/survivalTools.ts` | 247 | PARTIAL / HEADLESS | Tools, chop/cut/dig/fill/campfire/fishing/burial/2 headless hyenas |
| `src/systems/gameplay/weaponCatalog.ts` | 87 | PARTIAL | 24 fictional weapon definitions + `computeFalloffDamage` (falloff unused in `app.ts`) |

### Match & Player & Settings
| Path | Lines | Status | Responsibility |
|---|---:|---|---|
| `src/systems/match/matchClock.ts` | 350 | WIRED | 72/28 day/night cycle, monsoon sequence, differential wetness, sun vector |
| `src/systems/match/teamVictory.ts` | 138 | WIRED | Last Team Standing rules, minute-10 floor, tiebreakers |
| `src/systems/player/playerSystem.ts` | 493 | WIRED | Physics, walk/run/jump/swim, circle+AABB collision, 5-pt grounding, `SaveSection` |
| `src/systems/settings/gameSettings.ts` | 289 | WIRED | Settings defaults, sanitization, overlap nudging, audio categories |
| `src/systems/settings/settingsStorage.ts` | 45 | WIRED | `localStorage` persistence with corrupted-JSON recovery |
| `src/systems/standins.ts` | 65 | LEGACY | `flatWorld`, `noonClock`, `PlayerRoster` (used in `tests/core.test.ts`) |

### Team War (`src/systems/teamwar/` — Headless Simulation)
| Path | Lines | Status | Responsibility |
|---|---:|---|---|
| `src/systems/teamwar/teamSurvivalSystem.ts` | 261 | HEADLESS | 5-team survival orchestrator (`isRemoteServer = false`, implements `SaveSection`) |
| `src/systems/teamwar/botRoleBehaviors.ts` | 167 | HEADLESS | Bot role state behaviors |
| `src/systems/teamwar/botTeamAI.ts` | 259 | HEADLESS | Team AI scheduler (5 Hz) |
| `src/systems/teamwar/campManager.ts` | 206 | HEADLESS | Team camp spawn/state |
| `src/systems/teamwar/campRaidSystem.ts` | 286 | HEADLESS | Camp raid lifecycle & loot stealing |
| `src/systems/teamwar/raidDecisionSystem.ts` | 153 | HEADLESS | AI raid scoring/decisions |
| `src/systems/teamwar/sharedResourceSystem.ts` | 200 | HEADLESS | Shared team resource permissions & upkeep |
| `src/systems/teamwar/teamCombatRules.ts` | 128 | HEADLESS | Team friendly-fire & camp defense damage rules |
| `src/systems/teamwar/teamManager.ts` | 219 | HEADLESS | Roster & team membership |
| `src/systems/teamwar/types.ts` | 235 | TYPES/DATA | TeamWar types + `MultiplayerAuthority` interface |

### World (`src/systems/world/`)
| Path | Lines | Status | Responsibility |
|---|---:|---|---|
| `src/systems/world/bangladeshGroundVegetation.ts` | 120 | WIRED | 54-entry ground flora catalog + 10 tree archetype specs |
| `src/systems/world/islandWorld.ts` | 1,611 | WIRED | Deterministic FBM terrain, water/river/east channel, waterfall outflow, cover, concealment, flora placement, chunks |
| `src/systems/world/mapCoordinates.ts` | 328 | WIRED | Single source of truth for confirmed coords + provisional `RS-A*`, `LI-A*`, `BR-A*` |
| `src/systems/world/worldStructures.ts` | 1,300 | WIRED | Roads, signs, buildings, Army Camp, 3 guards, airport, railway*, 6 static vehicles, bridges, crash site |

## 6. UI Layer (`src/ui/`)
| Path | Lines | Status | Responsibility |
|---|---:|---|---|
| `src/ui/App.tsx` | 308 | WIRED | Root UI, HUD, keyboard bindings, canvas drag-orbit, quality toggles, overlays |
| `src/ui/autoRunController.ts` | 80 | WIRED | Auto-run state & lateral steering |
| `src/ui/ErrorBoundary.tsx` | 13 | WIRED | React error boundary |
| `src/ui/input.ts` | 34 | WIRED | Joystick deadzone & camera-relative rotation |
| `src/ui/MapOverlay.tsx` | 781 | WIRED | Real-time shaded-relief minimap & interactive zoom/pan full map |
| `src/ui/MobileControls.tsx` | 237 | PARTIAL | Joystick, `RUN`, `JUMP`, `USE`, `FIRE`, drag layout editor (missing combat buttons) |
| `src/ui/SettingsPanel.tsx` | 466 | WIRED | Camera, Character, Audio, and Layout Editor tabs |
| `src/ui/styles.css` | — | WIRED | Styling |

## 7. Tests (`tests/` — 11 Files, 68 Subtests)
`tests/audio.test.ts` (106), `tests/combat-architecture.test.ts` (326), `tests/core.test.ts` (175), `tests/expansion.test.ts` (447), `tests/mountain_realism.test.ts` (148), `tests/phase456.test.ts` (130), `tests/phase7_12.test.ts` (155), `tests/player.test.ts` (160), `tests/settings.test.ts` (99), `tests/teamwar.test.ts` (186), `tests/world.test.ts` (304).

## 8. Referenced Elsewhere But MISSING in This Snapshot
- `src/systems/combat/combatResolver.ts`
- `src/systems/gameplay/vehicleInteraction.ts`
- `src/engine/render/aircraftModels.ts`
- `tests/hit-reaction.test.ts`, `tests/impact-vfx.test.ts`, `tests/blood-vfx.test.ts`, `tests/weapon-arsenal.test.ts`, `tests/vehicle-interaction.test.ts`
- `docs/PROJECT_ARCHITECTURE.md`, `docs/FILE_MAP.md`
- `public/audio/*/*.wav` (all 37 audio WAV files absent — only `public/audio/README.md` exists)
- `.git/` directory

## 9. Root Rules, Scripts, Configs & Docs
- `AGENTS.md` (66 lines — **preserved untouched**), `package.json`, `tsconfig.json`, `tsconfig.core.json`, `vite.config.ts`, `capacitor.config.ts`, `MANIFEST.txt`, `scripts/make-master-zip.mjs`, `scripts/verify-manifest.mjs`.
- Pre-existing docs: `docs/ARCHITECTURE.md`, `docs/AUDIO_ASSET_MANIFEST.md`, `docs/CHANGELOG.md`, `docs/COMBAT_MASTER_STATUS_AND_RESUME_PLAN.md`, `docs/CONTRACTS.md`, `docs/DECISIONS.md`, `docs/DEVELOPMENT_STATUS.md`, `docs/INTEGRATION.md`, `docs/KNOWN_ISSUES.md`, `docs/PROJECT_BRIEF.md`, `docs/SESSION_HANDOFF.md`, `docs/TEST_RESULTS.md`, `docs/packages/01-foundation.md`, `docs/packages/02-player-controls.md`, `docs/packages/04-team-war.md`.
- Part 1 audit docs added: `docs/COMPLETE_GAME_WIDE_DEEP_AUDIT.md`, `docs/MASTER_BRANCH_AND_COMMIT_MAP.md`, `docs/MASTER_PENDING_TASKS.md`, `docs/MASTER_FILE_LOCATION_INDEX.md`.
