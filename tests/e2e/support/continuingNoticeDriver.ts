import { expect, type Locator, type Page } from "@playwright/test";
import { englishText } from "./i18nKeys.js";

/** The notice that an edit continues from an old version. */
export interface ContinuingNoticeDriver {
  dismiss(): Promise<void>;
  expectNames(version: number): Promise<void>;
  expectNone(): Promise<void>;
}

export class PlaywrightContinuingNoticeDriver implements ContinuingNoticeDriver {
  constructor(private page: Page) {}

  private notice(): Locator {
    return this.page.getByTestId("continuing-notice");
  }

  async dismiss(): Promise<void> {
    await this.page.getByTestId("continuing-notice-dismiss").click();
  }

  async expectNames(version: number): Promise<void> {
    const message = englishText("versionHistory.continuing.message");
    await expect(this.notice()).toContainText(message.replace("{{version}}", String(version)));
  }

  async expectNone(): Promise<void> {
    await expect(this.notice()).toHaveCount(0);
  }
}
