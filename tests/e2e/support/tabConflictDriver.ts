import { expect, type Page } from "@playwright/test";
import { waitForInitialVersionSaved } from "./app-ready.js";
import { BASE_URL } from "./serverUrl.js";

/** A second tab in the same browser, and what this tab says about its changes. */
export interface TabConflictDriver {
  openOtherTab(): Promise<Page>;
  /** Like a phone browser, this gives the page no `beforeunload`, only `pagehide`. */
  closeOtherTab(): Promise<void>;
  /** From here on this page hears nothing from other tabs. */
  leaveIntoPageCache(): Promise<void>;
  /** Waits for the page to reload, which it does by itself. */
  returnFromPageCache(): Promise<void>;
  expectConflictWarning(shown: boolean): Promise<void>;
  expectNewerVersionOffered(offered: boolean): Promise<void>;
}

export class PlaywrightTabConflictDriver implements TabConflictDriver {
  constructor(private page: Page) {}

  async openOtherTab(): Promise<Page> {
    const other = await this.page.context().newPage();
    await other.goto(BASE_URL);
    await waitForInitialVersionSaved(other);
    return other;
  }

  async closeOtherTab(): Promise<void> {
    for (const other of this.otherPages()) await other.close();
  }

  private otherPages(): Page[] {
    return this.page
      .context()
      .pages()
      .filter((page) => page !== this.page);
  }

  // Browsers under automation do not use the back/forward cache, so the page only gets the events
  // of entering and leaving it, and other tabs fall silent instead of this one going deaf.
  async leaveIntoPageCache(): Promise<void> {
    for (const other of this.otherPages()) {
      await other.evaluate(() => {
        window.BroadcastChannel.prototype.postMessage = () => {};
      });
    }
    await this.dispatchPageTransition("pagehide");
  }

  async returnFromPageCache(): Promise<void> {
    const reloaded = this.page.waitForEvent("load");
    await this.dispatchPageTransition("pageshow");
    await reloaded;
    await waitForInitialVersionSaved(this.page);
  }

  private async dispatchPageTransition(type: "pagehide" | "pageshow"): Promise<void> {
    await this.page.evaluate((eventType) => {
      window.dispatchEvent(new window.PageTransitionEvent(eventType, { persisted: true }));
    }, type);
  }

  async expectConflictWarning(shown: boolean): Promise<void> {
    await expect(this.page.getByTestId("conflict-modal")).toHaveCount(shown ? 1 : 0);
  }

  async expectNewerVersionOffered(offered: boolean): Promise<void> {
    await expect(this.page.getByTestId("newer-version-banner")).toBeVisible({ visible: offered });
  }
}
