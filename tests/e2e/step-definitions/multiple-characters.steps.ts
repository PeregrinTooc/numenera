import { Given, When, Then } from "@cucumber/cucumber";
import type { CustomWorld } from "../support/world.js";

Given(
  "I have the characters {string} and {string}",
  async function (this: CustomWorld, first: string, second: string) {
    await this.characters.has([first, second]);
  }
);

Given("I also have the character {string}", async function (this: CustomWorld, name: string) {
  await this.characters.alsoHas(name);
});

Given("I have deleted {string}", async function (this: CustomWorld, name: string) {
  await this.characters.deletes(name);
});

Given("the browser cannot delete characters", async function (this: CustomWorld) {
  await this.characters.cannotBeDeleted();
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

When("I export {string} from the list", async function (this: CustomWorld, name: string) {
  await this.characters.exportsFromList(name);
});

When("I delete {string}", async function (this: CustomWorld, name: string) {
  await this.characters.asksToDelete(name);
});

When("I click the text of the deletion question", async function (this: CustomWorld) {
  await this.characters.clicksDeletionText();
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

When("I go on", async function (this: CustomWorld) {
  await this.characters.goesOn();
});

When("{string} is deleted in the other tab", async function (this: CustomWorld, name: string) {
  await this.tabConflict.deletesInOtherTab(name);
});

When(
  "{string} is deleted in a window next to this one",
  async function (this: CustomWorld, name: string) {
    await this.tabConflict.deletesInOtherWindow(name);
  }
);

When(
  "{string} is exported and then deleted in the other tab",
  async function (this: CustomWorld, name: string) {
    await this.tabConflict.exportsThenDeletesInOtherTab(name);
  }
);

When("I leave the app for another page", async function (this: CustomWorld) {
  await this.characters.leavesApp();
});

When("I go back to the app", async function (this: CustomWorld) {
  await this.characters.goesBackToApp();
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

Then(
  "I can choose between {string}, {string} and {string}",
  async function (this: CustomWorld, remove: string, exportFirst: string, cancel: string) {
    await this.characters.expectDeletionChoices([remove, exportFirst, cancel]);
  }
);

Then("I am told that the character was not deleted", async function (this: CustomWorld) {
  await this.characters.expectToldNotDeleted();
});

Then(
  "I am told that {string} was exported and deleted",
  async function (this: CustomWorld, name: string) {
    await this.characters.expectToldOfExportAndDeletion(name);
  }
);

Then("I am told that {string} was deleted", async function (this: CustomWorld, name: string) {
  await this.characters.expectToldOfDeletion(name);
});

Then(
  "the file downloaded there holds {string} with tier {int}",
  async function (this: CustomWorld, name: string, tier: number) {
    await this.tabConflict.expectDownloadedInOtherTab(name, tier);
  }
);
