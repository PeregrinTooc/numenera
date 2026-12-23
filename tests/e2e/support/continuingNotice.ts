import type { ContinuingNoticeDriver } from "./continuingNoticeDriver.js";

export class ContinuingNoticeDsl {
  constructor(private driver: ContinuingNoticeDriver) {}

  async dismisses(): Promise<void> {
    await this.driver.dismiss();
  }

  async expectContinuingFrom(version: number): Promise<void> {
    await this.driver.expectNames(version);
  }

  async expectNone(): Promise<void> {
    await this.driver.expectNone();
  }
}
