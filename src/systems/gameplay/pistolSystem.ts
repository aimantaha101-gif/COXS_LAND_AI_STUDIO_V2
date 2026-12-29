// COXS LAND — pistol-specific tuning, attachment slots and animation state.
// Pure TypeScript: no Three.js, DOM, or platform dependencies.
import type { WeaponDef } from './weaponCatalog.ts';

export type PistolId = 'wpn-p1' | 'wpn-p2' | 'wpn-p3' | 'wpn-p4';
export type PistolAttachmentSlot = 'optic' | 'muzzle' | 'magazine' | 'grip';
export type PistolAttachment = {
  id: string; slot: PistolAttachmentSlot; label: string;
  recoilMultiplier: number; reloadMultiplier: number; capacityBonus: number;
};
export type PistolProfile = {
  id: PistolId; finish: 'harbor-steel' | 'coral-polymer' | 'tide-brass' | 'vanguard-black';
  recoilKick: number; recoveryPerSecond: number; muzzleFlashScale: number;
  supportedAttachments: readonly PistolAttachmentSlot[];
};

export const PISTOL_PROFILES: readonly PistolProfile[] = [
  { id: 'wpn-p1', finish: 'harbor-steel', recoilKick: 0.115, recoveryPerSecond: 10.5, muzzleFlashScale: 0.9, supportedAttachments: ['optic', 'muzzle', 'magazine', 'grip'] },
  { id: 'wpn-p2', finish: 'coral-polymer', recoilKick: 0.095, recoveryPerSecond: 12.5, muzzleFlashScale: 0.82, supportedAttachments: ['optic', 'magazine', 'grip'] },
  { id: 'wpn-p3', finish: 'tide-brass', recoilKick: 0.16, recoveryPerSecond: 8.5, muzzleFlashScale: 1.05, supportedAttachments: ['optic', 'muzzle', 'magazine'] },
  { id: 'wpn-p4', finish: 'vanguard-black', recoilKick: 0.105, recoveryPerSecond: 11.5, muzzleFlashScale: 0.88, supportedAttachments: ['optic', 'muzzle', 'magazine', 'grip'] },
];

export const PISTOL_ATTACHMENTS: readonly PistolAttachment[] = [
  { id: 'pistol-red-dot', slot: 'optic', label: 'Compact red-dot sight', recoilMultiplier: 0.96, reloadMultiplier: 1, capacityBonus: 0 },
  { id: 'pistol-threaded-suppressor', slot: 'muzzle', label: 'Threaded suppressor', recoilMultiplier: 0.9, reloadMultiplier: 1, capacityBonus: 0 },
  { id: 'pistol-extended-mag', slot: 'magazine', label: 'Extended magazine', recoilMultiplier: 1.04, reloadMultiplier: 1.08, capacityBonus: 6 },
  { id: 'pistol-rubber-grip', slot: 'grip', label: 'Rubberized grip', recoilMultiplier: 0.88, reloadMultiplier: 1, capacityBonus: 0 },
];

export type PistolAnimationState = {
  recoil: number; slide: number; magazine: number; reloadProgress: number; reloading: boolean;
};
export function createPistolAnimationState(): PistolAnimationState {
  return { recoil: 0, slide: 0, magazine: 1, reloadProgress: 0, reloading: false };
}
export function beginPistolReload(state: PistolAnimationState): PistolAnimationState {
  if (state.reloading) return state;
  return { ...state, reloading: true, reloadProgress: 0, magazine: 0 };
}
export function triggerPistolShot(state: PistolAnimationState): PistolAnimationState {
  if (state.reloading) return state;
  return { ...state, recoil: 1, slide: 1 };
}
export function advancePistolAnimation(state: PistolAnimationState, dtSeconds: number): PistolAnimationState {
  const dt = Math.max(0, Math.min(0.1, Number.isFinite(dtSeconds) ? dtSeconds : 0));
  if (dt === 0) return state;
  const reloadProgress = state.reloading ? Math.min(1, state.reloadProgress + dt / 1.45) : 0;
  const reloading = state.reloading && reloadProgress < 1;
  return {
    recoil: Math.max(0, state.recoil - dt * 8.8),
    slide: Math.max(0, state.slide - dt * 12),
    magazine: state.reloading ? (reloadProgress < 0.34 ? 0 : reloadProgress < 0.7 ? 0.5 : 1) : 1,
    reloadProgress: reloading ? reloadProgress : 0,
    reloading,
  };
}
export function getPistolProfile(id: string): PistolProfile | undefined {
  return PISTOL_PROFILES.find((profile) => profile.id === id);
}
export function isPistolWeapon(weapon: WeaponDef | undefined): weapon is WeaponDef & { weaponClass: 'pistol' } {
  return weapon?.weaponClass === 'pistol' && getPistolProfile(weapon.id) !== undefined;
}
export function getPistolMagazineCapacity(id: string, attachmentIds: readonly string[] = []): number {
  const base = ({ 'wpn-p1': 12, 'wpn-p2': 15, 'wpn-p3': 9, 'wpn-p4': 20 } as const)[id as PistolId];
  if (base === undefined) return 0;
  const bonus = attachmentIds.reduce((sum, attachmentId) => {
    const attachment = PISTOL_ATTACHMENTS.find((entry) => entry.id === attachmentId && entry.slot === 'magazine');
    return sum + (attachment?.capacityBonus ?? 0);
  }, 0);
  return base + bonus;
}
