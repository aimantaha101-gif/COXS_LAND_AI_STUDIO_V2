// 26 fictional game weapon archetypes across 6 classes (abstract game stats only).
export type WeaponClass = 'pistol' | 'rifle' | 'sniper' | 'shotgun' | 'closeRange' | 'support';
export type WeaponRarity = 'common' | 'uncommon' | 'rare' | 'epic';

export type WeaponDef = {
  id: string;
  name: string;
  weaponClass: WeaponClass;
  rarity: WeaponRarity;
  damage: number;
  fireRatePerSec: number;
  rangeMeters: number;
  spreadRad: number;
  movePenalty: number; // 0 = no slowdown, 0.25 = 25% slower
  reloadSec: number;
  magazineSize: number;
  reserveStart: number;
  armyCampExclusive: boolean;
};

export const WEAPON_CATALOG: readonly WeaponDef[] = [
  // 4 Pistols
  { id: 'wpn-p1', name: 'Harbor Sidearm', weaponClass: 'pistol', rarity: 'common', damage: 16, fireRatePerSec: 4.5, rangeMeters: 28, spreadRad: 0.03, movePenalty: 0.0, reloadSec: 1.3, magazineSize: 12, reserveStart: 36, armyCampExclusive: false },
  { id: 'wpn-p2', name: 'Coral Compact', weaponClass: 'pistol', rarity: 'common', damage: 14, fireRatePerSec: 5.5, rangeMeters: 24, spreadRad: 0.04, movePenalty: 0.0, reloadSec: 1.1, magazineSize: 15, reserveStart: 45, armyCampExclusive: false },
  { id: 'wpn-p3', name: 'Tide Striker', weaponClass: 'pistol', rarity: 'uncommon', damage: 22, fireRatePerSec: 3.4, rangeMeters: 32, spreadRad: 0.025, movePenalty: 0.02, reloadSec: 1.5, magazineSize: 9, reserveStart: 27, armyCampExclusive: false },
  { id: 'wpn-p4', name: 'Vanguard Auto-P', weaponClass: 'pistol', rarity: 'rare', damage: 13, fireRatePerSec: 8.5, rangeMeters: 22, spreadRad: 0.06, movePenalty: 0.03, reloadSec: 1.6, magazineSize: 20, reserveStart: 60, armyCampExclusive: true },

  // 4 Rifles
  { id: 'wpn-r1', name: 'Driftwood Carbine', weaponClass: 'rifle', rarity: 'common', damage: 21, fireRatePerSec: 6.5, rangeMeters: 55, spreadRad: 0.032, movePenalty: 0.08, reloadSec: 2.1, magazineSize: 24, reserveStart: 72, armyCampExclusive: false },
  { id: 'wpn-r2', name: 'Monsoon AR', weaponClass: 'rifle', rarity: 'uncommon', damage: 24, fireRatePerSec: 7.2, rangeMeters: 62, spreadRad: 0.026, movePenalty: 0.09, reloadSec: 2.2, magazineSize: 30, reserveStart: 90, armyCampExclusive: false },
  { id: 'wpn-r3', name: 'Bayfront Burst', weaponClass: 'rifle', rarity: 'rare', damage: 27, fireRatePerSec: 5.4, rangeMeters: 70, spreadRad: 0.018, movePenalty: 0.09, reloadSec: 2.0, magazineSize: 27, reserveStart: 81, armyCampExclusive: false },
  { id: 'wpn-r4', name: 'Citadel Tactical', weaponClass: 'rifle', rarity: 'epic', damage: 30, fireRatePerSec: 7.8, rangeMeters: 78, spreadRad: 0.016, movePenalty: 0.1, reloadSec: 1.95, magazineSize: 32, reserveStart: 96, armyCampExclusive: true },

  // 3 Sniper / Marksman
  { id: 'wpn-s1', name: 'Lookout DMR', weaponClass: 'sniper', rarity: 'uncommon', damage: 42, fireRatePerSec: 1.8, rangeMeters: 115, spreadRad: 0.008, movePenalty: 0.14, reloadSec: 2.6, magazineSize: 10, reserveStart: 30, armyCampExclusive: false },
  { id: 'wpn-s2', name: 'Ridgebolt Long', weaponClass: 'sniper', rarity: 'rare', damage: 68, fireRatePerSec: 0.9, rangeMeters: 155, spreadRad: 0.004, movePenalty: 0.18, reloadSec: 3.1, magazineSize: 5, reserveStart: 20, armyCampExclusive: false },
  { id: 'wpn-s3', name: 'Horizon Apex', weaponClass: 'sniper', rarity: 'epic', damage: 85, fireRatePerSec: 0.75, rangeMeters: 185, spreadRad: 0.002, movePenalty: 0.22, reloadSec: 3.4, magazineSize: 5, reserveStart: 15, armyCampExclusive: true },

  // 3 Shotguns
  { id: 'wpn-sg1', name: 'Shoal Breaker', weaponClass: 'shotgun', rarity: 'common', damage: 52, fireRatePerSec: 1.2, rangeMeters: 14, spreadRad: 0.11, movePenalty: 0.08, reloadSec: 2.7, magazineSize: 6, reserveStart: 24, armyCampExclusive: false },
  { id: 'wpn-sg2', name: 'Mangrove Pump', weaponClass: 'shotgun', rarity: 'uncommon', damage: 60, fireRatePerSec: 1.4, rangeMeters: 16, spreadRad: 0.095, movePenalty: 0.09, reloadSec: 2.5, magazineSize: 8, reserveStart: 24, armyCampExclusive: false },
  { id: 'wpn-sg3', name: 'Bastion Breach', weaponClass: 'shotgun', rarity: 'epic', damage: 66, fireRatePerSec: 2.2, rangeMeters: 17, spreadRad: 0.09, movePenalty: 0.12, reloadSec: 2.9, magazineSize: 10, reserveStart: 30, armyCampExclusive: true },

  // 6 Close-range options
  { id: 'wpn-c1', name: 'Camp Hatchet', weaponClass: 'closeRange', rarity: 'common', damage: 24, fireRatePerSec: 1.6, rangeMeters: 2.8, spreadRad: 0, movePenalty: 0.0, reloadSec: 0, magazineSize: 0, reserveStart: 0, armyCampExclusive: false },
  { id: 'wpn-c2', name: 'Bamboo Spear', weaponClass: 'closeRange', rarity: 'common', damage: 26, fireRatePerSec: 1.35, rangeMeters: 3.4, spreadRad: 0, movePenalty: 0.02, reloadSec: 0, magazineSize: 0, reserveStart: 0, armyCampExclusive: false },
  { id: 'wpn-c3', name: 'Cane Machete', weaponClass: 'closeRange', rarity: 'uncommon', damage: 32, fireRatePerSec: 1.75, rangeMeters: 3.0, spreadRad: 0, movePenalty: 0.0, reloadSec: 0, magazineSize: 0, reserveStart: 0, armyCampExclusive: false },
  { id: 'wpn-c4', name: 'Reef SMG', weaponClass: 'closeRange', rarity: 'uncommon', damage: 13, fireRatePerSec: 10.5, rangeMeters: 26, spreadRad: 0.055, movePenalty: 0.04, reloadSec: 1.7, magazineSize: 28, reserveStart: 84, armyCampExclusive: false },
  { id: 'wpn-c5', name: 'Squall PDW', weaponClass: 'closeRange', rarity: 'rare', damage: 16, fireRatePerSec: 11.2, rangeMeters: 30, spreadRad: 0.048, movePenalty: 0.05, reloadSec: 1.65, magazineSize: 34, reserveStart: 102, armyCampExclusive: false },
  { id: 'wpn-c6', name: 'Dockside Ripper', weaponClass: 'closeRange', rarity: 'epic', damage: 18, fireRatePerSec: 12.0, rangeMeters: 32, spreadRad: 0.045, movePenalty: 0.05, reloadSec: 1.8, magazineSize: 36, reserveStart: 108, armyCampExclusive: true },

  // Named familiar archetypes requested for the COXS LAND arsenal.
  { id: 'wpn-ump1', name: 'UMP-Style Compact SMG', weaponClass: 'closeRange', rarity: 'uncommon', damage: 15, fireRatePerSec: 8.2, rangeMeters: 34, spreadRad: 0.052, movePenalty: 0.04, reloadSec: 2.0, magazineSize: 25, reserveStart: 100, armyCampExclusive: false },
  { id: 'wpn-sks1', name: 'SKS-Style Marksman Rifle', weaponClass: 'sniper', rarity: 'rare', damage: 48, fireRatePerSec: 2.1, rangeMeters: 125, spreadRad: 0.009, movePenalty: 0.13, reloadSec: 2.8, magazineSize: 10, reserveStart: 40, armyCampExclusive: false },

  // 4 Long-range / Support
  { id: 'wpn-sp1', name: 'Scout Crossbow', weaponClass: 'support', rarity: 'uncommon', damage: 46, fireRatePerSec: 0.85, rangeMeters: 70, spreadRad: 0.015, movePenalty: 0.06, reloadSec: 2.0, magazineSize: 1, reserveStart: 16, armyCampExclusive: false },
  { id: 'wpn-sp2', name: 'Harbor LMG', weaponClass: 'support', rarity: 'rare', damage: 22, fireRatePerSec: 8.5, rangeMeters: 72, spreadRad: 0.042, movePenalty: 0.2, reloadSec: 3.8, magazineSize: 60, reserveStart: 120, armyCampExclusive: true },
  { id: 'wpn-sp3', name: 'Outpost Suppressor', weaponClass: 'support', rarity: 'rare', damage: 24, fireRatePerSec: 7.8, rangeMeters: 78, spreadRad: 0.036, movePenalty: 0.22, reloadSec: 4.0, magazineSize: 75, reserveStart: 150, armyCampExclusive: true },
  { id: 'wpn-sp4', name: 'Fortress Heavy', weaponClass: 'support', rarity: 'epic', damage: 58, fireRatePerSec: 1.2, rangeMeters: 88, spreadRad: 0.025, movePenalty: 0.25, reloadSec: 3.6, magazineSize: 4, reserveStart: 12, armyCampExclusive: true },
];

export type WeaponInstanceState = {
  defId: string;
  magazine: number;
  reserve: number;
  reloadingSec: number;
  cooldownSec: number;
};

export function findWeapon(id: string): WeaponDef | undefined {
  return WEAPON_CATALOG.find((w) => w.id === id);
}

export function createWeaponState(def: WeaponDef): WeaponInstanceState {
  return {
    defId: def.id,
    magazine: def.magazineSize,
    reserve: def.reserveStart,
    reloadingSec: 0,
    cooldownSec: 0,
  };
}

/** Range falloff calculation: full damage inside 50% range, sloping down to 45% at max range. */
export function computeFalloffDamage(def: WeaponDef, distanceMeters: number): number {
  if (distanceMeters > def.rangeMeters) return 0;
  if (distanceMeters <= def.rangeMeters * 0.5) return def.damage;
  const t = (distanceMeters - def.rangeMeters * 0.5) / (def.rangeMeters * 0.5);
  return Math.max(1, Math.round(def.damage * (1 - t * 0.55)));
}
