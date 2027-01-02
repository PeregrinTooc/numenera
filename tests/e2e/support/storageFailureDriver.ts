import { expect, type Page } from "@playwright/test";
import { waitForCharacterSheetReady } from "./app-ready.js";
import { waitForSaveComplete } from "./save.js";

/** Makes the browser's character storage reject writes or a read, and lets it work again. */
export interface StorageFailureDriver {
  failWrites(errorName: string): Promise<void>;
  restoreWrites(): Promise<void>;
  /** Starts the app again; its first read of the characters fails, later ones work. */
  restartWithFailingRead(): Promise<void>;
  /** Starts the app again as in a browser that has never let it open a database. */
  restartRefusingDatabases(): Promise<void>;
  reloadFromMessage(): Promise<void>;
  expectNotLoadedMessage(): Promise<void>;
  expectNoSheet(): Promise<void>;
}

/**
 * Makes every write of the character fail, in IndexedDB and in the localStorage
 * fallback, with a DOMException of the given name ("QuotaExceededError" for a
 * full storage). Only the character store is affected: version history, layout
 * and the storage availability probe keep working.
 */
export class PlaywrightStorageFailureDriver implements StorageFailureDriver {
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

  async restoreWrites(): Promise<void> {
    await this.page.evaluate(() => window.__restoreStorageWrites?.());
  }

  async restartWithFailingRead(): Promise<void> {
    await this.failFirstReadOfNextStart();
    await waitForSaveComplete(this.page);
    await this.page.reload();
  }

  async restartRefusingDatabases(): Promise<void> {
    await waitForSaveComplete(this.page);
    await this.page.evaluate(() => localStorage.removeItem("numenera-characters-in-indexeddb"));
    await this.page.addInitScript(() => {
      window.IDBFactory.prototype.open = () => {
        throw new DOMException("simulated refusal", "SecurityError");
      };
    });
    await this.page.reload();
  }

  async reloadFromMessage(): Promise<void> {
    const reloaded = this.page.waitForEvent("load");
    await this.page.getByTestId("characters-not-loaded-reload").click();
    await reloaded;
    await waitForCharacterSheetReady(this.page);
  }

  async expectNotLoadedMessage(): Promise<void> {
    await expect(this.page.getByTestId("characters-not-loaded")).toContainText(
      "Your characters could not be loaded"
    );
  }

  async expectNoSheet(): Promise<void> {
    await expect(this.page.getByTestId("character-name")).toHaveCount(0);
  }

  /**
   * The script runs again on every later load of the page, so the failure is noted in
   * sessionStorage, which outlives a reload.
   */
  private async failFirstReadOfNextStart(): Promise<void> {
    await this.page.addInitScript(() => {
      const failedKey = "simulated-read-failure";
      const originalGet = window.IDBObjectStore.prototype.get;
      window.IDBObjectStore.prototype.get = function (key: string) {
        if (this.name === "characters" && !window.sessionStorage.getItem(failedKey)) {
          window.sessionStorage.setItem(failedKey, "true");
          throw new DOMException("simulated failure", "UnknownError");
        }
        return originalGet.call(this, key);
      };
    });
  }
}
