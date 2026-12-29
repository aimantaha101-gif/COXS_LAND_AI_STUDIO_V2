# COX'S LAND — Master Test & QA Report

- **Report Date:** 2026-12-29 (End of Part 3/3)
- **Runtime:** Node v22.24.0 (`node --test`), TypeScript, Vite

---

## 1. Automated Checks Executed & Exact Results

| Command / Tool | Result | Exact Details |
|---|---|---|
| `npm run typecheck` | **PASS (exit 0)** | Zero TypeScript errors across full project |
| `npm run typecheck:core` | **PASS (exit 0)** | Strict pure-TS boundary verified (`src/core/` and `src/systems/` contain zero React/DOM/Three.js imports) |
| `npm test` | **PASS (exit 0)** | **75/75 passed, 0 failed** (`duration_ms 11977.85`) across 13 test files |
| `npm run build` | **PASS (exit 0)** | `99 modules transformed`, built in `4.53s` |
| `compile_applet` | Checked at final turn | Expected PASS |
| `lint_applet` | **FAIL (expected — missing script)** | `error: Script not found "lint"` (`package.json` has no `"lint"` script) |
| `npm run verify` | **FAIL (expected — baseline drift)** | `MANIFEST.txt` reports 17 changed baseline files; do not overwrite until reconciled with GitHub |

---

## 2. Production Build Bundle Breakdown (`vite.config.ts` Chunk Split)
Before Part 3, Vite emitted one single `1,318.49 kB` JS bundle. After adding `rollupOptions.output.manualChunks: { three: ['three'] }`:
- `dist/index.html` — `0.53 kB` (gzip `0.32 kB`)
- `dist/assets/index-EXR-1m2b.css` — `8.11 kB` (gzip `2.22 kB`)
- `dist/assets/web-B1iGdUbp.js` — `0.96 kB` (gzip `0.43 kB`)
- `dist/assets/three-BOzJ0kFL.js` — `513.65 kB` (gzip `128.92 kB`)
- `dist/assets/index-hxJu7pMT.js` — `809.45 kB` (gzip `248.11 kB`)

*(Vite still emits a >500 kB chunk-size warning for `three` and `index`; splitting `islandScene.ts` is recommended in P3-01.)*

---

## 3. New Tests Added Across Parts 2 & 3
- **`tests/part2_integration.test.ts` (4 tests):**
  - `WORLD.islandRadius` aligned with `EXPANDED_ISLAND_RADIUS = 380`.
  - Unified Army Camp guards damage, defeat, and patrol position sync.
  - `GameplayManager` `SaveSection` round-trip & malformed payload rejection.
  - `combatResolver` range falloff, cover blocking, lethal events, move penalty, and `CombatEventDispatcher` integration.
- **`tests/part3_qa.test.ts` (3 tests):**
  - Player `health`/`armor` 40% damage absorption, heal clamping, lethal defeat, no-revive-on-heal, and `respawnPlayer()`.
  - Starvation (`hunger <= 0`) and dehydration (`thirst <= 0`) gradual HP drain while alive.
  - Save/load persistence of `health`, `armor`, and `alive` across `GameplayManager` `SaveSection`.
- **Note on earlier test fix:** `tests/combat-architecture.test.ts` had inverted `'front'`/`'back'` expectations vs `classifyHitSide` (target facing `-Z` at `yaw = 0`, bullet traveling `+Z` hits `'front'`); fixed and passing.
- **Tooling Note:** `node --test --import tsx` fails in this environment (`Cannot find package 'tsx'`); run tests directly with `npm test` (native Node v22 test runner).

---

## 4. Honest QA Gaps — NOT Executed in This Environment
The following **were NOT run** and **must NOT be claimed as verified**:
1. **Live Browser Visual QA:** No automated visual screenshots or manual interactive playthrough were executed on terrain, Sitakunda waterfall, jungle density, roads, rain/lightning, hit reactions, death poses, combat VFX, or mobile HUD layout.
2. **Physical Mobile Device Benchmarking (3–5 GB RAM Android):** No Capacitor Android build was installed or profiled on real hardware for FPS, frame pacing, draw calls, memory usage, or thermal throttling.
3. **Real Audio File Playback:** `0/37` WAV files exist in `public/audio/`; only Web Audio procedural synth fallbacks exist.
4. **Git / Remote CI Checks:** No `.git` repository, `gh` CLI, or GitHub credentials exist in this container.
5. **Multiplayer Load / Sync Testing:** No server-authoritative multiplayer backend exists yet.
