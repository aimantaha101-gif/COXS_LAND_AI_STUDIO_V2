type Handler<T> = (payload: T) => void;
export type ErrorReporter = (where: string, error: unknown) => void;

export class EventBus<E extends Record<string, unknown>> {
  private handlers = new Map<keyof E, Set<Handler<never>>>();
  private report: ErrorReporter;

  constructor(report: ErrorReporter) {
    this.report = report;
  }

  /** Returns an unsubscribe function. */
  on<K extends keyof E>(type: K, handler: Handler<E[K]>): () => void {
    let set = this.handlers.get(type);
    if (!set) this.handlers.set(type, (set = new Set()));
    set.add(handler as Handler<never>);
    return () => void set.delete(handler as Handler<never>);
  }

  emit<K extends keyof E>(type: K, payload: E[K]): void {
    for (const handler of [...(this.handlers.get(type) ?? [])]) {
      try {
        (handler as Handler<E[K]>)(payload);
      } catch (error) {
        this.report(`event ${String(type)}`, error);
      }
    }
  }
}
