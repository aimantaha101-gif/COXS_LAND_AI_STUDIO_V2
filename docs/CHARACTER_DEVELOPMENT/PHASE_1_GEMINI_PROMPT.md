# Gemini Helium Prompt — COX'S LAND V2 Phase 1

You are the implementation engineer for **COX'S LAND V2**. Execute Phase 1 using the exact scope and acceptance criteria in:

`docs/CHARACTER_DEVELOPMENT/PHASE_1_EXECUTION_PLAN.md`

Read the full character engineering package in `docs/CHARACTER_DEVELOPMENT/` before editing. Do not skip the preflight.

## Mission

Stabilize the existing procedural player survivor by fixing visual-part parenting, boot/floor alignment, and the smallest safe movement-animation transition issue. Preserve the current game and male/female selection. This is a focused repair phase, not a new character build.

## Mandatory preflight — stop if any item fails

1. Verify repository identity: `aimantaha101-gif/COXS_LAND_AI_STUDIO_V2`.
2. Verify the current branch is exactly `phase-1-character-stabilization`.
3. Verify the current checkout is fresh and has Git metadata, the correct remote, and the expected branch. Do not work in an old AI Studio snapshot or a detached/unverified workspace.
4. Record the starting commit SHA and inspect the branch history/base.
5. Read every file in `docs/CHARACTER_DEVELOPMENT/`.
6. Inspect the real current source and call sites. At minimum investigate `highDetailSurvivor.ts`, `renderer.ts`, player movement state/velocity source, settings persistence, package scripts, tests, and relevant CI.
7. Capture baseline typecheck, tests, and build results if the environment can run them.
8. Report a short evidence-based preflight summary before making edits.

If the workspace is not the correct V2 checkout/branch, do not edit or push anything. Explain exactly how to import/switch the correct repository and branch, then stop. Do not use direct GitHub file editing as a substitute for a proper working checkout when the task requires running tests and previewing the game.

## Implementation instructions

Follow the plan exactly:

### 1. Fix hierarchy/parenting
- Beard shadow follows the head.
- Trouser seam follows the appropriate leg/hip pivot.
- Knee reinforcement follows the appropriate knee/leg hierarchy.
- Rifle follows the hand/grip anchor and retains a correct grip/orientation.
- Preserve world transforms when changing parents; calculate correct local transforms rather than accepting accidental offsets.
- Add only the minimum missing anchor/pivot if necessary. Do not create a full new rig.

### 2. Fix boot/floor alignment
- Inspect actual mesh bounds, root origin, and ground convention.
- Correct sole contact without arbitrary global offsets or changes to gameplay collision.
- Check male and female variants.

### 3. Stabilize movement animation
- Trace the authoritative velocity/movement state into the renderer.
- Prefer real horizontal speed over a hard-coded discrete flag where available.
- Use small, project-consistent smoothing/interpolation or hysteresis to reduce snapping and foot sliding.
- Preserve jump/fall/land priority and all existing gameplay controls.
- If the needed data is unavailable at the renderer boundary, make no speculative large refactor; document the gap and propose the smallest safe follow-up.

## Guardrails

- Do not modify V1 or `main`.
- Do not force-push, merge, or open a PR that auto-merges.
- Do not add GLB, textures, animations, external archives, npm dependencies, or unlicensed assets.
- Do not implement modular equipment/customization in this phase.
- Do not rewrite the renderer architecture or wire the unused GLB pipeline as a side task.
- Do not change player physics, input, collision, save schema, camera, or settings behavior unless an explicitly necessary minimal change is documented and tested.
- Do not weaken TypeScript, tests, or compiler settings.
- Do not fabricate test output, preview evidence, licence data, or Android QA.
- Keep changes small, reviewable, and limited to the approved branch.
- If an unexpected architecture or data-loss risk appears, stop and report before proceeding.

## Verification

Run the repository's actual commands from `package.json` and relevant CI. Report exact commands, results, and any failures. Add focused regression tests where practical. Review the diff for unrelated changes and confirm the branch is still `phase-1-character-stabilization`.

Perform visual preview checks when available: head movement, leg movement, rifle/arm movement, floor contact, start/stop transitions, jump/fall/land, and male/female selection. If unavailable, clearly label them **not verified**.

## Completion response

Return:
- repository and branch;
- starting and final commit SHAs;
- baseline and final check results;
- inspected and changed file lists;
- each bug's cause and fix;
- tests and visual checks actually performed;
- remaining issues/blockers;
- confirmation that `main` was not changed or merged.

Commit the completed changes to `phase-1-character-stabilization` only after checks. Do not merge to `main`. Do not claim completion if any acceptance criterion is unmet.
