# COX'S LAND — First Two Assets: Codebase Audit

**Date:** 2026-12-31  
**Branch:** `main`  
**Repository:** `aimantaha101-gif/COXS_LAND_AI_STUDIO_V2`  
**Status:** Source-code inspection completed; model-specific implementation is blocked pending the two original archives and extracted model files.

## Executive result

The current project is a React + TypeScript + Three.js runtime (Three.js `0.180.0`), not the earlier Godot prototype. Keep all changes in the V2 architecture. The existing paved-road renderer is implemented inside `src/engine/render/islandScene.ts`; the previously cited `src/engine/render/realisticRoadSystem.ts` path does not exist on `main` (GitHub returned 404). Do not create a second road engine under that stale path.

The source archives are not present in this repository as verified model binaries. Consequently, no model-specific mesh, texture, rig, collision, or placement code has been added in this audit.

## 1. Road Avenue Street — findings and exact code targets

### Existing implementation

- `src/engine/render/islandScene.ts` imports `PavedRoadDef` and contains the existing `buildPavedRoadMesh(...)` renderer.
- `src/systems/world/worldStructures.ts` defines `PavedRoadDef`: stable ID, category, width, point path, sidewalks, center line, drainage, zebra crossings, speed breakers, and provisional state.
- The current road renderer samples a Catmull–Rom path, builds road strips and uses existing asphalt/curb/sidewalk/shoulder/drain/zebra/breaker materials.
- `src/engine/render/textures.ts` and `src/engine/render/materialLibrary.ts` already provide road texture/material helpers (imported by `islandScene.ts`).

### Required changes after source model inspection

1. Inspect the OBJ, MTL (if present), and every PNG. Record object/material names, mesh and triangle counts, dimensions, axis orientation, pivot, UVs, texture sizes, and missing references.
2. Convert the source to a tested GLB while preserving material slots and texture mapping. Do not discard the original archive.
3. Add a small authored-road asset adapter/registry in the render layer, then attach it to the existing road placement/data flow. Avoid replacing the existing procedural road generator.
4. Compare the asset's physical width, lane layout, curb/sidewalk profile, and length with `PavedRoadDef`; define explicit scale and pivot corrections rather than guessing.
5. Add collision/grounding only if the existing world collision system needs it; do not assume the visual mesh itself supplies gameplay collision.
6. Add fallback to the existing procedural road when the model or its textures fail to load.
7. Check draw calls, triangle count, texture memory, shadows, seams, terrain conformity, and mobile frame time. Use LOD/mesh simplification and texture compression only after inspecting the source.

### Files to modify (conditional)

- `src/engine/render/islandScene.ts` — hook the verified authored segment into the existing road rendering path.
- `src/systems/world/worldStructures.ts` — only if a backward-compatible authored-road placement field is genuinely required.
- A new focused render-layer module such as `src/engine/render/authoredRoadAsset.ts` — loader, normalization, validation, and fallback; add only after the asset's structure is known.
- Relevant tests under `tests/` — validation and fallback behavior.

Do not edit `src/systems/player/playerSystem.ts` for a visual road model unless a verified collision requirement demands a player-physics change.

## 2. Kasatka-71M — findings and exact code targets

### Existing implementation

- The asset inventory describes `GEAR-0002` as three-bolt diving equipment in DAE format. It is not classified as a boat. Preserve this identity unless the actual archive disproves it.
- `src/engine/render/humanoidMesh.ts` currently builds a procedural humanoid rig from primitive meshes. Its exported `createHumanoidRig` API returns a `THREE.Group` plus articulated limb controls; it is not evidence of a general imported-clothing/equipment attachment pipeline.
- `src/systems/player/playerSystem.ts` is explicitly pure TypeScript for movement/physics/collision and must remain free of Three.js/rendering code.
- `src/core/contracts.ts` says shared contracts cross package boundaries and changes there require owner approval. Do not add renderer objects or Three.js types to these contracts.

### Required changes after source model inspection

1. Inspect the DAE and referenced textures/materials. Confirm whether it is a complete wearable suit, a standalone diving prop, or another item.
2. Record mesh/triangle counts, dimensions, pivot, materials, texture resolutions, coordinate system, skeleton, skin weights, and animation clips.
3. Convert to GLB only after verifying that the DAE's geometry/materials and any skeleton/animation survive conversion. Three.js Collada support covers only a subset of the COLLADA specification, so conversion must be validated visually.
4. If wearable: create a render-only equipment attachment module with named body attachment points, scale/offset calibration, visibility toggles, and a clean disposal path. Confirm whether the source is skinned to the same skeleton or must be attached as rigid pieces.
5. If a static prop: register it as a world/inventory visual and do not change the player rig.
6. Keep the asset out of vehicle/boat systems. Do not add diving mechanics, oxygen, underwater movement, or gameplay features just because the model is diving equipment.
7. Test clipping during idle/walk/run/swim poses, material response underwater and above water, texture loading, and mobile performance.

### Files to modify (conditional)

- New focused render-layer module such as `src/engine/render/equipmentVisuals.ts` — only if the archive confirms a wearable model and a suitable integration point exists.
- `src/engine/render/humanoidMesh.ts` — only if the confirmed attachment method needs compatible named attachment points or rig exposure. Avoid replacing the procedural rig wholesale.
- The actual character/equipment presentation owner — identify it from the live call graph before wiring the asset; this audit has not yet proven a general player equipment renderer.
- `src/core/contracts.ts` — do not change unless a cross-package data contract is demonstrably necessary and separately approved.

Do not put model loading, Three.js objects, or visual attachment code in `src/systems/player/playerSystem.ts`.

## 3. Shared runtime and performance requirements

- Use GLB/glTF as the runtime delivery target where possible. Three.js recommends glTF for runtime asset delivery; it can carry meshes, materials, textures, skins, skeletons, and animations.
- Use explicit loading errors and fallback behavior; never silently hide a missing texture/model.
- Keep original ZIPs unchanged and separate from optimized runtime outputs.
- Track geometry/material/texture disposal to avoid leaks when scenes or equipment are removed.
- Use stable asset IDs and relative asset paths; avoid absolute paths from the author's machine.
- Validate Android memory and frame time on the target low-end device profile before marking either asset ready.

## 4. Verification state

| Check | Result |
|---|---|
| V2 repository and `main` branch inspected | PASS |
| Existing road data contract located | PASS |
| Existing road renderer located | PASS |
| Old `realisticRoadSystem.ts` path checked | NOT FOUND; use `islandScene.ts` |
| Procedural humanoid rig located | PASS |
| General player equipment attachment pipeline confirmed | NOT YET |
| Original Road Avenue Street archive inspected | BLOCKED — source archive not available in repo |
| Original Kasatka-71M DAE/textures inspected | BLOCKED — source archive not available in repo |
| Model-specific code committed | NO — unsafe before source inspection |
| Build/tests run for this audit | NO — documentation-only commit |

## 5. Next implementation gate

Provide the two original archives (or stable accessible Drive files) to the working environment. Then inspect each archive independently, generate a manifest with exact filenames and byte sizes, validate the extracted model and textures, and implement/test one asset at a time. Do not mark either asset integrated until the actual model is visible in-game and the build plus Android visual/performance checks pass.
