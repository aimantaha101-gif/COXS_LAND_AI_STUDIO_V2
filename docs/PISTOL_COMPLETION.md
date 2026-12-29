# COXS LAND — Pistol Completion

## Implemented in this branch
- Four pistol-specific profiles mapped to existing weapon IDs wpn-p1 through wpn-p4.
- Attachment definitions and optional visual meshes: compact optic, threaded suppressor, extended magazine and rubberized grip (the inventory/equip UI is still separate).
- Pure TypeScript animation state transitions for recoil, slide cycling and magazine reload phases.
- Procedural low-poly pistol meshes with four distinct finishes, slide, barrel, ejection-port detail, sights, trigger guard, magazine, under-barrel rail and muzzle flash.
- Existing app fire/reload calls already dispatch combat.pistolFire and combat.reload; dedicated synthesized handgun-fire and metallic reload fallback cues are implemented in Web Audio.

## Asset licensing
The procedural model is original code-generated geometry. No third-party firearm mesh or trademarked real-world model is embedded.
Candidate external asset reviewed: Compact pistol (FPS Guns and Shooting Range), 3DAssets.dev, CC0 1.0, 10,024 triangles, four rigid animation clips (magazine open/close and slide open/close). It was not imported because binary retrieval was unavailable through this GitHub editing path.
Source: https://3dassets.dev/assets/fps-weapon-set-and-firing-range-compact-pistol-1ac660a7

## Audio status
Two original synthesized WAV effects are included in public/audio/combat: pistol_gunfire_01.wav (pistol shot) and weapon_reload_01.wav (magazine/slide handling). They are registered as present and loaded by the existing audio asset map. These are original generated game cues, not field recordings. Runtime Web Audio fallback remains available if loading fails.

## Remaining integration
- The procedural pistol model needs final in-game preview and device visual validation.
- Attachment definitions exist; player-facing equip UI and persistence are not yet implemented.
- No imported CC0 GLB binary is included; the included WAVs are synthesized game effects rather than recorded firearm audio.
