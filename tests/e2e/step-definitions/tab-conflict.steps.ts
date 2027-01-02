import { Given, When, Then } from "@cucumber/cucumber";
import type { CustomWorld } from "../support/world.js";

Given("my character is open in another tab", async function (this: CustomWorld) {
  await this.tabConflict.opensOtherTab();
});

When(
  "a name change to {string} is recorded in the other tab",
  async function (this: CustomWorld, name: string) {
    await this.tabConflict.recordsNameChangeInOtherTab(name);
  }
);

When(
  "the other tab is closed after a name change to {string} that is not recorded yet",
  async function (this: CustomWorld, name: string) {
    await this.tabConflict.changesNameInOtherTabAndClosesIt(name);
  }
);

When("I leave the app and the browser keeps its page", async function (this: CustomWorld) {
  await this.tabConflict.leavesPageKeptByBrowser();
});

When("I come back to the page it kept", async function (this: CustomWorld) {
  await this.tabConflict.returnsToKeptPage();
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
