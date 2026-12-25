import { Given, When, Then } from "@cucumber/cucumber";
import type { CustomWorld } from "../support/world.js";

Given(
  "I have the characters {string} and {string}",
  async function (this: CustomWorld, first: string, second: string) {
    await this.characters.has([first, second]);
  }
);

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
    await this.characters.is(name, { tier, descriptor, type, focus });
  }
);

Given(
  "{string} has a history of {int} versions",
  async function (this: CustomWorld, name: string, count: number) {
    await this.characters.hasHistory(name, count);
  }
);

Given(
  "I last used the app when it kept a single character, {string}, with {int} versions",
  async function (this: CustomWorld, name: string, count: number) {
    await this.characters.hadSingleCharacterBefore(name, count);
  }
);

Given("{string} is open in another tab", async function (this: CustomWorld, name: string) {
  await this.tabConflict.opensInOtherTab(name);
});

When("I open the app", async function (this: CustomWorld) {
  await this.characters.opensApp();
});

When("I reopen the app", async function (this: CustomWorld) {
  await this.characters.reopensApp();
});

When("I open my characters", async function (this: CustomWorld) {
  await this.characters.opensList();
});

When("I switch to {string}", async function (this: CustomWorld, name: string) {
  await this.characters.switchesTo(name);
});

When("I try to switch to {string}", async function (this: CustomWorld, name: string) {
  await this.characters.triesToSwitchTo(name);
});

When("I start a new character", async function (this: CustomWorld) {
  await this.characters.startsNew();
});

When("I add the example character", async function (this: CustomWorld) {
  await this.characters.addsExample();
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

Then("I am not offered a newer version", async function (this: CustomWorld) {
  await this.tabConflict.expectNoNewerVersionOffered();
});
