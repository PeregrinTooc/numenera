import { After, Given, When, Then } from "@cucumber/cucumber";
import type { CustomWorld } from "../support/world.js";

Then("the character sheet should be installable as an app", async function (this: CustomWorld) {
  await this.pwa.expectInstallable();
});

Given("I have opened the character sheet before", async function (this: CustomWorld) {
  await this.pwa.hasOpenedTheSheetBefore();
});

When("I lose my connection", async function (this: CustomWorld) {
  await this.pwa.losesConnection();
});

Then("the character sheet should be displayed", async function (this: CustomWorld) {
  await this.pwa.expectSheetDisplayed();
});

When("a newer version of the character sheet is published", async function (this: CustomWorld) {
  await this.pwa.publishesNewerVersion();
});

After(async function (this: CustomWorld) {
  await this.pwa.unpublishNewerVersion();
});

Then("I should be told that a newer version is available", async function (this: CustomWorld) {
  await this.pwa.expectToldNewerVersionIsAvailable();
});

When("I accept the newer version", async function (this: CustomWorld) {
  await this.pwa.acceptsNewerVersion();
});

Then(
  "the newer version of the character sheet should be running",
  async function (this: CustomWorld) {
    await this.pwa.expectNewerVersionRunning();
  }
);
