import type { Page } from "@playwright/test";

/** Makes the browser's character storage reject writes, and lets it work again. */
export interface StorageFailureDriver {
  failWrites(errorName: string): Promise<void>;
  restoreWrites(): Promise<void>;
  /** Characters can no longer be removed from the storage. */
  failDeletions(): Promise<void>;
  /** Versions can no longer be recorded in the history. */
  failVersions(): Promise<void>;
  /** What the app has said in alerts since deletions or versions were made to fail. */
  alerts(): string[];
}

/**
 * Makes every write of the character fail, in IndexedDB and in the localStorage
 * fallback, with a DOMException of the given name ("QuotaExceededError" for a
 * full storage). Only the character store is affected: version history, layout
 * and the storage availability probe keep working.
 */
export class PlaywrightStorageFailureDriver implements StorageFailureDriver {
  private readonly messages: string[] = [];

  constructor(private page: Page) {}

  async failWrites(errorName: string): Promise<void> {
    await this.page.evaluate((name) => {
      const originalPut = window.IDBObjectStore.prototype.put;
      const originalSetItem = Storage.prototype.setItem;
      window.IDBObjectStore.prototype.put = function (value: unknown, key?: string) {
        if (this.name === "characters") throw new DOMException("simulated failure", name);
        return originalPut.call(this, value, key);
      };
      Storage.prototype.setItem = function (key: string, value: string) {
        if (key === "numenera-character-state") throw new DOMException("simulated failure", name);
        return originalSetItem.call(this, key, value);
      };
      window.__restoreStorageWrites = () => {
        window.IDBObjectStore.prototype.put = originalPut;
        Storage.prototype.setItem = originalSetItem;
      };
    }, errorName);
  }

  async failDeletions(): Promise<void> {
    await this.failRequests("delete", "characters");
  }

  async failVersions(): Promise<void> {
    await this.failRequests("put", "versions");
  }

  alerts(): string[] {
    return this.messages;
  }

  private async failRequests(method: "put" | "delete", storeName: string): Promise<void> {
    this.page.on("dialog", (dialog) => {
      this.messages.push(dialog.message());
      void dialog.dismiss();
    });
    await this.page.evaluate(
      ({ failing, store }) => {
        const prototype = window.IDBObjectStore.prototype;
        const original = prototype[failing] as (...args: unknown[]) => IDBRequest;
        prototype[failing] = function (this: IDBObjectStore, ...args: unknown[]) {
          if (this.name === store) throw new DOMException("simulated failure", "UnknownError");
          return original.apply(this, args);
        };
      },
      { failing: method, store: storeName }
    );
  }

  async restoreWrites(): Promise<void> {
    await this.page.evaluate(() => window.__restoreStorageWrites?.());
  }
}
