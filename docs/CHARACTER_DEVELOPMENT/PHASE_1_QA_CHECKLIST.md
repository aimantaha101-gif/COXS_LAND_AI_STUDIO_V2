# Phase 1 — Character Stabilization QA Checklist

Use this checklist with `PHASE_1_EXECUTION_PLAN.md`. Mark an item passed only after observing evidence.

## Repository safety

- [ ] Correct repository: `aimantaha101-gif/COXS_LAND_AI_STUDIO_V2`
- [ ] Correct branch: `phase-1-character-stabilization`
- [ ] Git metadata, remote, and starting commit verified
- [ ] No V1 files or `main` branch changes
- [ ] No unrelated assets/dependencies added

## Static and automated checks

- [ ] Baseline typecheck result recorded
- [ ] Final typecheck passes
- [ ] Final tests pass
- [ ] Final production build passes
- [ ] New/updated regression tests cover changed pure logic where practical
- [ ] Diff reviewed for unrelated edits and unsafe resource lifecycle changes

## Visual hierarchy

- [ ] Beard shadow follows head rotation
- [ ] Trouser seam follows leg/hip motion
- [ ] Knee reinforcement follows knee/leg motion
- [ ] Rifle follows the intended hand/grip during arm motion
- [ ] Local/world transforms remain correct after reparenting
- [ ] No new clipping, detached geometry, z-fighting, or unexpected offsets

## Ground alignment

- [ ] Boot soles contact the floor in the neutral standing pose
- [ ] No visible floor penetration
- [ ] Male variant checked
- [ ] Female variant checked
- [ ] Collision and camera framing unchanged

## Movement and compatibility

- [ ] Idle-to-walk transition checked
- [ ] Walk-to-run transition checked
- [ ] Stop transition checked
- [ ] Jump/fall/land priority preserved
- [ ] Male/female selection still works
- [ ] Selection persists after reload
- [ ] Player position/rotation/scale preserved during visual rebuild/swap
- [ ] Existing gameplay input and movement remain unchanged

## Device QA

- [ ] Browser/game preview tested (record environment)
- [ ] Actual Android device tested (record model, OS, build)
- [ ] FPS/frame time recorded only if measured
- [ ] Any unavailable check explicitly marked not verified

## Final evidence

- Starting SHA: 
- Final SHA:
- Typecheck command/result:
- Test command/result:
- Build command/result:
- Preview/device details:
- Known issues:
- Reviewer notes:
