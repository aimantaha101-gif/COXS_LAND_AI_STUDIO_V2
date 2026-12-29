// Game initialization: connects core, engine, systems and platform.
import { defaultQuality, QUALITY, type QualityName } from './core/config.ts';
import type { MoveState } from './core/contracts.ts';
import { Game } from './core/game.ts';
import { createStore } from './core/store.ts';
import { ASSET_MANIFEST } from './data/assets.ts';
import { AudioManager } from './engine/audio.ts';
import { idbStore } from './engine/idbStore.ts';
import { PerfMonitor, shouldDraw } from './engine/perf.ts';
import { createRenderer } from './engine/render/renderer.ts';
import type { GuardVisualState } from './engine/render/islandScene.ts';
import { watchLifecycle } from './platform/lifecycle.ts';
import { GameplayManager } from './systems/gameplay/gameplayManager.ts';
import { formatMatchTime, type DayPhase } from './systems/match/matchClock.ts';
import type { MatchOutcome, TeamStandingInput } from './systems/match/teamVictory.ts';
import {
  DEFAULT_CAMERA_SETTINGS,
  type GameSettings,
} from './systems/settings/gameSettings.ts';
import { loadGameSettings } from './systems/settings/settingsStorage.ts';
import { footstepKeyForSurface, type SurfaceAudioType } from './data/audioRegistry.ts';
import { getEssentialAudioAssets, getPresentAudioUrl } from './data/audioAssetMap.ts';
import { findWeapon } from './systems/gameplay/weaponCatalog.ts';
import { CombatEventDispatcher } from './systems/combat/combatEventDispatcher.ts';
import {
  createCombatDeathEvent,
  createCombatImpactEvent,
} from './systems/combat/combatEventFactory.ts';
import { resolveAndDispatchShot } from './systems/combat/combatResolver.ts';
import { PlayerSystem } from './systems/player/playerSystem.ts';
import { TeamSurvivalSystem } from './systems/teamwar/teamSurvivalSystem.ts';
import {
  ARMY_CAMP_POI,
  IslandWorld,
  RIVER_LEVEL,
  SEA_LEVEL,
  WATERFALL_POI,
  WATERFALL_STAGES,
  riverCenterX,
} from './systems/world/islandWorld.ts';
import { rotateInputByYaw } from './ui/input.ts';

const MIN_PITCH = -0.88;
const MAX_PITCH = 1.38;

type GuardRuntime = {
  id: string;
  homeX: number;
  homeZ: number;
  patrolSpan: number;
  phase: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  alive: boolean;
  alerted: boolean;
  fireCooldown: number;
  flashTimer: number;
  speedNorm: number;
};

export const hud = createStore({
  ready: false,
  fps: 0,
  worstMs: 0,
  drawCalls: 0,
  triangles: 0,
  moveState: 'idle' as MoveState,
  teams: 0,
  aliveParticipants: 0,
  activeRaids: 0,
  matchTime: '15:00',
  dayPhase: 'night' as DayPhase,
  hunger: 100,
  thirst: 100,
  stamina: 100,
  health: 100,
  armor: 0,
  alive: true,
  hitmarker: false,
  weaponLabel: '',
  feedback: '',
  armyAlert: 'unaware',
  outcome: null as MatchOutcome | null,
  quality: defaultQuality((navigator as Navigator & { deviceMemory?: number }).deviceMemory) as QualityName,
  playerX: 42,
  playerZ: 355,
  playerYaw: 0,
  contextLost: false,
  error: '',
});

export function reportError(where: string, error: unknown): void {
  const message = `${where}: ${error instanceof Error ? error.message : String(error)}`;
  console.error(message, error);
  hud.set({ error: message });
}

export function startApp(canvas: HTMLCanvasElement, onResetInput?: () => void) {
  const game = new Game(idbStore, reportError);
  const world = new IslandWorld();
  const playerSystem = new PlayerSystem(game, world, world.obstacles, {
    position: world.spawnPoint,
    yaw: world.spawnYaw,
    worldBound: world.oceanBound,
    waterSurfaceAt: (x, z) => (world.isRiverWater(x, z) ? RIVER_LEVEL : SEA_LEVEL),
    collisionBoxesProvider: () => world.getActiveCollisionBoxes(),
  });
  const teamWar = new TeamSurvivalSystem(game, world, world.radius, undefined, {
    localCampAnchor: { x: world.spawnPoint.x, z: world.spawnPoint.z - 8 },
  });

  let localPlayerRef: ReturnType<PlayerSystem['ensureLocalPlayer']> | null = null;

  const gameplay: GameplayManager = new GameplayManager(
    {
      isWater: (x, z) => world.isWater(x, z),
      isRiverWater: (x, z) => world.isRiverWater(x, z),
      isRoad: (x, z) => world.isRoad(x, z),
      fishingZoneAt: (x, z) => world.fishingZoneAt(x, z),
      armyCampCenter: { x: ARMY_CAMP_POI.x, z: ARMY_CAMP_POI.z },
      armyGuards: world.structures.armyGuards,
      terrainHeightAt: (x, z) => world.terrainHeightAt(x, z),
      mangoes: world.props.mangoes,
      jackfruits: world.props.jackfruits,
    },
    15,
    (): TeamStandingInput[] =>
      teamWar.teams.getAllTeams().map((team): TeamStandingInput => {
        const camp = teamWar.camps.getCampByTeam(team.id);
        return {
          teamId: team.id,
          teamName: team.name,
          livingMembers: teamWar.teams.getAliveMembers(team.id).map((m) => ({
            id: m.id,
            displayName: m.displayName,
          })),
          objectiveProgress: team.id === 'team-1' ? gameplay.armyCamp.getObjectiveProgressCount() : 0,
          foodReserve: camp?.storage.food ?? 0,
          waterReserve: camp?.storage.water ?? 0,
        };
      }),
    () => (localPlayerRef ? { pos: localPlayerRef.position, moveState: localPlayerRef.moveState } : null),
  );

  game.add(world);
  game.add(playerSystem);
  game.add(teamWar);
  game.add(gameplay);

  const initialSettings = loadGameSettings();
  const audio = new AudioManager(
    (id) => ASSET_MANIFEST.find((a) => a.id === id && a.type === 'sound')?.url ?? getPresentAudioUrl(id),
    reportError,
  );
  audio.applySettings(initialSettings.audio);
  const renderer = createRenderer(canvas, QUALITY[hud.get().quality], (contextLost) => hud.set({ contextLost }), world);
  renderer.setCameraSettings(initialSettings.camera);
  renderer.setCharacterAppearance(initialSettings.character);
  const perf = new PerfMonitor();
  let frame = 0;
  let last = 0;
  let lastHud = 0;
  let stopped = false;
  let localPlayerId = '';
  let stepAccum = 0;
  let playedEndMusic = false;
  let playerFlashTimer = 0;
  let playerHitIntensity = 0;
  let hitmarkerTimer = 0;
  let guardClock = 0;
  let prevLightningHigh = false;
  let dripTimer = 0;
  const playerEye = { x: 0, y: 0, z: 0 };
  const guardEye = { x: 0, y: 0, z: 0 };

  const guards: GuardRuntime[] = world.structures.armyGuards.map((g, idx) => ({
    id: g.id,
    homeX: g.cx,
    homeZ: g.cz,
    patrolSpan: g.patrolSpan,
    phase: idx * 2.1,
    x: g.cx,
    y: g.baseY,
    z: g.cz,
    yaw: g.yaw,
    hp: g.hp,
    alive: true,
    alerted: false,
    fireCooldown: 1.1 + idx * 0.45,
    flashTimer: 0,
    speedNorm: 0,
  }));
  const guardVisuals: GuardVisualState[] = guards.map((g) => ({
    id: g.id,
    x: g.x,
    y: g.y,
    z: g.z,
    yaw: g.yaw,
    alive: g.alive,
    alerted: g.alerted,
    firing: false,
    speedNorm: 0,
  }));

  // Combat System Item 01: single validated runtime event pipeline for local simulation.
  const matchId = `coxs-${Date.now()}`;
  let combatSeq = 0;
  let lastCombatCleanup = 0;
  const combatDispatcher = new CombatEventDispatcher({ reportError });
  const nextCombatEvent = (kind: string): { eventId: string; sequence: number; timestampMs: number } => {
    combatSeq += 1;
    return {
      eventId: `${matchId}-${kind}-${combatSeq}`,
      sequence: combatSeq,
      timestampMs: Math.max(0, Math.round(performance.now())),
    };
  };

  // Authoritative local gameplay consumers (never receive visualOnly events).
  const offCombatHitAuth = combatDispatcher.on(
    'hit',
    (event) => {
      const target = guards.find((g) => g.id === event.targetId);
      if (!target || !target.alive) return;
      const raidGuard = gameplay.armyCamp.applyGuardDamage(event.targetId, event.damage);
      target.hp = raidGuard ? raidGuard.hp : Math.max(0, target.hp - event.damage);
      target.alerted = true;
      if (event.lethal || target.hp <= 0) {
        const meta = nextCombatEvent('death');
        const deathEv = createCombatDeathEvent({
          ...meta,
          matchId,
          authority: 'local_client',
          targetId: target.id,
          attackerId: event.attackerId,
          weaponId: event.weaponId,
          cause: event.damageKind,
          bodyPart: event.bodyPart,
          hitSide: event.hitSide,
          deathPosition: { x: target.x, y: target.y, z: target.z },
          impulseDirection: event.hitDirection,
          healthBefore: Math.max(1, event.healthBefore),
          causingHitEventId: event.eventId,
        });
        if (deathEv.ok) combatDispatcher.dispatch(deathEv.value);
      } else {
        hud.set({ feedback: `Guard hit! (${Math.ceil(target.hp)} HP)` });
      }
    },
    { authoritative: true },
  );

  const offCombatDeathAuth = combatDispatcher.on(
    'death',
    (event) => {
      const target = guards.find((g) => g.id === event.targetId);
      if (!target || !target.alive) return;
      gameplay.armyCamp.defeatGuard(event.targetId);
      target.hp = 0;
      target.alive = false;
      hud.set({ feedback: 'Army guard defeated!' });
    },
    { authoritative: true },
  );

  // Presentation-only hit & impact consumers driving pooled mobile-safe VFX (never mutate HP).
  const offCombatHitFx = combatDispatcher.on('hit', (event) => {
    hitmarkerTimer = 0.16;
    hud.set({ hitmarker: true });
    renderer.spawnImpact(event.hitPoint.x, event.hitPoint.y, event.hitPoint.z, 0xffd166, 0.95);
    if (localPlayerRef && event.attackerId === localPlayerId) {
      renderer.spawnTracer(
        localPlayerRef.position.x,
        localPlayerRef.position.y + 1.38,
        localPlayerRef.position.z,
        event.hitPoint.x,
        event.hitPoint.y,
        event.hitPoint.z,
        0xffd166,
      );
    }
  });

  const offCombatImpactFx = combatDispatcher.on('impact', (event) => {
    renderer.spawnImpact(event.point.x, event.point.y, event.point.z, 0xe2e8f0, 0.72);
    if (localPlayerRef && event.attackerId === localPlayerId) {
      renderer.spawnTracer(
        localPlayerRef.position.x,
        localPlayerRef.position.y + 1.38,
        localPlayerRef.position.z,
        event.point.x,
        event.point.y,
        event.point.z,
        0xf8fafc,
      );
    }
  });

  let cameraYaw = 0;
  let cameraPitch = Math.min(MAX_PITCH, Math.max(MIN_PITCH, initialSettings.camera.verticalAngle ?? DEFAULT_CAMERA_SETTINGS.verticalAngle));
  let orbitKeyRate = 0;
  let inputX = 0;
  let inputZ = 0;
  let inputRun = false;
  let lastSentZero = true;

  let lastMoveState: MoveState = 'idle';
  const offMoveState = game.events.on('player:moveState', ({ player, state }) => {
    if (player !== localPlayerId) return;
    hud.set({ moveState: state });
    if (state === 'jump') audio.playEvent('player.jump');
    else if (state === 'land') audio.playEvent('player.land');
    else if (state === 'swim' && lastMoveState !== 'swim') audio.playEvent('water.enter');
    else if (state !== 'swim' && lastMoveState === 'swim') audio.playEvent('water.exit');
    lastMoveState = state;
  });

  let preloadedAudio = false;
  const unlock = (): void => {
    audio.unlock();
    if (!preloadedAudio) {
      preloadedAudio = true;
      void audio.preload(getEssentialAudioAssets().map((entry) => entry.eventKey));
    }
  };
  window.addEventListener('pointerdown', unlock);

  const clearInput = (): void => {
    inputX = 0;
    inputZ = 0;
    inputRun = false;
    orbitKeyRate = 0;
    playerSystem.clearInputs();
    if (localPlayerId) {
      game.commands.send({ type: 'move', player: localPlayerId, x: 0, z: 0, run: false });
      lastSentZero = true;
    }
  };

  const pushHud = (includePerf = false): void => {
    const summary = teamWar.getSummary();
    const activeWpn = gameplay.getActiveWeapon();
    const weaponLabel = activeWpn
      ? `${activeWpn.name}${activeWpn.state.magazine > 0 || activeWpn.state.reserve > 0 ? ` ${activeWpn.state.magazine}/${activeWpn.state.reserve}` : ''}`
      : '';
    hud.set({
      ...(includePerf ? { ...perf.read(), ...renderer.stats() } : {}),
      teams: summary.teams,
      aliveParticipants: summary.aliveParticipants,
      activeRaids: summary.activeRaids,
      matchTime: formatMatchTime(gameplay.clock.remainingSeconds()),
      dayPhase: gameplay.getLighting().phase,
      hunger: Math.round(gameplay.vitals.hunger),
      thirst: Math.round(gameplay.vitals.thirst),
      stamina: Math.round(gameplay.vitals.stamina),
      health: Math.round(gameplay.vitals.health),
      armor: Math.round(gameplay.vitals.armor),
      alive: gameplay.vitals.alive,
      hitmarker: hitmarkerTimer > 0,
      weaponLabel,
      feedback: gameplay.lastFeedback,
      armyAlert: gameplay.armyCamp.alertState,
      outcome: gameplay.outcome,
      ...(localPlayerRef
        ? {
            playerX: localPlayerRef.position.x,
            playerZ: localPlayerRef.position.z,
            playerYaw: localPlayerRef.yaw,
          }
        : {}),
    });
  };

  const stopWatching = watchLifecycle({
    onPause: () => {
      clearInput();
      onResetInput?.();
      game.setPaused(true);
      audio.suspend();
      void game.save();
    },
    onResume: () => {
      game.setPaused(false);
      audio.resume();
      last = 0;
    },
    onExit: () => game.save(),
  });

  void game.start().then(() => {
    if (stopped) return;
    const player = playerSystem.ensureLocalPlayer();
    localPlayerRef = player;
    localPlayerId = player.id;
    world.setPlayerPositionReader(() => player.position);
    teamWar.bindLocalPlayerReader(() => ({ position: player.position, yaw: player.yaw }));
    // Reconcile rendered guards with any saved ArmyCampRaidSystem state loaded during game.start().
    for (let i = 0; i < guards.length; i++) {
      const g = guards[i];
      const raidGuard = gameplay.armyCamp.getGuard(g.id);
      if (!raidGuard) continue;
      g.hp = raidGuard.hp;
      g.alive = raidGuard.alive;
      guardVisuals[i].alive = raidGuard.alive;
    }
    hud.set({ ready: true, moveState: player.moveState });
    pushHud(false);

    const draw = (now: number): void => {
      frame = requestAnimationFrame(draw);
      if (game.paused) return;
      if (last === 0) last = now;
      else if (!shouldDraw(now, last, QUALITY[hud.get().quality].targetFps)) return;
      const elapsed = Math.min((now - last) / 1000, 0.05);
      last = now;

      if (orbitKeyRate !== 0) {
        cameraYaw += orbitKeyRate * elapsed;
      }

      const moving = Math.hypot(inputX, inputZ) > 0.01;
      if (moving) {
        // Camera-relative rotation applied EXACTLY ONCE here before PlayerSystem physics.
        const worldDir = rotateInputByYaw(inputX, inputZ, cameraYaw);
        game.commands.send({ type: 'move', player: localPlayerId, x: worldDir.x, z: worldDir.z, run: inputRun });
        lastSentZero = false;
      } else if (!lastSentZero) {
        game.commands.send({ type: 'move', player: localPlayerId, x: 0, z: 0, run: false });
        lastSentZero = true;
      }

      try {
        game.tick(elapsed);
        // Army Camp main gate stays open by default so players can encounter guards & explore.
        world.setGateOpen(world.structures.armyGate.id, true);

        // Update Army Camp armed guard patrol, concealment-aware detection, cover-respecting LOS & defensive fire.
        guardClock += elapsed;
        if (playerFlashTimer > 0) playerFlashTimer = Math.max(0, playerFlashTimer - elapsed);
        if (playerHitIntensity > 0) playerHitIntensity = Math.max(0, playerHitIntensity - elapsed * 3.8);
        if (hitmarkerTimer > 0) {
          hitmarkerTimer = Math.max(0, hitmarkerTimer - elapsed);
          if (hitmarkerTimer === 0) hud.set({ hitmarker: false });
        }
        const concealment = world.getConcealmentAt(player.position.x, player.position.z);
        const detectRange = 34 * (1 - concealment * 0.56); // dense bushes/ferns/jungle shrink detection down to ~15m
        const fireRange = 28 * (1 - concealment * 0.5);
        playerEye.x = player.position.x;
        playerEye.y = player.position.y + 1.45;
        playerEye.z = player.position.z;
        for (let i = 0; i < guards.length; i++) {
          const g = guards[i];
          const v = guardVisuals[i];
          if (!g.alive) {
            v.alive = false;
            v.firing = false;
            continue;
          }
          const dx = player.position.x - g.x;
          const dz = player.position.z - g.z;
          const dist = Math.hypot(dx, dz);
          guardEye.x = g.x;
          guardEye.y = g.y + 1.5;
          guardEye.z = g.z;
          const blocked = dist < detectRange ? world.hasCoverBetween(guardEye, playerEye) : true;
          g.alerted = dist < detectRange && !blocked;
          if (g.flashTimer > 0) g.flashTimer = Math.max(0, g.flashTimer - elapsed);
          if (g.fireCooldown > 0) g.fireCooldown = Math.max(0, g.fireCooldown - elapsed);

          if (g.alerted) {
            // Track player with rifle raised (rig faces -Z when yaw = 0).
            g.yaw = Math.atan2(-dx, -dz);
            g.speedNorm = 0;
            if (dist < fireRange && g.fireCooldown <= 0 && gameplay.vitals.alive) {
              g.fireCooldown = 1.65;
              g.flashTimer = 0.14;
              gameplay.vitals.stamina = Math.max(0, gameplay.vitals.stamina - 3.5);
              const dmgRes = gameplay.applyPlayerDamage(8);
              playerHitIntensity = 1.0;
              audio.playEvent('combat.rifleFire', { allowSynthFallback: true });
              hud.set({
                feedback: dmgRes.lethal ? 'You were defeated!' : `Guard hit you! (${Math.ceil(dmgRes.healthAfter)} HP)`,
                health: Math.round(dmgRes.healthAfter),
                armor: Math.round(dmgRes.armorAfter),
                alive: gameplay.vitals.alive,
              });
              renderer.spawnTracer(
                g.x,
                g.y + 1.4,
                g.z,
                player.position.x,
                player.position.y + 1.25,
                player.position.z,
                0xff6b6b,
              );
              const meta = nextCombatEvent('impact');
              const guardShot = createCombatImpactEvent({
                ...meta,
                matchId,
                authority: 'bot_ai',
                visualOnly: true,
                attackerId: g.id,
                targetId: localPlayerId || null,
                weaponId: 'wpn-r2',
                material: 'flesh',
                point: { x: player.position.x, y: player.position.y + 1.2, z: player.position.z },
                incomingDirection: { x: dx, y: 0, z: dz },
                surfaceNormal: { x: -dx, y: 0, z: -dz },
                distanceMeters: Math.max(0, dist),
              });
              if (guardShot.ok) combatDispatcher.dispatch(guardShot.value);
            }
          } else {
            const targetX = g.homeX + Math.sin(guardClock * 0.65 + g.phase) * g.patrolSpan;
            const stepX = targetX - g.x;
            g.x += Math.sign(stepX) * Math.min(Math.abs(stepX), elapsed * 1.45);
            g.y = world.terrainHeightAt(g.x, g.z);
            g.yaw = Math.abs(stepX) > 0.08 ? Math.atan2(-Math.sign(stepX), 0) : 0;
            g.speedNorm = Math.abs(stepX) > 0.12 ? 0.52 : 0;
          }

          gameplay.armyCamp.syncGuardPosition(g.id, g.x, g.z, g.alerted);

          v.x = g.x;
          v.y = g.y;
          v.z = g.z;
          v.yaw = g.yaw;
          v.alive = g.alive;
          v.alerted = g.alerted;
          v.firing = g.flashTimer > 0;
          v.speedNorm = g.speedNorm;
        }

        renderer.render(
          player,
          cameraYaw,
          cameraPitch,
          elapsed,
          gameplay.getLighting(),
          guardVisuals,
          playerFlashTimer > 0,
          gameplay.fruits.fruits,
          gameplay.fruits.stones,
          playerHitIntensity,
          !gameplay.vitals.alive,
          gameplay.getActiveWeapon()?.state.defId,
        );
      } catch (error) {
        cancelAnimationFrame(frame);
        reportError('frame', error);
        return;
      }

      if (gameplay.outcome?.ended) {
        clearInput();
        onResetInput?.();
        if (!playedEndMusic) {
          playedEndMusic = true;
          const won = gameplay.outcome.winnerTeamId === 'team-1';
          audio.playCategory(won ? 'musicVictory' : 'musicDefeat');
        }
      }

      const lighting = gameplay.getLighting();

      // Surface-aware footsteps & mud/water foot splashes (synced with player walking/running ONLY).
      if (player.moveState === 'walk' || player.moveState === 'run' || player.moveState === 'swim') {
        const interval = player.moveState === 'run' ? 0.34 : player.moveState === 'swim' ? 0.62 : 0.48;
        stepAccum += elapsed;
        if (stepAccum >= interval) {
          stepAccum = 0;
          const px = player.position.x;
          const pz = player.position.z;
          const py = world.terrainHeightAt(px, pz);
          const surf = world.surfaceAt(px, pz);
          const distRiver = Math.abs(px - riverCenterX(pz));
          const isWetSoil =
            (surf === 'forest' && lighting.forestWetness > 0.32) ||
            ((surf === 'grass' || surf === 'hill') && lighting.groundWetness > 0.55);

          let surfaceAudio: SurfaceAudioType = 'grass';
          let splashKind: 'mud' | 'water' | 'wetSand' | null = null;
          if (player.moveState === 'swim' || surf === 'river' || surf === 'shallowWater' || surf === 'deepWater') {
            surfaceAudio = 'water';
            if (player.moveState !== 'swim') splashKind = 'water';
          } else if (surf === 'beach') {
            const wetBeach = py < SEA_LEVEL + 0.55 || lighting.groundWetness > 0.45;
            surfaceAudio = wetBeach ? 'wetSand' : 'drySand';
            if (wetBeach && (py < SEA_LEVEL + 0.38 || lighting.puddleLevel > 0.35)) splashKind = 'wetSand';
          } else if ((distRiver < 16 && py < RIVER_LEVEL + 0.7) || isWetSoil) {
            surfaceAudio = 'mud';
            if (lighting.forestWetness > 0.35 || lighting.groundWetness > 0.45 || distRiver < 16) {
              splashKind = lighting.puddleLevel > 0.45 && py < 9 ? 'water' : 'mud';
            }
          } else if (surf === 'road') {
            surfaceAudio = 'road';
            if (lighting.puddleLevel > 0.5) splashKind = 'water';
          } else if (surf === 'campPad') {
            surfaceAudio = 'gravel';
          } else if (surf === 'rock') {
            surfaceAudio = 'rock';
          }

          const cueFallback: 'water' | 'sand' | 'wetSand' | 'mud' | 'grass' | 'rock' | 'road' =
            surfaceAudio === 'water' ? 'water' :
            surfaceAudio === 'mud' ? 'mud' :
            surfaceAudio === 'wetSand' ? 'wetSand' :
            surfaceAudio === 'drySand' ? 'sand' :
            surfaceAudio === 'road' || surfaceAudio === 'gravel' ? 'road' :
            surfaceAudio === 'rock' ? 'rock' : 'grass';

          if (player.moveState === 'swim') {
            audio.playEvent('water.swim');
          } else {
            audio.playEvent(footstepKeyForSurface(surfaceAudio), {
              allowSynthFallback: true,
              surfaceFallback: cueFallback,
            });
            // Small mud/water splash ONLY when grounded walking/running on wet/muddy/puddle ground.
            if (splashKind && (player.moveState === 'walk' || player.moveState === 'run')) {
              renderer.triggerFootSplash(px, Math.max(py, player.position.y), pz, splashKind);
            }
          }
        }
      } else {
        stepAccum = 0;
      }

      // Distance-attenuated looping environmental audio (river + Sitakunda waterfall cascade + monsoon rain/wind/jungle).
      const riverX = riverCenterX(player.position.z);
      const riverDist = Math.abs(player.position.x - riverX);
      const riverGain = riverDist < 68 && player.position.z > -185 && player.position.z < 260 ? 1 - riverDist / 68 : 0;
      const wfPoolDist = Math.hypot(player.position.x - WATERFALL_POI.poolX, player.position.z - WATERFALL_POI.poolZ);
      const wfMidDist = Math.hypot(
        player.position.x - WATERFALL_STAGES.midShelfPool.x,
        player.position.z - WATERFALL_STAGES.midShelfPool.z,
      );
      const wfMinDist = Math.min(wfPoolDist, wfMidDist);
      const waterfallGain = wfMinDist < 78 ? Math.pow(1 - wfMinDist / 78, 1.35) * 0.95 : 0;
      const useWaterfallPan = waterfallGain >= riverGain * 0.75 && waterfallGain > 0.02;
      const waterPan = useWaterfallPan
        ? AudioManager.computePan(
            WATERFALL_POI.poolX,
            WATERFALL_POI.poolZ,
            player.position.x,
            player.position.z,
            cameraYaw,
          )
        : AudioManager.computePan(riverX, player.position.z, player.position.x, player.position.z, cameraYaw);
      audio.updateLoop('water.riverFlow', Math.max(riverGain * 0.75, waterfallGain), waterPan);
      audio.updateLoop('env.rainStorm', lighting.rainIntensity * 0.85, 0);
      audio.updateLoop('env.rainHeavy', Math.max(0, (lighting.rainIntensity - 0.35) / 0.65), 0);
      audio.updateLoop('env.windAmbience', Math.max(0, (lighting.windStrength - 0.32) / 0.68) * 0.85, 0);
      audio.updateLoop('env.rainRoofLeaves', lighting.rainIntensity > 0.12 ? lighting.rainIntensity * 0.72 : 0, 0);
      audio.updateLoop('env.jungleAmbience', lighting.dayRatio > 0.2 ? 0.45 : 0.2, 0);

      // Deterministic thunderstorm thunder trigger synced with lightningFlash peaks.
      const lightningHigh = lighting.lightningFlash > 0.45;
      if (lightningHigh && !prevLightningHigh) {
        audio.playEvent('env.thunder', { allowSynthFallback: true });
      }
      prevLightningHigh = lightningHigh;

      // Subtle post-rain dripping audio from wet roofs/canopy while ground dries.
      if (lighting.detailedWeather === 'postRainDamp') {
        dripTimer += elapsed;
        if (dripTimer > 2.4) {
          dripTimer = 0;
          audio.playEvent('env.waterDrip', { allowSynthFallback: true });
        }
      } else {
        dripTimer = 0;
      }

      perf.frame(elapsed);
      if (now - lastCombatCleanup > 15_000) {
        lastCombatCleanup = now;
        combatDispatcher.cleanup(Math.round(now));
      }
      if (now - lastHud > 400) {
        lastHud = now;
        pushHud(true);
      }
    };
    frame = requestAnimationFrame(draw);
  }, (error: unknown) => reportError('start', error));

  return {
    world,
    setQuality(quality: QualityName): void {
      hud.set({ quality });
      renderer.setQuality(QUALITY[quality]);
    },
    setMoveInput(x: number, z: number, run: boolean): void {
      inputX = x;
      inputZ = z;
      inputRun = run;
    },
    setOrbitKeyRate(rateRadPerSec: number): void {
      orbitKeyRate = rateRadPerSec;
    },
    orbitCamera(deltaYaw: number, deltaPitch: number): void {
      cameraYaw += deltaYaw;
      cameraPitch = Math.min(MAX_PITCH, Math.max(MIN_PITCH, cameraPitch + deltaPitch));
    },
    jump(): void {
      if (localPlayerId) {
        game.commands.send({ type: 'jump', player: localPlayerId });
      }
    },
    fire(): void {
      const active = gameplay.getActiveWeapon();
      const def = active ? findWeapon(active.state.defId) : undefined;
      if (active && def && def.magazineSize > 0 && active.state.magazine <= 0) {
        audio.playEvent('combat.emptyClick', { allowSynthFallback: true });
        gameplay.reloadActiveWeapon();
        pushHud(false);
        return;
      }
      if (gameplay.fireActiveWeapon() && def) {
        playerFlashTimer = 0.11;
        const key =
          def.weaponClass === 'pistol'
            ? 'combat.pistolFire'
            : def.weaponClass === 'shotgun'
              ? 'combat.shotgunFire'
              : def.weaponClass === 'closeRange' && def.magazineSize === 0
                ? 'combat.knifeSwing'
                : 'combat.rifleFire';
        audio.playEvent(key, { allowSynthFallback: true });

        // Unified pure-TS combat resolver (applies real range falloff & cover LOS, dispatches v1 events).
        if (localPlayerRef) {
          const px = localPlayerRef.position.x;
          const pz = localPlayerRef.position.z;
          const fwdX = -Math.sin(cameraYaw);
          const fwdZ = -Math.cos(cameraYaw);
          playerEye.x = px;
          playerEye.y = localPlayerRef.position.y + 1.45;
          playerEye.z = pz;
          resolveAndDispatchShot(
            {
              matchId,
              authority: 'local_client',
              attackerId: localPlayerId || 'local-player',
              weapon: def,
              shooterOrigin: playerEye,
              lookDirection: { x: fwdX, y: 0, z: fwdZ },
              // Respect each weapon's authored range; long-range rifles must not be capped at 72m.
              maxRangeCap: def.rangeMeters,
              targets: guards.map((g) => ({
                id: g.id,
                x: g.x,
                y: g.y,
                z: g.z,
                yaw: g.yaw,
                hp: g.hp,
                alive: g.alive,
                motionState: g.speedNorm > 0.05 ? 'walk' : 'idle',
              })),
              hasCoverBetween: (a, b) => world.hasCoverBetween(a, b),
              nextMeta: (kind) => nextCombatEvent(kind),
              bodyPart: 'chest',
            },
            combatDispatcher,
          );
        }
      }
      pushHud(false);
    },
    reload(): void {
      const before = gameplay.getActiveWeapon()?.state.reloadingSec ?? 0;
      gameplay.reloadActiveWeapon();
      const active = gameplay.getActiveWeapon();
      if (active && active.state.reloadingSec > before) {
        renderer.playWeaponReload(findWeapon(active.state.defId)?.reloadSec ?? 1.45);
        audio.playEvent('combat.reload', { allowSynthFallback: true });
      }
      pushHud(false);
    },
    cycleWeapon(): void {
      gameplay.cycleWeapon();
      audio.playEvent('interact.loot', { allowSynthFallback: true });
      pushHud(false);
    },
    contextAction(): void {
      gameplay.performContextAction();
      audio.playEvent('interact.loot', { allowSynthFallback: true });
      pushHud(false);
    },
    respawn(): void {
      gameplay.respawnPlayer();
      playerHitIntensity = 0;
      if (localPlayerRef) {
        localPlayerRef.position.x = world.spawnPoint.x;
        localPlayerRef.position.y = world.spawnPoint.y;
        localPlayerRef.position.z = world.spawnPoint.z;
        localPlayerRef.yaw = world.spawnYaw;
      }
      clearInput();
      onResetInput?.();
      pushHud(false);
    },
    applySettings(next: GameSettings): void {
      renderer.setCameraSettings(next.camera);
      cameraPitch = Math.min(MAX_PITCH, Math.max(MIN_PITCH, next.camera.verticalAngle));
      renderer.setCharacterAppearance(next.character);
      audio.applySettings(next.audio);
    },
    previewAudioCue(): void {
      audio.unlock();
      audio.playCategory('sfxInteractLoot');
    },
    clearInput,
    stop(): void {
      stopped = true;
      cancelAnimationFrame(frame);
      offMoveState();
      offCombatHitAuth();
      offCombatDeathAuth();
      offCombatHitFx();
      offCombatImpactFx();
      combatDispatcher.dispose();
      window.removeEventListener('pointerdown', unlock);
      stopWatching();
      audio.dispose();
      game.dispose();
      renderer.dispose();
    },
  };
}
