# Visual and Asset Specification

## Art direction

Target: grounded, believable survival-game human characters. Avoid toy-like proportions, exaggerated facial features, glossy plastic materials, and overdone tactical styling.

## Human proportions and silhouette

- Use plausible adult human proportions and consistent scale against doors, vehicles, trees, tools, and world props.
- Keep head, torso, pelvis, shoulders, arms, hands, legs, and feet anatomically coherent.
- Hands should read clearly at gameplay camera distance; avoid oversized mitten-like hands.
- Face detail should support the expected camera distance. Do not spend high polygon budgets on invisible micro-detail.
- Ensure the character silhouette remains readable in daylight, night, rain, and shadow.

## Mesh quality

- Clean topology around shoulders, elbows, hips, knees, wrists, and ankles.
- Avoid visible intersections, disconnected seams, flipped normals, z-fighting, and non-manifold geometry.
- If skinned, validate deformation at extreme poses, not just the bind pose.
- Keep material count and draw calls controlled.
- Use separate modular meshes only where they provide real customization value.

## Materials and textures

- Prefer physically plausible roughness/metalness values; cloth should not look like polished plastic.
- Use texture resolution appropriate to screen size and platform.
- Use mipmaps and compressed GPU texture formats supported by the build pipeline.
- Avoid excessive transparent materials and expensive layered shaders.
- Provide consistent colour management and lighting response.

## Equipment appearance

Initial equipment targets:
- head: cap, helmet (if later required)
- back: backpack with straps and visible attachment
- torso: shirt, jacket, vest
- legs: trousers
- feet: shoes/boots
- hands: gloves (optional)

Equipment must fit the body and avoid obvious clipping during idle, walking, running, jumping, crouching, and aiming.

## Asset acceptance

For each external asset, record:
- original creator and asset title;
- source page and direct download source;
- licence and commercial-use permission;
- attribution and modification requirements;
- original format and conversion steps;
- texture sizes, polygon/vertex counts, skeleton type, animation clips;
- scale/orientation and any cleanup performed.

Reject assets with unclear licensing or broken/unknown rig provenance.

## GLB import checks

For GLB/ glTF assets, inspect:
- scene hierarchy and node names;
- skeleton and skin joint count;
- bind pose and bone naming;
- animation clip names and duration;
- texture references and colour spaces;
- scale, forward axis, and root motion;
- material count and texture dimensions;
- missing external files and console warnings.

Do not assume that any GLB is game-ready merely because it opens in a viewer.
