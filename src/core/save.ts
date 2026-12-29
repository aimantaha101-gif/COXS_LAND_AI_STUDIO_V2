import type { SaveSection } from './contracts.ts';
import type { ErrorReporter } from './events.ts';

export interface SaveStore {
  read(slot: string): Promise<string | null>;
  write(slot: string, text: string): Promise<void>;
}

export class MemoryStore implements SaveStore {
  private slots = new Map<string, string>();
  async read(slot: string): Promise<string | null> {
    return this.slots.get(slot) ?? null;
  }
  async write(slot: string, text: string): Promise<void> {
    this.slots.set(slot, text);
  }
}

type Entry = { version: number; data: unknown };
type SaveFile = { format: 1; savedAt: number; sections: Record<string, Entry> };

/**
 * Never destroys data it could not understand: unknown, newer or broken
 * sections are written back unchanged, and an unreadable file blocks saving.
 */
export class SaveManager {
  private sections = new Map<string, SaveSection>();
  private untouched: Record<string, Entry> = {};
  private blocked = false;
  private pending: Promise<unknown> = Promise.resolve();
  private store: SaveStore;
  private report: ErrorReporter;
  private slot: string;

  constructor(store: SaveStore, report: ErrorReporter, slot = 'main') {
    this.store = store;
    this.report = report;
    this.slot = slot;
  }

  register(section: SaveSection): void {
    if (this.sections.has(section.id)) throw new Error(`Save section "${section.id}" registered twice`);
    this.sections.set(section.id, section);
  }

  /** Call once, after registering and before the first save. */
  async load(): Promise<boolean> {
    this.untouched = {};
    this.blocked = false;
    let file: SaveFile;
    try {
      const text = await this.store.read(this.slot);
      if (text === null) return false;
      file = JSON.parse(text) as SaveFile;
      if (file?.format !== 1 || typeof file.sections !== 'object' || file.sections === null) {
        throw new Error('Unknown save format');
      }
    } catch (error) {
      this.blocked = true;
      this.report('save load (saving is off to protect the old file)', error);
      return false;
    }
    for (const [id, entry] of Object.entries(file.sections)) {
      const section = this.sections.get(id);
      if (!section || !(entry?.version <= section.version)) {
        this.untouched[id] = entry;
        continue;
      }
      try {
        section.load(entry.data, entry.version);
      } catch (error) {
        this.untouched[id] = entry;
        this.report(`save section ${id}`, error);
      }
    }
    return true;
  }

  /** Saves run one after another. Returns false if nothing was written. */
  save(now = Date.now()): Promise<boolean> {
    const run = this.pending.then(() => this.writeNow(now));
    this.pending = run;
    return run;
  }

  private async writeNow(now: number): Promise<boolean> {
    if (this.blocked) return false;
    const sections: Record<string, Entry> = {};
    for (const [id, section] of this.sections) {
      if (this.untouched[id]) continue;
      try {
        sections[id] = { version: section.version, data: section.save() };
      } catch (error) {
        this.report(`save section ${id}`, error);
        return false;
      }
    }
    const file: SaveFile = { format: 1, savedAt: now, sections: { ...sections, ...this.untouched } };
    try {
      await this.store.write(this.slot, JSON.stringify(file));
      return true;
    } catch (error) {
      this.report('save write', error);
      return false;
    }
  }
}
