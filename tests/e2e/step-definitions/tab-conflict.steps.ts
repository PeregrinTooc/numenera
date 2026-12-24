import { Given, When, Then } from "@cucumber/cucumber";
import type { CustomWorld } from "../support/world.js";

Given("my character is open in another tab", async function (this: CustomWorld) {
  await this.tabConflict.opensOtherTab();
});

Given("{string} is open in another tab", async function (this: CustomWorld, name: string) {
  await this.tabConflict.opensOtherTabOn(name);
});

When("{string} is deleted in the other tab", async function (this: CustomWorld, name: string) {
  await this.tabConflict.deletesInOtherTab(name);
});

When(
  "{string} is exported and then deleted in the other tab",
  async function (this: CustomWorld, name: string) {
    await this.tabConflict.exportsThenDeletesInOtherTab(name);
  }
);

When(
  "{string} is exported and then deleted in a window next to this one",
  async function (this: CustomWorld, name: string) {
    await this.tabConflict.exportsThenDeletesInOtherWindow(name);
  }
);

When(
  "a name change to {string} is recorded in the other tab",
  async function (this: CustomWorld, name: string) {
    await this.tabConflict.recordsNameChangeInOtherTab(name);
  }
);

When(
  "a version with the name {string} is recorded in the other tab meanwhile",
  async function (this: CustomWorld, name: string) {
    await this.tabConflict.recordsNameChangeWhileAway(name);
  }
);

When("I leave the app for another page", async function (this: CustomWorld) {
  await this.tabConflict.leavesApp();
});

When("I go back to the app", async function (this: CustomWorld) {
  await this.tabConflict.goesBackToApp();
});

Then("I am offered the newer version", async function (this: CustomWorld) {
  await this.tabConflict.expectNewerVersionOffered();
});

Then("I am warned about conflicting changes", async function (this: CustomWorld) {
  await this.tabConflict.expectWarned();
});

Then("I am not warned about conflicting changes", async function (this: CustomWorld) {
  await this.tabConflict.expectNotWarned();
});

Then("I am not offered a newer version", async function (this: CustomWorld) {
  await this.tabConflict.expectNoNewerVersionOffered();
});

Then("I am told that {string} was deleted", async function (this: CustomWorld, name: string) {
  await this.tabConflict.expectToldOfDeletion(name);
});

Then(
  "the file downloaded there holds {string} with tier {int}",
  async function (this: CustomWorld, name: string, tier: number) {
    await this.tabConflict.expectDownloadedInOtherTab(name, tier);
  }
);

Then(
  "the file downloaded there holds the notes {string}",
  async function (this: CustomWorld, notes: string) {
    await this.tabConflict.expectNotesDownloadedInOtherTab(notes);
  }
);
