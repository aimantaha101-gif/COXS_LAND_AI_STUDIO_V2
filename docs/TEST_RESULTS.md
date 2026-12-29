# Test results: 2026-12-28

Environment: Node 22.24.0, TypeScript 6.0.3, Vite 7.x.

| Check | Result |
| --- | --- |
| Full type-check (`npm run typecheck`) | Passed |
| Core type-check (`npm run typecheck:core`) | Passed |
| Unit tests (`npm test`, core + P02 + P03 + P04 + expansion v0.5.0 + env v0.6.0) | 34 passed, 0 failed |
| Production build (`vite build` via `compile_applet`) | Passed |
| `lint_applet` | No `lint` script configured in `package.json` |
| Visual browser / mobile touch / Android 30 FPS / APK | Not run |
