import { Given, When, Then } from "@cucumber/cucumber";
import type { CustomWorld } from "../support/world.js";

Given(
  "I have the characters {string} and {string}",
  async function (this: CustomWorld, first: string, second: string) {
    await this.characterSeed.has([first, second]);
  }
);

Given("I also have the character {string}", async function (this: CustomWorld, name: string) {
  await this.characterSeed.alsoHas(name);
});

Given("{string} is open", async function (this: CustomWorld, name: string) {
  await this.characters.expectOpen(name);
});

Given(
  "{string} is a tier {int} {string} {string} who {string}",
  async function (
    this: CustomWorld,
    name: string,
    tier: number,
    descriptor: string,
    type: string,
    focus: string
  ) {
    await this.characterSeed.is(name, { tier, descriptor, type, focus });
  }
);

Given(
  "{string} is a tier {int} character",
  async function (this: CustomWorld, name: string, tier: number) {
    await this.characterSeed.is(name, { tier });
  }
);

Given("{string} has a portrait", async function (this: CustomWorld, name: string) {
  await this.characterSeed.hasPortrait(name);
});

Given(
  "{string} has a history of {int} versions",
  async function (this: CustomWorld, name: string, count: number) {
    await this.characterSeed.hasHistory(name, count);
  }
);

Given(
  "I last used the app when it kept a single character, {string}, with {int} versions",
  async function (this: CustomWorld, name: string, count: number) {
    await this.characterSeed.hadSingleCharacterBefore(name, count);
  }
);

Given("I have deleted {string}", async function (this: CustomWorld, name: string) {
  await this.characters.hasDeleted(name);
});

When("I open the app", async function (this: CustomWorld) {
  await this.characterSeed.opensApp();
});

When("I reopen the app", async function (this: CustomWorld) {
  this.useTab(await this.characters.reopensApp());
});

When("I open my characters", async function (this: CustomWorld) {
  await this.characters.opensList();
});

When("I switch to {string}", async function (this: CustomWorld, name: string) {
  await this.characters.switchesTo(name);
});

When("I start a new character", async function (this: CustomWorld) {
  await this.characters.startsNew();
});

When("I add the example character", async function (this: CustomWorld) {
  await this.characters.addsExample();
});

When("I delete {string}", async function (this: CustomWorld, name: string) {
  await this.characters.asksToDelete(name);
});

When("I confirm deleting the character", async function (this: CustomWorld) {
  await this.characters.confirmsDeleting();
});

When("I decide against deleting the character", async function (this: CustomWorld) {
  await this.characters.decidesAgainstDeleting();
});

When("I choose to export and then delete the character", async function (this: CustomWorld) {
  await this.characters.exportsThenDeletes();
});

Then("I am no longer asked whether to delete a character", async function (this: CustomWorld) {
  await this.characters.expectNotAskedToDelete();
});

Then("my only character is {string}", async function (this: CustomWorld, name: string) {
  await this.characters.expectListed([name]);
});

Then(
  "my characters are listed as {string} and {string}",
  async function (this: CustomWorld, first: string, second: string) {
    await this.characters.expectListed([first, second]);
  }
);

Then(
  "my characters are listed as {string}, {string} and {string}",
  async function (this: CustomWorld, first: string, second: string, third: string) {
    await this.characters.expectListed([first, second, third]);
  }
);

Then("{string} is marked as open", async function (this: CustomWorld, name: string) {
  await this.characters.expectMarkedOpen(name);
});

Then(
  "{string} is described as {string}",
  async function (this: CustomWorld, name: string, description: string) {
    await this.characters.expectDescribed(name, description);
  }
);

Then(
  "I can choose between {string}, {string} and {string}",
  async function (this: CustomWorld, remove: string, exportFirst: string, cancel: string) {
    await this.characters.expectDeletionChoices(remove, exportFirst, cancel);
  }
);
