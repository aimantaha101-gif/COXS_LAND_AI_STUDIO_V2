// High-detail Procedural PBR Material & Layered Beach Sand Library for COX'S LAND:
// - Fine-grain sand albedo, linear tangent-space normalMap (with wind ripples!), & roughnessMap
// - Dynamic wet-sand shoreline shader (onBeforeCompile) strictly synchronized with waterSurface.ts
//   via shorelineInteraction.ts:
//     * Dry sand: warm golden beige, granular quartz sparkle, rough (0.93)
//     * Damp sand: darker compact sand receding behind waves, semi-smooth (0.42)
//     * Wet sand: dark brownish-beige thin water film, smooth & reflective (0.14) + Fresnel sheen
// - Weathered coastal rock PBR textures with dynamic intertidal wetness band
// Zero external/unlicensed assets — 100% procedural, offline, and mobile-optimized.
// Only src/engine/render imports Three.js.
import * as THREE from 'three';
import { SHORELINE_GLSL_HELPERS, type ShorelineSystem } from './shorelineInteraction.ts';

function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function tileableNoise(x: number, y: number, period: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const x0 = ((xi % period) + period) % period;
  const x1 = (x0 + 1) % period;
  const y0 = ((yi % period) + period) % period;
  const y1 = (y0 + 1) % period;
  const a = hash2(x0, y0);
  const b = hash2(x1, y0);
  const c = hash2(x0, y1);
  const d = hash2(x1, y1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function buildNormalFromHeight(height: Float32Array, size: number, strength: number): Uint8Array {
  const out = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const dx = (height[y * size + xp] - height[y * size + xm]) * strength;
      const dy = (height[yp * size + x] - height[ym * size + x]) * strength;
      const invLen = 1 / Math.hypot(dx, dy, 1);
      const nx = -dx * invLen;
      const ny = -dy * invLen;
      const nz = invLen;
      const i = (y * size + x) * 4;
      out[i] = Math.round((nx * 0.5 + 0.5) * 255);
      out[i + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      out[i + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      out[i + 3] = 255;
    }
  }
  return out;
}

export type PBRTextureSet = {
  map: THREE.DataTexture;
  normalMap: THREE.DataTexture;
  roughnessMap: THREE.DataTexture;
  dispose: () => void;
};

/**
 * Generates seamless tileable beach sand & coastal terrain micro-detail PBR maps:
 * fine quartz grain, wind-swept sand ripples, subtle tonal patches, normal & roughness maps.
 */
export function createBeachSandPBRTextures(maxAnisotropy: number, repeat = 48): PBRTextureSet {
  const size = 256;
  const height = new Float32Array(size * size);
  const albedo = new Uint8Array(size * size * 4);
  const rough = new Uint8Array(size * size * 4);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      // Subtle wind-formed ripples (seamless periodic sine warped by low-freq noise).
      const warp = tileableNoise(u * 6, v * 6, 6) * 0.9;
      const ripple = Math.sin((u * 10 + v * 3 + warp) * Math.PI * 2) * 0.5 + 0.5;
      const fine = hash2(x * 1.13, y * 1.71);
      const med = tileableNoise(u * 18, v * 18, 18);
      const quartz = fine > 0.955 ? 0.14 : 0;

      const h = ripple * 0.36 + med * 0.34 + fine * 0.3;
      height[y * size + x] = h;

      // Subtle warm neutral multiplicative micro-albedo so terrain vertex colors stay accurate.
      const lum = Math.min(255, Math.max(0, Math.round((0.8 + med * 0.12 + fine * 0.08 + ripple * 0.05 + quartz) * 255)));
      const i = (y * size + x) * 4;
      albedo[i] = lum;
      albedo[i + 1] = Math.min(255, Math.round(lum * 0.985));
      albedo[i + 2] = Math.min(255, Math.round(lum * 0.95));
      albedo[i + 3] = 255;

      // Slightly smoother on ripple crests & bright quartz grains; rougher in troughs.
      const rVal = Math.min(255, Math.max(0, Math.round((0.94 - ripple * 0.09 - quartz * 0.55 - (fine - 0.5) * 0.06) * 255)));
      rough[i] = rVal;
      rough[i + 1] = rVal;
      rough[i + 2] = rVal;
      rough[i + 3] = 255;
    }
  }

  const normalBytes = buildNormalFromHeight(height, size, 2.35);

  const setup = (tex: THREE.DataTexture, isSrgb: boolean) => {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat, repeat);
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy = maxAnisotropy;
    tex.colorSpace = isSrgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  const map = setup(new THREE.DataTexture(albedo, size, size, THREE.RGBAFormat), true);
  const normalMap = setup(new THREE.DataTexture(normalBytes, size, size, THREE.RGBAFormat), false);
  const roughnessMap = setup(new THREE.DataTexture(rough, size, size, THREE.RGBAFormat), false);

  return {
    map,
    normalMap,
    roughnessMap,
    dispose(): void {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/**
 * Seamless weathered coastal rock PBR texture set (mineral grain, stratified cracks, roughness).
 */
export function createCoastalRockPBRTextures(maxAnisotropy: number, repeat = 2): PBRTextureSet {
  const size = 256;
  const height = new Float32Array(size * size);
  const albedo = new Uint8Array(size * size * 4);
  const rough = new Uint8Array(size * size * 4);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const n1 = tileableNoise(u * 8, v * 8, 8);
      const n2 = tileableNoise(u * 20, v * 20, 20);
      const strata = Math.sin((v * 7 + n1 * 0.65) * Math.PI * 2) * 0.5 + 0.5;
      const pit = hash2(x * 0.77, y * 1.13);
      const crack = Math.abs(n1 - 0.5) < 0.045 ? -0.22 : 0;

      const h = Math.max(0, Math.min(1, n1 * 0.4 + n2 * 0.28 + strata * 0.24 + pit * 0.12 + crack));
      height[y * size + x] = h;

      const base = Math.round(Math.max(0.32, Math.min(0.98, 0.58 + h * 0.34 + crack * 0.5)) * 255);
      const i = (y * size + x) * 4;
      albedo[i] = base;
      albedo[i + 1] = Math.min(255, Math.round(base * 0.98));
      albedo[i + 2] = Math.min(255, Math.round(base * 0.92));
      albedo[i + 3] = 255;

      const rv = Math.round(Math.max(0.55, Math.min(0.98, 0.92 - strata * 0.12 + crack * 0.2)) * 255);
      rough[i] = rv;
      rough[i + 1] = rv;
      rough[i + 2] = rv;
      rough[i + 3] = 255;
    }
  }

  const normalBytes = buildNormalFromHeight(height, size, 3.6);
  const setup = (tex: THREE.DataTexture, isSrgb: boolean) => {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat, repeat);
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy = maxAnisotropy;
    tex.colorSpace = isSrgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  const map = setup(new THREE.DataTexture(albedo, size, size, THREE.RGBAFormat), true);
  const normalMap = setup(new THREE.DataTexture(normalBytes, size, size, THREE.RGBAFormat), false);
  const roughnessMap = setup(new THREE.DataTexture(rough, size, size, THREE.RGBAFormat), false);

  return {
    map,
    normalMap,
    roughnessMap,
    dispose(): void {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/**
 * Generates seamless tileable tropical soil micro-detail PBR maps (256x256):
 * organic soil clumps, fine gravel & tiny pebbles, dry-earth hairline cracks,
 * subtle crevice AO, tangent-space normalMap, and roughnessMap.
 */
export function createSoilDetailPBRTextures(maxAnisotropy: number, repeat = 40): PBRTextureSet {
  const size = 256;
  const height = new Float32Array(size * size);
  const albedo = new Uint8Array(size * size * 4);
  const rough = new Uint8Array(size * size * 4);

  // Precompute deterministic tiny pebble centers (wrapping seamlessly across [0,1]).
  const pebbleCount = 54;
  const pebbles: Array<{ u: number; v: number; r: number; lum: number }> = [];
  for (let p = 0; p < pebbleCount; p++) {
    pebbles.push({
      u: hash2(p * 3.17, 1.9),
      v: hash2(p * 5.73, 4.1),
      r: 0.012 + hash2(p * 7.91, 2.3) * 0.022,
      lum: 0.72 + hash2(p * 2.13, 8.7) * 0.28,
    });
  }

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const clod1 = tileableNoise(u * 6, v * 6, 6);
      const clod2 = tileableNoise(u * 14, v * 14, 14);
      const fine = hash2(x * 1.37 + 19.3, y * 1.91 + 7.7);

      // Subtle dry-soil fissure cracks where low-frequency noise crosses ridge seams.
      const crackField = tileableNoise(u * 9 + clod1 * 0.45, v * 9 - clod1 * 0.35, 9);
      const crack = Math.max(0, 1.0 - Math.abs(crackField - 0.5) * 28.0);
      const crackDepth = crack * crack * 0.34;

      // Embedded gravel & tiny rounded pebbles.
      let pebH = 0;
      let pebMask = 0;
      let pebLum = 1.0;
      for (let p = 0; p < pebbleCount; p++) {
        const pb = pebbles[p];
        let du = Math.abs(u - pb.u);
        let dv = Math.abs(v - pb.v);
        if (du > 0.5) du = 1.0 - du;
        if (dv > 0.5) dv = 1.0 - dv;
        const d = Math.hypot(du, dv) / pb.r;
        if (d < 1.0) {
          const bump = Math.sqrt(1.0 - d * d);
          if (bump > pebH) {
            pebH = bump;
            pebMask = 1.0 - smoothstepLocal(0.75, 1.0, d);
            pebLum = pb.lum;
          }
        }
      }

      const h = Math.max(
        0,
        Math.min(1, clod1 * 0.38 + clod2 * 0.28 + fine * 0.18 + pebH * 0.34 - crackDepth),
      );
      height[y * size + x] = h;

      // Neutral earth-tinted multiplicative micro-albedo (preserves rich vertex soil colors).
      // Cracks darken subtly for crisp baked crevice AO; pebbles read slightly cooler mineral tone.
      const baseLum = Math.max(0.45, Math.min(1.06, 0.78 + h * 0.22 - crackDepth * 0.55));
      const rCol = pebMask > 0.1 ? baseLum * (1 - pebMask * 0.45) + pebLum * pebMask * 0.42 : baseLum * 1.01;
      const gCol = pebMask > 0.1 ? baseLum * (1 - pebMask * 0.45) + pebLum * pebMask * 0.41 : baseLum * 0.98;
      const bCol = pebMask > 0.1 ? baseLum * (1 - pebMask * 0.45) + pebLum * pebMask * 0.40 : baseLum * 0.93;

      const i = (y * size + x) * 4;
      albedo[i] = Math.round(Math.max(0, Math.min(1, rCol)) * 255);
      albedo[i + 1] = Math.round(Math.max(0, Math.min(1, gCol)) * 255);
      albedo[i + 2] = Math.round(Math.max(0, Math.min(1, bCol)) * 255);
      albedo[i + 3] = 255;

      // Rough dry loam (0.94), deeper cracks ultra-matte (0.99), worn pebbles slightly smoother (0.64).
      const rBase = 0.95 - pebMask * 0.28 - (clod2 - 0.5) * 0.06 + crackDepth * 0.12;
      const rv = Math.round(Math.max(0.58, Math.min(0.99, rBase)) * 255);
      rough[i] = rv;
      rough[i + 1] = rv;
      rough[i + 2] = rv;
      rough[i + 3] = 255;
    }
  }

  const normalBytes = buildNormalFromHeight(height, size, 3.85);
  const setup = (tex: THREE.DataTexture, isSrgb: boolean) => {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat, repeat);
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy = Math.max(1, Math.min(4, maxAnisotropy));
    tex.colorSpace = isSrgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  const map = setup(new THREE.DataTexture(albedo, size, size, THREE.RGBAFormat), true);
  const normalMap = setup(new THREE.DataTexture(normalBytes, size, size, THREE.RGBAFormat), false);
  const roughnessMap = setup(new THREE.DataTexture(rough, size, size, THREE.RGBAFormat), false);

  return {
    map,
    normalMap,
    roughnessMap,
    dispose(): void {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}

function smoothstepLocal(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export type WeatherUniforms = {
  uRainIntensity: { value: number };
  uGroundWetness: { value: number };
  uRoadWetness: { value: number };
  uForestWetness: { value: number };
  uPuddleLevel: { value: number };
  uWeatherTime: { value: number };
  uDayRatio: { value: number };
};

export function createWeatherUniforms(): WeatherUniforms {
  return {
    uRainIntensity: { value: 0 },
    uGroundWetness: { value: 0 },
    uRoadWetness: { value: 0 },
    uForestWetness: { value: 0 },
    uPuddleLevel: { value: 0 },
    uWeatherTime: { value: 0 },
    uDayRatio: { value: 1 },
  };
}

/**
 * Builds the terrain MeshStandardMaterial with layered sand + dual-scale anti-tiled organic soil
 * detail PBR maps, dynamic wave-driven wet/damp/dry shoreline transition strictly synchronized with
 * waterSurface.ts, natural soil-vs-grass separation (no flat green carpet!), dry-soil cracks,
 * riverbank moisture darkening, reddish laterite hill soil, and per-surface monsoon wetness.
 */
export function createTerrainWetSandMaterial(
  shoreline: ShorelineSystem,
  sandTextures: PBRTextureSet,
  weather: WeatherUniforms = createWeatherUniforms(),
  soilTextures?: PBRTextureSet,
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: sandTextures.map,
    normalMap: sandTextures.normalMap,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughnessMap: sandTextures.roughnessMap,
    roughness: 1.0,
    metalness: 0.02,
  });

  const soilMap = soilTextures?.map ?? sandTextures.map;
  const soilRoughMap = soilTextures?.roughnessMap ?? sandTextures.roughnessMap;

  mat.customProgramCacheKey = () => 'coxs-terrain-soil-separation-v4';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uShoreTime = shoreline.uniforms.uShoreTime;
    shader.uniforms.uShoreHeightMap = shoreline.uniforms.uShoreHeightMap;
    shader.uniforms.uShoreWorldSize = shoreline.uniforms.uShoreWorldSize;
    shader.uniforms.uSwashStrength = shoreline.uniforms.uSwashStrength;
    shader.uniforms.uRainIntensity = weather.uRainIntensity;
    shader.uniforms.uGroundWetness = weather.uGroundWetness;
    shader.uniforms.uForestWetness = weather.uForestWetness;
    shader.uniforms.uPuddleLevel = weather.uPuddleLevel;
    shader.uniforms.uWeatherTime = weather.uWeatherTime;
    shader.uniforms.uDayRatio = weather.uDayRatio;
    shader.uniforms.uSoilDetailMap = { value: soilMap };
    shader.uniforms.uSoilRoughMap = { value: soilRoughMap };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vTerrainWorldPos;
         varying vec3 vTerrainWorldNorm;`,
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
         vTerrainWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
         vTerrainWorldNorm = normalize(mat3(modelMatrix) * objectNormal);`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vTerrainWorldPos;
         varying vec3 vTerrainWorldNorm;
         uniform float uRainIntensity;
         uniform float uGroundWetness;
         uniform float uForestWetness;
         uniform float uPuddleLevel;
         uniform float uWeatherTime;
         uniform float uDayRatio;
         uniform sampler2D uSoilDetailMap;
         uniform sampler2D uSoilRoughMap;
         ${SHORELINE_GLSL_HELPERS}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         {
           vec2 wp = vTerrainWorldPos.xz;
           vec3 swInfo = evalShoreSwash(wp);
           float elev = vTerrainWorldPos.y;
           float slopeAmt = clamp(1.0 - vTerrainWorldNorm.y, 0.0, 1.0);

           float grainMask = slNoise(wp * 0.45);
           float patchNoise = slNoise(wp * 0.09);
           float macroNoise = slNoise(wp * 0.024 + vec2(3.7, -5.2));
           float mudPatch = slNoise(wp * 0.16 + vec2(17.3, 9.1));
           float microBreak = slNoise(wp * 0.72 + vec2(-8.1, 4.4));

           // Dual-scale rotated soil detail sampling to eliminate repeating texture grids.
           vec2 uvSoilA = wp * 0.135;
           vec2 uvSoilB = mat2(0.80, -0.60, 0.60, 0.80) * wp * 0.041 + vec2(0.37, 0.61);
           vec3 soilTexA = texture2D(uSoilDetailMap, uvSoilA).rgb;
           vec3 soilTexB = texture2D(uSoilDetailMap, uvSoilB).rgb;
           float detailFade = 1.0 - smoothstep(26.0, 115.0, distance(cameraPosition, vTerrainWorldPos));
           vec3 soilTexBlend = mix(soilTexB, mix(soilTexA, soilTexB, 0.36), detailFade * 0.78);

           // Dynamic wet front follows the advancing wave pulse on coastal sand.
           float activeWet = smoothstep(swInfo.x + 0.14, swInfo.x - 0.12, elev);
           float dampBand = smoothstep(swInfo.y + 0.28, swInfo.x - 0.08, elev) * swInfo.z;
           float wetAmt = clamp(max(activeWet, dampBand * 0.72), 0.0, 1.0);
           float isBeachZone = smoothstep(1.9, 0.3, elev);
           float finalWet = wetAmt * isBeachZone;

           vec3 dryShift = mix(vec3(1.03, 0.99, 0.93), vec3(0.95, 0.91, 0.84), grainMask * 0.45);
           vec3 wetTint = mix(vec3(0.68, 0.61, 0.52), vec3(0.46, 0.40, 0.34), activeWet);
           diffuseColor.rgb *= mix(dryShift, wetTint, finalWet);

           // Inland soil-vs-grass separation (keep real textured earth visibly dominant between grass clusters!).
           float isInland = smoothstep(1.55, 3.4, elev);
           float isHillRed = smoothstep(7.5, 22.0, elev) * smoothstep(0.06, 0.30, slopeAmt) * smoothstep(0.32, 0.72, macroNoise);
           float isRockFace = smoothstep(0.24, 0.50, slopeAmt) * smoothstep(2.4, 7.0, elev);
           float soilMask = isInland * (1.0 - isRockFace * 0.75);

           // Apply organic dual-scale soil clumps/pebbles/gravel/crevice AO without touching beach sand.
           diffuseColor.rgb *= mix(vec3(1.0), soilTexBlend * 1.12, soilMask * 0.92);

           // Subtle multi-tone earth variation: dark humus, warm loam, light tan/ochre, reddish hill earth.
           vec3 ochreSoil = vec3(0.58, 0.48, 0.34);
           vec3 darkHumus = vec3(0.24, 0.19, 0.13);
           vec3 redEarth = vec3(0.48, 0.29, 0.20);
           vec3 earthTone = mix(ochreSoil, darkHumus, smoothstep(0.28, 0.74, macroNoise));
           diffuseColor.rgb = mix(diffuseColor.rgb, earthTone * soilTexBlend * 1.05, soilMask * (0.28 + microBreak * 0.14) * (1.0 - isRockFace));
           diffuseColor.rgb = mix(diffuseColor.rgb, redEarth * soilTexBlend * 1.08, isHillRed * 0.48);

           // Irregular dry-soil micro-cracks visible on dry exposed earth, vanishing as rain wets ground.
           float dryCrackMask = soilMask * (1.0 - clamp(uGroundWetness * 1.6, 0.0, 1.0)) * smoothstep(0.22, 0.05, slopeAmt);
           if (dryCrackMask > 0.02) {
             float cF = slNoise(wp * 1.45 + vec2(patchNoise * 2.1, -patchNoise * 1.7));
             float crackLine = smoothstep(0.055, 0.0, abs(cF - 0.5));
             diffuseColor.rgb *= 1.0 - crackLine * 0.24 * dryCrackMask * detailFade;
           }

           // Subtle soft ground moss tint strictly in irregular pockets matching meadow grass clusters
           // (keeps exposed brown/tan soil clearly visible everywhere around & between clusters!).
           float grassPocket = smoothstep(0.52, 0.84, patchNoise * 0.72 + microBreak * 0.28)
                             * smoothstep(0.26, 0.08, slopeAmt)
                             * smoothstep(2.1, 4.2, elev)
                             * smoothstep(22.0, 11.0, elev);
           vec3 mossUnder = vec3(0.26, 0.34, 0.16);
           diffuseColor.rgb = mix(diffuseColor.rgb, mossUnder * (0.78 + soilTexBlend.g * 0.35), grassPocket * 0.34);

           // Natural shoreline/riverbank capillary moisture band (darker damp soil near streams even on dry days).
           float riverMoist = smoothstep(2.8, 0.55, elev) * isInland * 0.55;
           diffuseColor.rgb *= mix(1.0, 0.74, riverMoist);

           // Damp moss & rock crevice contrast near Sitakunda waterfall and eroded mountain slopes.
           float wfDist = length(wp - vec2(124.0, -174.0));
           float wfMoss = smoothstep(52.0, 14.0, wfDist) * smoothstep(0.6, 4.5, elev);
           diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.20, 0.33, 0.16), wfMoss * 0.34);
           float gullyAO = mix(0.86, 1.05, slNoise(wp * 0.045));
           diffuseColor.rgb *= mix(1.0, gullyAO, smoothstep(4.0, 18.0, elev));

           // Shallow coastal seabed sand-ripple sun caustics (submerged Bay of Bengal shelf).
           if (elev < 0.06 && elev > -6.5) {
             float cDepth = clamp(-elev, 0.0, 6.5);
             float cMask = smoothstep(0.06, -0.35, elev) * smoothstep(6.5, 1.1, cDepth) * clamp(uDayRatio, 0.0, 1.0);
             float c1 = slNoise(wp * 0.48 + vec2(uShoreTime * 0.34, -uShoreTime * 0.22));
             float c2 = slNoise(wp * 0.62 + vec2(-uShoreTime * 0.29, uShoreTime * 0.38));
             float causticRidge = pow(clamp(1.0 - abs(c1 - c2) * 3.1, 0.0, 1.0), 3.0);
             float ripShade = sin((wp.x * 0.9 + wp.y * 0.55) * 1.45 + c1 * 2.2) * 0.05;
             diffuseColor.rgb += vec3(0.18, 0.36, 0.34) * causticRidge * cMask * (1.0 - uRainIntensity * 0.55);
             diffuseColor.rgb *= 1.0 + ripShade * cMask;
           }

           // Per-surface inland monsoon wetness (NEVER one uniform glossy sheen across the world!).
           if (uGroundWetness > 0.01 || uForestWetness > 0.01) {
             float isRockHigh = smoothstep(19.0, 26.0, elev);
             float isLowMud = smoothstep(9.5, 2.5, elev) * smoothstep(0.42, 0.78, mudPatch);
             diffuseColor.rgb *= mix(1.0, 0.76, uGroundWetness * isBeachZone * (1.0 - finalWet * 0.7));
             float wetInland = mix(uGroundWetness, uForestWetness, smoothstep(0.35, 0.75, patchNoise));
             diffuseColor.rgb *= mix(1.0, 0.68, wetInland * isInland * (1.0 - isRockHigh));
             vec3 mudColor = vec3(0.28, 0.22, 0.16);
             diffuseColor.rgb = mix(diffuseColor.rgb, mudColor, isLowMud * uForestWetness * 0.46);
             diffuseColor.rgb *= mix(1.0, 0.62, uGroundWetness * isRockHigh);
             float puddleMask = smoothstep(0.62, 0.82, patchNoise) * smoothstep(11.0, 2.2, elev) * uPuddleLevel;
             if (puddleMask > 0.01) {
               float rip = 0.0;
               if (uRainIntensity > 0.1) {
                 rip = sin(length(fract(wp * 0.7) - 0.5) * 28.0 - uWeatherTime * 9.0) * 0.04 * uRainIntensity;
               }
               diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.24, 0.30, 0.34) + rip, puddleMask * 0.55);
             }
           }
         }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
         {
           vec2 wpR = vTerrainWorldPos.xz;
           vec3 swR = evalShoreSwash(wpR);
           float elevR = vTerrainWorldPos.y;
           float slopeR = clamp(1.0 - vTerrainWorldNorm.y, 0.0, 1.0);
           float patchR = slNoise(wpR * 0.09);
           float mudR = slNoise(wpR * 0.16 + vec2(17.3, 9.1));
           float activeWetR = smoothstep(swR.x + 0.14, swR.x - 0.12, elevR);
           float dampBandR = smoothstep(swR.y + 0.28, swR.x - 0.08, elevR) * swR.z;
           float beachR = smoothstep(1.9, 0.3, elevR);
           float targetRough = mix(0.46, 0.14, activeWetR);
           roughnessFactor = mix(roughnessFactor, targetRough, clamp(max(activeWetR, dampBandR * 0.78), 0.0, 1.0) * beachR);

           // Blend soil pebble/loam roughness map onto inland earth.
           float isInlandR = smoothstep(1.5, 3.2, elevR);
           float soilRough = texture2D(uSoilRoughMap, wpR * 0.135).g;
           roughnessFactor = mix(roughnessFactor, soilRough, isInlandR * 0.85);

           // Natural dampness gradient along riverbanks/lowlands even before rain.
           float bankDampR = smoothstep(2.8, 0.55, elevR) * isInlandR * 0.55;
           roughnessFactor = mix(roughnessFactor, 0.42, bankDampR);

           // Per-surface monsoon roughness: dry loam (0.92) -> damp soil (0.52) -> mud (0.32) -> rocks (0.28) -> puddles (0.09).
           float isRockR = smoothstep(19.0, 26.0, elevR) + smoothstep(0.32, 0.55, slopeR) * 0.5;
           isRockR = clamp(isRockR, 0.0, 1.0);
           float isMudR = smoothstep(9.5, 2.5, elevR) * smoothstep(0.42, 0.78, mudR);
           float wetSoilR = mix(roughnessFactor, 0.50, uGroundWetness * isInlandR * (1.0 - isRockR));
           float wetSandR = mix(wetSoilR, 0.44, uGroundWetness * beachR * 0.65);
           float wetMudR = mix(wetSandR, 0.32, uForestWetness * isMudR);
           float wetRockR = mix(wetMudR, 0.28, uGroundWetness * isRockR);
           float puddleMaskR = smoothstep(0.62, 0.82, patchR) * smoothstep(11.0, 2.2, elevR) * uPuddleLevel;
           roughnessFactor = mix(wetRockR, 0.09, puddleMaskR);
         }`,
      );
  };

  return mat;
}

/**
 * Builds weathered coastal/intertidal rock material with PBR normal map, shoreline swash wetness,
 * and modest monsoon rain darkening/sheen.
 */
export function createWetCoastalRockMaterial(
  shoreline: ShorelineSystem,
  rockTextures: PBRTextureSet,
  weather: WeatherUniforms = createWeatherUniforms(),
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: rockTextures.map,
    normalMap: rockTextures.normalMap,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: rockTextures.roughnessMap,
    roughness: 0.95,
    metalness: 0.06,
  });

  mat.customProgramCacheKey = () => 'coxs-wet-rock-monsoon-v2';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uShoreTime = shoreline.uniforms.uShoreTime;
    shader.uniforms.uShoreHeightMap = shoreline.uniforms.uShoreHeightMap;
    shader.uniforms.uShoreWorldSize = shoreline.uniforms.uShoreWorldSize;
    shader.uniforms.uSwashStrength = shoreline.uniforms.uSwashStrength;
    shader.uniforms.uGroundWetness = weather.uGroundWetness;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vRockWorldPos;`,
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
         vec4 rw = vec4(transformed, 1.0);
         #ifdef USE_INSTANCING
           rw = instanceMatrix * rw;
         #endif
         vRockWorldPos = (modelMatrix * rw).xyz;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vRockWorldPos;
         uniform float uGroundWetness;
         ${SHORELINE_GLSL_HELPERS}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         {
           vec3 swRock = evalShoreSwash(vRockWorldPos.xz);
           float rockWet = max(smoothstep(swRock.y + 0.55, swRock.x - 0.15, vRockWorldPos.y), uGroundWetness * 0.65);
           diffuseColor.rgb *= mix(1.0, 0.52, rockWet);
         }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
         {
           vec3 swRockR = evalShoreSwash(vRockWorldPos.xz);
           float rockWetR = max(smoothstep(swRockR.y + 0.55, swRockR.x - 0.15, vRockWorldPos.y), uGroundWetness * 0.65);
           roughnessFactor = mix(roughnessFactor, 0.24, rockWetR);
         }`,
      );
  };

  return mat;
}

export type WetAsphaltTexInput = {
  map: THREE.Texture;
  normalMap: THREE.Texture;
  roughnessMap: THREE.Texture;
};

/**
 * Wet Bangladeshi asphalt shader driven by shared WeatherUniforms:
 * - Darkens naturally when wet without washing out lane markings
 * - Lowers roughness (0.86 -> 0.30) for realistic wet sky sheen (NOT a mirror!)
 * - Forms shallow puddles in small depression pockets with subtle animated raindrop glints
 */
export function createWetAsphaltMaterial(
  pbr: WetAsphaltTexInput,
  weather: WeatherUniforms,
  isRural = false,
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    map: pbr.map,
    normalMap: pbr.normalMap,
    normalScale: new THREE.Vector2(isRural ? 1.15 : 0.9, isRural ? 1.15 : 0.9),
    roughnessMap: pbr.roughnessMap,
    roughness: 1.0,
    metalness: isRural ? 0.02 : 0.08,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  mat.customProgramCacheKey = () => (isRural ? 'coxs-wet-rural-road-v1' : 'coxs-wet-asphalt-v1');
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uRoadWetness = weather.uRoadWetness;
    shader.uniforms.uPuddleLevel = weather.uPuddleLevel;
    shader.uniforms.uRainIntensity = weather.uRainIntensity;
    shader.uniforms.uWeatherTime = weather.uWeatherTime;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vRoadWorldPos;`,
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
         vRoadWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vRoadWorldPos;
         uniform float uRoadWetness;
         uniform float uPuddleLevel;
         uniform float uRainIntensity;
         uniform float uWeatherTime;
         float roadHash(vec2 p) {
           return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
         }
         float roadNoise(vec2 p) {
           vec2 i = floor(p);
           vec2 f = fract(p);
           f = f * f * (3.0 - 2.0 * f);
           return mix(
             mix(roadHash(i), roadHash(i + vec2(1.0, 0.0)), f.x),
             mix(roadHash(i + vec2(0.0, 1.0)), roadHash(i + vec2(1.0, 1.0)), f.x),
             f.y
           );
         }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         {
           float nPuddle = roadNoise(vRoadWorldPos.xz * 0.22);
           float puddle = smoothstep(0.60, 0.78, nPuddle) * uPuddleLevel;
           float darken = ${isRural ? 'mix(1.0, 0.62, uRoadWetness)' : 'mix(1.0, 0.54, uRoadWetness)'};
           // Preserve lane marking brightness slightly relative to dark tar.
           float luma = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
           float markPreserve = smoothstep(0.32, 0.68, luma);
           diffuseColor.rgb *= mix(darken, mix(1.0, 0.80, uRoadWetness), markPreserve * 0.75);
           if (puddle > 0.01) {
             float glint = 0.0;
             if (uRainIntensity > 0.1) {
               vec2 cell = fract(vRoadWorldPos.xz * 1.1) - 0.5;
               glint = smoothstep(0.45, 0.05, abs(length(cell) - fract(uWeatherTime * 1.8 + roadHash(floor(vRoadWorldPos.xz * 1.1))) * 0.48)) * 0.06 * uRainIntensity;
             }
             diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.20, 0.24, 0.28) + glint, puddle * ${isRural ? '0.42' : '0.38'});
           }
         }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
         {
           float nPudR = roadNoise(vRoadWorldPos.xz * 0.22);
           float pudR = smoothstep(0.60, 0.78, nPudR) * uPuddleLevel;
           float targetWet = ${isRural ? '0.44' : '0.30'};
           roughnessFactor = mix(roughnessFactor, targetWet, uRoadWetness * 0.9);
           roughnessFactor = mix(roughnessFactor, ${isRural ? '0.16' : '0.08'}, pudR);
         }`,
      );
  };

  return mat;
}
