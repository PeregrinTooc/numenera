import { expect, type Page } from "@playwright/test";
import type { ConflictMessage } from "@/services/crossTabChannel";
import { waitForInitialVersionSaved } from "./app-ready.js";
import { BASE_URL } from "./serverUrl.js";

const CHANNEL = "numenera-character-sync";
const VERSION_RECORDED: ConflictMessage["type"] = "version-saved";

declare global {
  interface Window {
    __versionHeard?: Promise<void>;
  }
}

/** A second tab in the same browser, and what this tab says about what is done there. */
export interface TabConflictDriver {
  openOtherTab(): Promise<Page>;
  expectConflictWarning(shown: boolean): Promise<void>;
  expectNewerVersionOffered(): Promise<void>;
  expectNoNewerVersionOffered(): Promise<void>;
  expectDeletionNotice(name: string): Promise<void>;
  /** Runs `record` in the other tab and waits until its message about a version has reached this one. */
  untilRecordedVersionHeard(record: () => Promise<void>): Promise<void>;
  /** Runs `action` the way a person works in another tab: this one is hidden meanwhile. */
  whileHidden(action: () => Promise<void>): Promise<void>;
  /** Runs `action` the way a person works in a window next to this one: both are visible. */
  whileInOtherWindow(action: () => Promise<void>): Promise<void>;
  /** Goes to another page; the browser keeps the app as it is, in its back/forward cache. */
  leaveApp(): Promise<void>;
  goBackToApp(): Promise<void>;
}

export class PlaywrightTabConflictDriver implements TabConflictDriver {
  constructor(private page: Page) {}

  async openOtherTab(): Promise<Page> {
    const other = await this.page.context().newPage();
    await other.goto(BASE_URL);
    await waitForInitialVersionSaved(other);
    return other;
  }

  async expectConflictWarning(shown: boolean): Promise<void> {
    await expect(this.page.getByTestId("conflict-modal")).toHaveCount(shown ? 1 : 0);
  }

  async expectNewerVersionOffered(): Promise<void> {
    await expect(this.page.getByTestId("newer-version-banner")).toBeVisible();
  }

  async expectNoNewerVersionOffered(): Promise<void> {
    await expect(this.page.getByTestId("newer-version-banner")).toHaveCount(0);
  }

  async expectDeletionNotice(name: string): Promise<void> {
    await expect(this.page.getByTestId("character-deleted-notice")).toContainText(name);
  }

  // Within a page, a message reaches the channel opened first, which is the app's, before this one.
  async untilRecordedVersionHeard(record: () => Promise<void>): Promise<void> {
    await this.page.evaluate(
      ({ name, type }) => {
        window.__versionHeard = new Promise((resolve) => {
          const channel = new window.BroadcastChannel(name);
          channel.onmessage = ({ data }: { data: ConflictMessage }) => {
            if (data.type !== type) return;
            channel.close();
            resolve();
          };
        });
      },
      { name: CHANNEL, type: VERSION_RECORDED }
    );
    await record();
    await this.page.evaluate(() => window.__versionHeard);
  }

  async whileHidden(action: () => Promise<void>): Promise<void> {
    await this.turnVisibility("hidden");
    await action();
    await this.turnVisibility("visible");
  }

  // Playwright keeps every page focused. A browser takes the focus from the field first, which stays
  // the active element, and then from the window.
  async whileInOtherWindow(action: () => Promise<void>): Promise<void> {
    await this.page.evaluate(() => {
      document.activeElement?.dispatchEvent(new window.FocusEvent("blur"));
      window.dispatchEvent(new window.FocusEvent("blur"));
    });
    await action();
    await this.page.evaluate(() => {
      window.dispatchEvent(new window.FocusEvent("focus"));
      document.activeElement?.dispatchEvent(new window.FocusEvent("focus"));
    });
  }

  // Playwright turns the back/forward cache off, so the page only gets the events of it.
  async leaveApp(): Promise<void> {
    await this.dispatchPageTransition("pagehide");
  }

  async goBackToApp(): Promise<void> {
    await this.dispatchPageTransition("pageshow");
  }

  private async dispatchPageTransition(type: "pagehide" | "pageshow"): Promise<void> {
    await this.page.evaluate((name) => {
      window.dispatchEvent(new window.PageTransitionEvent(name, { persisted: true }));
    }, type);
  }

  // Playwright keeps every page visible, whichever tab is in front.
  private async turnVisibility(state: "hidden" | "visible"): Promise<void> {
    await this.page.evaluate((visibilityState) => {
      Object.defineProperties(document, {
        visibilityState: { configurable: true, value: visibilityState },
        hidden: { configurable: true, value: visibilityState === "hidden" },
      });
      document.dispatchEvent(new Event("visibilitychange", { bubbles: true }));
    }, state);
  }
}
