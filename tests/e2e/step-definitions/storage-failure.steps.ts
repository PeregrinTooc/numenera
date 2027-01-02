import { Given, When, Then } from "@cucumber/cucumber";
import { CustomWorld } from "../support/world.js";

Given("the browser storage is full", async function (this: CustomWorld) {
  await this.storageFailure.storageIsFull();
});

Given("writing to the browser storage fails", async function (this: CustomWorld) {
  await this.storageFailure.writesFail();
});

When("the app starts again and cannot read my characters", async function (this: CustomWorld) {
  await this.storageFailure.startsWithoutReading();
});

When(
  "the app starts again in a browser that refuses a database",
  async function (this: CustomWorld) {
    await this.storageFailure.startsWithoutDatabase();
  }
);

When("I follow the advice to reload", async function (this: CustomWorld) {
  await this.storageFailure.reloadsAsAdvised();
});

Then("I should be told that my characters could not be loaded", async function (this: CustomWorld) {
  await this.storageFailure.expectToldNotLoaded();
});

Then("no character should be shown", async function (this: CustomWorld) {
  await this.storageFailure.expectNoCharacterShown();
});

When("the browser storage works again", async function (this: CustomWorld) {
  await this.storageFailure.storageWorksAgain();
});

Then("the save indicator should report that storage is full", async function (this: CustomWorld) {
  await this.saveIndicator.expectReportsStorageFull();
});

Then(
  "the save indicator should report that changes could not be saved",
  async function (this: CustomWorld) {
    await this.saveIndicator.expectReportsSaveFailed();
  }
);

Then("the save indicator should not report a storage problem", async function (this: CustomWorld) {
  await this.saveIndicator.expectNoStorageProblem();
});

Then(
  "the save indicator should not contain {string}",
  async function (this: CustomWorld, text: string) {
    await this.saveIndicator.expectDoesNotShow(text);
  }
);

Then("the save indicator should be inside the viewport", async function (this: CustomWorld) {
  await this.saveIndicator.expectInsideViewport();
});
