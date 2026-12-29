import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type PointerEvent as ReactPointerEvent } from 'react';
import { hud, reportError, startApp } from '../app.ts';
import type { QualityName } from '../core/config.ts';
import type { ControlId, GameSettings, MobileControlsSettings } from '../systems/settings/gameSettings.ts';
import { loadGameSettings, saveGameSettings } from '../systems/settings/settingsStorage.ts';
import { AutoRunController } from './autoRunController.ts';
import type { InputVec2 } from './input.ts';
import { MapOverlay } from './MapOverlay.tsx';
import { MobileControls } from './MobileControls.tsx';
import { SettingsPanel, type SettingsTab } from './SettingsPanel.tsx';
import type { IslandWorld } from '../systems/world/islandWorld.ts';

const QUALITIES: QualityName[] = ['medium', 'high', 'ultra'];
const ORBIT_SENSITIVITY = 0.006;
const ORBIT_KEY_SPEED = 2.0;

export function App() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const app = useRef<ReturnType<typeof startApp> | null>(null);
  const state = useSyncExternalStore(hud.subscribe, hud.get);

  const [savedSettings, setSavedSettings] = useState<GameSettings>(() => loadGameSettings());
  const [draftSettings, setDraftSettings] = useState<GameSettings>(() => loadGameSettings());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('camera');
  const [layoutEditActive, setLayoutEditActive] = useState(false);
  const [selectedControl, setSelectedControl] = useState<ControlId>('joystick');
  const [mapOpen, setMapOpen] = useState(false);
  const [showPerf, setShowPerf] = useState(false);
  const [worldRef, setWorldRef] = useState<IslandWorld | null>(null);

  const [autoRunActive, setAutoRunActive] = useState(false);
  const [resetToken, setResetToken] = useState(0);
  const autoRunRef = useRef(new AutoRunController());
  const stickRef = useRef<InputVec2>({ x: 0, z: 0 });
  const keysRef = useRef(new Set<string>());
  const dragPointerRef = useRef<{ id: number; x: number; y: number } | null>(null);

  const activeSettings = settingsOpen ? draftSettings : savedSettings;

  const syncInput = useCallback((): void => {
    const keys = keysRef.current;
    let kx = 0;
    let kz = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) kx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) kx += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) kz -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) kz += 1;
    const kLen = Math.hypot(kx, kz);
    if (kLen > 1) {
      kx /= kLen;
      kz /= kLen;
    }

    const shiftHeld = keys.has('ShiftLeft') || keys.has('ShiftRight');
    const resolved = autoRunRef.current.resolve(stickRef.current, { x: kx, z: kz }, shiftHeld);
    setAutoRunActive((prev) => (prev === resolved.autoRunActive ? prev : resolved.autoRunActive));
    app.current?.setMoveInput(resolved.x, resolved.z, resolved.run);

    let orbitRate = 0;
    if (keys.has('KeyQ')) orbitRate += ORBIT_KEY_SPEED;
    if (keys.has('KeyE')) orbitRate -= ORBIT_KEY_SPEED;
    app.current?.setOrbitKeyRate(orbitRate);
  }, []);

  useEffect(() => {
    const resetKeys = (): void => {
      keysRef.current.clear();
      stickRef.current = { x: 0, z: 0 };
      dragPointerRef.current = null;
      autoRunRef.current.reset();
      setAutoRunActive(false);
      setResetToken((n) => n + 1);
      app.current?.clearInput();
    };

    if (!canvas.current) return;
    try {
      const started = startApp(canvas.current, resetKeys);
      app.current = started;
      setWorldRef(started.world);
    } catch (error) {
      reportError('3D start', error);
    }

    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        app.current?.jump();
        return;
      }
      if (e.code === 'KeyF' && !e.repeat) {
        app.current?.contextAction();
        return;
      }
      if (e.code === 'KeyR' && !e.repeat) {
        app.current?.reload();
        return;
      }
      if (e.code === 'KeyG' && !e.repeat) {
        app.current?.fire();
        return;
      }
      if (e.code === 'Tab' && !e.repeat) {
        e.preventDefault();
        app.current?.cycleWeapon();
        return;
      }
      if (e.code === 'KeyM' && !e.repeat) {
        e.preventDefault();
        setMapOpen((open) => !open);
        return;
      }
      if (e.code === 'Escape' && !e.repeat) {
        setMapOpen(false);
        return;
      }
      if (
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight'
      ) {
        e.preventDefault();
      }
      keysRef.current.add(e.code);
      syncInput();
    };

    const onKeyUp = (e: KeyboardEvent): void => {
      keysRef.current.delete(e.code);
      syncInput();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', resetKeys);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', resetKeys);
      app.current?.stop();
    };
  }, [syncInput]);

  const handleOpenSettings = (): void => {
    setDraftSettings(savedSettings);
    setLayoutEditActive(false);
    setSettingsOpen(true);
  };

  const handleDraftChange = useCallback((next: GameSettings): void => {
    setDraftSettings(next);
    app.current?.applySettings(next);
  }, []);

  const handleSaveSettings = (): void => {
    saveGameSettings(draftSettings);
    setSavedSettings(draftSettings);
    app.current?.applySettings(draftSettings);
    setLayoutEditActive(false);
    setSettingsOpen(false);
  };

  const handleCancelSettings = (): void => {
    setDraftSettings(savedSettings);
    app.current?.applySettings(savedSettings);
    setLayoutEditActive(false);
    setSettingsOpen(false);
  };

  const handleLayoutChange = useCallback((nextControls: MobileControlsSettings): void => {
    setDraftSettings((prev) => ({ ...prev, controls: nextControls }));
  }, []);

  const handleJoystickEngage = useCallback((): void => {
    if (autoRunRef.current.cancel()) {
      setAutoRunActive(false);
    }
    syncInput();
  }, [syncInput]);

  const handleJoystickMove = useCallback((vec: InputVec2): void => {
    stickRef.current = vec;
    syncInput();
  }, [syncInput]);

  const handleToggleRun = useCallback((): void => {
    const next = autoRunRef.current.toggle();
    setAutoRunActive(next);
    syncInput();
  }, [syncInput]);

  const handleJump = useCallback((): void => {
    app.current?.jump();
  }, []);

  const handleUse = useCallback((): void => {
    app.current?.contextAction();
  }, []);

  const handleFire = useCallback((): void => {
    app.current?.fire();
  }, []);

  const handleCanvasPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>): void => {
    if (settingsOpen && !layoutEditActive) return;
    if (dragPointerRef.current !== null) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    dragPointerRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleCanvasPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>): void => {
    const drag = dragPointerRef.current;
    if (!drag || drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    drag.x = e.clientX;
    drag.y = e.clientY;
    app.current?.orbitCamera(-dx * ORBIT_SENSITIVITY, dy * ORBIT_SENSITIVITY);
  };

  const handleCanvasPointerUp = (e: ReactPointerEvent<HTMLCanvasElement>): void => {
    if (dragPointerRef.current?.id === e.pointerId) {
      dragPointerRef.current = null;
    }
  };

  return (
    <>
      <canvas
        ref={canvas}
        className="game"
        onPointerDown={handleCanvasPointerDown}
        onPointerMove={handleCanvasPointerMove}
        onPointerUp={handleCanvasPointerUp}
        onPointerCancel={handleCanvasPointerUp}
      />
      <div className="hud">
        <div>
          {state.ready ? (
            <>
              <span className="hp-chip">HP {state.health}%</span>
              {state.armor > 0 && <span className="armor-chip"> · ARM {state.armor}%</span>}
              {showPerf && ` · ${state.fps} FPS · ${state.drawCalls}d · ${state.triangles}t`}
            </>
          ) : (
            'Loading…'
          )}
          <br />
          {state.matchTime} ({state.dayPhase}) · {state.teams} teams · {state.aliveParticipants} alive
          {state.activeRaids > 0 ? ` · ${state.activeRaids} raid` : ''}
          <br />
          Food {state.hunger}% · Water {state.thirst}% · Stamina {state.stamina}%
          <br />
          {state.moveState} · {state.weaponLabel}
        </div>
        {QUALITIES.map((q) => (
          <button key={q} aria-pressed={state.quality === q} onClick={() => app.current?.setQuality(q)}>
            {q === 'ultra' ? 'ULTRA' : q.toUpperCase()}
          </button>
        ))}
        <button type="button" onClick={handleOpenSettings}>
          Settings
        </button>
        <button type="button" aria-pressed={mapOpen} onClick={() => setMapOpen((v) => !v)}>
          Map
        </button>
        <button type="button" onClick={() => app.current?.reload()}>
          Reload
        </button>
        <button type="button" onClick={() => app.current?.cycleWeapon()}>
          Swap
        </button>
        <button type="button" aria-pressed={showPerf} onClick={() => setShowPerf((v) => !v)}>
          Perf
        </button>
        <div className="hud-hint">WASD · RUN/Shift · Space · F Use · G Fire · R Reload · Tab Swap · M Map · Drag/Q E Cam</div>
      </div>
      {state.ready && state.alive && !state.outcome?.ended && (
        <div className={`crosshair${state.hitmarker ? ' hit' : ''}`} aria-hidden="true" />
      )}
      <MapOverlay
        world={worldRef}
        playerX={state.playerX}
        playerZ={state.playerZ}
        playerYaw={state.playerYaw}
        isOpen={mapOpen}
        onToggle={setMapOpen}
      />
      {state.feedback && <div className="feedback-toast">{state.feedback}</div>}
      {state.ready && state.alive && !state.outcome?.ended && (
        <MobileControls
          runActive={autoRunActive}
          resetToken={resetToken}
          settings={activeSettings.controls}
          editMode={settingsOpen && layoutEditActive}
          selectedControl={selectedControl}
          onSelectControl={setSelectedControl}
          onLayoutChange={handleLayoutChange}
          onMove={handleJoystickMove}
          onJoystickEngage={handleJoystickEngage}
          onToggleRun={handleToggleRun}
          onJump={handleJump}
          onUse={handleUse}
          onFire={handleFire}
        />
      )}
      {settingsOpen && (
        <SettingsPanel
          draft={draftSettings}
          activeTab={settingsTab}
          layoutEditActive={layoutEditActive}
          selectedControl={selectedControl}
          onTabChange={setSettingsTab}
          onChange={handleDraftChange}
          onToggleLayoutEdit={setLayoutEditActive}
          onSelectControl={setSelectedControl}
          onPreviewAudio={() => app.current?.previewAudioCue()}
          onSave={handleSaveSettings}
          onCancel={handleCancelSettings}
        />
      )}
      {state.ready && !state.alive && !state.outcome?.ended && (
        <div className="match-overlay">
          <h2>Defeated</h2>
          <p>You were knocked out during the match.</p>
          <button type="button" className="respawn-btn" onClick={() => app.current?.respawn()}>
            Respawn at Beach Camp
          </button>
        </div>
      )}
      {state.outcome?.ended && (
        <div className="match-overlay">
          <h2>{state.outcome.isDraw ? 'Match Draw' : `${state.outcome.winnerTeamName} Victory`}</h2>
          <p>{state.outcome.reason}</p>
          {state.outcome.winningMembers.length > 0 && (
            <p>Winners: {state.outcome.winningMembers.map((m) => m.displayName).join(', ')}</p>
          )}
        </div>
      )}
      {state.contextLost && <div className="banner">Graphics paused, restoring…</div>}
      {state.error && <div className="banner">{state.error}</div>}
    </>
  );
}
