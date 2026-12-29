# COX'S LAND — Master AI Handoff Instructions

Use these instructions verbatim when resuming **COX'S LAND** (`aimantaha101-gif/COXS_LAND_AI_STUDIO`) in a new AI session or different account so zero context, architecture, or completed work is lost.

---

## 1. Mandatory Reading Order (Before Editing Any Code)
1. **`AGENTS.md`** (or `COXS_LAND_MASTER_BACKUP/MASTER_GLOBAL_ULTRA_DETAIL_STANDARD.md`) — Permanent Global Ultra-Detail Standard & Section 3 Future Lightning Strike spec.
2. **`COXS_LAND_MASTER_BACKUP/MASTER_PROJECT_CONTEXT.md`** — World vision, non-negotiables, and environment reality.
3. **`COXS_LAND_MASTER_BACKUP/MASTER_DEVELOPMENT_STATUS.md`** — Exact honest status (complete vs partial vs headless vs missing).
4. **`COXS_LAND_MASTER_BACKUP/MASTER_BRANCH_AND_COMMIT_MAP.md`** — Unverified remote branches, conflict hotspots, and safe merge order.
5. **`COXS_LAND_MASTER_BACKUP/MASTER_PENDING_TASKS.md`** — Prioritized P0–P3 backlog.
6. **`COXS_LAND_MASTER_BACKUP/MASTER_FILE_LOCATION_INDEX.md`** — Exact paths and wiring status.
7. **`COXS_LAND_MASTER_BACKUP/MASTER_TECHNICAL_ARCHITECTURE.md`** — Layer boundaries, combat pipeline, save schema, and bundle layout.

---

## 2. Hard Rules Every Future AI Session MUST Obey
1. **Do NOT recreate or duplicate existing systems.** Inspect existing code first (`combatContracts.ts`, `combatEventFactory.ts`, `combatEventDispatcher.ts`, `combatResolver.ts`, `combatVfx.ts`, `humanoidMesh.ts`, `gameplayManager.ts`, `armyCampRaid.ts`, `mapCoordinates.ts`, `islandWorld.ts`, `worldStructures.ts`).
2. **Preserve Pure-TS Layer Purity:** Never import React, DOM, or Three.js inside `src/core/` or `src/systems/`. Keep Three.js strictly inside `src/engine/render/`. Verify with `npm run typecheck:core`.
3. **Never Relocate Key Landmarks:** Sitakunda Mountain, Khagrachhari Mountain, Sitakunda Army Camp plateau (`14.0m`), and Sitakunda waterfall must never be moved without explicit owner approval. Keep provisional `RS-A*`/`LI-A*`/`BR-A*` flagged `approved: false`.
4. **Do NOT Implement Lightning Strike Danger Zones** (`AGENTS.md` Section 3) unless the owner explicitly requests it.
5. **Do NOT Touch `main`, Force-Push, or Delete Backup Branches.** Work inside `integration/complete-project-integration-2026-12-29` (or a new feature branch off it).
6. **Never Claim Unexecuted Work:** Only claim Git commits/pushes, remote branch checks, live browser visual QA, physical Android FPS/RAM testing, drivable vehicles, or multiplayer if actually run and verified in that environment.

---

## 3. Recommended First Actions for the Next Session
1. **Check Git Access First:** Run `ls -la .git` and check remote branches (`git fetch --all --prune`, `git branch -a`). Reconcile:
   - `feature/detailed-humanoid-hands-feet`
   - `feature/body-hit-reaction`
   - `feature/combat-integration-2026-12-29`
   - Any vehicle / Bangladesh bus / aircraft flyover branches
   Perform 3-way diffs carefully on `src/app.ts`, `src/engine/render/humanoidMesh.ts`, `src/engine/render/renderer.ts`, `src/systems/combat/*`, and `src/systems/gameplay/gameplayManager.ts`.
2. **Confirm Baseline Green:** Run `npm run typecheck && npm run typecheck:core && npm test && npm run build` (expect **75/75** tests passing before making new edits).
3. **Pick Highest-Value Pending Work (from `MASTER_PENDING_TASKS.md`):**
   - `P1-02`: 3D raycast & body-part hitboxes (headshots/limbs) + ADS/scope.
   - `P1-04`: Detailed humanoid hands/feet, stance poses & weapon-class meshes (keep `setHitReaction`/`setDeathPose`).
   - `P1-06`: Weapon loot pickups unlocking the other 22 weapons in `weaponCatalog.ts`.
   - `P1-07`/`P1-08`: Crouch/prone/vault + draggable mobile combat buttons.
   - `P1-09` & `P2-04`/`P2-05`: Render `TeamSurvivalSystem` bots/camps and `SurvivalToolsSystem` hyenas/chopping/digging/campfires.
   - `P2-01`: Real WAV audio files (`0/37` present).
   - `P2-02`/`P2-03`: Drivable vehicles + Bangladesh bus livery + animated aircraft flyover.
   - `P3-01`/`P3-02`: Split `islandScene.ts` monolith (3,385 lines) & add `"lint"` script to `package.json`.
   - `P3-06`: Real browser visual verification + physical 3–5 GB RAM Android device QA.
4. **Always Finish With:** Full `typecheck`, `typecheck:core`, `npm test`, `npm run build`, and updated handoff docs.
