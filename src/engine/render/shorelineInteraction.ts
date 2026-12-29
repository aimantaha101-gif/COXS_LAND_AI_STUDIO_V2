// Dynamic Shoreline & Wet Sand Interaction System for COX'S LAND:
// - Bakes a high-resolution world-space bed height/depth DataTexture (256x256)
// - Shares a single synchronized swash wave-front equation & uniforms between:
//     (a) waterSurface.ts (advancing ocean edge & moving surf foam)
//     (b) materialLibrary.ts (darkening, smoothing, reflective wet sand & drying tail)
// - Continuous animated wet -> damp -> dry cycle following real wave pulses.
// Only src/engine/render imports Three.js.
import * as THREE from 'three';

export const SHORELINE_WORLD_SIZE = 1040;
export const SHORELINE_TEX_RES = 256;

export type ShorelineUniforms = {
  uShoreTime: { value: number };
  uShoreHeightMap: { value: THREE.DataTexture };
  uShoreWorldSize: { value: number };
  uSwashStrength: { value: number };
  uWaveDetail: { value: number };
  uWindStrength: { value: number };
};

/**
 * Shared GLSL snippet included by both the ocean shader and the terrain wet-sand shader
 * so water run-up, foam crest, and dark glossy wet sand stay strictly synchronized.
 */
export const SHORELINE_GLSL_HELPERS = /* glsl */ `
uniform float uShoreTime;
uniform sampler2D uShoreHeightMap;
uniform float uShoreWorldSize;
uniform float uSwashStrength;

float slHash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float slNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(slHash(i), slHash(i + vec2(1.0, 0.0)), u.x),
    mix(slHash(i + vec2(0.0, 1.0)), slHash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

// Returns bed height in meters (-14 .. +14) from the baked shoreline heightmap.
// Red channel stores normalized height; Green channel stores local coastal slope magnitude.
vec2 sampleShoreBed(vec2 worldXZ) {
  vec2 uv = (worldXZ + vec2(uShoreWorldSize * 0.5)) / uShoreWorldSize;
  float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
  vec4 tex = texture2D(uShoreHeightMap, clamp(uv, 0.0, 1.0));
  float bedY = mix(-14.0, tex.r * 28.0 - 14.0, inside);
  float slope = tex.g * inside;
  return vec2(bedY, slope);
}

// Asymmetric swash pulse: quick surge up the beach, slower smooth retreat down the sand.
// Returns x = current water run-up height (m), y = recent peak wetness reach (m), z = surge phase [0..1].
vec3 evalShoreSwash(vec2 worldXZ) {
  float coastNoise = slNoise(worldXZ * 0.022) * 1.9 + slNoise(worldXZ * 0.065) * 0.65;
  float phase = fract((uShoreTime * 0.165) + coastNoise * 0.24 + (worldXZ.x * 0.0042 + worldXZ.y * 0.0031));
  // Fast advancing wave front (0 -> 0.28), lingering apex, slower receding tail (0.28 -> 1.0).
  float rush = smoothstep(0.0, 0.26, phase);
  float retreat = 1.0 - smoothstep(0.26, 0.94, phase);
  float activeWave = rush * retreat;
  float runup = (activeWave * 0.88 - 0.16) * uSwashStrength;

  // Secondary slower tide-envelope pulse to produce natural irregular drying bands.
  float env = 0.5 + 0.5 * sin(uShoreTime * 0.34 + coastNoise * 1.4);
  float wetReach = max(runup, (0.48 + env * 0.34) * uSwashStrength);

  // Drying memory factor within the cycle (1 right as wave crests, fades slowly as sand drains).
  float dryDecay = mix(0.38, 1.0, 1.0 - smoothstep(0.22, 0.98, phase));
  return vec3(runup, wetReach, dryDecay);
}
`;

export type ShorelineSystem = {
  uniforms: ShorelineUniforms;
  heightTexture: THREE.DataTexture;
  update: (timeSec: number, windStrength: number) => void;
  setWaveDetail: (detail: number) => void;
  dispose: () => void;
};

/**
 * Bakes a 256x256 shoreline height + gradient DataTexture from terrainHeightAt(x, z).
 * Red = bed height normalized across [-14m, +14m].
 * Green = coastal slope magnitude (drives breaking foam on steep rocks & reef shelves).
 */
export function createShorelineInteraction(
  heightAt: (x: number, z: number) => number,
  worldSize = SHORELINE_WORLD_SIZE,
  resolution = SHORELINE_TEX_RES,
): ShorelineSystem {
  const data = new Uint8Array(resolution * resolution * 4);
  const heights = new Float32Array(resolution * resolution);

  for (let iy = 0; iy < resolution; iy++) {
    const z = (iy / (resolution - 1) - 0.5) * worldSize;
    for (let ix = 0; ix < resolution; ix++) {
      const x = (ix / (resolution - 1) - 0.5) * worldSize;
      heights[iy * resolution + ix] = heightAt(x, z);
    }
  }

  for (let iy = 0; iy < resolution; iy++) {
    const ym = Math.max(0, iy - 1);
    const yp = Math.min(resolution - 1, iy + 1);
    for (let ix = 0; ix < resolution; ix++) {
      const xm = Math.max(0, ix - 1);
      const xp = Math.min(resolution - 1, ix + 1);

      const h = heights[iy * resolution + ix];
      const normH = Math.max(0, Math.min(1, (h + 14.0) / 28.0));

      const dhdx = Math.abs(heights[iy * resolution + xp] - heights[iy * resolution + xm]);
      const dhdz = Math.abs(heights[yp * resolution + ix] - heights[ym * resolution + ix]);
      const slope = Math.max(0, Math.min(1, Math.hypot(dhdx, dhdz) / 3.8));

      // Blue channel flags rocky/emergent intertidal contact zones around sea level.
      const intertidal = h > -1.8 && h < 1.8 && slope > 0.14 ? Math.min(1, slope * 2.2) : 0;

      const idx = (iy * resolution + ix) * 4;
      data[idx] = Math.round(normH * 255);
      data[idx + 1] = Math.round(slope * 255);
      data[idx + 2] = Math.round(intertidal * 255);
      data[idx + 3] = 255;
    }
  }

  const heightTexture = new THREE.DataTexture(data, resolution, resolution, THREE.RGBAFormat);
  heightTexture.magFilter = THREE.LinearFilter;
  heightTexture.minFilter = THREE.LinearFilter;
  heightTexture.wrapS = THREE.ClampToEdgeWrapping;
  heightTexture.wrapT = THREE.ClampToEdgeWrapping;
  heightTexture.colorSpace = THREE.NoColorSpace;
  heightTexture.needsUpdate = true;

  const uniforms: ShorelineUniforms = {
    uShoreTime: { value: 0 },
    uShoreHeightMap: { value: heightTexture },
    uShoreWorldSize: { value: worldSize },
    uSwashStrength: { value: 1.0 },
    uWaveDetail: { value: 1.0 },
    uWindStrength: { value: 0.45 },
  };

  return {
    uniforms,
    heightTexture,
    update(timeSec: number, windStrength: number): void {
      uniforms.uShoreTime.value = timeSec;
      uniforms.uWindStrength.value = windStrength;
      uniforms.uSwashStrength.value = 0.85 + Math.min(0.6, windStrength * 0.65);
    },
    setWaveDetail(detail: number): void {
      uniforms.uWaveDetail.value = detail;
    },
    dispose(): void {
      heightTexture.dispose();
    },
  };
}
