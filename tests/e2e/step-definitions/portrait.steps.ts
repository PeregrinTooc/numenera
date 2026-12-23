import { When, Then } from "@cucumber/cucumber";
import type { CustomWorld } from "../support/world.js";

When("I upload a portrait", async function (this: CustomWorld) {
  await this.portrait.uploads();
});

When("I remove the portrait", async function (this: CustomWorld) {
  await this.portrait.removes();
});

Then("my character sheet shows the portrait", async function (this: CustomWorld) {
  await this.portrait.expectShown();
});

Then("my portrait is unchanged", async function (this: CustomWorld) {
  await this.portrait.expectShown();
});

Then("my character sheet shows no portrait", async function (this: CustomWorld) {
  await this.portrait.expectNone();
});
