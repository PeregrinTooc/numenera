import { Given, When, Then } from "@cucumber/cucumber";
import { CustomWorld } from "../support/world.js";

When(
  "I import a valid character file {string}",
  async function (this: CustomWorld, filename: string) {
    await this.characterImport.importsCharacterFile(filename);
  }
);

Then(
  "the character {string} should still be displayed",
  async function (this: CustomWorld, name: string) {
    await this.characterImport.expectCharacterNamed(name);
  }
);

Then("none of the sample character's entries are left", async function (this: CustomWorld) {
  await this.character.expectNoEntryOfSampleCharacter();
});

When("I import a character file with tier {int}", async function (this: CustomWorld, tier: number) {
  await this.characterImport.importsCharacterWithTier(tier);
});

Then(
  "the tier should have been adjusted to {string}",
  async function (this: CustomWorld, tier: string) {
    await this.character.expectBasicInfoShows("tier", tier);
  }
);

When(
  "I import a file of {string} in which an attack has no modifier",
  async function (this: CustomWorld, name: string) {
    await this.characterImport.importsCharacterWithDamagedAttack(name);
  }
);

When(
  "I import a file of {string} and {string} in which an attack of {string} has no modifier",
  async function (this: CustomWorld, first: string, second: string, damaged: string) {
    await this.characterImport.importsSeveralWithDamagedAttackOf([first, second], damaged);
  }
);

Given(
  "my saved character {string} has an attack without a modifier",
  async function (this: CustomWorld, name: string) {
    await this.characterImport.hasSavedCharacterWithDamagedAttack(name);
  }
);
