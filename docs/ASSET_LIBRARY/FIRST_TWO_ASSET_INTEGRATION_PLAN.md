# COX'S LAND — First Two Asset Integration Plan

**Updated:** 2026-12-31  
**Repository:** `aimantaha101-gif/COXS_LAND_AI_STUDIO_V2`  
**Scope:** Prepare the first two owner-selected asset packs for controlled integration. This document does not claim that either binary asset is present in this repository.

## 1. Asset identity from the existing inventory

| Priority | Asset ID | Inventory name / description | Recorded size | Source format / contents | Category |
|---|---|---|---:|---|---|
| 1 | `INF-ROAD-0001` | Road / avenue / street segment | 14.6 MB | OBJ with PNG textures | `12_ROADS_AND_INFRASTRUCTURE` |
| 2 | `GEAR-0002` | Kasatka-71M three-bolt diving equipment | 72.6 MB | DAE | `06_MILITARY_GEAR` |

**Important identity correction:** The current asset inventory classifies Kasatka-71M as *three-bolt diving equipment*, not as a military boat/watercraft. Do not implement it as a boat unless inspection of the supplied archive proves that the inventory description is wrong.

The sizes above are the values recorded in the asset inventory. Confirm the exact uploaded ZIP sizes and extracted file sizes from the actual Google Drive files before conversion.

## 2. Google Drive source folders

Keep the supplied ZIP files unchanged as originals. After upload, place them in:

```text
COXS_LAND_ASSET_LIBRARY/
├── 12_ROADS_BRIDGES_AND_INFRASTRUCTURE/
│   └── Roads/
│       └── Road_Avenue_Street/
│           └── ORIGINAL_ARCHIVE.zip
└── 06_MILITARY_GEAR/
    └── Diving_Equipment/
        └── Kasatka_71M/
            └── ORIGINAL_ARCHIVE.zip
```

Replace `ORIGINAL_ARCHIVE.zip` with the exact original filenames; do not rename the source archives.

## 3. Integration sequence — Road Avenue Street

1. Inspect the ZIP file tree and identify the OBJ, all referenced MTL files, and every PNG texture. Check for missing or duplicate files.
2. Import the OBJ with its material/texture references intact. Record mesh count, triangle count, dimensions, orientation, pivot, UV status, and texture resolutions.
3. Convert the verified model to GLB/glTF for the project's Three.js runtime. Preserve material assignments and texture maps; use relative, portable asset paths.
4. Normalize road width/length and coordinate orientation against the existing island road system. Do not replace existing procedural roads globally.
5. Add it as an optional authored road segment / reusable road prefab with explicit dimensions and placement data. Keep existing road generation as fallback.
6. Optimize for low-end Android: merge static geometry where appropriate, remove hidden/internal faces only when safe, compress textures, and create LODs if the mesh warrants them.
7. Add tests for asset registration, valid dimensions, material references, and fallback behavior. Verify the visual result in the live game and on Android before marking it ready.

**Existing integration area to inspect first:** `src/engine/render/realisticRoadSystem.ts`, `src/engine/render/islandScene.ts`, and the existing road/bridge structures. Extend the current system rather than creating a parallel road engine.

## 4. Integration sequence — Kasatka-71M diving equipment

1. Inspect the DAE file and all referenced textures/materials; confirm whether it is a wearable diving suit/equipment set, a static prop, or another model.
2. Record mesh count, triangle count, dimensions, pivot, material slots, texture resolution, and whether a skeleton/rig or animation is present.
3. Convert DAE to GLB/glTF only after confirming that geometry, materials, and any rig data survive conversion.
4. If it is wearable equipment, prepare a character attachment definition with named attachment points and scale fitting. Do not assume it is skinned or rig-compatible.
5. Keep it separate from the boat/vehicle system. If the model is static equipment, register it as an equipment/prop asset; if wearable, connect it to the character equipment layer only after fit and rig compatibility are verified.
6. Optimize meshes and textures for Android, then test visibility, clipping, material response, and attachment alignment in-game.

**Existing integration areas to inspect first:** `src/systems/player/playerSystem.ts`, the character/equipment rendering path, `src/engine/render/islandScene.ts`, and the project's core asset contracts. Do not add a new diving gameplay system solely because this model exists.

## 5. Work that can be done before the binary files arrive

- Reserve stable asset IDs and destination folders.
- Preserve the existing project architecture and current road implementation.
- Prepare metadata and validation requirements.
- Do not write model-specific geometry, texture, rig, collision, or animation code until the actual files have been inspected.

## 6. Completion gates

An asset may be marked **READY FOR INTEGRATION** only after:
- the original archive is accessible and its contents validate;
- all referenced model and texture files are present;
- conversion and optimization have been checked;
- the asset has been integrated without breaking existing systems;
- automated tests/build pass; and
- visual QA, including a suitable Android performance check, is complete.

Until then, use **PENDING SOURCE FILE / NOT GAME-READY**.
