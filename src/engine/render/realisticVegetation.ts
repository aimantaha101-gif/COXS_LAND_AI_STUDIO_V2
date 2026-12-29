// Realistic Procedural Tropical Vegetation & Coastal Rock Builders for COX'S LAND:
// - GPU vertex-shader wind sway (onBeforeCompile) with per-instance world-space phase
//   so tips bend naturally while roots stay anchored firmly in the ground.
// - 6 genuinely distinct 3D ground plant geometries mapped to all 54 Bangladesh species:
//     1. coastalGrass (short V-folded curved blades)
//     2. duneRunner   (creeping beach vines & dune grass runners)
//     3. roadsideTuft (asymmetric twisted multi-height tufts)
//     4. tallReed     (tall slender arching reeds / wild grass / sedge)
//     5. fern         (sculpted pinnate radial fern fronds)
//     6. jungleClump  (layered broad curving understory blades)
// - Natural Coconut Palms (3 trunk/crown variants with root flare, irregular rings,
//   asymmetrical 14-frond 3-tier feathered crowns, drooping tips & coconut clusters)
// - Separate Realistic Jhau (Casuarina) Trees (slender forked limbs & needle sprays)
// - 4 distinct multi-octave eroded coastal boulder geometries + scattered pebble clusters
// Only src/engine/render imports Three.js.
import * as THREE from 'three';
import { JACKFRUIT_FRUIT_ANCHORS, MANGO_FRUIT_ANCHORS } from '../../systems/gameplay/fruitInteraction.ts';
import type { VegetationForm } from '../../systems/world/bangladeshGroundVegetation.ts';

export type WindUniforms = {
  uWindTime: { value: number };
  uWindPower: { value: number };
  uSunDir: { value: THREE.Vector3 };
  uDayRatio: { value: number };
  uPlayerPos: { value: THREE.Vector3 };
  uGroundWetness: { value: number };
  uRainIntensity: { value: number };
  uWaterLevel: { value: number };
};

export function createWindUniforms(): WindUniforms {
  return {
    uWindTime: { value: 0 },
    uWindPower: { value: 0.5 },
    uSunDir: { value: new THREE.Vector3(0.45, 0.72, 0.52).normalize() },
    uDayRatio: { value: 1.0 },
    uPlayerPos: { value: new THREE.Vector3(9999, -999, 9999) },
    uGroundWetness: { value: 0.0 },
    uRainIntensity: { value: 0.0 },
    uWaterLevel: { value: 0.1 },
  };
}

export type FoliageShaderOptions = {
  heightRef: number;
  amplitude: number;
  speed: number;
  key: string;
  /** Optional slower lower-trunk/bough sway for trees & tall bamboo. */
  trunkAmp?: number;
  /** Backlit subsurface sunlight transmission strength (0 disables translucency). */
  translucency?: number;
  /** Canopy/base ambient occlusion darkening strength (0..0.6). */
  aoStrength?: number;
  /** Base height where canopy AO starts fading in (world-local meters). */
  aoBaseY?: number;
  /** Warm tint mixed into backlit sunlit foliage. */
  translucencyColor?: number;
};

/**
 * Injects multi-tier world-space wind sway (slow trunk/bough bend + fast leaf flutter),
 * subtle canopy ambient occlusion, and backlit sunlight subsurface transmission into a
 * MeshStandardMaterial. Roots remain strictly pinned at height <= 0.
 */
export function applyFoliageShader(
  material: THREE.MeshStandardMaterial,
  wind: WindUniforms,
  opts: FoliageShaderOptions,
): THREE.MeshStandardMaterial {
  const trunkAmp = opts.trunkAmp ?? 0.0;
  const translucency = opts.translucency ?? 0.0;
  const aoStrength = opts.aoStrength ?? 0.0;
  const aoBaseY = opts.aoBaseY ?? 0.0;
  const transCol = new THREE.Color(opts.translucencyColor ?? 0x9dc952);

  material.customProgramCacheKey = () => opts.key;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = wind.uWindTime;
    shader.uniforms.uWindPower = wind.uWindPower;
    shader.uniforms.uSunDir = wind.uSunDir;
    shader.uniforms.uDayRatio = wind.uDayRatio;
    shader.uniforms.uWindHRef = { value: opts.heightRef };
    shader.uniforms.uWindAmp = { value: opts.amplitude };
    shader.uniforms.uWindSpeed = { value: opts.speed };
    shader.uniforms.uTrunkAmp = { value: trunkAmp };
    shader.uniforms.uTranslucency = { value: translucency };
    shader.uniforms.uTransColor = { value: transCol };
    shader.uniforms.uAoStrength = { value: aoStrength };
    shader.uniforms.uAoBaseY = { value: aoBaseY };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform float uWindTime;
         uniform float uWindPower;
         uniform float uWindHRef;
         uniform float uWindAmp;
         uniform float uWindSpeed;
         uniform float uTrunkAmp;
         uniform float uAoStrength;
         uniform float uAoBaseY;
         varying float vFoliageAo;
         varying float vFoliageHeightT;
         varying vec3 vFoliageWorldPos;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         {
           vec3 wSeed = vec3(0.0);
           #ifdef USE_INSTANCING
             wSeed = instanceMatrix[3].xyz;
           #endif
           float hFlex = clamp(transformed.y / max(0.05, uWindHRef), 0.0, 1.35);
           vFoliageHeightT = clamp((transformed.y - uAoBaseY) / max(0.35, uWindHRef - uAoBaseY), 0.0, 1.0);
           float radOut = clamp(length(transformed.xz) / max(0.6, uWindHRef * 0.45), 0.0, 1.0);
           vFoliageAo = 1.0 - uAoStrength * (1.0 - clamp(vFoliageHeightT * 0.65 + radOut * 0.55, 0.0, 1.0));

           float windScale = 0.42 + uWindPower * 0.92;
           float basePhase = dot(wSeed.xz, vec2(0.19, 0.23));
           float trunkBend = hFlex * hFlex * 0.72;
           float trunkWave = sin(uWindTime * (uWindSpeed * 0.48) + basePhase);
           float leafPhase = basePhase + dot(transformed.xz, vec2(0.75, 0.58)) + transformed.y * 0.22;
           float flutter = sin(uWindTime * uWindSpeed + leafPhase)
                         + 0.45 * sin(uWindTime * (uWindSpeed * 1.97) + leafPhase * 1.73);

           float dispX = (trunkWave * uTrunkAmp * trunkBend) + (flutter * hFlex * hFlex * uWindAmp);
           float dispZ = (cos(uWindTime * (uWindSpeed * 0.44) + basePhase * 1.2) * uTrunkAmp * trunkBend * 0.65)
                       + (cos(uWindTime * (uWindSpeed * 0.91) + leafPhase * 1.35) * hFlex * hFlex * uWindAmp * 0.58);
           transformed.x += dispX * windScale;
           transformed.z += dispZ * windScale;
           // Slight vertical flutter tip lift during strong gusts keeps silhouette organic.
           transformed.y += flutter * hFlex * uWindAmp * 0.08 * windScale;

           vec4 folPos = vec4(transformed, 1.0);
           #ifdef USE_INSTANCING
             folPos = instanceMatrix * folPos;
           #endif
           vFoliageWorldPos = (modelMatrix * folPos).xyz;
         }`,
      );

    if (aoStrength > 0.001 || translucency > 0.001) {
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform vec3 uSunDir;
           uniform float uDayRatio;
           uniform float uTranslucency;
           uniform vec3 uTransColor;
           varying float vFoliageAo;
           varying float vFoliageHeightT;
           varying vec3 vFoliageWorldPos;`,
        )
        .replace(
          '#include <dithering_fragment>',
          `#include <dithering_fragment>
           {
             // Subtle canopy & base ambient occlusion gives layered volume depth.
             gl_FragColor.rgb *= clamp(vFoliageAo, 0.45, 1.0);
             // Backlit subsurface sunlight transmission through leaves when looking toward the sun.
             if (uTranslucency > 0.001 && uDayRatio > 0.05) {
               vec3 viewVec = normalize(cameraPosition - vFoliageWorldPos);
               float backAmt = pow(clamp(dot(-viewVec, normalize(uSunDir)), 0.0, 1.0), 2.5);
               float sunElev = clamp(uSunDir.y * 1.8 + 0.25, 0.0, 1.0);
               float edgeThin = 0.45 + 0.55 * vFoliageHeightT;
               float glow = backAmt * edgeThin * sunElev * uDayRatio * uTranslucency;
               gl_FragColor.rgb += uTransColor * glow * (gl_FragColor.rgb * 0.85 + 0.15);
             }
           }`,
        );
    }
  };
  return material;
}

/**
 * Backward-compatible helper wrapping applyFoliageShader for ground reeds & vines.
 */
export function applyWindSway(
  material: THREE.MeshStandardMaterial,
  wind: WindUniforms,
  opts: { heightRef: number; amplitude: number; speed: number; key: string },
): THREE.MeshStandardMaterial {
  return applyFoliageShader(material, wind, opts);
}

export type GrassShaderOptions = {
  heightRef: number;
  amplitude: number;
  speed: number;
  fadeStart: number;
  fadeEnd: number;
  /** Optional near fade-in band (e.g. for distant LOD tier so it seamlessly replaces near blades). */
  fadeInStart?: number;
  fadeInEnd?: number;
  /** Push strength away from moving character. */
  playerPush?: number;
  /** Backlit subsurface sunlight glow. */
  translucency?: number;
  /** Root/inner-cluster ambient occlusion darkening. */
  aoStrength?: number;
  key: string;
};

/**
 * Dedicated ultra-realistic GPU shader for individual 3D grass blades:
 * - Asynchronous per-blade wind sway driven by encoded bladeSeed (uv.x) & height (uv.y)
 * - Radial character-footstep bending around uPlayerPos
 * - Rain & coastal/riverbank moisture darkening + wet specular sheen highlights
 * - Root-to-tip & inner-tuft ambient occlusion preserving visible blade separation
 * - Backlit sunlight subsurface translucency (natural across day/cloudy/rain/night)
 * - Smooth distance-based height taper LOD preventing jarring pop-in on mobile GPUs
 */
export function applyGrassShader(
  material: THREE.MeshStandardMaterial,
  wind: WindUniforms,
  opts: GrassShaderOptions,
): THREE.MeshStandardMaterial {
  const fadeInStart = opts.fadeInStart ?? -1.0;
  const fadeInEnd = opts.fadeInEnd ?? -1.0;
  const playerPush = opts.playerPush ?? 0.62;
  const translucency = opts.translucency ?? 0.48;
  const aoStrength = opts.aoStrength ?? 0.36;

  material.customProgramCacheKey = () => opts.key;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = wind.uWindTime;
    shader.uniforms.uWindPower = wind.uWindPower;
    shader.uniforms.uSunDir = wind.uSunDir;
    shader.uniforms.uDayRatio = wind.uDayRatio;
    shader.uniforms.uPlayerPos = wind.uPlayerPos;
    shader.uniforms.uGroundWetness = wind.uGroundWetness;
    shader.uniforms.uRainIntensity = wind.uRainIntensity;
    shader.uniforms.uWaterLevel = wind.uWaterLevel;
    shader.uniforms.uGrassHRef = { value: opts.heightRef };
    shader.uniforms.uGrassAmp = { value: opts.amplitude };
    shader.uniforms.uGrassSpeed = { value: opts.speed };
    shader.uniforms.uGrassFadeStart = { value: opts.fadeStart };
    shader.uniforms.uGrassFadeEnd = { value: opts.fadeEnd };
    shader.uniforms.uGrassFadeInStart = { value: fadeInStart };
    shader.uniforms.uGrassFadeInEnd = { value: fadeInEnd };
    shader.uniforms.uPlayerPush = { value: playerPush };
    shader.uniforms.uGrassTrans = { value: translucency };
    shader.uniforms.uGrassAo = { value: aoStrength };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform float uWindTime;
         uniform float uWindPower;
         uniform vec3 uPlayerPos;
         uniform float uGrassHRef;
         uniform float uGrassAmp;
         uniform float uGrassSpeed;
         uniform float uGrassFadeStart;
         uniform float uGrassFadeEnd;
         uniform float uGrassFadeInStart;
         uniform float uGrassFadeInEnd;
         uniform float uPlayerPush;
         uniform float uGrassAo;
         varying float vGrassHeightT;
         varying float vGrassAo;
         varying float vGrassBladeSeed;
         varying vec3 vGrassWorldPos;
         varying vec3 vGrassWorldNormal;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         {
           vec3 wSeed = vec3(0.0);
           #ifdef USE_INSTANCING
             wSeed = instanceMatrix[3].xyz;
           #endif
           vec4 baseWorld = vec4(0.0, 0.0, 0.0, 1.0);
           #ifdef USE_INSTANCING
             baseWorld = instanceMatrix * baseWorld;
           #endif
           baseWorld = modelMatrix * baseWorld;

           // World-space normal matching world-space uSunDir / cameraPosition for crisp rain sheen.
           vec3 wNorm = objectNormal;
           #ifdef USE_INSTANCING
             wNorm = mat3(instanceMatrix) * wNorm;
           #endif
           wNorm = mat3(modelMatrix) * wNorm;
           vGrassWorldNormal = normalize(wNorm);

           float camDist = distance(cameraPosition, baseWorld.xyz);
           float outScale = 1.0 - smoothstep(uGrassFadeStart, uGrassFadeEnd, camDist);
           float inScale = uGrassFadeInStart >= 0.0
             ? smoothstep(uGrassFadeInStart, uGrassFadeInEnd, camDist)
             : 1.0;
           float lodScale = outScale * inScale;

           // Hide out-of-range LOD blades cleanly by collapsing vertically into terrain.
           transformed.y *= lodScale;
           if (lodScale > 0.01) {
             float bladeSeed = uv.x;
             float hT = clamp(uv.y, 0.0, 1.0);
             vGrassHeightT = hT;
             vGrassBladeSeed = bladeSeed;
             // Root-base & inner-tuft ambient occlusion gives crisp blade-to-blade depth.
             float radOut = clamp(length(transformed.xz) * 2.1, 0.0, 1.0);
             vGrassAo = 1.0 - uGrassAo * (1.0 - clamp(hT * 0.78 + radOut * 0.34, 0.0, 1.0));

             float bend = hT * hT;
             float windScale = 0.4 + uWindPower * 0.95;
             // Rolling field gust wave + unique per-blade phase, timing & direction offset.
             float fieldWave = sin(uWindTime * (uGrassSpeed * 0.55) + dot(wSeed.xz, vec2(0.11, 0.14)));
             float bladePhase = dot(wSeed.xz, vec2(0.27, 0.31)) + bladeSeed * 19.37 + transformed.z * 1.1;
             float bladeSpeed = uGrassSpeed * (0.85 + bladeSeed * 0.42);
             float flutter = sin(uWindTime * bladeSpeed + bladePhase)
                           + 0.38 * sin(uWindTime * (bladeSpeed * 1.91) + bladePhase * 1.6);
             float dirAng = bladeSeed * 6.2831;
             float swX = (fieldWave * 0.58 + flutter * 0.65) * cos(dirAng * 0.32);
             float swZ = (fieldWave * 0.42 + cos(uWindTime * (bladeSpeed * 0.88) + bladePhase * 1.25) * 0.58)
                       + sin(dirAng * 0.32) * flutter * 0.16;
             transformed.x += swX * bend * uGrassAmp * windScale;
             transformed.z += swZ * bend * uGrassAmp * windScale;
             // Subtle arc droop as wind bends the tip sideways.
             transformed.y -= min(transformed.y * 0.25, abs(swX + swZ) * bend * uGrassAmp * 0.12 * windScale);

             // Real-time radial character push bending accurately away from player footsteps
             // regardless of each tuft's yaw rotation.
             vec4 vWorld = vec4(transformed, 1.0);
             #ifdef USE_INSTANCING
               vWorld = instanceMatrix * vWorld;
             #endif
             vWorld = modelMatrix * vWorld;
             vec2 toBlade = vWorld.xz - uPlayerPos.xz;
             float pDist = length(toBlade);
             float dyOk = 1.0 - smoothstep(1.2, 2.6, abs(baseWorld.y - uPlayerPos.y));
             float push = (1.0 - smoothstep(0.28, 1.65, pDist)) * dyOk * uPlayerPush * hT * (0.45 + 0.55 * hT);
             if (push > 0.001 && pDist > 0.001) {
               vec2 pushDir = toBlade / pDist;
               vec3 pushWorld = vec3(pushDir.x, 0.0, pushDir.y);
               vec3 pushLocal = pushWorld;
               #ifdef USE_INSTANCING
                 // Project onto unit horizontal basis of rotated/scaled instance matrix.
                 vec3 bx = normalize(instanceMatrix[0].xyz + vec3(1e-5, 0.0, 0.0));
                 vec3 bz = normalize(instanceMatrix[2].xyz + vec3(0.0, 0.0, 1e-5));
                 pushLocal = vec3(dot(pushWorld, bx), 0.0, dot(pushWorld, bz));
               #endif
               transformed.x += pushLocal.x * push * 0.62;
               transformed.z += pushLocal.z * push * 0.62;
               transformed.y -= push * 0.22 * hT;
             }
             vGrassWorldPos = vWorld.xyz;
           } else {
             // Degenerate zero-area triangle collapse lets mobile GPUs drop out-of-range tufts in 0 pixels.
             transformed = vec3(0.0);
             vGrassHeightT = 0.0;
             vGrassAo = 1.0;
             vGrassBladeSeed = 0.0;
             vGrassWorldPos = baseWorld.xyz;
           }
         }`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform vec3 uSunDir;
         uniform float uDayRatio;
         uniform float uGroundWetness;
         uniform float uRainIntensity;
         uniform float uWaterLevel;
         uniform float uGrassTrans;
         varying float vGrassHeightT;
         varying float vGrassAo;
         varying float vGrassBladeSeed;
         varying vec3 vGrassWorldPos;
         varying vec3 vGrassWorldNormal;`,
      )
      .replace(
        '#include <dithering_fragment>',
        `#include <dithering_fragment>
         {
           // Preserve depth & avoid overly bright neon tones using deep blade AO & natural moisture shift.
           gl_FragColor.rgb *= clamp(vGrassAo, 0.42, 1.0);

           float shoreWet = 1.0 - smoothstep(uWaterLevel + 0.1, uWaterLevel + 1.45, vGrassWorldPos.y);
           float wet = clamp(max(uGroundWetness, shoreWet * 0.72), 0.0, 1.0);
           // Wet grass darkens organically & gains subtle sky/sun specular highlight streaks on upper blades.
           gl_FragColor.rgb *= mix(1.0, 0.74, wet);

           vec3 viewDir = normalize(cameraPosition - vGrassWorldPos);
           vec3 sunN = normalize(uSunDir);
           vec3 bladeN = normalize(vGrassWorldNormal) * (gl_FrontFacing ? 1.0 : -1.0);
           float dayVis = clamp(uDayRatio, 0.05, 1.0);

           if (wet > 0.05) {
             vec3 halfVec = normalize(sunN + viewDir);
             float glint = pow(clamp(dot(bladeN, halfVec), 0.0, 1.0), 18.0);
             float ridgeMask = 0.3 + 0.7 * vGrassHeightT;
             float skySheen = pow(1.0 - abs(dot(bladeN, viewDir)), 2.5) * 0.14;
             gl_FragColor.rgb += (vec3(0.95, 0.98, 1.0) * (glint * 0.38 + skySheen)) * wet * ridgeMask * dayVis;
           }

           // Backlit golden-olive subsurface translucency when facing toward the sun.
           if (uGrassTrans > 0.001 && uDayRatio > 0.06) {
             float back = pow(clamp(dot(-viewDir, sunN), 0.0, 1.0), 2.8);
             float elev = clamp(sunN.y * 1.65 + 0.25, 0.0, 1.0);
             float rainAtten = 1.0 - clamp(uRainIntensity * 0.65, 0.0, 0.65);
             vec3 transTint = mix(vec3(0.55, 0.68, 0.24), vec3(0.76, 0.78, 0.32), vGrassBladeSeed);
             gl_FragColor.rgb += transTint * back * elev * rainAtten * uDayRatio * uGrassTrans * (0.3 + 0.7 * vGrassHeightT);
           }
         }`,
      );
  };
  return material;
}

function mergeSimple(geos: THREE.BufferGeometry[], includeUv = false, includeColor = false): THREE.BufferGeometry {
  let totalVerts = 0;
  const nonIndexed = geos.map((g) => (g.index ? g.toNonIndexed() : g));
  for (const g of nonIndexed) totalVerts += g.attributes.position.count;

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = includeUv ? new Float32Array(totalVerts * 2) : null;
  const colors = includeColor ? new Float32Array(totalVerts * 3) : null;

  let offset = 0;
  for (const g of nonIndexed) {
    if (!g.attributes.normal) g.computeVertexNormals();
    const count = g.attributes.position.count;
    positions.set(g.attributes.position.array as Float32Array, offset * 3);
    normals.set(g.attributes.normal.array as Float32Array, offset * 3);
    if (uvs && g.attributes.uv) uvs.set(g.attributes.uv.array as Float32Array, offset * 2);
    if (colors && g.attributes.color) colors.set(g.attributes.color.array as Float32Array, offset * 3);
    offset += count;
    g.dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  if (uvs) merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  if (colors) merged.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return merged;
}

/**
 * Builds a genuinely cupped, arched, V-folded 3D curved leaf spray (no flat billboard rectangles).
 * Catching sunlight cleanly across oblique and underside camera angles.
 */
function buildCurvedLeafSpray(
  width: number,
  height: number,
  arch: number,
  vFold: number,
  twist = 0,
  segsX = 3,
  segsY = 3,
): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(width, height, segsX, segsY);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const lx = pos.getX(i);
    const ly = pos.getY(i);
    const nx = width > 0 ? lx / (width * 0.5) : 0;
    const ny = height > 0 ? ly / (height * 0.5) : 0;
    // Graceful dome arch along length + V-fold cupping across width + subtle outer corner droop.
    const zArch = -arch * (ny * ny * 0.65 + nx * nx * 0.35);
    const zCup = -Math.abs(nx) * vFold;
    const cornerDrop = -Math.abs(nx * ny) * (arch * 0.25);
    const angle = twist * ny;
    const cs = Math.cos(angle);
    const sn = Math.sin(angle);
    const zz = zArch + zCup + cornerDrop;
    pos.setXYZ(i, lx * cs - zz * sn, ly, lx * sn + zz * cs);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Builds radiating flared buttress roots mapped cleanly with bark UVs. */
function addButtressRoots(
  target: THREE.BufferGeometry[],
  count: number,
  topR: number,
  topY: number,
  reach: number,
  radius: number,
  seed = 0,
): void {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + Math.sin(i * 2.1 + seed) * 0.22;
    const lenMul = 0.85 + deterministicHash(i * 3.17 + seed) * 0.32;
    const rOut = reach * lenMul;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(a) * topR, topY, Math.sin(a) * topR),
      new THREE.Vector3(Math.cos(a) * (topR + rOut * 0.45), topY * 0.42, Math.sin(a) * (topR + rOut * 0.45)),
      new THREE.Vector3(Math.cos(a) * rOut, -0.14, Math.sin(a) * rOut),
    ]);
    target.push(new THREE.TubeGeometry(curve, 5, radius * (0.85 + (i % 2) * 0.22), 5, false));
  }
}

/**
 * Single curved, tapered, V-folded 3D grass blade (central vein crease gives realistic
 * light catch and avoids flat paper-triangle appearance).
 */
function buildCurvedBlade(
  width: number,
  height: number,
  bend: number,
  twist: number,
  keelDepth: number,
  baseCol: THREE.Color,
  tipCol: THREE.Color,
  segsY = 4,
): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(width, height, 2, segsY);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const lx = pos.getX(i);
    const ly = pos.getY(i) + height * 0.5;
    const t = Math.max(0, Math.min(1, ly / Math.max(0.01, height)));
    const taper = Math.pow(1 - t, 0.85) * 0.94 + 0.06;
    const xNorm = width > 0 ? Math.abs(lx) / (width * 0.5) : 0;
    // Central vein keel crease folds edges slightly back/up for true 3D thickness.
    const keelZ = (1 - xNorm) * keelDepth * (1 - t * 0.7);
    const archZ = t * t * bend + keelZ;
    const archY = ly * (1 - t * t * Math.min(0.32, bend * 0.25));
    const tx = lx * taper;
    const cs = Math.cos(twist * t);
    const sn = Math.sin(twist * t);
    pos.setXYZ(i, tx * cs - archZ * sn, archY, tx * sn + archZ * cs);

    tmp.lerpColors(baseCol, tipCol, Math.pow(t, 0.8));
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpted individual 3D grass blade with:
 * - Natural root base -> subtle lower sheath -> curved mid-blade -> tapered or damaged tip
 * - Dual-axis curve (forward arch + lateral side bend) & helical twist
 * - Raised central midrib keel ridge (3 vertices across width) for realistic 3D light catch
 * - Encoded bladeSeed in uv.x & normalized height in uv.y for asynchronous per-blade wind
 */
function buildDetailedBlade(opts: {
  width: number;
  height: number;
  bend: number;
  sideBend: number;
  twist: number;
  keelDepth: number;
  bladeSeed: number;
  baseCol: THREE.Color;
  midCol: THREE.Color;
  tipCol: THREE.Color;
  segsY: number;
  segsX?: number;
  damaged?: boolean;
}): THREE.BufferGeometry {
  const segsX = opts.segsX ?? 2;
  const geo = new THREE.PlaneGeometry(opts.width, opts.height, segsX, opts.segsY);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const colors = new Float32Array(pos.count * 3);
  const tmp = new THREE.Color();
  const damaged = opts.damaged ?? false;
  const kinkT = 0.52 + (opts.bladeSeed * 0.22);

  for (let i = 0; i < pos.count; i++) {
    const lx = pos.getX(i);
    const ly = pos.getY(i) + opts.height * 0.5;
    const t = Math.max(0, Math.min(1, ly / Math.max(0.01, opts.height)));

    // Natural sheath swell near base, gradual taper to crisp pointed (or blunted damaged) tip.
    const sheathBoost = t < 0.22 ? 1.0 + Math.sin((t / 0.22) * Math.PI) * 0.14 : 1.0;
    const rawTaper = damaged
      ? (1.0 - t * 0.55)
      : Math.pow(1 - t, 0.78) * 0.94 + 0.06;
    const edgeWave = 1.0 + Math.sin(t * 14.0 + opts.bladeSeed * 12.0) * 0.055;
    const taper = rawTaper * sheathBoost * edgeWave;

    const xNorm = opts.width > 0 ? Math.abs(lx) / (opts.width * 0.5) : 0;
    // Central vein keel ridge creates unmistakable 3D volume from oblique angles.
    const keelZ = (1 - xNorm) * opts.keelDepth * (1 - t * 0.65);

    // Optional mid-blade broken/bent kink for dry/damaged grass authenticity.
    const kinkBend = damaged && t > kinkT ? (t - kinkT) * 0.62 : 0.0;
    const archZ = t * t * opts.bend + kinkBend + keelZ;
    const archX = t * t * opts.sideBend;
    const archY = ly * (1 - t * t * Math.min(0.36, opts.bend * 0.28) - kinkBend * 0.35);

    const tx = lx * taper + archX;
    const cs = Math.cos(opts.twist * t);
    const sn = Math.sin(opts.twist * t);
    pos.setXYZ(i, tx * cs - archZ * sn, archY, tx * sn + archZ * cs);

    // Encode per-blade seed & height t in UV for asynchronous GPU shader animation.
    uv.setXY(i, opts.bladeSeed, t);

    // Rich root-to-mid-to-tip vertex color gradient (soil-darkened base -> natural sunlit tip).
    if (t < 0.42) {
      tmp.lerpColors(opts.baseCol, opts.midCol, t / 0.42);
    } else {
      tmp.lerpColors(opts.midCol, opts.tipCol, (t - 0.42) / 0.58);
    }
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/** Deterministic natural blade maturity palette picker (no neon greens!). */
function pickBladePalette(seed: number, biomeTone: 'meadow' | 'vine' | 'fern' | 'dryBias'): {
  base: THREE.Color;
  mid: THREE.Color;
  tip: THREE.Color;
  damaged: boolean;
} {
  if (biomeTone === 'vine') {
    return {
      base: new THREE.Color(0x223618),
      mid: new THREE.Color(0x456b2e),
      tip: new THREE.Color(0x6c8e43),
      damaged: false,
    };
  }
  if (biomeTone === 'fern') {
    return {
      base: new THREE.Color(0x1b3315),
      mid: new THREE.Color(0x3a6427),
      tip: new THREE.Color(0x5c8938),
      damaged: false,
    };
  }
  const dryCut = biomeTone === 'dryBias' ? 0.68 : 0.82;
  if (seed > dryCut) {
    // Mature dry / straw-tipped grass blade.
    return {
      base: new THREE.Color(0x2c2416),
      mid: new THREE.Color(0x6d6c35),
      tip: new THREE.Color(0xa6944c),
      damaged: seed > 0.89,
    };
  }
  if (seed < 0.24) {
    // Young tender yellow-green shoot.
    return {
      base: new THREE.Color(0x243417),
      mid: new THREE.Color(0x577b34),
      tip: new THREE.Color(0x8aa14b),
      damaged: false,
    };
  }
  if (seed < 0.52) {
    // Shaded deep olive-emerald mature blade.
    return {
      base: new THREE.Color(0x1f2814),
      mid: new THREE.Color(0x3d5c29),
      tip: new THREE.Color(0x627c3a),
      damaged: seed > 0.48,
    };
  }
  // Balanced warm green-olive mature blade.
  return {
    base: new THREE.Color(0x242c15),
    mid: new THREE.Color(0x4e7130),
    tip: new THREE.Color(0x7d9244),
    damaged: false,
  };
}

function buildGrassClusterVariant(form: VegetationForm, variant: 0 | 1 | 2, lod: boolean): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const segsY = lod ? 2 : form === 'tallGrass' ? 5 : 4;
  const segsX = lod ? 1 : 2;
  const vSeed = variant * 17.31;

  if (form === 'tuft') {
    const count = lod ? 6 : variant === 0 ? 14 : variant === 1 ? 18 : 22;
    for (let i = 0; i < count; i++) {
      const s1 = deterministicHash(i * 1.9 + vSeed);
      const s2 = deterministicHash(i * 3.7 + vSeed + 4.1);
      const s3 = deterministicHash(i * 5.3 + vSeed + 8.9);
      const pal = pickBladePalette(s1, variant === 2 ? 'dryBias' : 'meadow');
      const h = (0.44 + s2 * 0.58) * (variant === 0 ? 0.85 : variant === 1 ? 1.05 : 0.96);
      const w = (lod ? 0.056 : 0.032 + s3 * 0.018);
      const b = buildDetailedBlade({
        width: w,
        height: h,
        bend: 0.14 + s2 * 0.28,
        sideBend: (s3 - 0.5) * 0.22,
        twist: (s1 - 0.5) * 0.72,
        keelDepth: lod ? 0.008 : 0.014,
        bladeSeed: s1,
        baseCol: pal.base,
        midCol: pal.mid,
        tipCol: pal.tip,
        segsY,
        segsX,
        damaged: !lod && pal.damaged,
      });
      const a = (i / count) * Math.PI * 2 + (s2 - 0.5) * 0.55;
      const r = Math.sqrt((i + 0.5) / count) * (variant === 0 ? 0.12 : 0.19);
      b.rotateX(0.06 + s3 * 0.28);
      b.rotateY(a);
      b.translate(Math.cos(a) * r, -0.02, Math.sin(a) * r);
      parts.push(b);
    }
  } else if (form === 'runner') {
    const arms = lod ? 3 : 4 + (variant % 2);
    const steps = lod ? 2 : 3 + (variant === 2 ? 1 : 0);
    for (let arm = 0; arm < arms; arm++) {
      const armAngle = (arm / arms) * Math.PI * 2 + variant * 0.6 + 0.25;
      for (let s = 0; s < steps; s++) {
        const s1 = deterministicHash(arm * 4.3 + s * 2.1 + vSeed);
        const dist = 0.14 + s * 0.21;
        const side = (s + arm) % 2 === 0 ? 1 : -1;
        const pal = pickBladePalette(s1, 'vine');
        const leaf = buildDetailedBlade({
          width: lod ? 0.13 : 0.12 - s * 0.015 + s1 * 0.025,
          height: 0.24 - s * 0.02 + s1 * 0.06,
          bend: 0.12 + s1 * 0.08,
          sideBend: side * 0.05,
          twist: side * 0.25,
          keelDepth: lod ? 0.008 : 0.018,
          bladeSeed: s1,
          baseCol: pal.base,
          midCol: pal.mid,
          tipCol: pal.tip,
          segsY: lod ? 2 : 3,
          segsX,
        });
        leaf.rotateX(0.92 + s * 0.09);
        leaf.rotateY(armAngle + side * 0.56);
        leaf.translate(Math.cos(armAngle) * dist, 0.01, Math.sin(armAngle) * dist);
        parts.push(leaf);
      }
    }
  } else if (form === 'clump') {
    const count = lod ? 6 : variant === 0 ? 13 : variant === 1 ? 17 : 20;
    for (let i = 0; i < count; i++) {
      const s1 = deterministicHash(i * 2.3 + vSeed + 1.1);
      const s2 = deterministicHash(i * 4.1 + vSeed + 5.7);
      const s3 = deterministicHash(i * 6.7 + vSeed + 2.3);
      const inner = i < count * 0.42;
      const pal = pickBladePalette(s1, variant === 2 ? 'dryBias' : 'meadow');
      const h = (inner ? 0.78 + s2 * 0.34 : 0.5 + s2 * 0.36) * (variant === 1 ? 1.08 : 0.96);
      const w = lod ? 0.088 : inner ? 0.058 + s3 * 0.02 : 0.072 + s3 * 0.024;
      const b = buildDetailedBlade({
        width: w,
        height: h,
        bend: inner ? 0.18 + s2 * 0.16 : 0.34 + s2 * 0.24,
        sideBend: (s3 - 0.5) * 0.24,
        twist: (s1 - 0.5) * 0.62,
        keelDepth: lod ? 0.01 : 0.022,
        bladeSeed: s1,
        baseCol: pal.base,
        midCol: pal.mid,
        tipCol: pal.tip,
        segsY,
        segsX,
        damaged: !lod && pal.damaged,
      });
      const a = (i / count) * Math.PI * 2 + (s2 - 0.5) * 0.48;
      const r = inner ? 0.04 + s3 * 0.06 : 0.11 + s3 * 0.11;
      b.rotateX(inner ? 0.08 + s3 * 0.12 : 0.26 + s2 * 0.22);
      b.rotateY(a);
      b.translate(Math.cos(a) * r, -0.02, Math.sin(a) * r);
      parts.push(b);
    }
  } else if (form === 'tallGrass') {
    const count = lod ? 5 : variant === 0 ? 11 : variant === 1 ? 14 : 17;
    for (let i = 0; i < count; i++) {
      const s1 = deterministicHash(i * 2.9 + vSeed + 3.3);
      const s2 = deterministicHash(i * 5.1 + vSeed + 7.2);
      const s3 = deterministicHash(i * 7.3 + vSeed + 1.4);
      const pal = pickBladePalette(s1, variant === 0 ? 'meadow' : 'dryBias');
      const h = 0.85 + s2 * 0.48;
      const w = lod ? 0.052 : 0.032 + s3 * 0.016;
      const b = buildDetailedBlade({
        width: w,
        height: h,
        bend: 0.26 + s2 * 0.34,
        sideBend: (s3 - 0.5) * 0.28,
        twist: (s1 - 0.5) * 0.88,
        keelDepth: lod ? 0.008 : 0.016,
        bladeSeed: s1,
        baseCol: pal.base,
        midCol: pal.mid,
        tipCol: pal.tip,
        segsY,
        segsX,
        damaged: !lod && pal.damaged,
      });
      const a = (i / count) * Math.PI * 2 + (s2 - 0.5) * 0.42;
      const r = (i % 3) * 0.052 + s3 * 0.04;
      b.rotateX(0.05 + s3 * 0.16);
      b.rotateY(a);
      b.translate(Math.cos(a) * r, -0.02, Math.sin(a) * r);
      parts.push(b);
    }
  } else if (form === 'sedge') {
    const count = lod ? 6 : variant === 0 ? 14 : variant === 1 ? 18 : 21;
    for (let i = 0; i < count; i++) {
      const s1 = deterministicHash(i * 1.7 + vSeed + 2.8);
      const s2 = deterministicHash(i * 3.9 + vSeed + 6.4);
      const s3 = deterministicHash(i * 5.7 + vSeed + 9.1);
      const pal = pickBladePalette(s1 * 0.72, 'meadow');
      const h = 0.68 + s2 * 0.52;
      const b = buildDetailedBlade({
        width: lod ? 0.042 : 0.026 + s3 * 0.01,
        height: h,
        bend: 0.1 + s2 * 0.22,
        sideBend: (s3 - 0.5) * 0.16,
        twist: (s1 - 0.5) * 0.48,
        keelDepth: lod ? 0.008 : 0.016,
        bladeSeed: s1,
        baseCol: pal.base,
        midCol: pal.mid,
        tipCol: pal.tip,
        segsY,
        segsX,
      });
      const a = (i / count) * Math.PI * 2 + (s2 - 0.5) * 0.35;
      const r = (i % 3) * 0.04 + s3 * 0.03;
      b.rotateX(0.03 + s3 * 0.1);
      b.rotateY(a);
      b.translate(Math.cos(a) * r, -0.02, Math.sin(a) * r);
      parts.push(b);
    }
  } else {
    // fern — sculpted arched pinnate radial fronds with distinct leaflets!
    const frondCount = lod ? 4 : variant === 0 ? 6 : variant === 1 ? 7 : 8;
    const pairs = lod ? 3 : 5;
    for (let f = 0; f < frondCount; f++) {
      const s1 = deterministicHash(f * 3.1 + vSeed);
      const yaw = (f / frondCount) * Math.PI * 2 + (s1 - 0.5) * 0.32;
      const len = 0.68 + s1 * 0.26;
      const pal = pickBladePalette(s1, 'fern');
      const rachis = buildDetailedBlade({
        width: lod ? 0.032 : 0.022,
        height: len,
        bend: 0.44 + (variant * 0.06),
        sideBend: (s1 - 0.5) * 0.08,
        twist: 0,
        keelDepth: 0.008,
        bladeSeed: s1,
        baseCol: pal.base,
        midCol: pal.mid,
        tipCol: pal.tip,
        segsY: lod ? 2 : 3,
        segsX: 1,
      });
      rachis.rotateX(0.52 + (f % 2) * 0.16);
      rachis.rotateY(yaw);
      parts.push(rachis);

      for (let pair = 1; pair <= pairs; pair++) {
        const t = pair / (pairs + 0.6);
        const leafletLen = (0.24 - Math.abs(t - 0.42) * 0.22) * (len / 0.8);
        const yPos = t * len * 0.72;
        const zOut = t * len * 0.56;
        for (const side of [-1, 1]) {
          const pin = buildDetailedBlade({
            width: lod ? 0.052 : 0.042,
            height: Math.max(0.08, leafletLen),
            bend: 0.04,
            sideBend: 0,
            twist: 0,
            keelDepth: 0.006,
            bladeSeed: s1,
            baseCol: pal.base,
            midCol: pal.mid,
            tipCol: pal.tip,
            segsY: 1,
            segsX: 1,
          });
          pin.rotateZ(-side * 1.15);
          pin.rotateX(0.45);
          pin.translate(0, yPos, zOut);
          pin.rotateY(yaw);
          parts.push(pin);
        }
      }
    }
  }

  return mergeSimple(parts, true, true);
}

/**
 * Builds 3 genuinely distinct sculpted cluster variants per Bangladesh vegetation form
 * so nearby tufts never repeat the exact same silhouette or blade layout.
 */
export function createGroundSpeciesVariantGeometries(): Record<
  VegetationForm,
  [THREE.BufferGeometry, THREE.BufferGeometry, THREE.BufferGeometry]
> {
  const forms: VegetationForm[] = ['tuft', 'runner', 'clump', 'tallGrass', 'sedge', 'fern'];
  const out = {} as Record<VegetationForm, [THREE.BufferGeometry, THREE.BufferGeometry, THREE.BufferGeometry]>;
  for (const f of forms) {
    out[f] = [
      buildGrassClusterVariant(f, 0, false),
      buildGrassClusterVariant(f, 1, false),
      buildGrassClusterVariant(f, 2, false),
    ];
  }
  return out;
}

/**
 * Lightweight distant LOD geometries (~70% fewer triangles) matching near-field palettes
 * for smooth zero-pop transitions on 3–5 GB RAM Android GPUs.
 */
export function createGroundGrassLodGeometries(): Record<VegetationForm, THREE.BufferGeometry> {
  return {
    tuft: buildGrassClusterVariant('tuft', 0, true),
    runner: buildGrassClusterVariant('runner', 0, true),
    clump: buildGrassClusterVariant('clump', 0, true),
    tallGrass: buildGrassClusterVariant('tallGrass', 0, true),
    sedge: buildGrassClusterVariant('sedge', 0, true),
    fern: buildGrassClusterVariant('fern', 0, true),
  };
}

/** Backward-compatible single-variant ground species geometry builder. */
export function createGroundSpeciesGeometries(): Record<VegetationForm, THREE.BufferGeometry> {
  const all = createGroundSpeciesVariantGeometries();
  const out = {} as Record<VegetationForm, THREE.BufferGeometry>;
  for (const k of Object.keys(all) as VegetationForm[]) {
    out[k] = all[k][0];
    all[k][1].dispose();
    all[k][2].dispose();
  }
  return out;
}

/**
 * Builds a tapered, curved, ringed coconut palm trunk with visible root flare.
 */
export function buildNaturalPalmTrunk(variant: number): { geometry: THREE.BufferGeometry; crownTip: THREE.Vector3 } {
  const height = variant === 0 ? 8.8 : variant === 1 ? 10.4 : 7.8;
  const leanX = variant === 0 ? 1.45 : variant === 1 ? -0.95 : 1.95;
  const leanZ = variant === 0 ? 0.35 : variant === 1 ? 0.75 : -0.5;

  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.15, 0),
    new THREE.Vector3(leanX * 0.28, height * 0.24, leanZ * 0.25),
    new THREE.Vector3(leanX * 0.72, height * 0.58, leanZ * 0.65),
    new THREE.Vector3(leanX, height, leanZ),
  ]);

  const rings = 18;
  const radial = 8;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  const tangent = new THREE.Vector3();
  const right = new THREE.Vector3();
  const fwd = new THREE.Vector3();
  const p = new THREE.Vector3();

  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    curve.getPointAt(t, p);
    curve.getTangentAt(t, tangent);
    right.crossVectors(tangent, up);
    if (right.lengthSq() < 0.0001) right.set(1, 0, 0);
    right.normalize();
    fwd.crossVectors(right, tangent).normalize();

    // Visible root flare at base + smooth taper + irregular bark ring bulges.
    const rootFlare = Math.pow(1 - t, 4.5) * 0.24;
    const baseRad = 0.26 * (1 - t * 0.44) + rootFlare;
    const ringBulge = Math.sin(t * Math.PI * 22 + variant * 1.4) * 0.018;
    const r = baseRad + ringBulge;

    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      const vx = p.x + (right.x * Math.cos(a) + fwd.x * Math.sin(a)) * r;
      const vy = p.y + (right.y * Math.cos(a) + fwd.y * Math.sin(a)) * r;
      const vz = p.z + (right.z * Math.cos(a) + fwd.z * Math.sin(a)) * r;
      positions.push(vx, vy, vz);
      uvs.push(j / radial, t * 5.0);
    }
  }

  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * (radial + 1) + j;
      const b = a + radial + 1;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return { geometry: geo, crownTip: new THREE.Vector3(leanX, height, leanZ) };
}

/**
 * Builds an asymmetrical 14-frond 3-tier feathered coconut palm crown pivoted at trunk crown tip,
 * complete with a sculpted 3D tapered central rachis rib on every frond + V-folded curved leaflets.
 */
export function buildNaturalPalmCrown(crownTip: THREE.Vector3, variant: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const total = 14;
  for (let i = 0; i < total; i++) {
    const tier = i < 4 ? 0 : i < 9 ? 1 : 2;
    const angle =
      (i / total) * Math.PI * 2 +
      Math.sin(i * 2.1 + variant) * 0.24 +
      tier * 0.31;
    const len = tier === 0 ? 3.25 : tier === 1 ? 4.4 : 4.75;
    const width = tier === 0 ? 1.08 : 1.42;
    const droop = tier === 0 ? 0.38 : tier === 1 ? 1.06 : 1.78;
    const lift = tier === 0 ? 1.88 : tier === 1 ? 1.28 : 0.72;
    const twist = Math.sin(i * 3.7 + variant) * 0.14;

    const geo = new THREE.PlaneGeometry(width, len, 4, 8);
    const pos = geo.attributes.position;
    for (let v = 0; v < pos.count; v++) {
      const lx = pos.getX(v);
      const ly = pos.getY(v) + len * 0.5;
      const t = ly / len;
      const archY = Math.sin(t * Math.PI * 0.82) * lift - t * t * droop * 1.35;
      // Deeper V-folded leaflet wing curvature + gentle outer edge droop + slight wind twist.
      const xNorm = Math.abs(lx) / Math.max(0.01, width * 0.5);
      const leafletFold = xNorm * xNorm * (0.24 + t * 0.18) + Math.abs(lx) * 0.16;
      const sideSway = lx * twist * t;
      pos.setXYZ(v, lx, archY - leafletFold + sideSway, ly);
    }
    geo.rotateY(angle);
    geo.translate(crownTip.x, crownTip.y - 0.12, crownTip.z);
    geo.computeVertexNormals();
    parts.push(geo);
  }
  return mergeSimple(parts, true, false);
}

/**
 * Builds solid 3D tapered central rachis ribs matching buildNaturalPalmCrown exactly,
 * rendered with a non-alpha-tested woody-green material so sunlight catches every frond spine.
 */
export function buildNaturalPalmRachis(crownTip: THREE.Vector3, variant: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const total = 14;
  for (let i = 0; i < total; i++) {
    const tier = i < 4 ? 0 : i < 9 ? 1 : 2;
    const angle =
      (i / total) * Math.PI * 2 +
      Math.sin(i * 2.1 + variant) * 0.24 +
      tier * 0.31;
    const len = tier === 0 ? 3.25 : tier === 1 ? 4.4 : 4.75;
    const droop = tier === 0 ? 0.38 : tier === 1 ? 1.06 : 1.78;
    const lift = tier === 0 ? 1.88 : tier === 1 ? 1.28 : 0.72;

    const spinePts: THREE.Vector3[] = [];
    for (let s = 0; s <= 5; s++) {
      const t = s / 5;
      const ly = t * len;
      const archY = Math.sin(t * Math.PI * 0.82) * lift - t * t * droop * 1.35;
      spinePts.push(new THREE.Vector3(0, archY + 0.025, ly));
    }
    const spineGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(spinePts), 6, 0.036, 4, false);
    spineGeo.rotateY(angle);
    spineGeo.translate(crownTip.x, crownTip.y - 0.12, crownTip.z);
    parts.push(spineGeo);
  }
  return mergeSimple(parts, true, false);
}

export function buildPalmCoconutCluster(crownTip: THREE.Vector3): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const nut = new THREE.SphereGeometry(0.18 + (i % 2) * 0.03, 7, 6);
    const a = (i / 6) * Math.PI * 2 + 0.2;
    const drop = i < 3 ? -0.34 : -0.52;
    nut.translate(crownTip.x + Math.cos(a) * 0.28, crownTip.y + drop, crownTip.z + Math.sin(a) * 0.28);
    parts.push(nut);
  }
  return mergeSimple(parts);
}

/**
 * Upgraded slender branched trunk with exposed root buttresses, PBR bark UVs & weeping/hanging
 * curved V-folded needle sprays for Jhau (Casuarina) coastal trees.
 */
export function buildRealisticJhauTree(): { trunkGeo: THREE.BufferGeometry; canopyGeo: THREE.BufferGeometry } {
  const trunkParts: THREE.BufferGeometry[] = [];
  const baseFlare = new THREE.CylinderGeometry(0.2, 0.38, 1.45, 7);
  baseFlare.translate(0, 0.55, 0);
  trunkParts.push(baseFlare);
  addButtressRoots(trunkParts, 4, 0.16, 0.52, 0.72, 0.068, 1.1);

  const mainCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.1, 0),
    new THREE.Vector3(0.22, 3.1, 0.08),
    new THREE.Vector3(-0.14, 6.9, -0.09),
    new THREE.Vector3(0.18, 11.2, 0.12),
  ]);
  trunkParts.push(new THREE.TubeGeometry(mainCurve, 14, 0.16, 7, false));

  // Asymmetric ascending primary limbs + slender drooping outer twigs.
  const branchTips: Array<{ pos: THREE.Vector3; scale: number; droop: boolean }> = [
    { pos: new THREE.Vector3(0.18, 10.6, 0.12), scale: 1.9, droop: false },
  ];
  for (let b = 0; b < 9; b++) {
    const t = 0.28 + b * 0.072;
    const base = mainCurve.getPointAt(Math.min(0.95, t));
    const yaw = b * 2.399 + 0.4; // golden angle for irregular natural spiral crown
    const reach = (2.35 - t * 1.25) * (0.85 + (b % 3) * 0.14);
    const tip = new THREE.Vector3(
      base.x + Math.cos(yaw) * reach,
      base.y + 0.95 + (1 - t) * 0.72,
      base.z + Math.sin(yaw) * reach,
    );
    const mid = base.clone().lerp(tip, 0.52);
    mid.y += 0.34;
    trunkParts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([base, mid, tip]), 5, 0.052, 5, false));
    branchTips.push({ pos: tip, scale: 2.25 - t * 0.55, droop: true });
    // Secondary hanging twig from lower/mid branches.
    if (b < 6) {
      const subTip = new THREE.Vector3(
        tip.x + Math.cos(yaw + 0.35) * 0.85,
        tip.y - 0.75,
        tip.z + Math.sin(yaw + 0.35) * 0.85,
      );
      trunkParts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([tip, subTip]), 3, 0.028, 4, false));
      branchTips.push({ pos: subTip, scale: 1.95, droop: true });
    }
  }

  // Multi-layered curved V-folded hanging needle sprays clustered on branchlets.
  const canopyParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < branchTips.length; i++) {
    const entry = branchTips[i];
    const cards = i === 0 ? 4 : 3;
    for (let k = 0; k < cards; k++) {
      const w = entry.scale * (entry.droop ? 1.05 : 1.35);
      const h = entry.scale * (entry.droop ? 1.72 : 1.38);
      const card = buildCurvedLeafSpray(
        w,
        h,
        entry.droop ? 0.24 : 0.16,
        0.18,
        (k % 2 === 0 ? 1 : -1) * 0.22,
        2,
        3,
      );
      card.rotateX(entry.droop ? 0.14 : -0.18);
      card.rotateY((k / cards) * Math.PI + i * 0.73);
      card.translate(entry.pos.x, entry.pos.y - (entry.droop ? h * 0.24 : -0.25), entry.pos.z);
      canopyParts.push(card);
    }
  }

  return {
    trunkGeo: mergeSimple(trunkParts, true, false),
    canopyGeo: mergeSimple(canopyParts, true, false),
  };
}

/**
 * Realistic Bangladeshi Mango (Aam) tree:
 * gnarled flared trunk with buttress roots, PBR bark UVs, spreading forked limbs reaching
 * MANGO_FRUIT_ANCHORS exactly, secondary twigs, and curved 3D elongated leaf-cluster sprays.
 */
export function buildMangoTree(): { trunkGeo: THREE.BufferGeometry; canopyGeo: THREE.BufferGeometry } {
  const trunkParts: THREE.BufferGeometry[] = [];
  const baseFlare = new THREE.CylinderGeometry(0.36, 0.64, 1.35, 8);
  baseFlare.translate(0, 0.55, 0);
  trunkParts.push(baseFlare);
  addButtressRoots(trunkParts, 5, 0.26, 0.58, 1.05, 0.11, 2.7);

  const mainCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.15, 0),
    new THREE.Vector3(0.14, 1.4, 0.08),
    new THREE.Vector3(-0.08, 2.75, -0.05),
    new THREE.Vector3(0.05, 3.85, 0.04),
  ]);
  trunkParts.push(new THREE.TubeGeometry(mainCurve, 10, 0.3, 8, false));

  const forkOrigin = new THREE.Vector3(0, 2.95, 0);
  const canopyParts: THREE.BufferGeometry[] = [];

  for (let i = 0; i < MANGO_FRUIT_ANCHORS.length; i++) {
    const anchor = MANGO_FRUIT_ANCHORS[i];
    const tip = new THREE.Vector3(anchor.x, anchor.y + 0.16, anchor.z);
    const mid = forkOrigin.clone().lerp(tip, 0.52);
    mid.y += 0.38;
    const rad = i < 4 ? 0.13 : 0.095;
    trunkParts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([forkOrigin, mid, tip]), 6, rad, 6, false));

    // Forked secondary twig rising into the canopy above each fruit anchor.
    const twigAngle = Math.atan2(tip.z, tip.x) + (i % 2 === 0 ? 0.48 : -0.48);
    const twigTip = new THREE.Vector3(
      tip.x + Math.cos(twigAngle) * 0.72,
      tip.y + 0.65,
      tip.z + Math.sin(twigAngle) * 0.72,
    );
    trunkParts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([mid, twigTip]), 3, 0.052, 4, false));

    // Curved V-folded 3D mango leaf sprays wrapping organically over each branch tip.
    for (let k = 0; k < 4; k++) {
      const s = 2.08 + ((i + k) % 3) * 0.44;
      const card = buildCurvedLeafSpray(s, s * 0.94, 0.34, 0.24, (k % 2 === 0 ? 1 : -1) * 0.18, 2, 2);
      card.rotateX(-0.52 + (k % 2) * 0.68);
      card.rotateY((k / 4) * Math.PI * 2 + i * 0.58);
      card.translate(
        tip.x + Math.cos(k * 1.9 + i) * 0.45,
        tip.y + 0.44 + (k % 2) * 0.34,
        tip.z + Math.sin(k * 1.9 + i) * 0.45,
      );
      canopyParts.push(card);
    }
  }

  // Crown apex curved 3D leaf layers so the top silhouette reads full & natural from elevated angles.
  for (let k = 0; k < 6; k++) {
    const card = buildCurvedLeafSpray(2.78, 2.48, 0.46, 0.26, 0.15, 2, 2);
    card.rotateX(-0.78 + (k % 2) * 0.35);
    card.rotateY((k / 6) * Math.PI * 2);
    card.translate(Math.cos(k) * 0.5, 5.55 + (k % 2) * 0.3, Math.sin(k) * 0.5);
    canopyParts.push(card);
  }

  return {
    trunkGeo: mergeSimple(trunkParts, true, false),
    canopyGeo: mergeSimple(canopyParts, true, false),
  };
}

/**
 * Realistic Bangladeshi Jackfruit (Kathal) tree:
 * stout furrowed trunk with buttress roots & PBR bark UVs, sturdy lower limbs anchored directly
 * to JACKFRUIT_FRUIT_ANCHORS for authentic trunk/branch cauliflory, and dense curved 3D foliage.
 */
export function buildJackfruitTree(): { trunkGeo: THREE.BufferGeometry; canopyGeo: THREE.BufferGeometry } {
  const trunkParts: THREE.BufferGeometry[] = [];
  const rootFlare = new THREE.CylinderGeometry(0.4, 0.72, 1.5, 8);
  rootFlare.translate(0, 0.62, 0);
  trunkParts.push(rootFlare);
  addButtressRoots(trunkParts, 5, 0.32, 0.65, 1.18, 0.125, 4.3);

  const mainCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.15, 0),
    new THREE.Vector3(-0.08, 1.9, 0.06),
    new THREE.Vector3(0.06, 3.6, -0.04),
    new THREE.Vector3(0.02, 4.95, 0.02),
  ]);
  trunkParts.push(new THREE.TubeGeometry(mainCurve, 10, 0.34, 8, false));

  // Sturdy lower limbs passing through cauliflory jackfruit anchor points (preserve exact coordinates!).
  const branchSpecs = [
    [new THREE.Vector3(0, 3.05, 0), new THREE.Vector3(0.68, 3.35, 0.34), new THREE.Vector3(1.75, 4.15, 0.85)],
    [new THREE.Vector3(0, 3.15, 0), new THREE.Vector3(-0.64, 3.5, -0.18), new THREE.Vector3(-1.82, 4.28, -0.6)],
    [new THREE.Vector3(0, 3.45, 0), new THREE.Vector3(0.15, 3.9, -0.95), new THREE.Vector3(0.32, 4.6, -1.78)],
    [new THREE.Vector3(0, 3.4, 0), new THREE.Vector3(-0.28, 3.85, 0.92), new THREE.Vector3(-0.45, 4.55, 1.72)],
  ];
  const canopyParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < branchSpecs.length; i++) {
    const pts = branchSpecs[i];
    trunkParts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 6, 0.14, 6, false));
    // Secondary ascending sub-limb adding natural asymmetry.
    const mid = pts[1];
    const tip = pts[2];
    const subTip = new THREE.Vector3(tip.x * 0.85 - tip.z * 0.32, tip.y + 0.95, tip.z * 0.85 + tip.x * 0.32);
    trunkParts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([mid, subTip]), 3, 0.068, 5, false));

    for (let k = 0; k < 4; k++) {
      const s = 2.38 + (k % 2) * 0.45;
      const card = buildCurvedLeafSpray(s, s * 0.95, 0.38, 0.25, (k % 2 === 0 ? 1 : -1) * 0.16, 2, 2);
      card.rotateX(-0.55 + (k % 2) * 0.55);
      card.rotateY((k / 4) * Math.PI * 2 + i * 0.42);
      card.translate(
        tip.x + Math.cos(k * 1.7 + i) * 0.5,
        tip.y + 0.52 + (k % 2) * 0.38,
        tip.z + Math.sin(k * 1.7 + i) * 0.5,
      );
      canopyParts.push(card);
    }
  }
  // Dense dark glossy curved upper dome sprays.
  for (let k = 0; k < 7; k++) {
    const card = buildCurvedLeafSpray(2.88, 2.58, 0.48, 0.26, 0.12, 2, 2);
    card.rotateX(-0.7 + (k % 2) * 0.34);
    card.rotateY((k / 7) * Math.PI * 2);
    card.translate(Math.cos(k * 1.2) * 0.72, 5.75 + (k % 3) * 0.32, Math.sin(k * 1.2) * 0.72);
    canopyParts.push(card);
  }

  return {
    trunkGeo: mergeSimple(trunkParts, true, false),
    canopyGeo: mergeSimple(canopyParts, true, false),
  };
}

/**
 * Iconic Bangladeshi Banyan (Bot) tree:
 * buttressed multi-stem fluted trunk, 6 heavy asymmetric spreading boughs, organic curved
 * aerial prop roots descending into the soil, and wide umbrella tiers of curved 3D leaf sprays.
 */
export function buildBanyanTree(): { trunkGeo: THREE.BufferGeometry; canopyGeo: THREE.BufferGeometry } {
  const trunkParts: THREE.BufferGeometry[] = [];
  const canopyParts: THREE.BufferGeometry[] = [];

  // Central fused multi-stem core.
  const coreCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.2, 0),
    new THREE.Vector3(0.18, 1.8, -0.1),
    new THREE.Vector3(-0.1, 3.8, 0.08),
    new THREE.Vector3(0.06, 5.2, -0.04),
  ]);
  trunkParts.push(new THREE.TubeGeometry(coreCurve, 10, 0.74, 9, false));
  const flare = new THREE.CylinderGeometry(0.76, 1.48, 2.2, 9);
  flare.translate(0, 0.95, 0);
  trunkParts.push(flare);
  addButtressRoots(trunkParts, 7, 0.62, 1.45, 2.65, 0.22, 6.2);

  // Heavy asymmetric horizontal spreading boughs + curved aerial prop roots reaching the ground.
  const boughCount = 6;
  for (let i = 0; i < boughCount; i++) {
    const yaw = (i / boughCount) * Math.PI * 2 + Math.sin(i * 1.7) * 0.28;
    const reach = 4.2 + (i % 3) * 0.85;
    const startY = 3.6 + (i % 2) * 0.55;
    const start = new THREE.Vector3(Math.cos(yaw) * 0.35, startY, Math.sin(yaw) * 0.35);
    const mid = new THREE.Vector3(Math.cos(yaw) * (reach * 0.52), startY + 1.05 + (i % 2) * 0.32, Math.sin(yaw) * (reach * 0.52));
    const tip = new THREE.Vector3(Math.cos(yaw) * reach, startY + 1.45 + ((i + 1) % 3) * 0.35, Math.sin(yaw) * reach);
    trunkParts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([start, mid, tip]), 8, 0.23 - (i % 2) * 0.03, 6, false));

    // Secondary spreading fork off the bough.
    const forkYaw = yaw + (i % 2 === 0 ? 0.55 : -0.55);
    const forkTip = new THREE.Vector3(
      mid.x + Math.cos(forkYaw) * 2.15,
      mid.y + 0.95,
      mid.z + Math.sin(forkYaw) * 2.15,
    );
    trunkParts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([mid, forkTip]), 5, 0.12, 5, false));

    // 2 organic curved aerial prop roots dropping from outer boughs to ground (12 total + 2 inner).
    for (let r = 0; r < 2; r++) {
      const f = r === 0 ? 0.58 : 0.82;
      const rootTop = start.clone().lerp(tip, f);
      rootTop.y = mid.y - 0.08 + r * 0.18;
      const swayX = Math.sin(i * 2.3 + r * 1.9) * 0.24;
      const swayZ = Math.cos(i * 1.9 + r * 2.4) * 0.24;
      const propCurve = new THREE.CatmullRomCurve3([
        rootTop,
        new THREE.Vector3(rootTop.x + swayX, rootTop.y * 0.58, rootTop.z + swayZ),
        new THREE.Vector3(rootTop.x + swayX * 0.55, -0.15, rootTop.z + swayZ * 0.55),
      ]);
      trunkParts.push(new THREE.TubeGeometry(propCurve, 7, r === 0 ? 0.095 : 0.068, 5, false));
    }

    // Layered umbrella clusters of curved V-folded banyan leaf sprays over tip & fork.
    for (const center of [tip, forkTip]) {
      const count = center === tip ? 5 : 4;
      for (let k = 0; k < count; k++) {
        const s = 3.15 + ((i + k) % 3) * 0.55;
        const card = buildCurvedLeafSpray(s, s * 0.86, 0.55, 0.28, (k % 2 === 0 ? 1 : -1) * 0.14, 2, 2);
        card.rotateX(-0.92 + (k % 3) * 0.34);
        card.rotateY((k / count) * Math.PI * 2 + yaw);
        card.translate(
          center.x + Math.cos(k * 1.8 + i) * 0.85,
          center.y + 0.55 + (k % 2) * 0.48,
          center.z + Math.sin(k * 1.8 + i) * 0.85,
        );
        canopyParts.push(card);
      }
    }
  }

  // Broad multi-tiered crown cap so overhead & side silhouettes read grand and unmistakable.
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2;
    const rad = k < 4 ? 1.15 : 2.55;
    const card = buildCurvedLeafSpray(3.85, 3.25, 0.62, 0.3, 0.12, 2, 2);
    card.rotateX(k < 4 ? -1.08 : -0.82);
    card.rotateY(a + 0.3);
    card.translate(Math.cos(a) * rad, 6.75 + (k < 4 ? 0.95 : 0.15) + (k % 2) * 0.28, Math.sin(a) * rad);
    canopyParts.push(card);
  }

  return {
    trunkGeo: mergeSimple(trunkParts, true, false),
    canopyGeo: mergeSimple(canopyParts, true, false),
  };
}

/**
 * 3 distinct Bangladeshi broadleaf jungle species (replaces straight cylinder + blob spheres!):
 *   0 = Rain Tree (Samanea saman) — stout forked trunk, wide umbrella crown, asymmetric tiered boughs
 *   1 = Koroi (Albizia procera) — taller ascending vase-shaped trunk, open forked limbs, feathery crown
 *   2 = Arjun (Terminalia arjuna) — tall straight pale-barked buttressed trunk, dense emerald clusters
 */
export function buildBroadleafSpeciesTree(variant: 0 | 1 | 2): {
  trunkGeo: THREE.BufferGeometry;
  canopyGeo: THREE.BufferGeometry;
} {
  const trunkParts: THREE.BufferGeometry[] = [];
  const canopyParts: THREE.BufferGeometry[] = [];

  if (variant === 0) {
    // Rain Tree (Samanea saman): wide umbrella silhouette.
    const flare = new THREE.CylinderGeometry(0.38, 0.72, 1.5, 8);
    flare.translate(0, 0.6, 0);
    trunkParts.push(flare);
    addButtressRoots(trunkParts, 5, 0.3, 0.78, 1.38, 0.13, 1.9);

    const trunkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.15, 0),
      new THREE.Vector3(0.16, 1.5, 0.08),
      new THREE.Vector3(-0.08, 3.1, -0.06),
      new THREE.Vector3(0.05, 4.15, 0.04),
    ]);
    trunkParts.push(new THREE.TubeGeometry(trunkCurve, 8, 0.34, 7, false));

    const forkBase = new THREE.Vector3(0, 3.25, 0);
    for (let i = 0; i < 5; i++) {
      const yaw = (i / 5) * Math.PI * 2 + Math.sin(i * 2.2) * 0.25;
      const reach = 3.1 + (i % 2) * 0.72;
      const mid = new THREE.Vector3(Math.cos(yaw) * reach * 0.55, 4.45 + (i % 3) * 0.22, Math.sin(yaw) * reach * 0.55);
      const tip = new THREE.Vector3(Math.cos(yaw) * reach, 5.15 + (i % 2) * 0.55, Math.sin(yaw) * reach);
      trunkParts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([forkBase, mid, tip]), 6, 0.14, 5, false));

      for (let k = 0; k < 4; k++) {
        const s = 2.65 + (k % 2) * 0.5;
        const card = buildCurvedLeafSpray(s, s * 0.84, 0.48, 0.24, (k % 2 === 0 ? 1 : -1) * 0.16, 2, 2);
        card.rotateX(-0.98 + (k % 2) * 0.36);
        card.rotateY((k / 4) * Math.PI * 2 + yaw);
        card.translate(
          tip.x + Math.cos(k * 1.9 + i) * 0.65,
          tip.y + 0.45 + (k % 2) * 0.35,
          tip.z + Math.sin(k * 1.9 + i) * 0.65,
        );
        canopyParts.push(card);
      }
    }
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2;
      const card = buildCurvedLeafSpray(3.35, 2.85, 0.52, 0.26, 0.12, 2, 2);
      card.rotateX(-1.05 + (k % 2) * 0.24);
      card.rotateY(a);
      card.translate(Math.cos(a) * 1.15, 6.25 + (k % 2) * 0.35, Math.sin(a) * 1.15);
      canopyParts.push(card);
    }
  } else if (variant === 1) {
    // Koroi (Albizia procera): taller ascending vase-shaped trunk with airy layered crown.
    const flare = new THREE.CylinderGeometry(0.28, 0.56, 1.5, 8);
    flare.translate(0, 0.6, 0);
    trunkParts.push(flare);
    addButtressRoots(trunkParts, 4, 0.24, 0.68, 1.05, 0.105, 3.8);

    const trunkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.15, 0),
      new THREE.Vector3(-0.12, 2.2, 0.08),
      new THREE.Vector3(0.14, 4.4, -0.09),
      new THREE.Vector3(0.02, 6.2, 0.04),
    ]);
    trunkParts.push(new THREE.TubeGeometry(trunkCurve, 10, 0.24, 7, false));

    for (let i = 0; i < 6; i++) {
      const t = 0.52 + (i % 3) * 0.16;
      const start = trunkCurve.getPointAt(Math.min(0.95, t));
      const yaw = i * 2.399 + 0.5;
      const reach = 2.45 + (1 - t) * 1.2;
      const mid = new THREE.Vector3(start.x + Math.cos(yaw) * reach * 0.52, start.y + 1.0, start.z + Math.sin(yaw) * reach * 0.52);
      const tip = new THREE.Vector3(start.x + Math.cos(yaw) * reach, start.y + 1.75 + (i % 2) * 0.4, start.z + Math.sin(yaw) * reach);
      trunkParts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([start, mid, tip]), 5, 0.1, 5, false));

      for (let k = 0; k < 4; k++) {
        const s = 2.35 + ((i + k) % 2) * 0.42;
        const card = buildCurvedLeafSpray(s, s * 0.88, 0.42, 0.22, (k % 2 === 0 ? 1 : -1) * 0.18, 2, 2);
        card.rotateX(-0.85 + (k % 2) * 0.44);
        card.rotateY((k / 4) * Math.PI * 2 + yaw);
        card.translate(
          tip.x + Math.cos(k * 1.7) * 0.48,
          tip.y + 0.35 + (k % 2) * 0.38,
          tip.z + Math.sin(k * 1.7) * 0.48,
        );
        canopyParts.push(card);
      }
    }
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      const card = buildCurvedLeafSpray(2.8, 2.5, 0.46, 0.24, 0.1, 2, 2);
      card.rotateX(-0.98 + (k % 2) * 0.28);
      card.rotateY(a);
      card.translate(Math.cos(a) * 0.72, 7.95 + (k % 2) * 0.35, Math.sin(a) * 0.72);
      canopyParts.push(card);
    }
  } else {
    // Arjun (Terminalia arjuna): tall straight buttressed pale trunk + dense ascending clusters.
    const flare = new THREE.CylinderGeometry(0.32, 0.68, 1.85, 8);
    flare.translate(0, 0.78, 0);
    trunkParts.push(flare);
    addButtressRoots(trunkParts, 6, 0.28, 1.05, 1.48, 0.135, 8.1);

    const trunkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.15, 0),
      new THREE.Vector3(0.08, 2.4, -0.04),
      new THREE.Vector3(-0.06, 5.1, 0.06),
      new THREE.Vector3(0.02, 7.25, -0.02),
    ]);
    trunkParts.push(new THREE.TubeGeometry(trunkCurve, 10, 0.29, 7, false));

    for (let i = 0; i < 6; i++) {
      const t = 0.48 + i * 0.08;
      const start = trunkCurve.getPointAt(Math.min(0.95, t));
      const yaw = i * 2.399 + 0.15;
      const reach = 2.65 - (t - 0.48) * 1.45;
      const tip = new THREE.Vector3(
        start.x + Math.cos(yaw) * reach,
        start.y + 1.15 + (i % 2) * 0.42,
        start.z + Math.sin(yaw) * reach,
      );
      const mid = start.clone().lerp(tip, 0.5);
      mid.y += 0.35;
      trunkParts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([start, mid, tip]), 5, 0.11, 5, false));

      for (let k = 0; k < 4; k++) {
        const s = 2.45 + (k % 2) * 0.38;
        const card = buildCurvedLeafSpray(s, s * 0.92, 0.4, 0.25, (k % 2 === 0 ? 1 : -1) * 0.14, 2, 2);
        card.rotateX(-0.7 + (k % 2) * 0.5);
        card.rotateY((k / 4) * Math.PI * 2 + yaw);
        card.translate(
          tip.x + Math.cos(k * 2.1 + i) * 0.52,
          tip.y + 0.4 + (k % 2) * 0.32,
          tip.z + Math.sin(k * 2.1 + i) * 0.52,
        );
        canopyParts.push(card);
      }
    }
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const card = buildCurvedLeafSpray(2.75, 2.55, 0.44, 0.24, 0.1, 2, 2);
      card.rotateX(-0.88 + (k % 2) * 0.26);
      card.rotateY(a);
      card.translate(Math.cos(a) * 0.65, 8.35 + (k % 2) * 0.38, Math.sin(a) * 0.65);
      canopyParts.push(card);
    }
  }

  return {
    trunkGeo: mergeSimple(trunkParts, true, false),
    canopyGeo: mergeSimple(canopyParts, true, false),
  };
}

/**
 * Coastal Keya (Pandanus / screwpine) upgraded with radiating aerial stilt prop roots
 * and sculpted V-folded curved spiral sword blades.
 */
export function buildKeyaTree(): { rootGeo: THREE.BufferGeometry; bladeGeo: THREE.BufferGeometry } {
  const rootParts: THREE.BufferGeometry[] = [];
  const stem = new THREE.CylinderGeometry(0.14, 0.19, 0.85, 6);
  stem.translate(0, 0.38, 0);
  rootParts.push(stem);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.2;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(a) * 0.12, 0.55, Math.sin(a) * 0.12),
      new THREE.Vector3(Math.cos(a) * 0.34, 0.28, Math.sin(a) * 0.34),
      new THREE.Vector3(Math.cos(a) * 0.52, -0.08, Math.sin(a) * 0.52),
    ]);
    rootParts.push(new THREE.TubeGeometry(curve, 4, 0.042, 4, false));
  }

  const bladeParts: THREE.BufferGeometry[] = [];
  const darkBase = new THREE.Color(0x2d5422);
  const brightTip = new THREE.Color(0x76aa46);
  for (let i = 0; i < 16; i++) {
    const tier = i < 6 ? 0 : 1;
    const a = (i / 16) * Math.PI * 2 + tier * 0.24;
    const h = tier === 0 ? 2.15 : 2.55;
    const w = tier === 0 ? 0.24 : 0.28;
    const b = buildCurvedBlade(w, h, 0.62 + tier * 0.28, 0.18, 0.032, darkBase, brightTip, 4);
    b.rotateX(tier === 0 ? 0.26 : 0.58 + (i % 2) * 0.14);
    b.rotateY(a);
    b.translate(0, 0.55, 0);
    bladeParts.push(b);
  }

  return {
    rootGeo: mergeSimple(rootParts, true, false),
    bladeGeo: mergeSimple(bladeParts, false, true),
  };
}

/** Tapered asymmetric oval Mango fruit geometry hanging from a short pedicel stem. */
export function buildMangoFruitGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.14, 9, 8);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = y / 0.14;
    const curveX = t < 0 ? t * t * 0.032 : 0;
    const pinch = t < -0.25 ? 1 - Math.abs(t + 0.25) * 0.32 : 1.0;
    pos.setXYZ(i, x * 0.84 * pinch + curveX, y * 1.32 - 0.12, z * 0.78 * pinch);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Large bumpy ribbed oval Jackfruit geometry hanging close to trunk/branches. */
export function buildJackfruitGeometry(): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(0.28, 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const bump = 1 + Math.sin(x * 26) * Math.sin(y * 22) * Math.sin(z * 26) * 0.075;
    pos.setXYZ(i, x * 0.82 * bump, y * 1.38 * bump - 0.28, z * 0.82 * bump);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Slightly cupped ground-hugging forest litter decal plane for fallen leaves & twigs. */
export function buildForestLitterGeometry(): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(2.6, 2.6, 2, 2);
  geo.rotateX(-Math.PI * 0.5);
  return geo;
}

/** Crooked weathered fallen branch resting low on the forest floor. */
export function buildFallenBranchGeometry(): THREE.BufferGeometry {
  const main = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.1, 0.06, -0.18),
    new THREE.Vector3(-0.3, 0.11, 0.08),
    new THREE.Vector3(0.45, 0.07, -0.05),
    new THREE.Vector3(1.15, 0.05, 0.16),
  ]);
  const twig = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.05, 0.09, 0.04),
    new THREE.Vector3(0.32, 0.14, 0.42),
    new THREE.Vector3(0.55, 0.08, 0.62),
  ]);
  return mergeSimple([
    new THREE.TubeGeometry(main, 8, 0.065, 5, false),
    new THREE.TubeGeometry(twig, 4, 0.032, 4, false),
  ]);
}

/** Flared radiating exposed roots anchoring large jungle, banyan, mango & jackfruit trunks. */
export function buildExposedRootGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + (i % 2) * 0.24;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(a) * 0.25, 0.36, Math.sin(a) * 0.25),
      new THREE.Vector3(Math.cos(a) * 0.85, 0.16, Math.sin(a) * 0.85),
      new THREE.Vector3(Math.cos(a) * 1.55, -0.06, Math.sin(a) * 1.55),
    ]);
    parts.push(new THREE.TubeGeometry(curve, 6, 0.095, 5, false));
  }
  return mergeSimple(parts);
}

/** Hanging tropical forest vine / liana drooping gracefully from canopy branches. */
export function buildHangingVineGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) {
    const ox = (i - 1) * 0.28;
    const oz = i === 1 ? 0.24 : -0.14;
    const len = 3.2 + (i % 2) * 1.1;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(ox, 0.4, oz),
      new THREE.Vector3(ox + Math.sin(i + 1) * 0.22, -len * 0.35, oz + 0.12),
      new THREE.Vector3(ox - Math.cos(i) * 0.18, -len * 0.72, oz - 0.1),
      new THREE.Vector3(ox + 0.1, -len, oz + 0.05),
    ]);
    parts.push(new THREE.TubeGeometry(curve, 8, 0.028, 4, false));
  }
  return mergeSimple(parts);
}

/**
 * Multi-octave weathered coastal boulder geometry (irregular eroded strata, grounded bottom).
 */
export function buildErodedCoastalRock(seed: number, sx: number, sy: number, sz: number): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(1.0, 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n1 = Math.sin(x * 2.9 + seed) * Math.cos(y * 2.4 - seed * 0.7) * Math.sin(z * 2.7 + seed * 1.1);
    const n2 = Math.cos(x * 5.8 - y * 4.5 + seed * 1.9) * 0.13;
    const strata = Math.sin(y * 6.5 + n1 * 1.4) * 0.055;
    const flatten = y < -0.2 ? 0.56 : 1.0;
    const r = 0.82 + n1 * 0.22 + n2 + strata;
    pos.setXYZ(i, x * r * sx, y * r * sy * flatten, z * r * sz);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Exact number of individual segmented bamboo stems in every curated bamboo thicket clump. */
export const BAMBOO_STEMS_PER_CLUSTER = 34;

function deterministicHash(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Builds one ultra-dense Bangladeshi bamboo thicket (34 individual segmented stems)
 * with varied height, thickness, outward bow, raised node rings, and narrow arching
 * bamboo leaf sprays merged into 2 GPU-instanced geometries (culms + wind-swaying leaves).
 */
export function buildBambooThicketGeometry(): {
  culmGeo: THREE.BufferGeometry;
  leafGeo: THREE.BufferGeometry;
} {
  const culmParts: THREE.BufferGeometry[] = [];
  const leafParts: THREE.BufferGeometry[] = [];

  const baseCulmCol = new THREE.Color(0x526430);
  const midCulmCol = new THREE.Color(0x7d9948);
  const nodeRingCol = new THREE.Color(0xa6b569);
  const upperCulmCol = new THREE.Color(0x6e9141);

  const leafBaseCol = new THREE.Color(0x284e21);
  const leafMidCol = new THREE.Color(0x4f8434);
  const leafTipCol = new THREE.Color(0x88b452);
  const tmpCol = new THREE.Color();

  for (let i = 0; i < BAMBOO_STEMS_PER_CLUSTER; i++) {
    const h1 = deterministicHash(i * 1.13 + 0.7);
    const h2 = deterministicHash(i * 2.41 + 3.1);
    const h3 = deterministicHash(i * 3.77 + 5.9);
    const h4 = deterministicHash(i * 5.03 + 9.2);

    // Tight organic oval thicket packing using golden angle + slight jitter.
    const ringT = Math.sqrt((i + 0.5) / BAMBOO_STEMS_PER_CLUSTER);
    const angle = i * 2.39996 + (h1 - 0.5) * 0.28;
    const baseDist = 0.08 + ringT * 1.58;
    const ox = Math.cos(angle) * baseDist * 1.08;
    const oz = Math.sin(angle) * baseDist * 0.94;

    const stemHeight = 5.8 + h2 * 4.8; // 5.8m – 10.6m varied heights
    const baseRadius = 0.052 + h3 * 0.04; // 0.052m – 0.092m varied thickness
    const bowOut = (0.28 + ringT * 1.65) * (0.78 + h4 * 0.45);
    const bowAngle = angle + (h2 - 0.5) * 0.42;
    const dx = Math.cos(bowAngle);
    const dz = Math.sin(bowAngle);

    // Segmented curved culm tube with raised node rings.
    const internodes = 7 + Math.floor(stemHeight * 0.55);
    const radialSegs = 5;
    const positions: number[] = [];
    const normals: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];

    const ringCount = internodes * 2 + 1;
    const ringPts: THREE.Vector3[] = [];
    const ringRad: number[] = [];
    const ringColors: THREE.Color[] = [];

    for (let r = 0; r < ringCount; r++) {
      const isNode = r > 0 && r < ringCount - 1 && r % 2 === 0;
      const t = r / (ringCount - 1);
      const bow = bowOut * t * t * (0.35 + 0.65 * t);
      const px = ox + dx * bow;
      const py = stemHeight * t - bow * 0.14;
      const pz = oz + dz * bow;
      ringPts.push(new THREE.Vector3(px, py, pz));

      const taper = 1.0 - t * 0.58;
      // Raised flared collar right at each bamboo node ring.
      const rad = baseRadius * taper * (isNode ? 1.24 : 0.96);
      ringRad.push(rad);

      const c = new THREE.Color();
      if (isNode) {
        c.copy(nodeRingCol);
      } else if (t < 0.25) {
        c.lerpColors(baseCulmCol, midCulmCol, t / 0.25);
      } else {
        c.lerpColors(midCulmCol, upperCulmCol, (t - 0.25) / 0.75);
      }
      c.offsetHSL((h1 - 0.5) * 0.04, 0, (h4 - 0.5) * 0.07);
      ringColors.push(c);
    }

    const up = new THREE.Vector3(0, 1, 0);
    const tangent = new THREE.Vector3();
    const right = new THREE.Vector3();
    const fwd = new THREE.Vector3();
    const tmpV = new THREE.Vector3();

    for (let r = 0; r < ringCount; r++) {
      const pPrev = ringPts[Math.max(0, r - 1)];
      const pNext = ringPts[Math.min(ringCount - 1, r + 1)];
      tangent.subVectors(pNext, pPrev).normalize();
      right.crossVectors(tangent, up);
      if (right.lengthSq() < 0.0001) right.set(1, 0, 0);
      right.normalize();
      fwd.crossVectors(right, tangent).normalize();

      const p = ringPts[r];
      const rad = ringRad[r];
      const col = ringColors[r];

      for (let s = 0; s <= radialSegs; s++) {
        const a = (s / radialSegs) * Math.PI * 2;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        tmpV.set(
          right.x * ca + fwd.x * sa,
          right.y * ca + fwd.y * sa,
          right.z * ca + fwd.z * sa,
        ).normalize();
        positions.push(p.x + tmpV.x * rad, p.y + tmpV.y * rad, p.z + tmpV.z * rad);
        normals.push(tmpV.x, tmpV.y, tmpV.z);
        colors.push(col.r, col.g, col.b);
      }
    }

    for (let r = 0; r < ringCount - 1; r++) {
      for (let s = 0; s < radialSegs; s++) {
        const a = r * (radialSegs + 1) + s;
        const b = a + radialSegs + 1;
        indices.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }

    const stemGeo = new THREE.BufferGeometry();
    stemGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    stemGeo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    stemGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    stemGeo.setIndex(indices);
    culmParts.push(stemGeo);

    // Narrow arching bamboo leaf sprays fanning from the upper half nodes & arching crown tip.
    const nodeStart = Math.max(2, Math.floor(ringCount * 0.44));
    for (let r = nodeStart; r < ringCount; r += 2) {
      const p = ringPts[r];
      const heightFrac = r / (ringCount - 1);
      const isCrown = r >= ringCount - 2;
      const sprays = isCrown ? 4 : heightFrac > 0.72 ? 3 : 2;
      for (let sp = 0; sp < sprays; sp++) {
        const yaw = bowAngle + (sp / sprays) * Math.PI * 2 + r * 0.73 + h3 * 2.1;
        const leafLen = isCrown ? 1.15 + h2 * 0.35 : 0.78 + h4 * 0.42;
        const leafW = 0.085 + (sp % 2) * 0.025;
        const bend = 0.36 + (isCrown ? 0.16 : 0.08);
        tmpCol.lerpColors(leafMidCol, leafTipCol, heightFrac * 0.65);
        const blade = buildCurvedBlade(leafW, leafLen, bend, (sp % 2 === 0 ? 1 : -1) * 0.24, 0.014, leafBaseCol, tmpCol, 3);
        blade.rotateX(isCrown ? 0.52 : 0.78 + (sp % 2) * 0.2);
        blade.rotateY(yaw);
        blade.translate(p.x, p.y, p.z);
        leafParts.push(blade);
      }
    }
  }

  return {
    culmGeo: mergeSimple(culmParts, false, true),
    leafGeo: mergeSimple(leafParts, false, true),
  };
}

