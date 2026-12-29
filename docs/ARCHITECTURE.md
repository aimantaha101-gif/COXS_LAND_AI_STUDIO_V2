# Architecture

## Layers

UI (React) → systems → core contracts → engine and platform.
A system never imports another system. It uses core contracts, events and commands.
Game logic holds no React, DOM or Three.js objects. Only `src/engine/render` imports Three.js.
Only `src/platform` calls Capacitor.

## Tracks

- Web: development and preview, including Google AI Studio.
- Android: Capacitor packaging on a computer or cloud build, outside AI Studio.

## Packages and dependencies

| Package | Needs |
| --- | --- |
| 01 Foundation | none |
| 02 Player controls | 01 |
| 03 Environment (chunk loading) | 01 |
| 04 Character animation | 01, 02 |
| 05 Inventory and interaction | 01, 03 |
| 06 Survival status | 01, 05 |
| 07 Crafting, cooking, fishing, placement | 03, 05, 06 |
| 08 Wildlife and combat | 03, 05, 06, 07 |
| 09 Building | 03, 05, 07 |
| 10 Weather and clock | 01, 03 |
| 11 UI, save screens, settings | 01, 05, 06, 07, 09, 10 |
| 12 Integration and release APK | all |

## Single owners

Items 05 · health and stamina 06 · placement 07 (09 extends) · fishing 07 · visible fish 08 ·
combat 08 (06 applies player damage) · ocean 03 (10 changes waves) · clock and weather 10 ·
touch input 02 · save storage, assets, audio, first APK 01 · release APK 12.

## Low-end Android limits (3 GB phone, proposed, unmeasured)

30 FPS, 150 draw calls, 150,000 visible triangles, pixel ratio 1 to 1.5, textures 1024 px,
12 active animals, island about 500 × 500 m in chunks, APK under 150 MB.
Use instancing, unload distant chunks and reuse objects in the loop.

## Multiplayer readiness

Actions are commands. Players are a list. Entities have stable IDs. The world is seeded.
Logic runs without rendering objects. Networking is not part of the 12 packages.

## Master ZIP rule

A package is complete only when its Master ZIP has been delivered, downloaded and verified.
Keep it under 200 MB; otherwise split code and assets.
