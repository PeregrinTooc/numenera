import { readFile, writeFile } from "node:fs/promises";
import { expect, type Page } from "@playwright/test";
import { waitForCharacterSheetReady } from "./app-ready.js";

export interface WebAppManifest {
  name?: string;
  short_name?: string;
  start_url?: string;
  display?: string;
  icons?: { sizes?: string; type?: string }[];
}

// The preview server reads the build from disk on every request.
const SERVICE_WORKER_SCRIPT = "dist/sw.js";

/** The installed-app side of the sheet: manifest, service worker, connection. */
export interface PwaDriver {
  manifest(): Promise<WebAppManifest>;
  serviceWorkerIsActive(): Promise<boolean>;
  newerVersionIsWaiting(): Promise<boolean>;
  goOffline(): Promise<void>;
  waitForSheetWithFonts(): Promise<void>;
  publishNewerVersion(): Promise<void>;
  unpublishNewerVersion(): Promise<void>;
  expectUpdateBannerShown(shown: boolean): Promise<void>;
  acceptUpdate(): Promise<void>;
}

export class PlaywrightPwaDriver implements PwaDriver {
  private originalServiceWorkerScript?: string;

  constructor(private page: Page) {}

  async manifest(): Promise<WebAppManifest> {
    const link = this.page.locator('link[rel="manifest"]');
    await expect(link).toHaveAttribute("href", /.+/);
    const href = (await link.getAttribute("href")) ?? "";
    const response = await this.page.request.get(new URL(href, this.page.url()).href);
    expect(response.ok()).toBe(true);
    return (await response.json()) as WebAppManifest;
  }

  /** Resolves once the worker has installed, i.e. finished precaching. */
  async serviceWorkerIsActive(): Promise<boolean> {
    return this.page.evaluate(async () => {
      const registration = await window.navigator.serviceWorker.ready;
      return registration.active !== null;
    });
  }

  async newerVersionIsWaiting(): Promise<boolean> {
    return this.page.evaluate(async () => {
      const registration = await window.navigator.serviceWorker.ready;
      return registration.waiting !== null;
    });
  }

  async goOffline(): Promise<void> {
    await this.page.context().setOffline(true);
  }

  async waitForSheetWithFonts(): Promise<void> {
    await this.page.getByTestId("character-name").waitFor();
    await this.page.evaluate(() => document.fonts.ready);
  }

  async publishNewerVersion(): Promise<void> {
    this.originalServiceWorkerScript = await readFile(SERVICE_WORKER_SCRIPT, "utf8");
    // Browsers compare the worker script byte for byte to detect an update.
    await writeFile(
      SERVICE_WORKER_SCRIPT,
      `${this.originalServiceWorkerScript}\n// newer version ${Date.now()}\n`
    );
  }

  async unpublishNewerVersion(): Promise<void> {
    if (this.originalServiceWorkerScript === undefined) return;
    await writeFile(SERVICE_WORKER_SCRIPT, this.originalServiceWorkerScript);
  }

  async expectUpdateBannerShown(shown: boolean): Promise<void> {
    const banner = this.page.getByTestId("update-banner");
    await (shown ? expect(banner).toBeVisible() : expect(banner).toBeHidden());
  }

  async acceptUpdate(): Promise<void> {
    await Promise.all([
      this.page.waitForEvent("load"),
      this.page.getByTestId("update-reload-button").click(),
    ]);
    await waitForCharacterSheetReady(this.page);
  }
}
