import type { ErrorReporter } from '../core/events.ts';

export type AssetType = 'model' | 'texture' | 'sound';
export type AssetEntry = { id: string; type: AssetType; url: string; license: string };
export type AssetLoader = { load(url: string): Promise<unknown>; placeholder(): unknown };

/** Loads by ID, caches, and falls back to a placeholder. A failed load can be retried. */
export class AssetStore {
  private entries = new Map<string, AssetEntry>();
  private cache = new Map<string, Promise<unknown>>();
  private loaders: Partial<Record<AssetType, AssetLoader>>;
  private report: ErrorReporter;

  constructor(manifest: AssetEntry[], loaders: Partial<Record<AssetType, AssetLoader>>, report: ErrorReporter) {
    for (const entry of manifest) {
      if (this.entries.has(entry.id)) throw new Error(`Asset "${entry.id}" listed twice`);
      this.entries.set(entry.id, entry);
    }
    this.loaders = loaders;
    this.report = report;
  }

  load(id: string): Promise<unknown> {
    const cached = this.cache.get(id);
    if (cached) return cached;
    const entry = this.entries.get(id);
    const loader = entry && this.loaders[entry.type];
    if (!entry || !loader) {
      this.report('asset', new Error(`No entry or loader for "${id}"`));
      return Promise.resolve(null);
    }
    const result = loader.load(entry.url).catch((error: unknown) => {
      this.cache.delete(id);
      this.report(`asset ${id}`, error);
      return loader.placeholder();
    });
    this.cache.set(id, result);
    return result;
  }

  /** The caller frees GPU memory before releasing. */
  release(id: string): void {
    this.cache.delete(id);
  }
}
