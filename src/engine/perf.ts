/** Rolling frame statistics over the last 60 frames. */
export class PerfMonitor {
  private frames: number[] = [];

  frame(elapsedSeconds: number): void {
    if (!(elapsedSeconds > 0)) return;
    this.frames.push(elapsedSeconds);
    if (this.frames.length > 60) this.frames.shift();
  }

  read(): { fps: number; worstMs: number } {
    if (this.frames.length === 0) return { fps: 0, worstMs: 0 };
    const total = this.frames.reduce((a, b) => a + b, 0);
    return { fps: Math.round(this.frames.length / total), worstMs: Math.round(Math.max(...this.frames) * 1000) };
  }
}

/** Frame cap with a small tolerance, so a 60 Hz screen gives a steady 30. */
export function shouldDraw(nowMs: number, lastMs: number, targetFps: number): boolean {
  return nowMs - lastMs >= 1000 / targetFps - 2;
}
