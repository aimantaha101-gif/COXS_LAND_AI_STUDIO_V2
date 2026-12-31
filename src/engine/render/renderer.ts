// Only src/engine/render imports Three.js. It displays game state and never changes it.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { QualityProfile } from '../../core/config.ts';
import type { PlayerState } from '../../core/contracts.ts';
import type { AssetLoader } from '../assetStore.ts';
import type { LightingSnapshot } from '../../systems/match/matchClock.ts';
import {
  DEFAULT_CAMERA_SETTINGS,
  getSuitColorHex,
  getVisorColorHex,
  type CameraSettings,
  type CharacterSettings,
} from '../../systems/settings/gameSettings.ts';
import type { FruitInstance, ThrownStone } from '../../systems/gameplay/fruitInteraction.ts';
import { SEA_LEVEL, type IslandWorld } from '../../systems/world/islandWorld.ts';
import { createCombatVfx } from './combatVfx.ts';
import { createHighDetailSurvivor, SURVIVOR_FORWARD_YAW_OFFSET, type SurvivorSex } from './highDetailSurvivor.ts';
import { createAnimatedCharacter, type AnimatedCharacterInstance, type CharacterAssetDefinition, type CharacterAnimation } from './characterAssetPipeline.ts';
import { createIslandScene, type GuardVisualState } from './islandScene.ts';
import { sampleOceanWaveHeight } from './waterSurface.ts';

export const modelLoader: AssetLoader = {
  load: async (url) => (await new GLTFLoader().loadAsync(url)).scene,
  placeholder: () => new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xff00ff })),
};

const FALLBACK_LIGHTING: LightingSnapshot = {
  progress: 0.25,
  dayRatio: 1,
  phase: 'day',
  weather: 'clear',
  detailedWeather: 'clear',
  cloudCoverage: 0.48,
  cloudColor: 0xfafcff,
  cloudShadowColor: 0x9ab0c4,
  cloudOpacity: 0.72,
  rainIntensity: 0,
  groundWetness: 0,
  roadWetness: 0,
  forestWetness: 0,
  puddleLevel: 0,
  visibilityFactor: 1,
  humidity: 0.5,
  windStrength: 0.38,
  windDirectionRad: 0.42,
  lightningFlash: 0,
  sunDirection: { x: 0.3, y: 0.9, z: 0.3 },
  sunVisible: true,
  sunIntensity: 1.75,
  ambientIntensity: 1.48,
  hemiGroundColor: 0x7b7256,
  skyZenith: 0x2f88d6,
  skyHorizon: 0xc5e7f7,
  sunColor: 0xfff5dc,
  fogColor: 0xc5e7f7,
  lavaGlow: 0,
};

export function createRenderer(
  canvas: HTMLCanvasElement,
  quality: QualityProfile,
  onContext: (lost: boolean) => void,
  world: IslandWorld,
) {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'default' });
  }
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const gl = renderer.getContext();
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const rendererName = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
  const isSoftwareGl = /swiftshader|llvmpipe|software/i.test(rendererName);
  const maxVertexTexUnits = Number(gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS)) || 0;
  const supportsVertexTextures = maxVertexTexUnits > 0;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9fd3e8);

  let pmrem: THREE.PMREMGenerator | null = null;
  let roomEnv: RoomEnvironment | null = null;
  let envRT: THREE.WebGLRenderTarget | null = null;
  try {
    pmrem = new THREE.PMREMGenerator(renderer);
    roomEnv = new RoomEnvironment();
    envRT = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.55;
  } catch {
    scene.environment = null;
    envRT?.dispose();
    roomEnv?.dispose();
    pmrem?.dispose();
    envRT = null;
    roomEnv = null;
    pmrem = null;
  }

  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 1300);

  const hemi = new THREE.HemisphereLight(0xdff3ff, 0x7b7256, 1.35);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff1d0, 1.85);
  sun.position.set(120, 150, 80);
  sun.shadow.camera.left = -95;
  sun.shadow.camera.right = 95;
  sun.shadow.camera.top = 95;
  sun.shadow.camera.bottom = -95;
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 420;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.035;
  scene.add(sun);
  scene.add(sun.target);

  const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const islandScene = createIslandScene(scene, world, maxAnisotropy, supportsVertexTextures);

  // Detailed male survivor is the active local-player visual. Female is available
  // through createHighDetailSurvivor('female') for character selection/NPC spawning.
  let playerSex: SurvivorSex = 'male';
  let playerVisual = createHighDetailSurvivor(playerSex);
  let animatedPlayerVisual: AnimatedCharacterInstance | null = null;
  let animatedPlayerAssetScale = 1;
  let currentSuitHex = getSuitColorHex('jungle');
  let currentAccentHex = getVisorColorHex('obsidian');
  let currentVisualScale = 1;
  playerVisual.setAppearance(currentSuitHex, currentAccentHex, currentVisualScale);
  scene.add(playerVisual.group);
  const combatVfx = createCombatVfx(scene);

  let profile = quality;
  let lost = false;
  let simTime = 0;
  let appliedShadowSize = 0;

  // Live customizable third-person camera state initialized to current defaults.
  let camSettings: CameraSettings = { ...DEFAULT_CAMERA_SETTINGS };
  let appliedZoom = -1;
  let camYaw = 0;
  let camPitch = DEFAULT_CAMERA_SETTINGS.verticalAngle;
  const camTarget = new THREE.Vector3(0, DEFAULT_CAMERA_SETTINGS.heightOffset, 0);
  const desiredTarget = new THREE.Vector3();
  const desiredPos = new THREE.Vector3();
  const skyLookTarget = new THREE.Vector3();
  let cameraInitialized = false;

  const fog = new THREE.Fog(0xbfe4f0, 180, 680);
  scene.fog = fog;

  const resize = (): void => {
    const width = canvas.clientWidth || 1;
    const height = canvas.clientHeight || 1;
    const maxPr = isSoftwareGl ? Math.min(profile.maxPixelRatio, 1.0) : profile.maxPixelRatio;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxPr));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };

  const setQuality = (next: QualityProfile): void => {
    profile = next;
    camera.far = 1300;
    fog.near = next.drawDistance * 1.1;
    fog.far = Math.max(next.drawDistance * 3.6, 560);

    const shadowsOn = next.shadows && !isSoftwareGl;
    renderer.shadowMap.enabled = shadowsOn;
    sun.castShadow = shadowsOn;
    if (shadowsOn) {
      const targetSize = next.shadowMapSize;
      const frustum = next.name === 'ultra' ? 115 : 88;
      sun.shadow.camera.left = -frustum;
      sun.shadow.camera.right = frustum;
      sun.shadow.camera.top = frustum;
      sun.shadow.camera.bottom = -frustum;
      sun.shadow.camera.updateProjectionMatrix();
      if (appliedShadowSize !== targetSize) {
        appliedShadowSize = targetSize;
        sun.shadow.mapSize.set(targetSize, targetSize);
        if (sun.shadow.map) {
          sun.shadow.map.dispose();
          sun.shadow.map = null;
        }
      }
    }

    islandScene.setQuality(next);
    resize();
  };

  const onLost = (event: Event): void => {
    event.preventDefault();
    lost = true;
    onContext(true);
  };
  const onRestored = (): void => {
    lost = false;
    onContext(false);
  };
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);
  window.addEventListener('resize', resize);
  setQuality(quality);

  return {
    setQuality,
    setCameraSettings(next: CameraSettings): void {
      camSettings = { ...next };
      if (Math.abs(appliedZoom - next.zoom) > 0.001) {
        appliedZoom = next.zoom;
        camera.fov = Math.max(40, Math.min(76, 60 / Math.max(0.75, next.zoom)));
        camera.updateProjectionMatrix();
      }
    },
    setCharacterAppearance(next: CharacterSettings): void {
      currentSuitHex = getSuitColorHex(next.suitId);
      currentAccentHex = getVisorColorHex(next.visorId);
      currentVisualScale = next.visualScale;
      playerVisual.setAppearance(currentSuitHex, currentAccentHex, currentVisualScale);
      if (animatedPlayerVisual) animatedPlayerVisual.group.scale.setScalar(animatedPlayerAssetScale * currentVisualScale);
    },
    /** Load a real GLB/GLTF character; retain the procedural survivor as a safe fallback. */
    async setPlayerCharacterAsset(definition: CharacterAssetDefinition): Promise<boolean> {
      let next: AnimatedCharacterInstance;
      try {
        next = await createAnimatedCharacter(definition);
      } catch (error) {
        console.warn(`[COXS LAND] Character asset failed to load (${definition.id}); keeping procedural fallback.`, error);
        return false;
      }
      if (lost) { next.dispose(); return false; }
      const previous = animatedPlayerVisual;
      animatedPlayerVisual = next;
      animatedPlayerAssetScale = definition.scale ?? 1;
      next.group.scale.setScalar(animatedPlayerAssetScale * currentVisualScale);
      scene.add(next.group);
      playerVisual.group.visible = false;
      if (previous) { scene.remove(previous.group); previous.dispose(); }
      return true;
    },
    /** Restore the built-in survivor and release the active GLB instance. */
    clearPlayerCharacterAsset(): void {
      if (animatedPlayerVisual) {
        scene.remove(animatedPlayerVisual.group);
        animatedPlayerVisual.dispose();
        animatedPlayerVisual = null;
        animatedPlayerAssetScale = 1;
      }
      playerVisual.group.visible = true;
    },
    setPlayerCharacterSex(nextSex: SurvivorSex): void {
      if (nextSex === playerSex) return;
      if (animatedPlayerVisual) {
        scene.remove(animatedPlayerVisual.group);
        animatedPlayerVisual.dispose();
        animatedPlayerVisual = null;
        animatedPlayerAssetScale = 1;
      }
      playerVisual.group.visible = true;
      const oldGroup = playerVisual.group;
      const position = oldGroup.position.clone();
      const rotation = oldGroup.rotation.clone();
      scene.remove(oldGroup);
      playerVisual.dispose();
      playerSex = nextSex;
      playerVisual = createHighDetailSurvivor(playerSex);
      playerVisual.group.position.copy(position);
      playerVisual.group.rotation.copy(rotation);
      playerVisual.setAppearance(currentSuitHex, currentAccentHex, currentVisualScale);
      scene.add(playerVisual.group);
    },
    triggerFootSplash(x: number, y: number, z: number, kind: 'mud' | 'water' | 'wetSand'): void {
      islandScene.triggerFootSplash(x, y, z, kind);
    },
    spawnTracer(fromX: number, fromY: number, fromZ: number, toX: number, toY: number, toZ: number, colorHex?: number): void {
      combatVfx.spawnTracer(fromX, fromY, fromZ, toX, toY, toZ, colorHex);
    },
    spawnImpact(x: number, y: number, z: number, colorHex?: number, scale?: number): void {
      combatVfx.spawnImpact(x, y, z, colorHex, scale);
    },
    render(
      player: PlayerState,
      targetYaw = 0,
      targetPitch = camSettings.verticalAngle,
      dtSeconds = 1 / 30,
      lighting: LightingSnapshot = FALLBACK_LIGHTING,
      guards?: readonly GuardVisualState[],
      playerMuzzleFlash = false,
      fruits?: readonly FruitInstance[],
      stones?: readonly ThrownStone[],
      playerHitIntensity = 0,
      playerDead = false,
    ): void {
      if (lost) return;
      const dt = Math.min(Math.max(dtSeconds, 0), 0.1);
      simTime += dt;

      const { x, y, z } = player.position;

      // Sync sun (shadow frustum tracks player; lower elevation clamp allows genuinely long sunrise/sunset shadows
      // and short tight shadows directly beneath objects when the sun is overhead at noon).
      const sunRadius = 190;
      const sunHeight = lighting.sunVisible
        ? Math.max(11, lighting.sunDirection.y * sunRadius)
        : Math.max(42, Math.abs(lighting.sunDirection.y) * sunRadius);
      sun.color.setHex(lighting.sunColor);
      sun.intensity = lighting.sunIntensity;
      sun.target.position.set(x, y, z);
      sun.position.set(
        x + lighting.sunDirection.x * sunRadius,
        y + sunHeight,
        z + lighting.sunDirection.z * sunRadius,
      );
      hemi.color.setHex(lighting.skyHorizon);
      hemi.intensity = lighting.ambientIntensity;
      hemi.groundColor.setHex(lighting.hemiGroundColor);

      // Balanced atmospheric exposure: crisp daylight without washed highlights, warm lifted dusk, slightly rich monsoon.
      const overcast = Math.max(0, Math.min(1, (lighting.cloudCoverage - 0.52) / 0.44));
      renderer.toneMappingExposure =
        0.96 + lighting.dayRatio * 0.1 - overcast * 0.06 + lighting.lightningFlash * 0.12;

      fog.color.setHex(lighting.fogColor);
      const vis = Math.max(0.42, Math.min(1.0, lighting.visibilityFactor ?? 1));
      fog.near = profile.drawDistance * (0.28 + vis * 0.82);
      fog.far = Math.max(profile.drawDistance * 3.6, 560) * (0.36 + vis * 0.64);
      (scene.background as THREE.Color).setHex(lighting.skyHorizon);
      islandScene.update(simTime, lighting, player.position, guards, fruits, stones);
      combatVfx.update(dt);

      playerVisual.group.position.set(x, y, z);
      // Procedural mesh face is +Z; the simulation's forward convention is -Z.
      playerVisual.group.rotation.y = player.yaw + SURVIVOR_FORWARD_YAW_OFFSET;
      const speedNorm =
        player.moveState === 'run' ? 1.0 :
        player.moveState === 'walk' || player.moveState === 'swim' || player.moveState === 'climb' ? 0.55 : 0;
      playerVisual.setPose(
        playerMuzzleFlash ? 'aim' :
        player.moveState === 'run' ? 'run' :
        player.moveState === 'walk' ? 'walk' :
        player.moveState === 'jump' ? 'jump' :
        player.moveState === 'fall' ? 'fall' :
        player.moveState === 'land' ? 'land' :
        player.moveState === 'swim' ? 'swim' :
        player.moveState === 'climb' ? 'climb' : 'idle',
      );
      playerVisual.update(dt, speedNorm);
      playerVisual.setMuzzleFlash(playerMuzzleFlash);
      if (animatedPlayerVisual) {
        animatedPlayerVisual.group.position.set(x, y, z);
        animatedPlayerVisual.group.rotation.y = player.yaw + animatedPlayerVisual.forwardYawOffset;
        const animation: CharacterAnimation = playerMuzzleFlash ? 'aim' :
          player.moveState === 'run' ? 'run' : player.moveState === 'walk' ? 'walk' :
          player.moveState === 'jump' ? 'jump' : player.moveState === 'fall' ? 'fall' :
          player.moveState === 'land' ? 'land' : player.moveState === 'swim' ? 'swim' :
          player.moveState === 'climb' ? 'climb' : 'idle';
        animatedPlayerVisual.play(animation);
        animatedPlayerVisual.update(dt);
      }
      // Keep the character upright while applying a restrained hit/death response.
      playerVisual.group.rotation.z = playerDead ? 0.12 : Math.min(0.08, playerHitIntensity * 0.08);

      // Apply live height & slight left/right shoulder offset perpendicular to camera yaw.
      const rightX = Math.cos(camYaw);
      const rightZ = -Math.sin(camYaw);
      desiredTarget.set(
        x + rightX * camSettings.shoulderOffset,
        y + camSettings.heightOffset,
        z + rightZ * camSettings.shoulderOffset,
      );
      if (!cameraInitialized) {
        camYaw = targetYaw;
        camPitch = targetPitch;
        camTarget.copy(desiredTarget);
        cameraInitialized = true;
      } else {
        const followAlpha = 1 - Math.exp(-10 * dt);
        const orbitAlpha = 1 - Math.exp(-14 * dt);
        let yawDiff = targetYaw - camYaw;
        while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
        while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
        camYaw += yawDiff * orbitAlpha;
        camPitch += (targetPitch - camPitch) * orbitAlpha;
        camTarget.lerp(desiredTarget, followAlpha);
      }

      const cosPitch = Math.cos(camPitch);
      const sinPitch = Math.sin(camPitch);
      const dist = camSettings.followDistance;
      const rawCx = camTarget.x + Math.sin(camYaw) * cosPitch * dist;
      const rawCz = camTarget.z + Math.cos(camYaw) * cosPitch * dist;
      const rawCy = camTarget.y + sinPitch * dist;

      // Ray-step collision check against solid building/perimeter walls so camera never clips inside.
      let safeT = 1.0;
      const boxes = world.getActiveCollisionBoxes();
      for (let step = 1; step <= 6; step++) {
        const t = step / 6;
        const sx = camTarget.x + (rawCx - camTarget.x) * t;
        const sy = camTarget.y + (rawCy - camTarget.y) * t;
        const sz = camTarget.z + (rawCz - camTarget.z) * t;
        let hit = false;
        for (let bi = 0; bi < boxes.length; bi++) {
          const b = boxes[bi];
          if (b.tag === 'bridgeRail' || b.tag === 'vehicle') continue;
          if (sx > b.minX - 0.35 && sx < b.maxX + 0.35 && sz > b.minZ - 0.35 && sz < b.maxZ + 0.35 && sy > b.minY && sy < b.maxY) {
            hit = true;
            break;
          }
        }
        if (hit) {
          safeT = Math.max(0.28, (step - 0.6) / 6);
          break;
        }
      }

      const cx = camTarget.x + (rawCx - camTarget.x) * safeT;
      const cz = camTarget.z + (rawCz - camTarget.z) * safeT;
      const unclampedCy = camTarget.y + (rawCy - camTarget.y) * safeT;
      const groundAtCam = world.heightAt(cx, cz);
      const isOverOcean = groundAtCam < SEA_LEVEL + 0.25 && !world.isRiverWater(cx, cz);
      const waveTopAtCam = isOverOcean ? sampleOceanWaveHeight(cx, cz, simTime) : SEA_LEVEL;
      const waterSafeY = Math.max(SEA_LEVEL, waveTopAtCam) + (player.moveState === 'swim' ? 0.92 : 0.45);
      const minClearance = camPitch < 0.08
        ? Math.max(waterSafeY, groundAtCam + 0.45)
        : Math.max(waterSafeY + 0.35, groundAtCam + 1.2);

      if (unclampedCy < minClearance && camPitch < 0) {
        // When looking high up into the sky and the orbit arc touches the ground or waves,
        // clamp height gently above the sand/wave crest and pivot the look target upward
        // along the true negative pitch so the player sees the clouds & sky cleanly.
        const forwardX = -Math.sin(camYaw) * cosPitch;
        const forwardY = -sinPitch; // positive upward when camPitch < 0
        const forwardZ = -Math.cos(camYaw) * cosPitch;
        const pull = Math.max(0.32, 1.0 - Math.min(0.68, (-camPitch) * 0.72));
        const px = camTarget.x + (cx - camTarget.x) * pull;
        const pz = camTarget.z + (cz - camTarget.z) * pull;
        const py = Math.max(waterSafeY, world.heightAt(px, pz) + 0.55);
        desiredPos.set(px, py, pz);
        skyLookTarget.set(px + forwardX * 24, py + forwardY * 24, pz + forwardZ * 24);
        camera.position.copy(desiredPos);
        camera.lookAt(skyLookTarget);
      } else {
        desiredPos.set(cx, Math.max(minClearance, unclampedCy), cz);
        camera.position.copy(desiredPos);
        camera.lookAt(camTarget);
      }

      renderer.render(scene, camera);
    },
    stats: () => ({ drawCalls: renderer.info.render.calls, triangles: renderer.info.render.triangles }),
    dispose(): void {
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      window.removeEventListener('resize', resize);
      islandScene.dispose();
      combatVfx.dispose();
      playerVisual.dispose();
      if (animatedPlayerVisual) {
        scene.remove(animatedPlayerVisual.group);
        animatedPlayerVisual.dispose();
        animatedPlayerVisual = null;
      }
      envRT?.dispose();
      roomEnv?.dispose();
      pmrem?.dispose();
      renderer.dispose();
    },
  };
}
