import { Given, When, Then } from "@cucumber/cucumber";
import type { CustomWorld } from "../support/world.js";

Given(
  "{string} is a tier {int} character",
  async function (this: CustomWorld, name: string, tier: number) {
    await this.characters.is(name, { tier });
  }
);

Given("{string} has a portrait", async function (this: CustomWorld, name: string) {
  await this.characters.hasPortrait(name);
});

Given(
  "I have a file holding the characters {string} and {string}",
  function (this: CustomWorld, first: string, second: string) {
    this.characterFiles.hasFileHolding([first, second]);
  }
);

When("I import a character file for {string}", async function (this: CustomWorld, name: string) {
  await this.characterFiles.imports(name);
});

When(
  "I import a character file for {string} with tier {int}",
  async function (this: CustomWorld, name: string, tier: number) {
    await this.characterFiles.importsNameIHave(name, tier);
  }
);

When("I import that file", async function (this: CustomWorld) {
  await this.characterFiles.importsFileWithNameIHave();
});

When("I export all my characters", async function (this: CustomWorld) {
  await this.characterFiles.exportsAll();
});

When("I import that file on another device", async function (this: CustomWorld) {
  await this.characterFiles.importsFileOnOtherDevice();
});

When("I choose to replace {string}", async function (this: CustomWorld, name: string) {
  await this.characterFiles.replaces(name);
});

When("I choose to add a copy", async function (this: CustomWorld) {
  await this.characterFiles.addsCopy();
});

Then("I am back in my list of characters", async function (this: CustomWorld) {
  await this.characterFiles.expectBackInList();
});

Then(
  "that file holds {string} with tier {int}",
  function (this: CustomWorld, name: string, tier: number) {
    this.characterFiles.expectFileHolds(name, tier);
  }
);

Then(
  "my characters there include {string} and {string}",
  async function (this: CustomWorld, first: string, second: string) {
    await this.characterFiles.expectOnOtherDevice([first, second]);
  }
);

Then("{string} has the portrait there", async function (this: CustomWorld, name: string) {
  await this.characterFiles.expectPortraitOnOtherDevice(name);
});

Then(
  "I am asked whether to replace {string} or add a copy",
  async function (this: CustomWorld, name: string) {
    await this.characterFiles.expectAskedAbout(name);
  }
);

Then(
  "I have {int} characters named {string}, of tier {int} and tier {int}",
  async function (this: CustomWorld, count: number, name: string, first: number, second: number) {
    await this.characterFiles.expectNamedOfTiers(name, count, [first, second]);
  }
);

Then(
  "I have {int} character named {string}",
  async function (this: CustomWorld, count: number, name: string) {
    await this.characterFiles.expectNamed(name, count);
  }
);

Then("the other tab shows my tier as {int}", async function (this: CustomWorld, tier: number) {
  await this.tabConflict.expectTierInOtherTab(tier);
});
