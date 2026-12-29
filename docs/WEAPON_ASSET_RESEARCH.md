# COXS LAND — Advanced Weapon Update: Asset Research

Research date: 2026-12-29
Target branch: feature/pistol-system-completion

## Scope: first three systems only

This update prioritizes (1) a realistic imported pistol model, (2) real modular 3D attachments with functional equip state, and (3) licensed weapon audio. Combat validation and Android device testing remain separate follow-up phases.

## 1. Pistol model candidates

### Recommended primary candidate: Compact Pistol — FPS Guns and Shooting Range
- Asset page: https://3dassets.dev/assets/fps-weapon-set-and-firing-range-compact-pistol-1ac660a7
- Direct GLB: https://cdn.3dassets.dev/assets/19430/v1/model.glb
- Reported: 10,024 triangles, 4 rigid animation clips (magazine-open/close, slide-open/close), CC0 1.0.
- Pack: https://3dassets.dev/packs/fps-weapon-set-and-firing-range
- Pack contains 105 GLB models (16.3 MB total), common metre scale and attachment sockets; CC0 1.0.
- Pack manifest: https://3dassets.dev/api/v1/packs/fps-weapon-set-and-firing-range
- Rationale: animation clips and socketed modular components make it a better fit than a static standalone mesh.

### Alternate candidate: Service Pistol — tevy
- Asset page: https://tevy.dev/models/service-pistol
- Pinned GLB LOD0: https://tevy.dev/models/service-pistol/v1/lod0.glb
- Reported: 10,948 triangles, LODs 10,948 / 3,580 / 438 triangles, slide/trigger/magazine moving parts, CC0 1.0.
- Rationale: excellent LOD ladder for mobile, but the asset page lists moving parts rather than ready-made animation clips.

## 2. Modular attachment candidates

Prefer assets from the same FPS Guns and Shooting Range pack so shared scale and sockets can be validated together. The following separate CC0 assets are useful fallbacks:
- Pistol suppressor (Mega Weapon Pack): https://3dassets.dev/assets/mega-weapon-pack-pistol-suppressor-6dd89c9d — GLB https://cdn.3dassets.dev/assets/33373/v1/model.glb — 9,840 triangles, CC0 1.0.
- Extended pistol magazine (Mega Weapon Pack): https://3dassets.dev/assets/mega-weapon-pack-pistol-magazine-extended-5ff3b60a — GLB https://cdn.3dassets.dev/assets/33389/v1/model.glb — 3,784 triangles, CC0 1.0.
- Red Dot Sight (Arctic Station FPS Kit): https://3dassets.dev/assets/arctic-station-fps-kit-red-dot-sight-6267c323 — GLB https://cdn.3dassets.dev/assets/28509/v1/model.glb — 2,760 triangles, CC0 1.0.
- Pistol magazine (FPS Guns and Shooting Range): https://3dassets.dev/assets/fps-weapon-set-and-firing-range-pistol-magazine-38e358a2 — GLB https://cdn.3dassets.dev/assets/19462/v1/model.glb — 1,440 triangles, CC0 1.0.
- A Red Dot Sight by Jean PFP is also listed on OpenGameArt as CC0, but is Blender-only; prefer the GLB option above to avoid an extra conversion dependency.

Attachment system requirements:
- Real model mesh per attachment, not just procedural placeholder geometry.
- Slot validation and compatible-weapon rules.
- Equip/unequip state reflected in inventory, player weapon model, stats and save data.
- Extended magazine changes capacity; suppressor changes audio profile; optic changes aiming presentation; grip changes recoil handling.
- Never imply a visual-only attachment changes gameplay stats.

## 3. Weapon audio candidate

### Recommended: Modern Military Weapons Sound Pack v0.4
- Page: https://hamsunqiu.itch.io/modern-military-weapons-sound-pack-38-wav-cc0
- 66 WAV files, 44.1 kHz / 16-bit / stereo, loudness-normalized.
- Includes pistols (17), assault rifles (11), battle rifles (1), machine guns (10), shotguns (11), sniper rifles (9), explosions (5), impacts (2).
- Layers include single shots, full/burst auto, bolt cycles, reloads, magazine-out and empty-click sounds.
- Includes manifest.csv and SOURCES_CC0.txt per-file audit trail.
- Licence stated as CC0 / public domain, including commercial use and redistribution; do not resell the pack as a competing sound pack.
- Pack page reports 33 MB archive. Select only needed cues for COXS LAND and consider converting runtime copies to OGG to reduce mobile payload.

Free smaller test pack:
- https://hamsunqiu.itch.io/military-sfx-mini-free-12-cc0-gun-explosion-sounds
- 12 CC0 WAV cues, 6.4 MB archive.

## Integration and verification gates

1. Inspect downloaded GLB node names, animation clip names, coordinate axes, scale, pivots, materials and attachment sockets before wiring them into the character rig.
2. Vendor approved binaries into the repository (do not depend on a remote CDN at runtime for the final Android build).
3. Preserve current procedural pistol as a guaranteed fallback while the imported model loads or if an asset fails.
4. Implement real attachment meshes, inventory equip/unequip, compatibility checks, stat effects and persistence.
5. Replace generic synthesized weapon cues with curated per-weapon audio files; keep synthesized cues only as fallback.
6. Add automated tests for attachment compatibility, stats and audio manifest; run test/build CI.
7. Verify the actual model and sound in browser and Android runtime before marking complete.

## Important limitation during research

The source pages and stated licences/specifications were reviewed, but binary GLB/ZIP downloads were not successfully retrieved in the current execution environment. Therefore no third-party binary is claimed to be imported or tested in this commit. Do not mark any asset as integrated until its actual file is present, inspected and committed.
