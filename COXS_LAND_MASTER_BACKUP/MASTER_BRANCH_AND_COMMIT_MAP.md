# COX'S LAND — Master Branch & Commit Map

- **Target Repository:** `aimantaha101-gif/COXS_LAND_AI_STUDIO`
- **Snapshot Date:** 2026-12-29 (End of Part 3/3)
- **Recommended Export / Integration Branch:** `integration/complete-project-integration-2026-12-29`
- **Container Git/GitHub Inspection Status:** **UNAVAILABLE** (`ls -la .git` missing, `which gh` missing, zero GitHub credentials/tokens).

---

## 1. Strict Honesty Statement
No commit hashes, branch graphs, pull requests, remote backup branches, or GitHub Actions results are fabricated below. Every branch or commit mentioned in Section 2 comes **solely from user prompts or workspace documentation** and **must be verified directly on GitHub** before merging.

---

## 2. Referenced Remote Branches & Commits (UNVERIFIED REMOTELY)

| Branch / Ref | Mentioned Commit(s) | Origin of Reference | Status in This Container |
|---|---|---|---|
| `main` | Unknown | Repository default branch | **UNTOUCHED / UNVERIFIED** — NEVER merge directly here without full review |
| `feature/detailed-humanoid-hands-feet` | `4857863d2659153875320bce949c53f1f0a3c732`, `51d9f775b9a52afe3e4c1b154d05f251b89cf33f` | Prior user prompts | **UNVERIFIED** — hands/fingers/feet absent in this snapshot |
| `feature/body-hit-reaction` | Unknown | `docs/SESSION_HANDOFF.md` / prior prompt | **UNVERIFIED** — note: Part 3 added backward-compatible `setHitReaction` & `setDeathPose` in `humanoidMesh.ts`; diff carefully before merging! |
| `feature/combat-architecture-foundation` | Unknown | `docs/SESSION_HANDOFF.md` / prior prompt | **UNVERIFIED** — note: Part 2 added `src/systems/combat/combatResolver.ts`; diff carefully to avoid duplicating! |
| `feature/combat-integration-2026-12-29` | `ff6182acca4a5a71a4e3157b4a668eddcbb7d9a0` | Combat System Item 01 prompt | **UNVERIFIED** — Item 01 (`combatContracts.ts`, `combatEventFactory.ts`, `combatEventDispatcher.ts`) exists in this snapshot |
| Vehicle / Bangladesh Bus / Aircraft Flyover branch(es) | Unknown | Prior detailing prompt | **UNVERIFIED** — `vehicleInteraction.ts` & `aircraftModels.ts` absent in this snapshot |
| Backup Branches / Pull Requests | Unknown | Part 1 audit request | **UNVERIFIED** — no GitHub API access in container |

---

## 3. Baseline `MANIFEST.txt` Drift
Running `npm run verify` (`node scripts/verify-manifest.mjs`) compares against the original baseline `MANIFEST.txt` and reports **17 changed baseline files** (from Part 1 audit; additional Part 2–3 edits touched `src/app.ts`, `src/core/config.ts`, `src/engine/render/humanoidMesh.ts`, `src/engine/render/renderer.ts`, `src/ui/App.tsx`, `src/ui/styles.css`, `vite.config.ts`, and `src/systems/gameplay/gameplayManager.ts`, `armyCampRaid.ts`).
Original 17 drifted files recorded by `verify-manifest.mjs`:
- `PROJECT_STATUS.md`, `docs/CHANGELOG.md`, `docs/DECISIONS.md`, `docs/KNOWN_ISSUES.md`, `docs/TEST_RESULTS.md`, `package.json`, `src/app.ts`, `src/core/config.ts`, `src/data/assets.ts`, `src/engine/audio.ts`, `src/engine/idbStore.ts`, `src/engine/render/renderer.ts`, `src/systems/standins.ts`, `src/ui/App.tsx`, `src/ui/styles.css`, `tests/core.test.ts`, `vite.config.ts`.

Do **not** blindly regenerate `MANIFEST.txt` until reconciled with the GitHub remote repository.

---

## 4. High-Conflict Files Requiring 3-Way Diff Before Any Merge

| File Path | Conflict Risk | Notes |
|---|---|---|
| `src/app.ts` | **CRITICAL** | Central orchestrator: Combat Item 01, `combatResolver`, unified guards, `SaveSection`, player HP/armor/defeat/respawn, `combatVfx` hooks, `0.05s` clamp. |
| `src/engine/render/islandScene.ts` | **CRITICAL** | 3,385-line monolith covering terrain, sky, rain, ripples, ocean, roads, buildings, airport, waterfall, flora, static vehicles, guard rigs. |
| `src/engine/render/humanoidMesh.ts` | **HIGH** | Compare Part 3 `setHitReaction`/`setDeathPose` against remote `feature/detailed-humanoid-hands-feet` and `feature/body-hit-reaction`. |
| `src/engine/render/renderer.ts` | **HIGH** | Wires `combatVfx.ts`, `playerHitIntensity`, `playerDead`, ACES exposure, sun/shadow frustum. |
| `src/systems/gameplay/gameplayManager.ts` | **HIGH** | Contains `SaveSection` (`gameplay.core`), `health`/`armor`/`alive`, damage/heal/respawn, starvation/dehydration drain, canonical guard injection. |
| `src/systems/combat/*` & `src/core/combatContracts.ts` | **HIGH** | Reconcile `combatResolver.ts` & `v1` schemas instead of creating parallel duplicates. |
| `src/systems/world/worldStructures.ts` & `islandWorld.ts` | **HIGH** | Canonical `armyGuards`, roads, airport, waterfall outflow, vegetation, cover/concealment queries. |
| `src/ui/App.tsx` & `src/ui/styles.css` | **MEDIUM** | HP/armor chips, crosshair/hitmarker, `Reload`/`Swap`/`Perf` toggle, Defeat/Respawn overlay. |
| `vite.config.ts` | **MEDIUM** | Contains `manualChunks: { three: ['three'] }`. |
| `AGENTS.md` | **PROTECT** | Permanent Global Ultra-Detail Standard + future Lightning Strike spec. Never weaken or overwrite. |

---

## 5. Safe Reconciliation Procedure (In a Real Git Environment)
1. Push/export this snapshot into **`integration/complete-project-integration-2026-12-29`** via the AI Studio inline GitHub button (or unpack `COXS_LAND_COMPLETE_MASTER_BACKUP.zip` onto that branch).
2. Run:
   ```bash
   git fetch --all --prune
   git branch -a --sort=-committerdate
   git log --graph --oneline --decorate -n 40 --all
   ```
3. Diff and merge **one branch at a time** (never merge all at once, never force-push, never touch `main`):
   1. Confirm `AGENTS.md` and `75/75` tests stay green on baseline.
   2. Reconcile `feature/detailed-humanoid-hands-feet` → keep Part 3 `setHitReaction`/`setDeathPose` API.
   3. Reconcile `feature/body-hit-reaction` → keep whichever implementation is richer while preserving tests.
   4. Reconcile any remote Vehicle / Bangladesh Bus / Aircraft Flyover branch (`vehicleInteraction.ts`, `aircraftModels.ts`).
   5. Reconcile `feature/combat-integration-2026-12-29` → merge cleanly with `combatContracts.ts`, `combatEventFactory.ts`, `combatEventDispatcher.ts`, and `combatResolver.ts` without duplicating files.
4. Re-run `npm run typecheck && npm run typecheck:core && npm test && npm run build` after every merge step.
