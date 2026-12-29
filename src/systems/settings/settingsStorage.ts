// Safe persistent storage for player settings (survives refresh & restart).
// Falls back cleanly to defaults if data is missing, corrupt, or storage is blocked.
import { createDefaultSettings, sanitizeGameSettings, type GameSettings } from './gameSettings.ts';

export const SETTINGS_STORAGE_KEY = 'coxs-land:settings:v1';

export type KeyValueStorageLike = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

function getBrowserStorage(): KeyValueStorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
  } catch {
    // Blocked or unavailable (e.g., private iframe or Node test).
  }
  return null;
}

export function loadGameSettings(storage: KeyValueStorageLike | null = getBrowserStorage()): GameSettings {
  if (!storage) return createDefaultSettings();
  try {
    const raw = storage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return createDefaultSettings();
    const parsed = JSON.parse(raw) as unknown;
    return sanitizeGameSettings(parsed);
  } catch {
    return createDefaultSettings();
  }
}

export function saveGameSettings(
  settings: GameSettings,
  storage: KeyValueStorageLike | null = getBrowserStorage(),
): boolean {
  if (!storage) return false;
  try {
    const clean = sanitizeGameSettings(settings);
    storage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(clean));
    return true;
  } catch {
    return false;
  }
}
