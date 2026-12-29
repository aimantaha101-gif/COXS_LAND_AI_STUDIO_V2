# Package 01: Foundation

## Files

| File | Purpose |
| --- | --- |
| `index.html`, `src/main.tsx` | Page and React start, global error capture |
| `src/app.ts` | Initialization: game, renderer, audio, lifecycle, frame loop, HUD data |
| `src/ui/App.tsx`, `ErrorBoundary.tsx`, `styles.css` | Canvas, performance HUD, quality buttons, errors |
| `src/core/contracts.ts` | Shared types between packages |
| `src/core/game.ts` | Runs systems; a failing system is stopped, not the game |
| `src/core/events.ts`, `commands.ts` | Events and queued player requests |
| `src/core/loop.ts` | Fixed 30 Hz step |
| `src/core/save.ts` | Versioned saves that protect unreadable data |
| `src/core/config.ts`, `ids.ts`, `random.ts`, `store.ts` | Settings, stable IDs, seeded random, UI store |
| `src/engine/render/renderer.ts` | Scene, camera, lights, context loss, model loader |
| `src/engine/assetStore.ts`, `audio.ts`, `idbStore.ts`, `perf.ts` | Assets, sound, IndexedDB, frame statistics |
| `src/platform/lifecycle.ts` | Background, resume and Android back button |
| `src/systems/standins.ts` | Flat world, noon clock, player list |
| `src/data/assets.ts` | Asset manifest |
| `capacitor.config.ts`, `.github/workflows/android.yml` | Android packaging |
| `scripts/` | Master ZIP and manifest check |
| `tests/core.test.ts` | Core tests |

## Dependencies

Runtime: react, react-dom, three, @capacitor/core, @capacitor/android, @capacitor/app.
Development: vite, @vitejs/plugin-react, typescript, @capacitor/cli, type packages.
Versions are ranges in `package.json`; none has been installed or resolved yet.

## Connections for later packages

See `docs/INTEGRATION.md`. `AssetStore` is not yet created in `app.ts` because there are no assets:
the first package with a model creates it with `ASSET_MANIFEST` and `modelLoader`.
