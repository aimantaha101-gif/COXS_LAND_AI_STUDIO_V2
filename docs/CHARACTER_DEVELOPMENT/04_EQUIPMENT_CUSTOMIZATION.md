# Equipment and Customization

## Goal

Allow the player to change cap, backpack, clothing, shoes, and later other equipment without rebuilding the full character.

## Slot model

Initial slots:
- head
- back
- torso
- legs
- feet
- hands

Each item should have a stable ID, display name, slot, asset reference, compatibility rules, default local transform, and optional material variant.

## Attachment strategy

Preferred order:
1. Attach to a named skeleton bone/socket when using a skinned rig.
2. Use a documented local transform relative to a stable character anchor for the current procedural implementation.
3. Avoid per-frame transform reconstruction; update only when equipment changes.

Example data model (adapt to current repository):

```ts
interface EquipmentDefinition {
  id: string;
  slot: 'head' | 'back' | 'torso' | 'legs' | 'feet' | 'hands';
  assetPath: string;
  anchor: string;
  offset: [number, number, number];
  rotation: [number, number, number];
  scale: [number, number, number];
  compatibleCharacterIds?: string[];
}
```

## Fit and clipping tests

Test each item with:
- idle;
- walk;
- run/sprint;
- jump/fall/landing;
- crouch;
- aiming;
- male and female body variants where supported.

Backpacks need shoulder straps that follow the torso and should not float away during motion. Caps should align with the head and remain stable during turns. Clothing should not visibly penetrate the body at elbows, shoulders, hips, and knees.

## Save data

Persist equipment IDs, not mesh instances or runtime object references. On load:
- validate IDs against the current catalogue;
- use a safe default for missing/removed items;
- tolerate older saves with no equipment fields;
- never crash because a modded or obsolete ID is unknown.

## Performance

- Share geometry/materials for identical items where possible.
- Cache loaded assets.
- Dispose replaced unique resources safely.
- Avoid duplicate meshes hidden inside the body if they add no visual value.
- Use LOD variants for distant NPCs when needed.
