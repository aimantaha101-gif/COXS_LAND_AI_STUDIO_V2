# Integration guide: adding a package

1. Create `src/systems/<name>/` with a class implementing `GameSystem`.
2. Register it in `src/app.ts` with `game.add(...)` before `game.start()`.
3. Claim its commands with `game.commands.handle(...)`.
4. Talk to other packages only through contracts and `game.events`.
5. Give saved data a `saveSection` with its own ID and version.
6. List new assets in `src/data/assets.ts` and `ASSET_LICENSES.md`.
7. Replace the matching stand-in in `src/systems/standins.ts`
   (02 player, 03 world, 10 clock) and the stand-in meshes in `renderer.ts` (03, 04).
8. Add tests in `tests/`, update the docs, then run the backup.

For UI, read game state through `hud` or a new `createStore`. React never changes game state
directly; it sends commands.
