// Runtime Combat Event Dispatcher (Combat System Item 01).
// Guarantees:
// - Schema validation gate before delivery
// - Duplicate eventId rejection & single death transition per (matchId, targetId)
// - Out-of-order sequence detection
// - Separate authoritative vs. visual-only consumer isolation (visualOnly events NEVER reach authoritative handlers)
// - Per-consumer error isolation so failing VFX/audio listeners never corrupt gameplay state
// - Bounded event history & TTL expiry cleanup for mobile memory discipline
// Pure TypeScript only: zero React, DOM, or Three.js dependencies.
import type {
  CombatDispatchResult,
  CombatEvent,
  CombatEventMap,
  CombatEventType,
} from '../../core/combatContracts.ts';
import type { ErrorReporter } from '../../core/events.ts';
import { validateCombatEvent } from './combatEventFactory.ts';

export type CombatEventHandler<T extends CombatEvent = CombatEvent> = (event: T) => void;

export type CombatConsumerOptions = {
  /**
   * When true, this consumer participates in gameplay/authoritative state updates
   * and will NEVER receive events where event.visualOnly === true.
   */
  readonly authoritative?: boolean;
};

type ConsumerEntry<T extends CombatEvent = CombatEvent> = {
  readonly handler: CombatEventHandler<T>;
  readonly authoritative: boolean;
};

type SeenRecord = {
  readonly timestampMs: number;
  readonly sequence: number;
};

export type CombatDispatcherOptions = {
  readonly reportError?: ErrorReporter;
  /** Maximum remembered eventIds before oldest entries are pruned (default 1024). */
  readonly maxRememberedEvents?: number;
  /** Retention window for deduplication records in ms (default 60_000ms). */
  readonly eventTtlMs?: number;
};

export class CombatEventDispatcher {
  private readonly handlers = new Map<CombatEventType, Set<ConsumerEntry<never>>>();
  private readonly anyHandlers = new Set<ConsumerEntry<CombatEvent>>();
  private readonly seenEvents = new Map<string, SeenRecord>();
  private readonly lastSeqByMatch = new Map<string, number>();
  private readonly deadByMatch = new Map<string, Set<string>>();
  private readonly reportError: ErrorReporter;
  private readonly maxRememberedEvents: number;
  private readonly eventTtlMs: number;

  private dispatchedCount = 0;
  private rejectedInvalidCount = 0;
  private rejectedDuplicateCount = 0;
  private consumerErrorCount = 0;

  constructor(options: CombatDispatcherOptions = {}) {
    this.reportError = options.reportError ?? (() => {});
    this.maxRememberedEvents = Math.max(16, options.maxRememberedEvents ?? 1024);
    this.eventTtlMs = Math.max(1000, options.eventTtlMs ?? 60_000);
  }

  on<K extends CombatEventType>(
    type: K,
    handler: CombatEventHandler<CombatEventMap[K]>,
    options: CombatConsumerOptions = {},
  ): () => void {
    let set = this.handlers.get(type);
    if (!set) {
      set = new Set();
      this.handlers.set(type, set);
    }
    const entry: ConsumerEntry<CombatEventMap[K]> = {
      handler,
      authoritative: options.authoritative ?? false,
    };
    set.add(entry as ConsumerEntry<never>);
    return () => {
      set?.delete(entry as ConsumerEntry<never>);
    };
  }

  onAny(handler: CombatEventHandler<CombatEvent>, options: CombatConsumerOptions = {}): () => void {
    const entry: ConsumerEntry<CombatEvent> = {
      handler,
      authoritative: options.authoritative ?? false,
    };
    this.anyHandlers.add(entry);
    return () => {
      this.anyHandlers.delete(entry);
    };
  }

  hasSeenEvent(eventId: string): boolean {
    return this.seenEvents.has(eventId);
  }

  hasEntityDied(matchId: string, targetId: string): boolean {
    return this.deadByMatch.get(matchId)?.has(targetId) ?? false;
  }

  getStats(): {
    dispatched: number;
    rejectedInvalid: number;
    rejectedDuplicate: number;
    consumerErrors: number;
    rememberedEvents: number;
  } {
    return {
      dispatched: this.dispatchedCount,
      rejectedInvalid: this.rejectedInvalidCount,
      rejectedDuplicate: this.rejectedDuplicateCount,
      consumerErrors: this.consumerErrorCount,
      rememberedEvents: this.seenEvents.size,
    };
  }

  /**
   * Validates, deduplicates, checks sequence ordering, and delivers a combat event to registered consumers.
   * Each consumer runs inside its own try/catch so a failing visual/audio listener cannot break gameplay.
   */
  dispatch(rawEvent: unknown): CombatDispatchResult {
    const validation = validateCombatEvent(rawEvent);
    if (!validation.ok) {
      this.rejectedInvalidCount += 1;
      const fallback = rawEvent as Partial<CombatEvent> | null;
      return {
        status: 'rejected_invalid',
        eventId: typeof fallback?.eventId === 'string' ? fallback.eventId : '',
        sequence: typeof fallback?.sequence === 'number' ? fallback.sequence : 0,
        outOfOrder: false,
        errors: validation.errors,
        consumerErrors: 0,
      };
    }

    const event = validation.value;

    // Duplicate eventId guard prevents double damage or double VFX playback.
    if (this.seenEvents.has(event.eventId)) {
      this.rejectedDuplicateCount += 1;
      return {
        status: 'rejected_duplicate',
        eventId: event.eventId,
        sequence: event.sequence,
        outOfOrder: false,
        errors: [],
        consumerErrors: 0,
      };
    }

    // Single death transition per entity per match.
    if (event.type === 'death') {
      let deadSet = this.deadByMatch.get(event.matchId);
      if (!deadSet) {
        deadSet = new Set();
        this.deadByMatch.set(event.matchId, deadSet);
      }
      if (deadSet.has(event.targetId)) {
        this.rejectedDuplicateCount += 1;
        this.rememberEvent(event.eventId, event.timestampMs, event.sequence);
        return {
          status: 'rejected_duplicate_death',
          eventId: event.eventId,
          sequence: event.sequence,
          outOfOrder: false,
          errors: [],
          consumerErrors: 0,
        };
      }
      deadSet.add(event.targetId);
    }

    const prevSeq = this.lastSeqByMatch.get(event.matchId) ?? 0;
    const outOfOrder = event.sequence <= prevSeq;
    if (event.sequence > prevSeq) {
      this.lastSeqByMatch.set(event.matchId, event.sequence);
    }

    this.rememberEvent(event.eventId, event.timestampMs, event.sequence);
    this.dispatchedCount += 1;

    let errorsHere = 0;
    const typedSet = this.handlers.get(event.type);
    if (typedSet) {
      for (const entry of [...typedSet]) {
        if (entry.authoritative && event.visualOnly) continue;
        try {
          (entry.handler as CombatEventHandler<CombatEvent>)(event);
        } catch (error) {
          errorsHere += 1;
          this.consumerErrorCount += 1;
          this.reportError(`combat event ${event.type} (${event.eventId})`, error);
        }
      }
    }

    for (const entry of [...this.anyHandlers]) {
      if (entry.authoritative && event.visualOnly) continue;
      try {
        entry.handler(event);
      } catch (error) {
        errorsHere += 1;
        this.consumerErrorCount += 1;
        this.reportError(`combat event * (${event.eventId})`, error);
      }
    }

    return {
      status: 'dispatched',
      eventId: event.eventId,
      sequence: event.sequence,
      outOfOrder,
      errors: [],
      consumerErrors: errorsHere,
    };
  }

  /** Expires remembered eventIds older than TTL relative to nowMs to keep memory bounded. */
  cleanup(nowMs: number): number {
    let removed = 0;
    const cutoff = nowMs - this.eventTtlMs;
    for (const [id, rec] of this.seenEvents) {
      if (rec.timestampMs < cutoff) {
        this.seenEvents.delete(id);
        removed += 1;
      }
    }
    return removed;
  }

  resetMatch(matchId: string): void {
    this.lastSeqByMatch.delete(matchId);
    this.deadByMatch.delete(matchId);
  }

  dispose(): void {
    this.handlers.clear();
    this.anyHandlers.clear();
    this.seenEvents.clear();
    this.lastSeqByMatch.clear();
    this.deadByMatch.clear();
  }

  private rememberEvent(eventId: string, timestampMs: number, sequence: number): void {
    this.seenEvents.set(eventId, { timestampMs, sequence });
    while (this.seenEvents.size > this.maxRememberedEvents) {
      const oldestKey = this.seenEvents.keys().next().value as string | undefined;
      if (!oldestKey) break;
      this.seenEvents.delete(oldestKey);
    }
  }
}
