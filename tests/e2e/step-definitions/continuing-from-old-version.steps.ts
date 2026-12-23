import { When, Then } from "@cucumber/cucumber";
import type { CustomWorld } from "../support/world.js";

When("I dismiss the notice", async function (this: CustomWorld) {
  await this.continuingNotice.dismisses();
});

Then(
  "I am told that I am continuing from version {int}",
  async function (this: CustomWorld, version: number) {
    await this.continuingNotice.expectContinuingFrom(version);
  }
);

Then("I am not told that I am continuing from an old version", async function (this: CustomWorld) {
  await this.continuingNotice.expectNone();
});
