# Character System Architecture

## Goal

Create a maintainable, modular survivor system that supports realistic-looking male and female characters, animation, equipment customization, and scalable rendering on Android devices.

## Required layers

1. **Character definition** — stable data describing body type, proportions, material variants, equipment IDs, and animation profile.
2. **Visual asset** — mesh/materials, either the current procedural Three.js model or a licensed skinned GLB asset.
3. **Rig and animation** — skeleton, clips, retargeting rules, and animation state transitions where supported by the chosen asset.
4. **Character controller** — gameplay movement intent, velocity, grounded state, jump/fall state, and facing direction. Keep gameplay physics separate from visual animation.
5. **Equipment attachment** — named sockets/bones and equipment transforms.
6. **Renderer adapter** — maps gameplay state to visual pose/animation without owning gameplay rules.
7. **Persistence/settings** — saves stable IDs, validates unknown IDs, and provides safe defaults for older saves.

## Design principles

- Keep simulation and rendering decoupled.
- Do not duplicate player movement logic inside the visual character.
- Use typed data and stable IDs; avoid hard-coded UI strings as identifiers.
- Keep male/female selection compatible with existing save data and settings.
- Equipment must be independently replaceable without rebuilding the whole character.
- Define explicit lifecycle cleanup for geometries, materials, textures, animation mixers, and event listeners.
- Avoid introducing a second competing character renderer.
- Preserve existing public APIs unless a migration is documented and tested.

## Suggested API shape (adapt to existing code; do not blindly paste)

```ts
type CharacterSex = 'male' | 'female';

type CharacterEquipmentSlot =
  | 'head'
  | 'back'
  | 'torso'
  | 'legs'
  | 'feet'
  | 'hands';

interface CharacterAppearance {
  characterId: string;
  sex: CharacterSex;
  equipment: Partial<Record<CharacterEquipmentSlot, string | null>>;
  materialVariant?: string;
}

interface CharacterMotion {
  speed: number;
  directionX: number;
  directionZ: number;
  grounded: boolean;
  verticalVelocity: number;
  aiming: boolean;
  crouching: boolean;
}

interface CharacterVisual {
  setAppearance(appearance: CharacterAppearance): void;
  setMotion(motion: CharacterMotion): void;
  setMuzzleFlash?(enabled: boolean): void;
  dispose(): void;
}
```

This is a conceptual contract, not a mandate to replace existing interfaces. First inspect and map the repository's current APIs.

## Animation state model

Suggested states:
- idle
- walk
- run
- sprint
- jump_start
- airborne
- land
- crouch_idle
- crouch_walk
- aim_idle
- aim_walk
- interact (optional)

Use transition blending and hysteresis to prevent rapid state flicker near speed thresholds. Movement animation should derive from actual velocity and grounded state, not only button presses.

## Character lifecycle

- Construct or load the visual once.
- Reuse resources where safe.
- Update only the state that changed.
- Swap appearance/equipment without leaking old resources.
- Dispose all owned resources when a character is removed.
- Avoid per-frame allocations and repeated GLTF parsing.

## Integration checklist

- [ ] Identify current player renderer and NPC renderer.
- [ ] Identify movement source of truth.
- [ ] Identify current male/female settings persistence.
- [ ] Identify all existing character asset paths and licences.
- [ ] Identify camera, scale, floor, and collision assumptions.
- [ ] Confirm the renderer does not modify gameplay physics.
- [ ] Add tests for defaults, invalid IDs, save/load, and equipment selection.
