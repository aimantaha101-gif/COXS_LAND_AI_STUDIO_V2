# Package 04: Team-Based Survival, Bot AI & Camp Raid System

## Modules (`src/systems/teamwar/`)

| File | Responsibility |
| --- | --- |
| `types.ts` | Team/camp/participant/raid/alert types, generic `GenericActionState` & `ActionAnimationSink` (no character art), and `MultiplayerAuthority` validation interface |
| `teamManager.ts` | Max 10 participants, max 5 teams, max 2 per team; bot fill for empty human slots; independent `teamId` and `campId`; ally/hostile queries |
| `sharedResourceSystem.ts` | Finite team stock (`food`, `water`, `wood`, `stone`, `medicine`, `weapons`, `ammo`), deposit/withdraw/steal validation, carry capacity, scarcity scoring, upkeep drain |
| `campManager.ts` | Per-team camp creation on dry island terrain, durability, walls/gates/watchtowers/campfire/cooking/bed structures, repair, upgrades, raid cooldown & protection timers |
| `teamCombatRules.ts` | Authoritative damage validation, friendly fire **disabled by default**, camp defense mitigation, loot drop on takedown |
| `raidDecisionSystem.ts` | Fair raid scoring (scarcity, readiness, defense evaluation, distance, risk, attacker/defender cooldowns, weakened-team protection) |
| `campRaidSystem.ts` | Full raid lifecycle (`scouting → preparing → approaching → engaging → looting → returning/retreating → completed/aborted`), stolen-loot carrying & recovery |
| `botRoleBehaviors.ts` | Modular intents for `gatherer`, `defender`, `scout`, `raider`, `hunter`, `medic` |
| `botTeamAI.ts` | Internal team alert bus, dynamic role switching, throttled movement/gathering/healing/combat |
| `teamSurvivalSystem.ts` | Single `GameSystem` + `SaveSection` + local `MultiplayerAuthority` orchestrator (5 Hz AI/upkeep tick) |

## Works Locally vs. Requires Multiplayer Server

- **Works locally now**: Full 5-team / 10-participant simulation with bot fill, camp placement, finite shared resources, friendly-fire-off combat rules, balanced bot raids, loot recovery, dynamic bot role switching, internal team alerts, and JSON save/load.
- **Requires a real multiplayer server later**: Network transport/lobby matchmaking, real remote human sessions (swapping `control: 'bot' ↔ 'human'` via `networkSlotId`), server-authoritative execution of `MultiplayerAuthority` (`validateJoin`, `validateDamage`, `validateTransfer`, `validateRaidStart`), latency compensation, and anti-cheat persistence.

## Deferred Scope
- No final character models, faces, clothing, or rigs (only `GenericActionState` & `ActionAnimationSink` hooks).
- No world-space camp structure/bot 3D visuals yet; those attach cleanly once camp/character art is approved.
