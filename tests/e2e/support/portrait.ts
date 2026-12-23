import { PORTRAIT } from "./historySeed.js";
import type { PortraitDriver } from "./portraitDriver.js";

export class PortraitDsl {
  constructor(private driver: PortraitDriver) {}

  async uploads(): Promise<void> {
    await this.driver.upload(PORTRAIT);
  }

  async removes(): Promise<void> {
    await this.driver.remove();
  }

  async expectShown(): Promise<void> {
    await this.driver.expectShows(PORTRAIT);
  }

  async expectNone(): Promise<void> {
    await this.driver.expectNone();
  }
}
