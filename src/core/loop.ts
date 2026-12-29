export const STEP = 1 / 30;
const MAX_STEPS = 5;

/** Fixed time step. After a long stall the backlog is dropped, not replayed. */
export class FixedStepper {
  private accumulator = 0;

  advance(elapsedSeconds: number, step: (dt: number) => void): number {
    if (!(elapsedSeconds > 0)) return 0;
    this.accumulator += elapsedSeconds;
    let steps = 0;
    while (this.accumulator >= STEP - 1e-9 && steps < MAX_STEPS) {
      step(STEP);
      this.accumulator -= STEP;
      steps++;
    }
    if (steps === MAX_STEPS) this.accumulator = 0;
    return steps;
  }

  reset(): void {
    this.accumulator = 0;
  }
}
