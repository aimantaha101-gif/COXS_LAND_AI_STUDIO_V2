# Survivor character integration

## What is included
- `highDetailSurvivor.ts`: procedural male/female survivor meshes and clothing details.
- `survivorCharacterSystem.ts`: reusable render-layer lifecycle adapter for player and NPC visuals.
- `renderer.ts`: now uses the detailed male survivor as the active player model, including gait, aim pose, rifle muzzle flash and cosmetic suit colors. It exposes `setPlayerCharacterSex('male' | 'female')` to switch the active player visual.
- Player simulation remains in `src/systems/player/playerSystem.ts`; no Three.js dependency is added there.

## Renderer hookup
Create one instance after the Three.js scene is created:

```ts
import { SurvivorCharacterSystem } from './survivorCharacterSystem.ts';

const survivorVisuals = new SurvivorCharacterSystem(scene);
```

During the render/update loop, after the simulation has advanced:

```ts
const player = game.systems.player.players[0];
if (player) {
  survivorVisuals.syncPlayer(player, { sex: 'male' }); // choose 'female' for the female survivor
}
survivorVisuals.update(deltaSeconds);
```

Call `survivorVisuals.dispose()` when the renderer/scene is destroyed. For NPCs, call `syncNpc(id, position, yaw, motion, { sex })`; call `remove(id)` when an NPC despawns.

## Important integration boundary
This adapter is ready to be called by the game renderer, but it does not replace the existing renderer's player mesh until that renderer invokes `syncPlayer` and removes/hides the old placeholder mesh. The repository renderer entry point must be connected in a follow-up once its actual owner file is identified. Do not instantiate a second player visual alongside the old placeholder.

## Current animation scope
Idle, walk, run, aim, jump, fall, land, swim and climb procedural poses are supported. These are lightweight mesh-pivot animations, not a skinned motion-capture rig; weapon-specific hand IK and reload/recoil cycles remain future work.
