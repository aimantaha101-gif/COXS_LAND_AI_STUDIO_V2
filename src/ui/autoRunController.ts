// Independent Auto-Run controller for mobile and desktop.
// See docs/RUN_AUTO_RUN_SYSTEM_MASTER.md before modifying this behavior.
// Pure TypeScript helper so input logic can be unit-tested directly in Node.
import type { InputVec2 } from './input.ts';

export type AutoRunResult = {
  x: number;
  z: number;
  run: boolean;
  autoRunActive: boolean;
};

const INPUT_EPS = 0.01;

export class AutoRunController {
  private active = false;

  isActive(): boolean {
    return this.active;
  }

  toggle(): boolean {
    this.active = !this.active;
    return this.active;
  }

  /** Cancels Auto-Run immediately (e.g., on joystick touchstart/pointerdown even inside deadzone). */
  cancel(): boolean {
    const wasActive = this.active;
    this.active = false;
    return wasActive;
  }

  setActive(next: boolean): void {
    this.active = next;
  }

  reset(): void {
    this.active = false;
  }

  /**
   * Resolves final screen-space movement (x = right, z = down/back) BEFORE
   * camera-relative rotation is applied once inside src/app.ts.
   *
   * Rules (independent Auto-Run command — NOT a speed multiplier):
   * 1. Pressing RUN activates Auto-Run and moves forward automatically (x = 0, z = -1, run = true).
   * 2. Touching or using the joystick immediately cancels Auto-Run (active = false).
   * 3. While the joystick is being used, movement is manual at normal walking speed (run = false).
   * 4. Releasing the joystick stops the character (x = 0, z = 0, run = false).
   * 5. Releasing the joystick NEVER automatically restarts Auto-Run.
   * 6. Pressing RUN again restarts automatic forward running.
   */
  resolve(stick: InputVec2, keyboard: InputVec2, shiftHeld: boolean): AutoRunResult {
    const stickMag = Math.hypot(stick.x, stick.z);
    const keyMag = Math.hypot(keyboard.x, keyboard.z);
    const hasStick = stickMag > INPUT_EPS;
    const hasKey = keyMag > INPUT_EPS;

    // Input priority: any manual joystick or keyboard directional input cancels Auto-Run immediately.
    if (hasStick || hasKey) {
      this.active = false;
      const manual = hasStick ? stick : keyboard;
      const mag = hasStick ? stickMag : keyMag;
      const nx = mag > 1 ? manual.x / mag : manual.x;
      const nz = mag > 1 ? manual.z / mag : manual.z;
      return {
        x: nx,
        z: nz,
        // Joystick movement is always normal walking speed; keyboard retains Shift sprint.
        run: hasStick ? false : shiftHeld,
        autoRunActive: false,
      };
    }

    // No manual input: Auto-Run runs straight forward until cancelled or toggled off.
    if (this.active) {
      return {
        x: 0,
        z: -1,
        run: true,
        autoRunActive: true,
      };
    }

    // Idle: completely stationary (Shift alone never moves the character).
    return {
      x: 0,
      z: 0,
      run: false,
      autoRunActive: false,
    };
  }
}
