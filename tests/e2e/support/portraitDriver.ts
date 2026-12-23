import { expect, type Locator, type Page } from "@playwright/test";

/** The portrait on the character sheet and the controls that change it. */
export interface PortraitDriver {
  upload(dataUrl: string): Promise<void>;
  remove(): Promise<void>;
  expectShows(dataUrl: string): Promise<void>;
  expectNone(): Promise<void>;
}

export class PlaywrightPortraitDriver implements PortraitDriver {
  constructor(private page: Page) {}

  private image(): Locator {
    return this.page.getByTestId("portrait-image-clickable");
  }

  async upload(dataUrl: string): Promise<void> {
    await this.page.getByTestId("portrait-file-input").setInputFiles({
      name: "portrait.png",
      mimeType: "image/png",
      buffer: Buffer.from(dataUrl.split(",")[1], "base64"),
    });
  }

  async remove(): Promise<void> {
    await this.page.getByTestId("portrait-remove-button").click();
  }

  async expectShows(dataUrl: string): Promise<void> {
    await expect(this.image()).toHaveAttribute("src", dataUrl);
  }

  async expectNone(): Promise<void> {
    await expect(this.page.getByTestId("character-portrait")).toBeVisible();
    await expect(this.image()).toHaveCount(0);
  }
}
