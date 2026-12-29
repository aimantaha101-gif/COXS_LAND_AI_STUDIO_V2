import type { Command } from './contracts.ts';
import type { ErrorReporter } from './events.ts';

type Handler<T extends Command['type']> = (command: Extract<Command, { type: T }>) => void;

/** Commands are queued and run at the start of a fixed step, in order. */
export class CommandBus {
  private queue: Command[] = [];
  private handlers = new Map<Command['type'], (command: never) => void>();
  private report: ErrorReporter;

  constructor(report: ErrorReporter) {
    this.report = report;
  }

  /** One owner per command type. */
  handle<T extends Command['type']>(type: T, handler: Handler<T>): void {
    if (this.handlers.has(type)) throw new Error(`Command "${type}" already has an owner`);
    this.handlers.set(type, handler as (command: never) => void);
  }

  send(command: Command): void {
    this.queue.push(command);
  }

  flush(): void {
    const batch = this.queue;
    this.queue = [];
    for (const command of batch) {
      try {
        (this.handlers.get(command.type) as ((c: Command) => void) | undefined)?.(command);
      } catch (error) {
        this.report(`command ${command.type}`, error);
      }
    }
  }
}
