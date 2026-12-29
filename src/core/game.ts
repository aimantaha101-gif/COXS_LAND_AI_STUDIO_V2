import { CommandBus } from './commands.ts';
import type { GameEvents, GameSystem } from './contracts.ts';
import { EventBus, type ErrorReporter } from './events.ts';
import { IdFactory } from './ids.ts';
import { FixedStepper } from './loop.ts';
import { SaveManager, type SaveStore } from './save.ts';

/** Owns the shared services and runs the systems. */
export class Game {
  readonly events: EventBus<GameEvents>;
  readonly commands: CommandBus;
  readonly ids = new IdFactory();
  readonly saves: SaveManager;
  paused = false;
  private systems: GameSystem[] = [];
  private failed = new Set<string>();
  private stepper = new FixedStepper();
  private started = false;
  private report: ErrorReporter;

  constructor(store: SaveStore, report: ErrorReporter) {
    this.report = report;
    this.events = new EventBus<GameEvents>(report);
    this.commands = new CommandBus(report);
    this.saves = new SaveManager(store, report);
    this.saves.register(this.ids);
  }

  add(system: GameSystem): void {
    if (this.started) throw new Error('Add systems before start()');
    if (this.systems.some((s) => s.id === system.id)) throw new Error(`System "${system.id}" added twice`);
    this.systems.push(system);
    if (system.saveSection) this.saves.register(system.saveSection);
  }

  /** Returns true if a save was loaded. */
  async start(): Promise<boolean> {
    const loaded = await this.saves.load();
    this.started = true;
    return loaded;
  }

  tick(elapsedSeconds: number): void {
    if (!this.started || this.paused) return;
    this.stepper.advance(elapsedSeconds, (dt) => {
      this.commands.flush();
      for (const system of this.systems) {
        if (this.failed.has(system.id)) continue;
        try {
          system.update(dt);
        } catch (error) {
          this.failed.add(system.id);
          this.report(`system ${system.id} stopped`, error);
        }
      }
    });
  }

  async save(): Promise<void> {
    if (this.started && (await this.saves.save())) this.events.emit('game:saved', { at: Date.now() });
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    this.stepper.reset();
  }

  dispose(): void {
    this.started = false;
    for (const system of this.systems) system.dispose?.();
  }
}
