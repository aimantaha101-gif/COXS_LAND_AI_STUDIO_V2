# COX'S LAND V2 — Character Code Foundation Handoff (Phase 2)

**Status:** Code foundation implemented on a feature branch. This is not a claim that final production character art, source-asset conversion, or visual QA is complete.

## Implemented foundation

- Added explicit shoulder, elbow, hip and knee pivots. Forearms/hands inherit elbow motion; lower legs and boots inherit knee motion.
- Added simple elbow flex during aim and knee flex during gait.
- Reparented male beard shadow to the head rig; moved trouser seams and knee reinforcement under their leg pivots.
- Parent rifle to a named `Weapon_Grip_Socket` and exposed `getAttachment()` for `rightHand`, `leftHand`, `weaponGrip`, and `backpack`.
- Exported `SURVIVOR_FORWARD_YAW_OFFSET`: the procedural survivor faces local +Z while the simulation uses -Z as forward.
- Added `forwardYawOffset` to GLB definitions and validated scale/offset.
- Preserved skinned-mesh cloning through SkeletonUtils; missing clips now fade out the previous action instead of leaving a stale run/walk action active.
- Integrated optional GLB loading into the renderer with `setPlayerCharacterAsset()` and `clearPlayerCharacterAsset()`. The procedural model remains a fallback if loading fails.
- Mapped movement states to available idle/walk/run/jump/fall/land/swim/climb/aim clips.
- Applied the procedural forward-axis correction to the shared player/NPC survivor visual system.

## Files changed

- `src/engine/render/highDetailSurvivor.ts`
- `src/engine/render/characterAssetPipeline.ts`
- `src/engine/render/renderer.ts`
- `src/engine/render/survivorCharacterSystem.ts`
- `docs/CHARACTER_DEVELOPMENT/README.md`

## GLB integration API

The renderer now exposes:

```ts
await renderer.setPlayerCharacterAsset({
  id: 'realistic-survivor-man',
  url: '/assets/characters/player/realistic-survivor-man.glb',
  scale: 1,
  forwardYawOffset: 0,
  clips: {
    idle: 'Idle',
    walk: 'Walk',
    run: 'Run',
    jump: 'Jump',
    fall: 'Fall',
    aim: 'Rifle_Aim',
    fire: 'Fire',
    reload: 'Reload',
  },
});
```

The URL and clip names above are examples of the API contract, not evidence that those files or clips exist. Gemini must inspect the actual files, determine exact paths and clip names, and set the correct forward offset per model. Never invent missing clips.

Restore the built-in procedural character with:

```ts
renderer.clearPlayerCharacterAsset();
```

For the procedural rig, use named sockets rather than guessed world coordinates:

```ts
const rightHand = survivor.getAttachment('rightHand');
const leftHand = survivor.getAttachment('leftHand');
const grip = survivor.getAttachment('weaponGrip');
const backpack = survivor.getAttachment('backpack');
```

## Forward-axis rule

The player simulation computes yaw with Three.js -Z as forward. The built-in procedural survivor's face is authored toward local +Z, so its render yaw includes `SURVIVOR_FORWARD_YAW_OFFSET` (PI radians).

**Do not add another PI rotation to the procedural model.** That would reverse it again.

Imported GLB models must be inspected individually. Configure `forwardYawOffset` from the actual source axis; do not assume all GLBs face the same direction. Verify front/back/left/right and forward/backward/lateral movement.

## Required next work for Gemini Helium

1. Inspect all available archives and repository assets. Inventory filename, format, size, license, mesh/triangle count, materials/textures, skeleton, skin weights, blendshapes and animation clips. Never claim an archive was processed unless it was actually present and opened.
2. Select suitable licensed male/female base models. Preserve the intended realistic game art direction; avoid generic cartoon or exaggerated faces.
3. Convert approved source models to GLB with consistent meter scale, origin, ground contact, materials and textures.
4. Verify skeleton and skin weights. Retarget or author clean idle, walk, run, sprint, jump, fall, land, aim, fire, reload, death, swim and climb animations. Only map clips that exist.
5. Bind the selected GLB using `setPlayerCharacterAsset()`. Preserve procedural fallback for missing/corrupt assets and low-memory fallback.
6. Improve final hand/weapon contact. The grip socket exists, but two-hand alignment, IK, reload/fire timing and weapon-specific pose work still need visual refinement.
7. Finish modular clothing/equipment attachments and prevent clipping around shoulders, elbows, hips, knees and boots.
8. Add a preview/debug scene for front/back/side views, animation states, axes and skeleton overlay.
9. Test representative 3–5 GB Android devices. Measure draw calls, triangles, texture memory and frame time; optimize textures/materials and avoid per-frame allocations.
10. Run `npm test`, `npm run typecheck` and `npm run build`. Fix failures and report exact command results. Do not mark visual QA complete without a real preview/device test.

## Honest limitations

- A production-quality rigged GLB still needs to be selected and integrated from the actual source assets.
- Procedural animation remains a lightweight placeholder, not motion-capture quality.
- The GLB loading API is ready, but no real asset URL or verified animation map has been configured here.
- This code-only commit does not embed the separately supplied binary ZIP/FBX/BLEND/GLB archives. Gemini must verify that those assets are present in its workspace before processing.
- Automated build/test and in-device visual QA must still be run after this commit.

## Git safety

Continue on the feature branch created for this foundation. Do not merge into `main` or rewrite existing history. Make subsequent changes in small, reviewable commits and preserve unrelated game systems.
