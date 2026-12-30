# ASSET COMPATIBILITY REPORT — COX'S LAND

Stage A, 2026-12-30.

## Verified stack (COXS_LAND_AI_STUDIO_V2, branch main)

React 19.2 + Three.js 0.180 + TypeScript + Vite 7 + Capacitor 9 for Android (appId `com.coxsland.game`, from package.json / capacitor.config.ts). START_HERE.md confirms: 3D survival game for Android. No Godot project files were found in the repo root; 'Godot-compatible' in the repo description is not reflected in the actual stack.

## Format compatibility

- **GLB/GLTF**: Three.js native (GLTFLoader) — preferred production format.
- **FBX**: loadable via FBXLoader but heavier and material/animation fidelity varies — convert to GLB (Blender/FBX2glTF) for production.
- **OBJ/DAE**: convert to GLB; check materials/UVs.
- **RAR-contained models**: extract first, then convert.
- **Textures 4K/8K**: downscale to 1024-2048 for Android memory; use KTX2/Basis compression in production.
- **Scale/units**: unverified for every asset (no visual render) — check meters scale and pivot on import.

## Pack formats found

| File format | Packs |
| --- | --- |
| ZIP (DAE) | 1 |
| ZIP (FBX) | 38 |
| ZIP (GLB) | 19 |
| ZIP (GLTF) | 1 |
| ZIP (OBJ) | 12 |
| ZIP (RAR(model inside, not opened)) | 3 |
| ZIP (ZIP only) | 1 |

Large source assets stay in Google Drive; only documentation/metadata/small previews go to GitHub. Git LFS only if later necessary and after checking storage limits.
