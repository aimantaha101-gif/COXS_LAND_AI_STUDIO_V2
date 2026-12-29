// Advanced Bay of Bengal Ocean Shader Surface for COX'S LAND:
// - 4-wave directional Gerstner displacement with realistic rolling crest shapes
//   (large ocean swells, medium rolling waves, wind-driven waves, cross-chop)
// - Rich offshore blue -> ocean blue -> luminous turquoise -> clear shallow aqua
// - Protected blue horizon blending (never turns black, muddy, brown, or yellow)
// - Synchronized dynamic swash run-up, moving breaking shoreline foam, crest whitecaps
//   & rock-shelf turbulence driven by shorelineInteraction.ts
// - Fresnel sky/environment reflection + sharp & broad sun specular sparkle
// - Zero CPU per-frame vertex writes (100% GPU shader).
// Only src/engine/render imports Three.js.
import * as THREE from 'three';
import type { LightingSnapshot } from '../../systems/match/matchClock.ts';
import { SEA_LEVEL } from '../../systems/world/islandWorld.ts';
import { SHORELINE_GLSL_HELPERS, type ShorelineSystem } from './shorelineInteraction.ts';

export type WaterSurfaceHandle = {
  mesh: THREE.Mesh;
  update: (timeSec: number, lighting: LightingSnapshot) => void;
  setWaveDetail: (detail: number) => void;
  dispose: () => void;
};

const _skyDay = new THREE.Color(0x6ec2f5);
const _horNight = new THREE.Color(0x163d66);
const _horDay = new THREE.Color(0x4a9ad6);
const _deepNight = new THREE.Color(0x041d38);
const _deepDay = new THREE.Color(0x06376b);
const _oceanNight = new THREE.Color(0x062f52);
const _oceanDay = new THREE.Color(0x0b6096);
const _midNight = new THREE.Color(0x0b4860);
const _midDay = new THREE.Color(0x1393b0);
const _shallowNight = new THREE.Color(0x1a686e);
const _shallowDay = new THREE.Color(0x3ad1c9);

/**
 * Computes approximate CPU surface height matching the primary Gerstner swells so
 * the swimming camera and floating props stay safely above moving wave crests.
 */
export function sampleOceanWaveHeight(x: number, z: number, timeSec: number): number {
  const s1 = Math.sin((0.86 * x + 0.51 * z) * 0.085 - timeSec * 1.15) * 0.48;
  const s2 = Math.sin((-0.34 * x + 0.94 * z) * 0.145 - timeSec * 1.48) * 0.28;
  const s3 = Math.sin((0.62 * x - 0.78 * z) * 0.27 - timeSec * 1.92) * 0.14;
  return SEA_LEVEL + s1 + s2 + s3;
}

export function createWaterSurface(shoreline: ShorelineSystem, supportsVertexTextures = true): WaterSurfaceHandle {
  const size = 2400;
  const segs = 176;
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uShoreTime: shoreline.uniforms.uShoreTime,
      uShoreHeightMap: shoreline.uniforms.uShoreHeightMap,
      uShoreWorldSize: shoreline.uniforms.uShoreWorldSize,
      uSwashStrength: shoreline.uniforms.uSwashStrength,
      uWaveDetail: shoreline.uniforms.uWaveDetail,
      uWindStrength: shoreline.uniforms.uWindStrength,
      uSunDir: { value: new THREE.Vector3(0.35, 0.82, 0.42).normalize() },
      uSunColor: { value: new THREE.Color(0xfff6e3) },
      uSkyColor: { value: new THREE.Color(0x7ac5f2) },
      uDeepColor: { value: new THREE.Color(0x06376b) },
      uOceanColor: { value: new THREE.Color(0x0b6096) },
      uMidColor: { value: new THREE.Color(0x1393b0) },
      uShallowColor: { value: new THREE.Color(0x3ad1c9) },
      uHorizonBlue: { value: new THREE.Color(0x4f9cd6) },
      uFogColor: { value: new THREE.Color(0xc5e7f7) },
      uFogNear: { value: 320 },
      uFogFar: { value: 1120 },
    },
    vertexShader: /* glsl */ `
      ${SHORELINE_GLSL_HELPERS}
      uniform float uWaveDetail;
      uniform float uWindStrength;

      varying vec3 vWorldPos;
      varying vec3 vWaveNormal;
      varying float vWaveCrest;
      varying float vBedY;
      varying float vSlope;

      // Single physically coherent Gerstner wave returning XYZ displacement and accumulating tangent/binormal.
      vec3 gerstnerWave(
        vec2 pos,
        vec2 dir,
        float steepness,
        float wavelength,
        float speed,
        inout vec3 tangent,
        inout vec3 binormal
      ) {
        float k = 6.2831853 / wavelength;
        float c = sqrt(9.81 / k) * speed;
        vec2 d = normalize(dir);
        float f = k * (dot(d, pos) - c * uShoreTime);
        float a = steepness / k;

        float cf = cos(f);
        float sf = sin(f);
        tangent += vec3(
          -d.x * d.x * (steepness * sf),
          d.x * (steepness * cf),
          -d.x * d.y * (steepness * sf)
        );
        binormal += vec3(
          -d.x * d.y * (steepness * sf),
          d.y * (steepness * cf),
          -d.y * d.y * (steepness * sf)
        );

        return vec3(d.x * (a * cf), a * sf, d.y * (a * cf));
      }

      void main() {
        vec4 baseWp = modelMatrix * vec4(position, 1.0);
        ${supportsVertexTextures ? `vec2 bedInfo = sampleShoreBed(baseWp.xz);` : `vec2 bedInfo = vec2(-6.0, 0.0);`}
        float bedY = bedInfo.x;
        float depth = max(0.0, -bedY);

        // Dampen huge swells smoothly as water shallows onto the sandy beach while keeping lively surf!
        float swellScale = mix(0.28, 1.0, smoothstep(0.0, 5.5, depth));
        float windBoost = 0.85 + uWindStrength * 0.45;

        vec3 tangent = vec3(1.0, 0.0, 0.0);
        vec3 binormal = vec3(0.0, 0.0, 1.0);
        vec3 disp = vec3(0.0);

        // 1. Large rolling ocean swell
        disp += gerstnerWave(baseWp.xz, vec2(0.86, 0.51), 0.14 * swellScale * windBoost, 48.0, 0.82, tangent, binormal);
        // 2. Medium coastal rolling wave
        disp += gerstnerWave(baseWp.xz, vec2(-0.34, 0.94), 0.12 * swellScale * windBoost, 28.0, 0.92, tangent, binormal);
        // 3. Smaller wind-driven wave
        disp += gerstnerWave(baseWp.xz, vec2(0.62, -0.78), 0.08 * swellScale * uWaveDetail, 15.0, 1.08, tangent, binormal);
        // 4. Short cross-chop wave for natural crest irregularity
        disp += gerstnerWave(baseWp.xz, vec2(-0.82, -0.57), 0.05 * uWaveDetail, 9.5, 1.22, tangent, binormal);

        vec3 swash = evalShoreSwash(baseWp.xz);
        // Lift the thin swash tongue softly up the beach slope so water visibly slides over sand!
        float swashZone = smoothstep(0.95, -0.15, bedY) * smoothstep(-1.8, -0.05, bedY);
        float swashLift = max(0.0, swash.x - bedY) * swashZone * 0.25;

        vec3 displaced = baseWp.xyz + disp;
        displaced.y += swashLift;

        vWorldPos = displaced;
        vec3 rawNorm = cross(binormal, tangent);
        vWaveNormal = length(rawNorm) > 0.0001 ? normalize(rawNorm) : vec3(0.0, 1.0, 0.0);
        vWaveCrest = smoothstep(0.28, 0.98, disp.y);
        vBedY = bedY;
        vSlope = bedInfo.y;

        gl_Position = projectionMatrix * viewMatrix * vec4(displaced, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      ${SHORELINE_GLSL_HELPERS}
      uniform float uWaveDetail;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uSkyColor;
      uniform vec3 uDeepColor;
      uniform vec3 uOceanColor;
      uniform vec3 uMidColor;
      uniform vec3 uShallowColor;
      uniform vec3 uHorizonBlue;
      uniform vec3 uFogColor;
      uniform float uFogNear;
      uniform float uFogFar;

      varying vec3 vWorldPos;
      varying vec3 vWaveNormal;
      varying float vWaveCrest;
      varying float vBedY;
      varying float vSlope;

      void main() {
        vec2 bedInfo = sampleShoreBed(vWorldPos.xz);
        float bedY = bedInfo.x;
        float slope = bedInfo.y;
        vec3 swash = evalShoreSwash(vWorldPos.xz);

        // Moving waterline edge follows the real advancing/retreating swash pulse!
        float waterEdgeY = swash.x * 0.72;
        if (bedY > waterEdgeY + 0.14) discard;

        float depth = max(0.0, waterEdgeY - bedY);

        // Multi-scale animated surface micro-ripple normal perturbation (layered over Gerstner normal).
        vec2 p = vWorldPos.xz;
        float n1 = slNoise(p * 0.22 + vec2(uShoreTime * 0.42, -uShoreTime * 0.28));
        float n2 = slNoise(p * 0.58 + vec2(-uShoreTime * 0.55, uShoreTime * 0.36));
        float n3 = slNoise(p * 1.35 + vec2(uShoreTime * 0.75, uShoreTime * 0.48)) * uWaveDetail;
        float ripX = (n1 - 0.5) * 0.16 + (n2 - 0.5) * 0.11 + (n3 - 0.5) * 0.06;
        float ripZ = (slNoise(p * 0.26 + vec2(-uShoreTime * 0.36, uShoreTime * 0.31)) - 0.5) * 0.16
                   + (slNoise(p * 0.64 + vec2(uShoreTime * 0.48, -uShoreTime * 0.42)) - 0.5) * 0.11;
        vec3 N = normalize(vWaveNormal + vec3(ripX, 0.0, ripZ));

        vec3 rawV = cameraPosition - vWorldPos;
        vec3 V = length(rawV) > 0.0001 ? normalize(rawV) : vec3(0.0, 1.0, 0.0);
        vec3 L = normalize(uSunDir);
        vec3 rawH = V + L;
        vec3 H = length(rawH) > 0.0001 ? normalize(rawH) : N;

        // Smooth depth color gradient: crystal turquoise shallows -> reef teal -> rich ocean blue -> deep blue.
        vec3 waterCol = mix(uShallowColor, uMidColor, smoothstep(0.0, 2.3, depth));
        waterCol = mix(waterCol, uOceanColor, smoothstep(1.9, 5.8, depth));
        waterCol = mix(waterCol, uDeepColor, smoothstep(5.0, 12.2, depth));

        // Subtle estuarine turquoise-emerald mixing plume where the central river feeds the Bay of Bengal.
        float riverMouthDist = length(vWorldPos.xz - vec2(12.0, 302.0));
        float estuaryMix = smoothstep(105.0, 12.0, riverMouthDist) * smoothstep(9.0, 0.2, depth);
        waterCol = mix(waterCol, mix(uMidColor, vec3(0.09, 0.56, 0.57), 0.45), estuaryMix * 0.48);

        // Subtle subsurface turquoise glow through backlit wave crests.
        float sss = pow(max(dot(V, -L + N * 0.45), 0.0001), 3.0) * vWaveCrest;
        waterCol += vec3(0.05, 0.27, 0.26) * sss * smoothstep(0.0, 3.2, depth);

        // Physical Fresnel sky reflection (stays vibrant coastal blue at shallow grazing angles).
        float cosTheta = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = 0.04 + 0.96 * pow(max(1.0 - cosTheta, 0.0001), 4.0);
        vec3 reflSky = mix(uHorizonBlue, uSkyColor, smoothstep(0.0, 0.62, max(V.y, 0.0)));
        waterCol = mix(waterCol, reflSky, clamp(fresnel * 0.66, 0.0, 0.72));

        // Crisp sun sparkle + soft broad reflection path.
        float ndh = max(dot(N, H), 0.0001);
        float specTight = pow(ndh, 128.0) * 1.38;
        float specBroad = pow(ndh, 18.0) * 0.14;
        waterCol += uSunColor * (specTight + specBroad);

        // Frothy organic noise mask (prevents static uniform white outline along the beach).
        float frothA = slNoise(p * 0.38 + vec2(uShoreTime * 0.25, -uShoreTime * 0.18));
        float frothB = slNoise(p * 1.12 - vec2(uShoreTime * 0.32, uShoreTime * 0.24));
        float froth = clamp(frothA * 0.62 + frothB * 0.52, 0.0, 1.0);

        // 1. Advancing wave-edge foam (peaks near the moving swash line and breaks up organically).
        float leadEdge = smoothstep(0.58, 0.02, depth) * smoothstep(0.28, 0.85, froth + 0.22);
        // 2. Rolling surf-zone breakers marching toward the beach.
        float breakerWave = sin(depth * 3.8 - uShoreTime * 2.05 + frothA * 2.4);
        float surfBand = smoothstep(0.46, 0.92, breakerWave) * smoothstep(3.8, 0.25, depth) * smoothstep(0.25, 0.82, froth);
        // 3. Foam bubbling around steep coastal & intertidal rocks.
        float rockTurbulence = smoothstep(0.14, 0.42, slope) * smoothstep(2.4, 0.02, depth) * smoothstep(0.22, 0.75, froth + 0.15);
        // 4. Deep-sea Gerstner wave crest whitecaps.
        float crestFoam = smoothstep(0.46, 0.92, vWaveCrest) * smoothstep(0.35, 0.82, froth) * 0.62 * uWaveDetail;

        float totalFoam = clamp(leadEdge * 0.92 + surfBand * 0.82 + rockTurbulence * 0.88 + crestFoam, 0.0, 1.0);
        vec3 foamColor = mix(vec3(0.84, 0.95, 0.98), vec3(0.98, 1.0, 1.0), froth);
        waterCol = mix(waterCol, foamColor, totalFoam * 0.92);

        // Soft transparency near shallow wet sand so submerged golden sand & rocks shine through!
        float alpha = mix(0.28, 0.94, smoothstep(0.0, 1.9, depth));
        alpha = max(alpha, totalFoam * 0.92);

        // Distance horizon fade: blend smoothly into coastal blue-tinted sky instead of murky gray/yellow fog!
        float dist = length(cameraPosition - vWorldPos);
        float fogFactor = smoothstep(uFogNear, uFogFar, dist);
        vec3 oceanFogTarget = mix(uHorizonBlue, uFogColor, 0.48);
        waterCol = mix(waterCol, oceanFogTarget, fogFactor * 0.86);

        gl_FragColor = vec4(waterCol, alpha);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = SEA_LEVEL;
  mesh.renderOrder = 1;

  return {
    mesh,
    setWaveDetail(detail: number): void {
      shoreline.setWaveDetail(detail);
    },
    update(_timeSec: number, lighting: LightingSnapshot): void {
      mat.uniforms.uSunDir.value
        .set(lighting.sunDirection.x, Math.max(0.18, lighting.sunDirection.y), lighting.sunDirection.z)
        .normalize();
      mat.uniforms.uSunColor.value.setHex(lighting.sunColor);

      // Keep ocean reflections & distant sea vibrant blue during daylight/sunset, darkening naturally only at night.
      const dayBlend = THREE.MathUtils.clamp(lighting.dayRatio, 0, 1);
      mat.uniforms.uSkyColor.value.setHex(lighting.skyHorizon).lerp(_skyDay, 0.48 * dayBlend);
      mat.uniforms.uHorizonBlue.value.copy(_horNight).lerp(_horDay, dayBlend);
      mat.uniforms.uDeepColor.value.copy(_deepNight).lerp(_deepDay, dayBlend);
      mat.uniforms.uOceanColor.value.copy(_oceanNight).lerp(_oceanDay, dayBlend);
      mat.uniforms.uMidColor.value.copy(_midNight).lerp(_midDay, dayBlend);
      mat.uniforms.uShallowColor.value.copy(_shallowNight).lerp(_shallowDay, dayBlend);
      mat.uniforms.uFogColor.value.setHex(lighting.fogColor);
    },
    dispose(): void {
      geo.dispose();
      mat.dispose();
    },
  };
}
