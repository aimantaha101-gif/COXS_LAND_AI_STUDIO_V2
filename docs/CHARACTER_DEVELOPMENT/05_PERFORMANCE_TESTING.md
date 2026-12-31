# Performance and Testing

## Target

The game should remain responsive on low- and mid-range Android devices, including devices with approximately 3–5 GB RAM. This is a design target, not a claim that performance has already been measured.

## Measure before optimizing

Capture a baseline on representative devices:
- average and 1% low frame rate where tooling permits;
- frame time and long-frame spikes;
- CPU/GPU utilization where available;
- memory use and texture memory;
- draw calls and triangles per frame;
- loading time and asset decode time;
- thermal behaviour during a sustained session.

Do not claim an optimization improved performance without before/after measurements.

## Optimization techniques to evaluate

- LOD for distant characters and NPCs;
- share geometry, materials, and textures;
- texture compression and sensible resolution;
- limit material variants and transparent layers;
- frustum culling and distance-based update frequency;
- animation update throttling for distant NPCs;
- avoid allocations and expensive searches inside per-frame updates;
- cache GLB loads and animation clips;
- dispose unused GPU resources;
- avoid unnecessary shadows on every character;
- use instancing only for compatible repeated meshes.

## Automated checks

Run the exact scripts declared by the repository:
- typecheck;
- unit/integration tests;
- production build;
- lint, if configured.

Add tests for:
- default character selection;
- save/load compatibility;
- invalid character/equipment IDs;
- switching male/female without transform reset;
- equipment slot replacement;
- disposal and repeated character creation/removal;
- animation state mapping at speed/grounded thresholds.

## Manual QA

- [ ] Character appears at correct scale and floor height.
- [ ] No missing textures or console errors.
- [ ] Male/female selector works and persists after reload.
- [ ] Walking, running, jumping, falling, and landing look correct.
- [ ] Character stops without sliding excessively.
- [ ] Camera framing and collision remain correct.
- [ ] Cap/backpack/clothes/shoes attach correctly.
- [ ] No major clipping in tested poses.
- [ ] Character swap does not reset player position or rotation.
- [ ] Test on an actual Android device.
- [ ] Record device model, OS, build identifier, and observations.

## Reporting format

For every task, report:
1. files inspected;
2. files changed;
3. implementation summary;
4. commands executed and exact pass/fail results;
5. manual checks actually performed;
6. known limitations and unverified items;
7. commit and PR links.
