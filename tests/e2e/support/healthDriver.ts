import { expect, type Locator, type Page } from "@playwright/test";
import { waitForSaveComplete } from "./save.js";

/** The recovery rolls and damage track sections of the sheet. */
export interface HealthDriver {
  expectRecoverySectionShows(text: string): Promise<void>;
  expectRecoveryRollTicked(roll: string): Promise<void>;
  expectRecoveryRollNotTicked(roll: string): Promise<void>;
  tickRecoveryRoll(roll: string): Promise<void>;
  expectDamageStatusSelected(status: string): Promise<void>;
  selectDamageStatus(status: string): Promise<void>;
}

function kebab(name: string): string {
  return name.toLowerCase().replace(/\s+/g, "-");
}

export class PlaywrightHealthDriver implements HealthDriver {
  constructor(private page: Page) {}

  private get recovery(): Locator {
    return this.page.getByTestId("recovery-rolls-section");
  }

  private recoveryRoll(roll: string): Locator {
    return this.page.getByTestId(`recovery-${kebab(roll)}`);
  }

  private damageStatus(status: string): Locator {
    return this.page.getByTestId(`damage-${kebab(status)}`);
  }

  async expectRecoverySectionShows(text: string): Promise<void> {
    await expect(this.recovery).toContainText(text);
  }

  async expectRecoveryRollTicked(roll: string): Promise<void> {
    await expect(this.recoveryRoll(roll)).toBeChecked();
  }

  async expectRecoveryRollNotTicked(roll: string): Promise<void> {
    await expect(this.recoveryRoll(roll)).not.toBeChecked();
  }

  async tickRecoveryRoll(roll: string): Promise<void> {
    await this.recoveryRoll(roll).click();
    await waitForSaveComplete(this.page);
  }

  async expectDamageStatusSelected(status: string): Promise<void> {
    await expect(this.damageStatus(status)).toBeChecked();
  }

  async selectDamageStatus(status: string): Promise<void> {
    await this.damageStatus(status).click();
    await waitForSaveComplete(this.page);
  }
}
