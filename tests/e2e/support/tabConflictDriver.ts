import { expect, type Page } from "@playwright/test";
import { waitForInitialVersionSaved } from "./app-ready.js";
import { BASE_URL } from "./serverUrl.js";

/** A second tab in the same browser, and what this tab says about its changes. */
export interface TabConflictDriver {
  openOtherTab(): Promise<Page>;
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

  async expectConflictWarning(shown: boolean): Promise<void> {
    await expect(this.page.getByTestId("conflict-modal")).toHaveCount(shown ? 1 : 0);
  }

  async expectNewerVersionOffered(offered: boolean): Promise<void> {
    await expect(this.page.getByTestId("newer-version-banner")).toBeVisible({ visible: offered });
  }
}
