import type { EntityId, SaveSection } from './contracts.ts';

/** Stable IDs that stay unique after save and load. */
export class IdFactory implements SaveSection {
  readonly id = 'core.ids';
  readonly version = 1;
  private nextNumber = 1;

  create(kind: string): EntityId {
    return `${kind}-${this.nextNumber++}`;
  }

  save(): unknown {
    return { next: this.nextNumber };
  }

  load(data: unknown): void {
    const next = (data as { next?: unknown } | null)?.next;
    if (typeof next !== 'number' || !Number.isInteger(next) || next < 1) throw new Error('Bad ID data');
    this.nextNumber = Math.max(this.nextNumber, next);
  }
}
