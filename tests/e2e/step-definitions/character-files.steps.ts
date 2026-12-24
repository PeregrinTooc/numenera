import { Given, When, Then } from "@cucumber/cucumber";
import type { CustomWorld } from "../support/world.js";

Given(
  "I have a file holding the characters {string} and {string}",
  function (this: CustomWorld, first: string, second: string) {
    this.characterFiles.hasFileHolding([first, second]);
  }
);

Given(
  "I have exported {string} to {string}",
  async function (this: CustomWorld, name: string, filename: string) {
    await this.fileExport.hasExportedTo(filename, name);
  }
);

When("I import a character file for {string}", async function (this: CustomWorld, name: string) {
  await this.characterFiles.importsCharacter(name);
});

When(
  "I import a character file for {string} with tier {int}",
  async function (this: CustomWorld, name: string, tier: number) {
    await this.characterFiles.importsCharacterWithNameIHave(name, tier);
  }
);

When("I import that file", async function (this: CustomWorld) {
  await this.characterFiles.importsFileWithNameIHave();
});

When("I choose to replace {string}", async function (this: CustomWorld, name: string) {
  await this.characterFiles.replaces(name);
});

When("I choose to add a copy", async function (this: CustomWorld) {
  await this.characterFiles.addsCopy();
});

When("I export all my characters", async function (this: CustomWorld) {
  await this.characterFiles.exportsAll();
});

When("I import that file on another device", async function (this: CustomWorld) {
  await this.characterFiles.importsFileOnOtherDevice();
});

Then(
  "that file holds {string} with tier {int}",
  function (this: CustomWorld, name: string, tier: number) {
    this.characterFiles.expectFileHolds(name, tier);
  }
);

Then(
  "I am asked whether to replace {string} or add a copy",
  async function (this: CustomWorld, name: string) {
    await this.characterFiles.expectAskedAbout(name);
  }
);

Then(
  "I have {int} characters named {string}, of tier {int} and tier {int}",
  async function (this: CustomWorld, count: number, name: string, first: number, second: number) {
    await this.characters.expectNamedOfTiers(name, count, [first, second]);
  }
);

Then(
  "I have {int} character named {string}",
  async function (this: CustomWorld, count: number, name: string) {
    await this.characters.expectNamed(name, count);
  }
);

Then("{string} holds {string}", async function (this: CustomWorld, filename: string, name: string) {
  await this.fileExport.expectFileOnDiskHolds(filename, name);
});

Then(
  "my characters there include {string} and {string}",
  async function (this: CustomWorld, first: string, second: string) {
    await this.characterFiles.expectOnOtherDevice([first, second]);
  }
);

Then("{string} has the portrait there", async function (this: CustomWorld, name: string) {
  await this.characterFiles.expectPortraitOnOtherDevice(name);
});
