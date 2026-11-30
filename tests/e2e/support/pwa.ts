import { expect } from "@playwright/test";
import type { CharacterDsl } from "./character.js";
import type { PwaDriver } from "./pwaDriver.js";

export class PwaDsl {
  constructor(
    private pwa: PwaDriver,
    private character: CharacterDsl
  ) {}

  async expectInstallable(): Promise<void> {
    const manifest = await this.pwa.manifest();
    expect(manifest.name).toBeTruthy();
    expect(manifest.short_name).toBeTruthy();
    expect(manifest.start_url).toBeTruthy();
    expect(manifest.display).toBe("standalone");
    const pngSizes = (manifest.icons ?? [])
      .filter((icon) => icon.type === "image/png")
      .map((icon) => icon.sizes);
    expect(pngSizes).toEqual(expect.arrayContaining(["192x192", "512x512"]));
    expect(await this.pwa.serviceWorkerIsActive()).toBe(true);
  }

  async hasOpenedTheSheetBefore(): Promise<void> {
    await this.character.openSheet();
    expect(await this.pwa.serviceWorkerIsActive()).toBe(true);
  }

  async losesConnection(): Promise<void> {
    await this.pwa.goOffline();
  }

  async expectSheetDisplayed(): Promise<void> {
    await this.pwa.waitForSheetWithFonts();
  }

  async publishesNewerVersion(): Promise<void> {
    await this.pwa.publishNewerVersion();
  }

  async unpublishNewerVersion(): Promise<void> {
    await this.pwa.unpublishNewerVersion();
  }

  async expectToldNewerVersionIsAvailable(): Promise<void> {
    await this.pwa.expectUpdateBannerShown(true);
  }

  async acceptsNewerVersion(): Promise<void> {
    await this.pwa.acceptUpdate();
  }

  async expectNewerVersionRunning(): Promise<void> {
    await this.pwa.expectUpdateBannerShown(false);
    expect(await this.pwa.newerVersionIsWaiting()).toBe(false);
  }
}
