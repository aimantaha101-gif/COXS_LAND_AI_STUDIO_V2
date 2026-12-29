# Package 02: Player Movement and Mobile Controls

## Files

| File | Purpose |
| --- | --- |
| `src/systems/player/playerSystem.ts` | Player controller (`GameSystem` + `SaveSection`), smooth acceleration/deceleration, shortest-angle turning, jump/gravity/land, basic swim state, lightweight circle collision, world bounds |
| `src/ui/input.ts` | Pure input math helpers: joystick radial deadzone/clamping and camera-relative input rotation |
| `src/ui/MobileControls.tsx` | Responsive multi-touch virtual analog joystick, toggleable `RUN` button, and `JUMP` button respecting safe-area insets |
| `src/engine/render/renderer.ts` | Frame-rate-independent smooth third-person follow/orbit camera (reused vectors), stand-in facing visor, expanded stand-in reference grid |
| `src/app.ts` | Wires `PlayerSystem` (replacing `PlayerRoster`), camera orbit angles, `move`/`jump` commands, `moveState` HUD readout, input reset on pause |
| `src/ui/App.tsx`, `src/ui/styles.css` | Keyboard controls (`WASD`/Arrows, `Shift`, `Space`, `Q`/`E`), canvas drag camera orbit, mobile control overlay |
| `tests/player.test.ts` | Unit tests for player physics, states, collisions, input math, and save compatibility |

## Controls

- **Mobile / Touch**: Left virtual joystick to move, drag anywhere on the canvas to rotate camera, `RUN` toggles sprint, `JUMP` jumps.
- **Desktop**: `WASD` / Arrow keys to move, hold `Shift` (or toggle `RUN`) to sprint, `Space` to jump, drag canvas or hold `Q`/`E` to orbit camera.

## Compatibility

- Uses existing `src/core/contracts.ts` unchanged (`Command`, `PlayerState`, `WorldQuery`, `GameEvents`).
- Keeps `saveSection.id = 'player.roster'` and `version = 1` for full compatibility with Package 01 saves.
- No Three.js, React, or DOM imports inside `src/systems/player/`.
