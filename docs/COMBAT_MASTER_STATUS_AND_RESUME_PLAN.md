# COX'S LAND — Combat Master Status & Resume Plan

## Current Workspace Reality Check (Honest Audit)
- **Git repository status:** No `.git` directory is present in this workspace container (`fatal: not a git repository`). Branches `feature/body-hit-reaction`, `feature/combat-architecture-foundation`, `feature/combat-integration-2026-12-29` and commit `ff6182acca4a5a71a4e3157b4a668eddcbb7d9a0` were **not** available locally to fetch, diff, commit, or push.
- **Pre-existing files check:** Before this session, `src/core/combatContracts.ts`, `src/systems/combat/`, `tests/combat-architecture.test.ts`, `tests/hit-reaction.test.ts`, `tests/impact-vfx.test.ts`, `tests/blood-vfx.test.ts`, `tests/weapon-arsenal.test.ts`, and `docs/COMBAT_MASTER_STATUS_AND_RESUME_PLAN.md` did not exist in this workspace snapshot.
- **Vehicle/Bus/Aircraft prompt check:** `src/systems/gameplay/vehicleInteraction.ts` and `src/engine/render/aircraftModels.ts` also did not exist in this snapshot.

## Combat System Item 01 — Event Schema & Runtime Integration
**Status: Implemented & verified locally in this workspace snapshot (NOT yet pushed to GitHub).**

### Files Created
- `src/core/combatContracts.ts` — Versioned `v1` contracts for `hit`, `death`, `explosion`, `impact`, enums (`bodyPart`, `hitSide`, `rangeBand`, `authority`, `targetMotionState`, `impactMaterial`, `damageKind`), validation errors, and dispatch status types.
- `src/systems/combat/combatEventFactory.ts` — Pure-TS vector normalization, hit-side & range-band classifiers, strict schema validator (`validateCombatEvent`), and typed creators (`createCombatHitEvent`, `createCombatDeathEvent`, `createCombatExplosionEvent`, `createCombatImpactEvent`).
- `src/systems/combat/combatEventDispatcher.ts` — Pure-TS validated runtime dispatcher with duplicate `eventId` rejection, single death transition per `(matchId, targetId)`, out-of-order detection, `visualOnly` isolation from authoritative consumers, per-consumer error isolation, and TTL/bounded-size memory cleanup.
- `tests/combat-architecture.test.ts` — Regression tests covering all 4 event types, validation edge cases, lethal consistency, visual-only safety, deduplication, error isolation, ordering, and TTL cleanup.

### Files Modified
- `src/app.ts` — Connected live `CombatEventDispatcher` to player gunfire (authoritative local `hit` + single `death` + visual-only missed `impact`), guard fire (`impact`), periodic cleanup, and `stop()` disposal. Preserved existing gameplay behavior and `authority: 'local_client'` honesty.

## Pending Items (Items 02–11 & External Dependencies)
- Anatomical hitscan resolver (`src/systems/combat/combatResolver.ts`) — not yet present in this snapshot.
- Hit reactions & death poses in `src/engine/render/humanoidMesh.ts` (`setHitReaction`, `setDeathPose`).
- Impact/blood/explosion VFX pools in `src/engine/render/`.
- Full weapon ballistic audio/event mapping beyond existing `audioRegistry.ts`.
- Authoritative multiplayer server transport (current events use `local_client` / `bot_ai` / `visual_only` honestly).
- Push to GitHub branch `feature/combat-integration-2026-12-29` and verify GitHub Actions outside this container.

## Mandatory Standard
Preserve `AGENTS.md` Global Ultra-Detail Standard across every system of COX'S LAND.
