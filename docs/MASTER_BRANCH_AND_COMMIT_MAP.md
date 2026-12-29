# COX'S LAND — Master Branch & Commit Map (Part 1/3)

- **Repository Target:** `aimantaha101-gif/COXS_LAND_AI_STUDIO`
- **Audit Date:** 2026-12-29
- **Direct Git/GitHub Inspection Status:** **UNAVAILABLE IN THIS CONTAINER**

---

## 1. Environment Evidence (Why Remote Branches Were Not Inspected)
Direct commands executed in `/app/applet` verified:
- `ls -la .git` → `No such file or directory` (no local Git repository or commit history exists in this container).
- `which gh` → not installed.
- Environment variables contain **zero** GitHub/Git access tokens.

**Strict Honesty Rule:** No branch trees, commit hashes, diffs, pull requests, backup branches, or GitHub Actions runs are invented below. Every remote reference listed below is **explicitly marked as referenced in user instructions or workspace docs only** and **must be verified directly on GitHub before merging**.

---

## 2. Referenced Branches & Commits (UNVERIFIED REMOTELY)

| Branch / Ref | Mentioned Commit | Source of Reference | Verification Status in Container |
|---|---|---|---|
| `feature/detailed-humanoid-hands-feet` | `4857863d2659153875320bce949c53f1f0a3c732`, `51d9f775b9a52afe3e4c1b154d05f251b89cf33f` | Prior user prompts | **UNVERIFIED** — no `.git` / GitHub API |
| `feature/body-hit-reaction` | Unknown | `docs/SESSION_HANDOFF.md` / prior prompt | **UNVERIFIED** — files (`hitReaction` / `setDeathPose`) absent from disk |
| `feature/combat-architecture-foundation` | Unknown | `docs/SESSION_HANDOFF.md` / prior prompt | **UNVERIFIED** — `combatResolver.ts` absent from disk |
| `feature/combat-integration-2026-12-29` | `ff6182acca4a5a71a4e3157b4a668eddcbb7d9a0` | Prior Combat Item 01 prompt | **UNVERIFIED** — no `.git` / GitHub API |
| Pull Requests / Backup Branches | Unknown | Requested in Part 1 audit | **UNVERIFIED** — no `.git` / GitHub API |

---

## 3. Workspace Snapshot Baseline vs `MANIFEST.txt`
Running `npm run verify` (`node scripts/verify-manifest.mjs`) compares current files against the original baseline `MANIFEST.txt` and reports **17 changed baseline files**:
- `PROJECT_STATUS.md`
- `docs/CHANGELOG.md`
- `docs/DECISIONS.md`
- `docs/KNOWN_ISSUES.md`
- `docs/TEST_RESULTS.md`
- `package.json`
- `src/app.ts`
- `src/core/config.ts`
- `src/data/assets.ts`
- `src/engine/audio.ts`
- `src/engine/idbStore.ts`
- `src/engine/render/renderer.ts`
- `src/systems/standins.ts`
- `src/ui/App.tsx`
- `src/ui/styles.css`
- `tests/core.test.ts`
- `vite.config.ts`

*(Do NOT blindly overwrite `MANIFEST.txt` until the snapshot is reconciled with the GitHub remote repository.)*

---

## 4. Expected Branch Dependencies & High-Conflict Files (When Syncing to GitHub)

Before merging this AI Studio workspace with any existing GitHub branch, compare these high-traffic files carefully with 3-way diff (never force-push or blindly overwrite):

| File Path | Conflict Risk | Why It Conflicts Across Feature Branches |
|---|---|---|
| `src/app.ts` | **CRITICAL** | Central orchestrator touched by world, weather, audio, guards, combat Item 01, vehicles, and UI hooks. |
| `src/engine/render/islandScene.ts` | **CRITICAL** | 3,386-line monolith holding terrain, roads, airport, waterfall, vegetation, rain, vehicles, aircraft, and guard rigs. |
| `src/engine/render/humanoidMesh.ts` | **HIGH** | Touched by detailed hands/feet branch, hit-reaction/death-pose branch, and future weapon mesh switching. |
| `src/systems/world/worldStructures.ts` | **HIGH** | Touched by world expansion, roads, airport, vehicles, guards, and provisional candidates (`RS-A*`, `LI-A*`, `BR-A*`). |
| `src/systems/world/islandWorld.ts` | **HIGH** | Touched by terrain relief, waterfall outflow, jungle density, vegetation counts, and cover/concealment queries. |
| `src/core/combatContracts.ts` & `src/systems/combat/*` | **HIGH** | If `feature/combat-integration-2026-12-29` already contains a different `combatContracts.ts` / `combatEventFactory.ts` / `combatResolver.ts`, reconcile schemas instead of duplicating! |
| `src/ui/App.tsx` & `src/ui/MobileControls.tsx` | **MEDIUM** | Touched by HUD, map, settings, combat buttons, and vehicle enter/exit buttons. |
| `AGENTS.md` | **LOW (PROTECT)** | Must preserve the permanent Global Ultra-Detail Standard and future Lightning Strike spec intact on every merge. |

---

## 5. Safe Integration Order (For Part 2 / Remote Repo Owner)
1. **Export this workspace into a brand-new backup/audit branch** (via AI Studio GitHub sync button or manual archive) — **never** overwrite `main` or `feature/combat-integration-2026-12-29`.
2. **In a real Git environment with GitHub access**, run:
   - `git fetch --all --prune`
   - `git branch -a --sort=-committerdate`
   - `git log --graph --oneline --decorate -n 40 --all`
   - Compare every file in `src/core/combatContracts.ts`, `src/systems/combat/*`, `src/engine/render/humanoidMesh.ts`, `src/systems/gameplay/vehicleInteraction.ts`, and `src/engine/render/aircraftModels.ts` against the remote branches.
3. **Recommended merge order once remote state is verified:**
   1. World / Terrain / Vegetation / Weather baseline (verify `AGENTS.md` + 68 tests stay green).
   2. `feature/detailed-humanoid-hands-feet` (check `humanoidMesh.ts` API).
   3. Vehicle / Bus / Aircraft Flyover branch (if present remotely — absent in this container).
   4. Combat Event Schema Item 01 (reconcile `src/core/combatContracts.ts` + `combatEventFactory.ts` + `combatEventDispatcher.ts`, avoiding duplicate implementations).
   5. Combat Items 02–11 sequentially (starting from `combatResolver.ts` + hit/death poses + VFX).

---

## 6. Part 1 Save Checkpoint Status
- **Local Git Commit:** **NOT CREATED** (no `.git` directory in container).
- **Working Branch Created:** **NOT CREATED** (no `.git` directory in container).
- **GitHub Push:** **NOT EXECUTED** (no GitHub credentials/CLI in container; user must sync via the inline AI Studio GitHub action button).
- **Audit Reports Saved Locally on Disk:**
  - `docs/COMPLETE_GAME_WIDE_DEEP_AUDIT.md`
  - `docs/MASTER_BRANCH_AND_COMMIT_MAP.md`
  - `docs/MASTER_PENDING_TASKS.md`
  - `docs/MASTER_FILE_LOCATION_INDEX.md`
  - `docs/SESSION_HANDOFF.md`
  - `docs/DEVELOPMENT_STATUS.md`
