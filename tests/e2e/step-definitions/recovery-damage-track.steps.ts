import { Then, When } from "@cucumber/cucumber";
import type { CustomWorld } from "../support/world.js";

Then(
  "the {string} recovery checkbox should be checked",
  async function (this: CustomWorld, rollType: string) {
    await this.health.expectRecoveryRollTicked(rollType);
  }
);

Then(
  "the {string} recovery checkbox should not be checked",
  async function (this: CustomWorld, rollType: string) {
    await this.health.expectRecoveryRollNotTicked(rollType);
  }
);

Then(
  "the {string} radio button should be selected",
  async function (this: CustomWorld, status: string) {
    await this.health.expectDamageStatusSelected(status);
  }
);

Then(
  "I should see {string} in the recovery section",
  async function (this: CustomWorld, text: string) {
    await this.health.expectRecoverySectionShows(text);
  }
);

When("I change my recovery modifier to {int}", async function (this: CustomWorld, value: number) {
  await this.character.change("recovery modifier", String(value));
});

When(
  "I click the {string} recovery checkbox",
  async function (this: CustomWorld, rollType: string) {
    await this.health.ticksRecoveryRoll(rollType);
  }
);

When("I select the {string} damage status", async function (this: CustomWorld, status: string) {
  await this.health.selectsDamageStatus(status);
});
