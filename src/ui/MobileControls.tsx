import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  DEFAULT_CONTROLS_SETTINGS,
  resolveControlOverlap,
  type ControlId,
  type MobileControlsSettings,
} from '../systems/settings/gameSettings.ts';
import { normalizeStick, type InputVec2 } from './input.ts';

const MAX_RADIUS = 46;

type MobileControlsProps = {
  runActive: boolean;
  resetToken: number;
  settings?: MobileControlsSettings;
  editMode?: boolean;
  selectedControl?: ControlId;
  onSelectControl?: (id: ControlId) => void;
  onLayoutChange?: (next: MobileControlsSettings) => void;
  onMove: (vec: InputVec2) => void;
  onJoystickEngage?: () => void;
  onToggleRun: () => void;
  onJump: () => void;
  onUse?: () => void;
  onFire?: () => void;
};

export function MobileControls({
  runActive,
  resetToken,
  settings = DEFAULT_CONTROLS_SETTINGS,
  editMode = false,
  selectedControl,
  onSelectControl,
  onLayoutChange,
  onMove,
  onJoystickEngage,
  onToggleRun,
  onJump,
  onUse,
  onFire,
}: MobileControlsProps) {
  const baseRef = useRef<HTMLDivElement>(null);
  const pointerIdRef = useRef<number | null>(null);
  const dragCtrlRef = useRef<{ id: ControlId; pointerId: number } | null>(null);
  const centerRef = useRef({ x: 0, y: 0 });
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (resetToken === 0) return;
    pointerIdRef.current = null;
    dragCtrlRef.current = null;
    setActive(false);
    setKnob({ x: 0, y: 0 });
  }, [resetToken]);

  const updateStick = (clientX: number, clientY: number): void => {
    const dx = clientX - centerRef.current.x;
    const dy = clientY - centerRef.current.y;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(dist, MAX_RADIUS);
    const kx = dist > 0 ? (dx / dist) * clampedDist : 0;
    const ky = dist > 0 ? (dy / dist) * clampedDist : 0;
    setKnob({ x: kx, y: ky });
    onMove(normalizeStick(dx, dy, MAX_RADIUS));
  };

  const handleStickDown = (e: ReactPointerEvent<HTMLDivElement>): void => {
    if (editMode) {
      startEditDrag('joystick', e);
      return;
    }
    e.stopPropagation();
    if (pointerIdRef.current !== null) return;
    const rect = baseRef.current?.getBoundingClientRect();
    if (!rect) return;
    pointerIdRef.current = e.pointerId;
    centerRef.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    e.currentTarget.setPointerCapture(e.pointerId);
    setActive(true);
    onJoystickEngage?.();
    updateStick(e.clientX, e.clientY);
  };

  const handleStickMove = (e: ReactPointerEvent<HTMLDivElement>): void => {
    if (editMode) {
      moveEditDrag(e);
      return;
    }
    if (pointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    updateStick(e.clientX, e.clientY);
  };

  const releaseStick = (e: ReactPointerEvent<HTMLDivElement>): void => {
    if (editMode) {
      endEditDrag(e);
      return;
    }
    if (pointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    pointerIdRef.current = null;
    setActive(false);
    setKnob({ x: 0, y: 0 });
    onMove({ x: 0, z: 0 });
  };

  const startEditDrag = (id: ControlId, e: ReactPointerEvent<HTMLElement>): void => {
    e.stopPropagation();
    e.preventDefault();
    onSelectControl?.(id);
    dragCtrlRef.current = { id, pointerId: e.pointerId };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const moveEditDrag = (e: ReactPointerEvent<HTMLElement>): void => {
    const drag = dragCtrlRef.current;
    if (!drag || drag.pointerId !== e.pointerId || !onLayoutChange) return;
    e.stopPropagation();
    const w = window.innerWidth || 1;
    const h = window.innerHeight || 1;
    const xPct = Math.min(0.93, Math.max(0.08, e.clientX / w));
    const yPct = Math.min(0.90, Math.max(0.14, e.clientY / h));
    const updatedLayout = resolveControlOverlap(
      {
        ...settings.layout,
        [drag.id]: { ...settings.layout[drag.id], xPct, yPct },
      },
      drag.id,
    );
    onLayoutChange({ ...settings, layout: updatedLayout });
  };

  const endEditDrag = (e: ReactPointerEvent<HTMLElement>): void => {
    if (dragCtrlRef.current?.pointerId === e.pointerId) {
      e.stopPropagation();
      dragCtrlRef.current = null;
    }
  };

  const placeStyle = (id: ControlId) => {
    const p = settings.layout[id];
    return {
      position: 'fixed' as const,
      left: `${(p.xPct * 100).toFixed(2)}%`,
      top: `${(p.yPct * 100).toFixed(2)}%`,
      transform: `translate(-50%, -50%) scale(${p.scale.toFixed(2)})`,
      opacity: settings.opacity,
      pointerEvents: 'auto' as const,
    };
  };

  const editClass = (id: ControlId) =>
    editMode ? ` edit-target${selectedControl === id ? ' selected' : ''}` : '';

  const buttonProps = (id: ControlId, action?: () => void) => ({
    onPointerDown: (e: ReactPointerEvent<HTMLButtonElement>) => {
      if (editMode) {
        startEditDrag(id, e);
        return;
      }
      e.stopPropagation();
      e.preventDefault();
      action?.();
    },
    onPointerMove: (e: ReactPointerEvent<HTMLButtonElement>) => {
      if (editMode) moveEditDrag(e);
    },
    onPointerUp: (e: ReactPointerEvent<HTMLButtonElement>) => {
      if (editMode) endEditDrag(e);
    },
    onPointerCancel: (e: ReactPointerEvent<HTMLButtonElement>) => {
      if (editMode) endEditDrag(e);
    },
  });

  return (
    <div className={`controls-custom${editMode ? ' editing' : ''}`} aria-label="Player controls">
      <div
        ref={baseRef}
        className={`joystick${active ? ' active' : ''}${editClass('joystick')}`}
        style={placeStyle('joystick')}
        role="application"
        aria-label="Movement joystick"
        onPointerDown={handleStickDown}
        onPointerMove={handleStickMove}
        onPointerUp={releaseStick}
        onPointerCancel={releaseStick}
      >
        <div
          className="joystick-knob"
          style={{ transform: `translate3d(${knob.x}px, ${knob.y}px, 0)` }}
        />
      </div>

      {onUse && (
        <button
          type="button"
          className={`action-btn small-btn${editClass('use')}`}
          style={placeStyle('use')}
          aria-label="Interact"
          {...buttonProps('use', onUse)}
        >
          USE
        </button>
      )}
      {onFire && (
        <button
          type="button"
          className={`action-btn small-btn${editClass('fire')}`}
          style={placeStyle('fire')}
          aria-label="Fire weapon"
          {...buttonProps('fire', onFire)}
        >
          FIRE
        </button>
      )}
      <button
        type="button"
        className={`action-btn jump-btn${editClass('jump')}`}
        style={placeStyle('jump')}
        aria-label="Jump"
        {...buttonProps('jump', onJump)}
      >
        JUMP
      </button>
      <button
        type="button"
        className={`action-btn run-btn${runActive ? ' active' : ''}${editClass('run')}`}
        style={placeStyle('run')}
        aria-pressed={runActive}
        aria-label={runActive ? 'Auto-running forward (tap to stop)' : 'Tap to auto-run forward'}
        {...buttonProps('run', onToggleRun)}
      >
        RUN
      </button>
    </div>
  );
}
