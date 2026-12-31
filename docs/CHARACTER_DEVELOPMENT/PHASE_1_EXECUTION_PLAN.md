# COX'S LAND V2 — Phase 1 Character Stabilization Execution Plan

**Status:** Approved working scope; implementation has not yet started.
**Base documentation:** `docs/CHARACTER_DEVELOPMENT/`
**Working branch:** `phase-1-character-stabilization`
**Target:** Stabilize the existing procedural player survivor without introducing a new character asset or redesigning the character architecture.

## 1. Phase 1 outcome

At the end of this phase, the existing player character should have correctly attached visual parts, stable ground placement, and less abrupt movement animation transitions. Existing gameplay, player transforms, camera framing, male/female selection, settings persistence, and save compatibility must remain intact.

This phase is a focused repair pass. It is not the production rig/GLB integration phase, full animation-system rewrite, modular equipment implementation, or performance overhaul.

## 2. Preflight: repository and source extraction

Before editing:

1. Verify repository is exactly `aimantaha101-gif/COXS_LAND_AI_STUDIO_V2`.
2. Verify the checked-out branch is exactly `phase-1-character-stabilization`; record current HEAD SHA and confirm its parent is the approved documentation branch.
3. Confirm the workspace contains a real, current V2 checkout, not a stale snapshot. Confirm Git metadata and remote/branch identity.
4. Read all files in `docs/CHARACTER_DEVELOPMENT/`, especially architecture, visual asset, rigging/animation, performance, and the master instructions.
5. Inspect package scripts, CI workflow, relevant source, tests, and asset/licence inventory.
6. Record a baseline: current typecheck, test, and production-build results before edits where feasible.
7. Inspect the complete relevant code and call sites before changing anything. Do not rely on the earlier audit alone.

### Relevant source candidates (verify paths and current contents)

- `src/engine/render/highDetailSurvivor.ts`
- `src/engine/render/renderer.ts`
- `src/engine/render/survivorCharacterSystem.ts` (inspect for impact; do not wire/re-architect it in this phase unless a minimal change is demonstrably necessary)
- `src/engine/render/humanoidMesh.ts` (inspect only if the player fix shares a helper or affects NPCs)
- `src/systems/player/playerSystem.ts` and `src/core/contracts.ts` (read movement data source; avoid gameplay-physics changes)
- existing character/settings tests and `package.json`

### Extraction rules

“Extraction” in this phase means collecting and mapping source code, dependencies, tests, asset paths, and asset metadata needed to make a safe change.

- Do not unzip or download unrelated asset archives.
- Do not add a GLB, texture pack, animation pack, npm dependency, or binary file.
- If an existing local asset is relevant, inspect its actual file and provenance; do not assume a licence.
- Record exact paths and relevant call relationships in the audit notes.

## 3. Implementation scope

### Task A — Correct visual-part parenting

Verify the current hierarchy and local transforms, then fix:

1. **Beard_Shadow:** parent it to the head/head-pivot hierarchy so it follows head movement.
2. **Trouser_Seam:** parent it to the correct hip/leg pivot or equivalent moving hierarchy.
3. **Knee_Reinforcement:** parent it to the appropriate lower/upper leg hierarchy based on its geometry and intended deformation.
4. **Survivor_Rifle:** attach it to the correct hand/weapon grip anchor or existing hand hierarchy, not a static world/group transform. Preserve the current intended rifle orientation and grip. If the current procedural rig has no suitable hand anchor, add the smallest safe anchor/pivot needed; do not invent a full skeleton.
5. Check all affected parts for local-transform preservation, unexpected offsets, clipping, and resource ownership.

Do not simply move an object to a new parent without converting/preserving its world transform. Use the project's Three.js conventions and inspect the actual hierarchy first.

### Task B — Ground and boot alignment

- Inspect the character's actual dimensions, boot geometry, root origin, ground plane, and renderer placement.
- Correct the boot sole/floor relationship so the character does not visibly float or penetrate the ground in the normal standing pose.
- Do not “fix” this with an arbitrary global character offset that breaks collision, camera framing, or male/female scale.
- Verify both male and female variants if they share the same path or geometry assumptions.

### Task C — Movement-animation stability

Inspect how renderer animation currently derives speed and state.

- Where practical, use the existing authoritative horizontal velocity/movement state rather than a hard-coded binary/discrete speed flag.
- Add only a small, bounded smoothing/blending improvement if it fits the existing animation implementation.
- Avoid abrupt snapping between idle/walk/run when speed changes near thresholds; use project-consistent interpolation and/or hysteresis only where needed.
- Preserve jump/fall/land priority and existing controls.
- Do not add new animation clips or claim mocap-quality animation.
- Do not change gameplay physics, movement speed, input handling, or root-motion ownership.
- If actual velocity is not available at the renderer boundary, document the exact data-flow gap and make the smallest safe adapter change only if it is low-risk and covered by tests.

## 4. Explicitly out of scope

- New realistic GLB character or external asset downloads.
- Full humanoid skeleton, skin weights, IK, retargeting, or new authored animation clips.
- Full rewrite or unification of all character/NPC renderers.
- Wiring the currently unused character asset pipeline as the primary renderer.
- Modular cap/backpack/vest/shirt/pants/shoes system.
- New customization UI or save-schema redesign.
- Broad visual redesign or unrelated gameplay changes.
- Performance claims without device measurements.
- Merging into `main`.

## 5. Engineering safeguards

- Make a new commit-sized change per logical task where practical.
- Keep TypeScript types and project conventions.
- Preserve public APIs unless a change is necessary and documented.
- Preserve player world position, rotation, scale, camera relationship, collision, and selected sex when visual objects are rebuilt/swapped.
- Avoid per-frame allocations and resource leaks.
- Do not create duplicate character renderers or duplicate animation state.
- Do not modify unrelated files.
- Do not suppress TypeScript errors or weaken tests to get a green build.
- If a task cannot be implemented safely from the current architecture, stop that task and report the blocker rather than guessing.

## 6. Validation

Run the actual scripts declared in the current `package.json` and report exact commands and exit status. Expected checks, if present:

- typecheck;
- unit/integration tests;
- production build;
- relevant CI checks.

Add focused regression tests if the repository has an appropriate test setup. At minimum, test any extracted pure transform/animation mapping helper and preserve existing settings tests. Do not claim a visual hierarchy fix is proven by unit tests alone.

Manual visual checks should cover:
- male and female standing pose;
- head rotation (beard follows);
- walking/running leg motion (seams and knee pieces follow);
- weapon/arm motion (rifle stays aligned to the hand);
- standing floor contact (boots neither float nor sink);
- start/stop movement transitions;
- jump/fall/land transitions if available;
- character selection/rebuild preserves player transform and settings.

If a browser/game preview or Android device is unavailable, state that explicitly. Do not claim manual QA was completed.

## 7. Definition of done

Phase 1 is complete only when:

- all five identified visual defects are fixed or individually documented with evidence-based blockers;
- the ground alignment is verified in the available preview;
- movement transition changes are implemented and regression-tested, or the data-flow blocker is documented;
- existing male/female selection, settings persistence, player transforms, camera, and gameplay movement remain intact;
- typecheck, tests, and build results are reported truthfully;
- exact changed files, commit SHA, and branch are reported;
- no changes are merged to `main`.

## 8. Final report format

1. Repository, branch, starting SHA, final SHA.
2. Baseline commands/results.
3. Files inspected.
4. Files changed and why.
5. Each defect: root cause, fix, evidence.
6. Animation/data-flow changes.
7. Tests/build commands with exact results.
8. Manual QA performed and not performed.
9. Remaining risks/blockers.
10. Confirmation that `main` was not modified or merged.
