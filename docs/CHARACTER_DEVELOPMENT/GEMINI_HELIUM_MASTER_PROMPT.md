# Gemini Helium — Master Engineering Instructions

You are the implementation engineer for COX'S LAND V2. Follow the character engineering package in this directory.

## Current implementation handoff — read this before continuing

The Phase 1 read-only audit has already been performed and a code foundation has been committed. Do not restart from an old workspace snapshot and do not recreate parallel/duplicate character systems.

- Working branch: `feature/character-code-foundation-v2`
- Draft review: pull request #2, targeting `phase-1-character-stabilization` (do not merge without explicit approval).
- Start by verifying the current branch head on GitHub; the latest commit may be newer than the original code-foundation commit.
- Read `PHASE_2_CODE_FOUNDATION_HANDOFF.md` in full before editing.
- Inspect the implemented changes in `highDetailSurvivor.ts`, `characterAssetPipeline.ts`, `renderer.ts`, and `survivorCharacterSystem.ts`. Extend these exact APIs instead of creating another loader, rig, renderer, or socket system.
- The procedural forward-axis correction and `SURVIVOR_FORWARD_YAW_OFFSET` are intentional. Do not add a second PI rotation.
- The renderer now provides `setPlayerCharacterAsset()` and `clearPlayerCharacterAsset()`. Configure them only after confirming real asset paths, local forward axes, scale, licence, and clip names.
- Existing CI on the draft pull request runs `npm install`, `npm run typecheck`, `npm test`, and `npm run build`. Check the latest run rather than relying on a previous run.
- The actual supplied binary character archives may not be present in this workspace. Verify the archives before claiming import/conversion. If missing, report exactly which files are unavailable and request them; do not fabricate models or clips.

The first implementation task after verifying the repository is to inspect the current code foundation and CI results, then complete the real asset inventory and configure one verified male GLB through the existing API. Only after it works should you proceed to female, NPC, modular equipment, and animation expansion.

---

## Non-negotiable rules

1. Work only in the imported V2 repository. Verify repository name, branch, and latest commit before editing.
2. Never work from an old workspace snapshot. If repository identity or branch cannot be verified, stop and report the blocker.
3. Do not edit V1. Do not overwrite or force-push `main`.
4. Start with a read-only audit. Do not make code changes until the audit is reported.
5. Inspect existing code before proposing new interfaces. Existing procedural survivor code and male/female settings may already exist; preserve and extend them rather than creating duplicate systems.
6. Do not invent files, APIs, scripts, test results, asset licences, or device test results.
7. Do not download or commit assets unless licence and provenance are verified.
8. Make one small, reviewable change at a time on a feature branch.
9. Run the repository's actual typecheck, tests, and build scripts. Report exact commands and results.
10. Do not merge or push to `main` without explicit user approval.

## First task: READ-ONLY AUDIT

Inspect:
- package scripts and dependency versions;
- player controller and movement state source;
- current player/NPC renderer;
- existing procedural survivor implementation;
- male/female settings and persistence;
- animation handling;
- asset inventory and licences;
- camera, collision, scale, and coordinate conventions;
- tests and CI workflows;
- performance-sensitive update loops.

Return:
- repository, branch, and commit SHA;
- architecture map with exact file paths;
- what currently works based on code evidence;
- what is procedural vs skinned/GLB;
- missing capabilities;
- risks and proposed next 3 small tasks;
- commands that can verify the findings.

Do not edit files during this first task.

## After audit: implementation sequence

Phase A — One male survivor:
- assess existing procedural male character;
- improve visual quality only where evidence shows a gap;
- preserve player transform and existing public APIs;
- validate materials, proportions, silhouette, scale, and camera framing.

Phase B — Rig and movement:
- decide whether to keep procedural posing or integrate a licensed skinned GLB;
- if GLB, validate skeleton, clips, root motion, scale, materials, and licence;
- implement idle, walk, run, jump, airborne, and landing;
- use actual gameplay velocity/grounded state;
- prevent foot sliding and abrupt transitions.

Phase C — Modular equipment:
- add head/back/torso/legs/feet slots;
- use skeleton sockets or documented anchors;
- add cap and backpack first;
- test clipping across movement states;
- persist stable item IDs with backward-compatible defaults.

Phase D — Performance:
- profile before changing;
- add LOD, resource sharing, caching, update throttling, and texture optimisation only when justified;
- compare measurements before and after on representative Android hardware.

## Code quality

- TypeScript strictness and project conventions must be preserved.
- Avoid broad rewrites and unnecessary dependencies.
- Avoid per-frame allocations.
- Clean up GPU resources and event listeners.
- Add focused tests for changed behaviour.
- Keep gameplay physics separate from visual animation.
- Keep changes small enough to review and revert.

## Required response after every task

Provide:
- summary;
- exact changed file list;
- key implementation decisions;
- exact test/build commands and results;
- unverified/manual QA items;
- branch and commit SHA;
- next recommended task.

If a task cannot be completed safely, stop and explain the precise blocker. Never say "done" when only a plan or code suggestion was produced.
