# COX'S LAND — RUN & Auto-Run Movement System Master Specification

> **MANDATORY READ BEFORE EDITING MOVEMENT, JOYSTICK, OR RUN CONTROLS.**
> Any future developer or AI assistant MUST read this document before modifying `src/ui/autoRunController.ts`, `src/ui/MobileControls.tsx`, `src/ui/App.tsx`, `src/ui/input.ts`, or `tests/expansion.test.ts`.
>
> **Target Approved Branch:** `feature/environment-first-22-2026-12-29` (do **not** modify or merge into `main` without explicit owner authorization).

---

## 1. Complete Intended RUN System Behavior
**`RUN` is an independent Auto-Run command — NOT a movement speed multiplier.**

Exact 6 non-negotiable behaviors:
1. **Pressing `RUN`** automatically makes the character run forward (`x = 0, z = -1, run = true, autoRunActive = true`) **without joystick input**.
2. **Touching or using the joystick** immediately **cancels Auto-Run** (`active = false, autoRunActive = false`), including dead-center touches inside the joystick deadzone (`onPointerDown`).
3. **While the joystick is being used**, the character moves **manually at normal walking speed** (`run = false`).
4. **Releasing the joystick** **stops the character** (`x = 0, z = 0, run = false`).
5. **Releasing the joystick MUST NOT automatically restart Auto-Run** (`autoRunActive` stays `false`).
6. **Pressing `RUN` again** restarts automatic forward running (`x = 0, z = -1, run = true, autoRunActive = true`).

Additional consistent rules:
- Tapping `RUN` while Auto-Run is already active toggles it off and stops movement immediately.
- Desktop keyboard directional input (`WASD` / Arrow keys) while Auto-Run is active cancels Auto-Run and yields manual control; `ShiftLeft`/`ShiftRight` sprints **only** when keyboard directional input is held (holding `Shift` alone never moves the character).
- Window `blur` / input reset calls `autoRunRef.current.reset()`, clearing Auto-Run and UI state cleanly.

---

## 2. Exact Auto-Run & Manual Joystick Transition Rules

| Current State | User Event | Next `active` | Output `(x, z, run)` | Notes |
| --- | --- | --- | --- | --- |
| Idle (`false`) | None | `false` | `(0, 0, false)` | Stationary |
| Idle (`false`) | Press `RUN` (`toggle()`) | `true` | `(0, -1, true)` | Runs straight forward relative to camera |
| Auto-Run (`true`) | Press `RUN` (`toggle()`) | `false` | `(0, 0, false)` | Stops cleanly |
| Auto-Run (`true`) | Touch joystick center (`onJoystickEngage` / `cancel()`) | `false` | `(0, 0, false)` | Cancels immediately even inside deadzone |
| Auto-Run (`true`) | Move joystick (`stickMag > 0.01`) | `false` | `(nx, nz, false)` | Cancels Auto-Run; manual **walk** speed |
| Manual Walk (`false`) | Continue dragging joystick | `false` | `(nx, nz, false)` | Walk speed even if `Shift` is held |
| Manual Walk (`false`) | Release joystick (`0, 0`) | `false` | `(0, 0, false)` | Stops; **never** restarts Auto-Run |
| Idle (`false`) | Press `RUN` again (`toggle()`) | `true` | `(0, -1, true)` | Restarts forward Auto-Run |
| Auto-Run (`true`) | Press keyboard `WASD`/Arrows | `false` | `(nx, nz, shiftHeld)` | Cancels Auto-Run; manual keyboard control |
| Idle (`false`) | Hold `Shift` with no directional input | `false` | `(0, 0, false)` | Stationary |

---

## 3. Reason for Previous Movement Bugs
There were **two** conflicting historical regressions that had to be permanently resolved:
1. **Old persistent steer-while-auto-run behavior:** An earlier version kept `active = true` while using the joystick, steering laterally and automatically resuming forward Auto-Run as soon as the player released the joystick — violating Rules #2, #3, #4, and #5.
2. **Speed-multiplier-only `RUN` regression:** A later revision converted `RUN` into a manual sprint toggle that stayed stationary (`x = 0, z = 0, run = false`) when tapped without directional input and sprinted when moving the joystick — violating Rules #1 and #3.
3. **Deadzone touch & React highlight gap:** Previously, `MobileControls` only notified the parent through `onMove(normalizeStick(...))`, so touching dead-center inside the deadzone emitted `(0, 0)` without cancelling Auto-Run; and `App.tsx` did not synchronize `autoRunActive` inside `syncInput()` when `resolve()` cancelled Auto-Run internally.

---

## 4. Technical Implementation Details
- **Single source of truth (`src/ui/autoRunController.ts`):** Pure TypeScript `AutoRunController` class (`INPUT_EPS = 0.01`) with `toggle()`, `cancel()`, `setActive()`, `reset()`, `isActive()`, and `resolve(stick, keyboard, shiftHeld)`. Zero React/DOM/Three.js dependencies so it unit-tests directly in Node.
- **Immediate deadzone cancellation (`src/ui/MobileControls.tsx`):** Added optional `onJoystickEngage?: () => void` prop called inside `handleStickDown` right before `updateStick(...)` so **any** pointerdown on the joystick cancels Auto-Run immediately, even inside the deadzone. Updated `RUN` button `aria-label` to `'Auto-running forward (tap to stop)' : 'Tap to auto-run forward'`.
- **Single synchronized UI state (`src/ui/App.tsx`):**
  - Added `handleJoystickEngage` invoking `autoRunRef.current.cancel()`, updating `setAutoRunActive(false)`, and calling `syncInput()`.
  - Synchronized `setAutoRunActive((prev) => (prev === resolved.autoRunActive ? prev : resolved.autoRunActive))` inside `syncInput()` so the `RUN` button visual highlight and `aria-pressed` state always match the controller.
- **No duplicate movement pipeline:** Camera-relative rotation (`src/ui/input.ts` / `src/app.ts`), character yaw turning, collision resolution, gravity, swimming, and `PlayerSystem` (`running = moving && rt.intent.run && !inWater`) remain untouched.

---

## 5. Relevant Modified Source Files
- `src/ui/autoRunController.ts`
- `src/ui/MobileControls.tsx`
- `src/ui/App.tsx`
- `tests/expansion.test.ts`
- `docs/RUN_AUTO_RUN_SYSTEM_MASTER.md` (this file)
- `docs/SESSION_HANDOFF.md`
- `docs/DEVELOPMENT_STATUS.md`
- `AGENTS.md` (permanent reference pointer added)

---

## 6. Input Priority Rules
1. **Manual joystick directional input (`stickMag > 0.01`)** — highest priority; cancels Auto-Run, moves manually at **walk** speed (`run = false`).
2. **Manual joystick engage (`onJoystickEngage` on `pointerdown`)** — cancels Auto-Run immediately even before drag exits deadzone.
3. **Manual keyboard directional input (`keyMag > 0.01`)** — cancels Auto-Run, moves manually (`run = shiftHeld`).
4. **Auto-Run (`active === true` with no manual input)** — automatic forward run (`x = 0, z = -1, run = true`).
5. **Idle (`active === false` with no manual input)** — stationary (`x = 0, z = 0, run = false`).

---

## 7. Complete Testing Checklist
- [x] Idle stays stationary (`x = 0, z = 0, run = false, autoRunActive = false`).
- [x] Behavior 1: Pressing `RUN` runs forward (`x = 0, z = -1, run = true, autoRunActive = true`) without joystick input.
- [x] Behavior 2: Using joystick immediately cancels Auto-Run (`active = false, autoRunActive = false`).
- [x] Behavior 2 (edge case): Touching dead-center of joystick (`cancel()`) cancels Auto-Run immediately.
- [x] Behavior 3: Joystick movement stays at normal walking speed (`run = false`), even if `Shift` is held.
- [x] Behavior 4: Releasing joystick stops character (`x = 0, z = 0, run = false`).
- [x] Behavior 5: Releasing joystick does **not** restart Auto-Run (`autoRunActive = false`).
- [x] Behavior 6: Pressing `RUN` again restarts automatic forward running.
- [x] Pressing `RUN` while Auto-Run is active toggles it off cleanly.
- [x] Keyboard `WASD`/Arrows walk normally; `Shift` sprints while moving; `Shift` alone stays stationary.
- [x] `reset()` disarms Auto-Run cleanly.
- [ ] Manual interactive touch/UI test on live mobile browser viewport (not executed in this container).
- [ ] Physical Android device testing (3–5 GB RAM) for thumb ergonomics, multi-touch pointer capture, and camera orbit coexistence.

---

## 8. Test Results & Status Matrix (Honest Reporting — 2026-12-29)
- **IMPLEMENTED:** `src/ui/autoRunController.ts`, `src/ui/MobileControls.tsx`, `src/ui/App.tsx`, `tests/expansion.test.ts`, `docs/RUN_AUTO_RUN_SYSTEM_MASTER.md`, `docs/SESSION_HANDOFF.md`, `docs/DEVELOPMENT_STATUS.md`, `AGENTS.md` pointer.
- **VERIFIED (Automated):**
  - `npm run typecheck` — exited 0.
  - `npm run typecheck:core` — exited 0.
  - `npm test` — `80/80` tests passed (`0` failed, `23.80s`), including updated `tests/expansion.test.ts` covering all 6 required behaviors + dead-center `cancel()` + keyboard/Shift cases.
  - `npm run build` — production Vite build succeeded in `5.55s` (`dist/assets/three-DfowG_iZ.js 513.66 kB`, `dist/assets/index-hVnwvs8O.js 877.81 kB`; standard >500 kB chunk-size warning).
  - `compile_applet` — executed at end of turn.
- **PARTIALLY VERIFIED:** React `onJoystickEngage` pointerdown wiring & `RUN` button highlight synchronization verified via TypeScript compilation and code review, **not** yet interactively clicked in a live mobile browser.
- **PENDING:**
  - Live browser visual/touch verification of all 6 behaviors and simultaneous joystick + camera drag.
  - Physical 3–5 GB RAM Android device testing.
  - Optional `"lint"` script in `package.json` (`lint_applet` exits `1`: `Script not found "lint"`).
- **BLOCKED:**
  - **Git / GitHub commit, push, branch verification (`feature/environment-first-22-2026-12-29`), commit hash/URL, and GitHub Actions verification** could **not** be executed inside this container because no `.git` repository, `gh` CLI, or GitHub credentials exist here. Changes are saved locally on disk only.

---

## 9. Exact Future Development Requirements
- Any future crouch/prone/ADS, vehicle entry, swim dash, or combat stagger state must preserve all 6 Auto-Run rules above.
- If adding multi-touch controls or controller/gamepad support, route stick engagement through `AutoRunController.cancel()` and keep `setAutoRunActive` synced to `resolved.autoRunActive`.
- Do not add a second competing `isAutoRunning` boolean outside `AutoRunController`.
- Keep all movement math camera-relative inside `src/app.ts` / `src/ui/input.ts` and keep `src/ui/autoRunController.ts` pure TypeScript for Node unit testing.

---

## 10. WARNING — DO NOT REINTRODUCE SPEED-MULTIPLIER-ONLY `RUN`
> **CRITICAL DO NOT REVERT:**
> Never turn `RUN` back into a manual sprint speed multiplier that requires holding the joystick to move, and never make the joystick steer inside Auto-Run and resume forward running upon release.
>
> **`RUN` MUST ALWAYS remain an independent Auto-Run forward command that cancels permanently on joystick touch/use (returning to normal walking speed) until `RUN` is pressed again.**
