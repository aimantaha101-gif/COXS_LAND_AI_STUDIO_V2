# COX'S LAND V2 — Character Asset Integration Status

**Updated:** 2026-12-31  
**Branch:** `main`  
**Implementation commit:** `9593ff96a7f4cd7c6bb2686598b6948d9c7b9cca`

## What is implemented now

- Added `src/engine/render/characterAssetPipeline.ts`.
- Uses Three.js GLTFLoader for runtime GLB loading.
- Clones skinned characters with SkeletonUtils so each NPC/player instance can animate independently.
- Provides a shared source-asset cache, animation clip aliases, fade transitions, delta-time clamping, and instance cleanup.
- Supports the intended animation groups: idle, walk, run, sprint, jump, fall, land, aim, fire, reload, death, swim, and climb.
- Keeps all Three.js code in `src/engine/render/`; simulation contracts and `src/systems/player/playerSystem.ts` remain untouched.
- Existing Army Camp guards continue to use the visible procedural `createHumanoidRig` fallback until real GLB files are available in the runtime asset directory.

## Character assets identified from prior inventory

| Source asset | Intended use | Current state |
|---|---|---|
| `rigged-characters-sampler-free-glb-fbx.zip` | Starter civilian/player models | Historical inventory known; archive bytes not available in this repository |
| `Realistic_Man_Complete.zip` | High-detail survivor/player base | Historical inventory known; archive bytes not available in this repository |
| `man-base-character.glb` | Static visual base / possible rigging source | Historical inventory known; no runtime binary present |
| `characters-extras-01.zip` | Civilian male/female NPC variety | Listed in the repository asset registry; extracted GLB runtime files not present |
| `bangladesh-army-3d-military-character.zip` | Bangladesh Army NPC | Listed in asset inventory; extracted GLB runtime file not present |
| `special-forces-operator.zip` | Special forces NPC/player outfit | Listed in asset inventory; extracted GLB runtime file not present |
| `20-npc-characters-pack-lowpoly.zip` | Low-poly civilian/NPC population | Listed in asset inventory; extracted runtime model not present |

The first three rows are based on historical file analysis, not a fresh read of the original ZIPs in this repository. Do not treat them as physically integrated.

## Expected runtime folder layout

After the source archives are made available and each model is inspected/converted, place optimized files in:

```text
public/
└── assets/
    └── characters/
        ├── civilian-man.glb
        ├── civilian-woman.glb
        ├── realistic-survivor-man.glb
        ├── bangladesh-army-soldier.glb
        ├── special-forces-operator.glb
        └── npc-low-poly.glb
```

These are target filenames, not claims that the files already exist.

## Remaining work before claiming the supplied characters are created/integrated

1. Obtain the original archive bytes and inventory every model, texture, skeleton, skin, material, and animation clip.
2. Convert only validated models to GLB while preserving materials, skeletons, and animations.
3. Optimize geometry and textures for the low-end Android target; preserve high-quality source files separately.
4. Add the converted GLBs to the runtime folder and connect their exact URLs to the player/NPC/guard creation points.
5. Calibrate scale, forward axis, ground offset, skeleton root, and weapon/equipment attachment points.
6. Add missing locomotion/combat animations or procedural fallbacks where a source clip is absent.
7. Run typecheck, tests, production build, and visual/performance checks on Android.

## Honest completion status

- GLB loading and animation infrastructure: **implemented**.
- Existing procedural Army Camp guard characters: **already present; retained as fallback**.
- Supplied Realistic Man / sampler / base GLB visible in the live game: **not yet integrated**.
- Imported civilian and Bangladesh Army character sets: **not yet integrated**.
- Model-specific conversion, retargeting, and visual QA: **blocked until the actual model files are accessible**.

Do not mark any source character as integrated until the actual model appears in the live game and the runtime/build checks pass.
