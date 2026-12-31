# Survivor character integration

## Current status

The male and female survivor visuals are integrated into the active local-player renderer on `main`. This is not just a standalone adapter or a documentation-only change.

- `highDetailSurvivor.ts` creates the procedural male/female survivor visuals.
- `renderer.ts` creates the male survivor by default, renders the player's current movement pose, applies suit/visor colors, and can replace the active visual with the female survivor while preserving world position and rotation.
- `app.ts` applies the saved character selection at startup and whenever settings are applied.
- `SettingsPanel.tsx` exposes Male Survivor and Female Survivor under Settings → Character.
- `gameSettings.ts` persists the selection and safely defaults old/invalid saves to male.
- `survivorCharacterSystem.ts` remains available as a reusable render-layer adapter for future NPC integration.

## How to use it in the game

1. Open COX'S LAND.
2. Open **Settings → Character**.
3. Choose **Male Survivor** or **Female Survivor**.
4. Choose the suit and visor colors if desired.
5. Apply/close Settings. The active local-player visual should update without resetting the player's position or camera.
6. Reload the game to confirm the selected character persists.

The default character is Male Survivor for new and older saves.

## Build and automated checks

From the repository root:

```bash
npm install
npm run typecheck
npm test
npm run build
```

The feature branch's final push and pull-request CI runs both passed all four steps. PR #1 was then squash-merged into `main`.

## Rendering and animation scope

The characters are lightweight procedural Three.js mesh assemblies designed to avoid adding a large external model download. Supported visual poses include idle, walk, run, aim, jump, fall, land, swim and climb. The model includes tactical clothing/gear and a rifle visual.

This is not yet a skinned GLB/mocap character rig. Detailed hand IK, reload/recoil cycles, and device-specific visual/gameplay QA remain future work. Automated build success does not prove the character's appearance or performance on every Android device.

## Future NPC usage

`SurvivorCharacterSystem` can manage player/NPC visuals through `syncPlayer`, `syncNpc`, `update`, `remove`, and `dispose`. NPC spawning is separate from the currently integrated local-player character selector.
