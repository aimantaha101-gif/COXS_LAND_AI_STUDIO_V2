// Pure input math helpers shared between UI controls and unit tests.
export type InputVec2 = { x: number; z: number };

/** Applies a radial deadzone and clamps stick magnitude to [0, 1]. */
export function normalizeStick(rawX: number, rawY: number, maxRadius: number, deadzone = 0.12): InputVec2 {
  if (!(maxRadius > 0) || !Number.isFinite(rawX) || !Number.isFinite(rawY)) {
    return { x: 0, z: 0 };
  }
  const nx = rawX / maxRadius;
  const ny = rawY / maxRadius;
  const mag = Math.hypot(nx, ny);
  if (mag < deadzone) return { x: 0, z: 0 };
  const clamped = Math.min(mag, 1);
  const rescaled = (clamped - deadzone) / (1 - deadzone);
  const scale = rescaled / mag;
  return { x: nx * scale, z: ny * scale };
}

/**
 * Converts screen-relative movement input (x = right, z = down/back)
 * into world-space XZ using the camera's horizontal yaw angle.
 */
export function rotateInputByYaw(moveX: number, moveZ: number, cameraYaw: number): InputVec2 {
  const len = Math.hypot(moveX, moveZ);
  if (len < 1e-6) return { x: 0, z: 0 };
  const nx = len > 1 ? moveX / len : moveX;
  const nz = len > 1 ? moveZ / len : moveZ;
  const cos = Math.cos(cameraYaw);
  const sin = Math.sin(cameraYaw);
  return {
    x: nx * cos + nz * sin,
    z: -nx * sin + nz * cos,
  };
}
