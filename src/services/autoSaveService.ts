/**
 * AutoSaveService handles debounced auto-saving of character data
 * Emits events for save lifecycle: save-completed, save-error
 */

import type { Clock, TimerHandle } from "@/services/clock";

type SaveCallback = () => Promise<void>;

/** Payload of every event the service emits, keyed by event name. */
export interface AutoSaveEvents {
  "save-completed": { timestamp: number };
  "save-error": { error: unknown };
}

type EventType = keyof AutoSaveEvents;
type EventListener<E extends EventType> = (event: AutoSaveEvents[E]) => void;

export const AUTO_SAVE_DEBOUNCE_MS = 300;

export class AutoSaveService {
  private saveCallback: SaveCallback;
  private debounceMs: number;
  private clock: Clock;
  private timerId: TimerHandle | null = null;
  private listeners: { [E in EventType]: Set<EventListener<E>> } = {
    "save-completed": new Set(),
    "save-error": new Set(),
  };
  /** The latest save that is still running; tells whether it succeeded. */
  private savePromise: Promise<boolean> | null = null;
  private requestedCount = 0;
  private savedCount = 0;

  constructor(
    saveCallback: SaveCallback,
    clock: Clock,
    debounceMs: number = AUTO_SAVE_DEBOUNCE_MS
  ) {
    this.saveCallback = saveCallback;
    this.debounceMs = debounceMs;
    this.clock = clock;
  }

  requestSave(): void {
    this.requestedCount++;
    if (this.timerId !== null) {
      this.clock.clearTimeout(this.timerId);
    }

    this.timerId = this.clock.setTimeout(() => {
      this.performSave();
    }, this.debounceMs);
  }

  private performSave(): Promise<boolean> {
    this.timerId = null;
    const requestedBefore = this.requestedCount;

    const save = this.saveCallback()
      .then(() => {
        this.savedCount = Math.max(this.savedCount, requestedBefore);
        this.emit("save-completed", { timestamp: this.clock.now() });
        return true;
      })
      .catch((error) => {
        this.emit("save-error", { error });
        return false;
      })
      .finally(() => {
        if (this.savePromise === save) this.savePromise = null;
      });

    this.savePromise = save;
    return save;
  }

  /**
   * Save now what is not saved yet, also after an earlier attempt has failed.
   * Resolves to false when that fails; the failure is emitted as `save-error`.
   */
  flush(): Promise<boolean> {
    // Not awaited on purpose (unload handlers cannot await): the write is issued in this same task
    // (after the storage-singleton microtask), not after the debounce.
    if (this.timerId !== null) {
      this.clock.clearTimeout(this.timerId);
      return this.performSave();
    }
    if (this.savePromise) return this.savePromise;

    return this.hasUnsavedChanges() ? this.performSave() : Promise.resolve(true);
  }

  /** True until a save has stored every change it was requested for. */
  hasUnsavedChanges(): boolean {
    return this.savedCount < this.requestedCount;
  }

  /** Forget what is not saved yet; a save already running goes on. */
  discard(): void {
    if (this.timerId !== null) {
      this.clock.clearTimeout(this.timerId);
      this.timerId = null;
    }
    this.savedCount = this.requestedCount;
  }

  on<E extends EventType>(event: E, listener: EventListener<E>): void {
    this.listeners[event].add(listener);
  }

  private emit<E extends EventType>(event: E, data: AutoSaveEvents[E]): void {
    this.listeners[event].forEach((listener) => listener(data));
  }
}
