import type { HealthDriver } from "./healthDriver.js";

export class HealthDsl {
  constructor(private health: HealthDriver) {}

  async expectRecoverySectionShows(text: string): Promise<void> {
    await this.health.expectRecoverySectionShows(text);
  }

  async expectRecoveryRollTicked(roll: string): Promise<void> {
    await this.health.expectRecoveryRollTicked(roll);
  }

  async expectRecoveryRollNotTicked(roll: string): Promise<void> {
    await this.health.expectRecoveryRollNotTicked(roll);
  }

  async ticksRecoveryRoll(roll: string): Promise<void> {
    await this.health.tickRecoveryRoll(roll);
  }

  async expectDamageStatusSelected(status: string): Promise<void> {
    await this.health.expectDamageStatusSelected(status);
  }

  async selectsDamageStatus(status: string): Promise<void> {
    await this.health.selectDamageStatus(status);
  }
}
