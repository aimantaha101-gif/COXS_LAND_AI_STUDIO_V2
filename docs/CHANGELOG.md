# Change log

## 0.6.0 (2026-12-28)

Environment Correction & Visual Implementation:
- Fixed `MatchClock` (`src/systems/match/matchClock.ts`) to **72% day / 28% night** (14.4 min day / 5.6 min night on a 20m match), opening at golden sunrise instead of night, with smooth sunrise/day/sunset/night lighting and deterministic `clear`/`cloudy`/`rain` weather states.
- Added multi-layer drifting tropical clouds (cumulus sunlit top + shaded underside + high cirrus) and light rain particles inside `src/engine/render/islandScene.ts`.
- Upgraded river with animated UV-flowing ripples + shoreline foam (`src/engine/render/textures.ts`), suppressed weird hills/spikes within the river corridor, smoothed bridge approach ramps, and preserved the central river & bridge layout.
- Raised third-person camera (`camPitch = 0.48`, `camDistance = 10.6`, `target.y = y + 1.65`) with ray-step wall collision clamping in `src/engine/render/renderer.ts`.
- Created `src/systems/world/worldStructures.ts` (single source of truth for visuals + AABB collisions) and added `resolveBoxCollisions()` in `src/systems/player/playerSystem.ts`: hardened Army Camp (`58m` flat plateau, `5.65m` concrete+metal fence+barbed-wire perimeter, checkpoint booths, barrier arm, warning sign, searchlights, sliding gate tied to unlock state, watchtowers, enterable buildings with solid walls & real doorways).
- Added Cox's Bazar coastal district (`Dolphin Mor`, `Kolatoli`, `Sugandha`, `Laboni`, `Jhau Bon` with balconies, rooftop tanks, bilingual Bengali/English procedural signboards, Tourist Police Box, abandoned bus/jeep/car/CNG, beach umbrellas/loungers/benches/shelters) and Saint Martin-inspired offshore islet (wooden/bamboo thatched huts, jetty, fishing boat).
- Created `src/systems/world/bangladeshGroundVegetation.ts` with all **54 ground vegetation entries** across beach/roadside/jungle biomes and **10 local tree archetypes** (rendered via 6 distinct instanced tree geometries).
- Added automated assertions in `tests/expansion.test.ts` (34/34 passing).

## 0.5.0 (2026-12-28)

Master Implementation Pass (Vertical Slice Expansion):
- Added `AutoRunController` (`src/ui/autoRunController.ts`) for Free-Fire style persistent `RUN` auto-move (steer with joystick, slow/reverse on backward pull, reset on blur/pause/game-over).
- Added `MatchClock` (`src/systems/match/matchClock.ts`) with 10–20 min duration (default 15 min) and exact 50% day / 50% night solar cycle, plus `evaluateTeamVictory` (`src/systems/match/teamVictory.ts`) enforcing minute-10 floor, duo winners, draw handling, and tiebreakers.
- Expanded `IslandWorld` (`src/systems/world/islandWorld.ts`) and `islandScene.ts` (`380m` island radius, `540m` ocean swim bound, central freshwater river with submerged stones, walkable bridge deck, offshore tropical islet, roads, fishing zones, distant volcano with night lava glow, snow-capped mountain, layered ocean glitter/waves, orbiting sun disc + halo, Army Camp landmark compound).
- Added `weaponCatalog.ts` (24 fictional weapon archetypes across 6 classes with range falloff), `survivalTools.ts` (`axe`, `sickle`, `knife`, `fireStarter`, `shovel`, bounded digging/filling, campfires, fishing, non-graphic burial, night hyena AI), `armyCampRaid.ts` (staged alerts, strictly ONE finite reinforcement wave, 5 objectives, 5 finite crates, extraction, locked arcade tank bay with limited fuel), and `gameplayManager.ts` tying vitals/match/tools/weapons/raid into `src/app.ts` and `src/ui/App.tsx`.
- Added `tests/expansion.test.ts`; updated `tests/world.test.ts` for expanded island bounds and 7×7 chunk grid.

## 0.4.0 (2026-12-28)

Package 04 Team-Based Survival, Bot AI & Camp Raid System (local simulation + authoritative interfaces):
- Added `src/systems/teamwar/` (`types`, `teamManager`, `sharedResourceSystem`, `campManager`, `teamCombatRules`, `raidDecisionSystem`, `campRaidSystem`, `botRoleBehaviors`, `botTeamAI`, `teamSurvivalSystem`).
- Enforced max 10 participants, max 5 teams, max 2 per team, bot slot filling, independent `teamId`/`campId`, and friendly fire disabled by default.
- Implemented finite shared camp resources, balanced camp raid lifecycle with protection cooldowns, 6 modular bot roles with dynamic switching and internal team alerts, and `MultiplayerAuthority` validation interfaces (no fake networking, no final character models).
- Wired `TeamSurvivalSystem` into `src/app.ts` with compact team/alive/raid HUD summary; added `tests/teamwar.test.ts` and `docs/packages/04-team-war.md`.

## 0.3.0 (2026-12-28)

Package 03 Island Environment + Package 02 blur/pause reset cleanup:
- Fixed `runToggle` and `MobileControls` joystick knob visual reset on window `blur` / app pause.
- Added `IslandWorld` (`src/systems/world/islandWorld.ts`) with deterministic terrain (`WorldQuery`), beach/grassland/hills/rocky ridge, surrounding ocean, safe beach spawn, prop/obstacle placements, and `ChunkProvider` notifications.
- Added `createIslandScene` (`src/engine/render/islandScene.ts`) with vertex-colored terrain, shallow-to-deep animated ocean, gradient sky dome, and instanced palms, broadleaf trees, rocks, bushes, and grass.
- Updated `renderer.ts` with island scene and terrain/ocean camera clearance; updated `PlayerSystem` with safe spawn and ocean-surface swimming; wired in `app.ts`.
- Added focused tests in `tests/world.test.ts`.

## 0.2.0 (2026-12-28)

Package 02 Player Movement and Mobile Controls:
- Added `PlayerSystem` (`src/systems/player/playerSystem.ts`) replacing the Package 01 `PlayerRoster` stand-in with smooth walk/run acceleration, turning, jumping, gravity, landing, basic swim state, lightweight circle collision, and world bounds.
- Added pure input helpers (`src/ui/input.ts`) for joystick deadzone/clamping and camera-relative movement rotation.
- Added responsive multi-touch `MobileControls` (`src/ui/MobileControls.tsx`) with virtual analog joystick, toggleable `RUN` button, and `JUMP` button.
- Added desktop keyboard controls (`WASD`/Arrows, `Shift` run, `Space` jump, `Q`/`E` camera) and canvas pointer-drag camera orbit.
- Updated `src/engine/render/renderer.ts` with smooth third-person follow/orbit camera, facing indicator on the stand-in capsule, and expanded stand-in reference grid.
- Added unit tests in `tests/player.test.ts` and package documentation in `docs/packages/02-player-controls.md`.

## 0.1.0 (2026-12-28)

Package 01 Foundation and the Master ZIP backup system.
