# COXS LAND — Rifle / SMG / Marksman / Sniper Foundation

## Implemented in this branch
- Added distinct procedural 3D visual families to the humanoid weapon rig: assault rifle, compact UMP-style SMG, SKS-inspired marksman rifle, and bolt-action long-range sniper.
- Weapon family selection follows the active weapon ID in the renderer's existing `setWeapon` path.
- Added catalog entries for `wpn-ump1` and `wpn-sks1` with gameplay tuning profiles.
- Existing rifle and sniper catalog profiles are mapped to their matching visual families.

## Important limits
- These are original procedural Three.js game models, not imported photoreal GLB assets or exact branded replicas.
- This is a visual foundation; first-person ADS/scope camera, weapon-specific fire/reload state machines, per-weapon recorded audio, loot/spawn distribution, and device runtime validation remain outstanding.
- No Android runtime test has been performed as part of this commit.

## QA
- Automated TypeScript/test/build validation must pass before this branch is treated as complete.
