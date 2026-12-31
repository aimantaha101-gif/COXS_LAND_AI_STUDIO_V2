# Rigging and Animation Specification

## Rig requirements

For a production skinned character, prefer a clean humanoid skeleton with:
- root / hips;
- spine, chest, neck, head;
- clavicles, upper arms, forearms, hands;
- pelvis, upper legs, lower legs, feet, toes;
- optional finger bones if the camera and interactions justify them.

Use consistent naming and document the mapping if retargeting from another skeleton. Keep root motion policy explicit: either animation drives root displacement or gameplay physics does; do not accidentally apply both.

## Required animation set

Phase 1:
- idle loop;
- walk forward;
- run forward;
- start/stop transitions if available;
- jump start;
- fall/airborne;
- landing.

Phase 2:
- sprint;
- walk/run backward and strafing;
- turn-in-place;
- crouch idle and crouch walk;
- aim idle and aim movement;
- interaction/reach;
- hit reaction and death only when gameplay needs them.

## Animation quality

- Feet should not slide excessively during planted phases.
- Avoid foot penetration and floating.
- Hands should remain attached to held items.
- Weapon aiming should preserve shoulder and elbow alignment.
- Blend idle/walk/run smoothly using speed and direction.
- Use animation masks/layers only where they are supported and tested.
- Prevent abrupt pose snaps during state changes.
- Handle low frame rates without unstable animation transitions.

## IK

Use foot IK only if the engine/runtime and performance budget justify it. Start with stable authored animation and ground alignment; add IK as a separately measured enhancement. Hand IK may be needed for weapon grips and two-handed tools.

## Runtime mapping

Gameplay should provide a compact motion snapshot:
- horizontal speed;
- movement direction relative to character;
- grounded / airborne;
- vertical velocity;
- aiming/crouching flags;
- optional action state.

The animation system maps this snapshot to clips and blend weights. It must not infer gameplay truth from visual pose.

## Validation poses

Test:
- neutral standing;
- arms raised;
- deep elbow and knee bends;
- crouch;
- jump take-off and landing;
- weapon aim;
- backpack and cap equipped;
- fast turn and direction change.

Inspect joint deformation, clipping, and animation transitions at actual gameplay camera distance.
