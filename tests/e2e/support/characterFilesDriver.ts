import { expect, type Locator, type Page } from "@playwright/test";
import { openingAnotherCharacter, waitForCharacterSheetReady } from "./app-ready.js";
import { chooseImportFile } from "./fileImport.js";

/** Importing a file from the list of characters, which has to be open. */
export interface CharacterFilesDriver {
  /** For a character the app adds without a question. */
  importNewCharacter(content: unknown): Promise<void>;
  /** For a character whose name one of mine has. */
  importUntilAsked(content: unknown): Promise<void>;
  /** Resolves once the character is open or could not be stored. */
  replace(): Promise<void>;
  addCopy(): Promise<void>;
  expectAskedAbout(name: string): Promise<void>;
  expectNamed(name: string, count: number): Promise<void>;
  expectTiersOf(name: string, tiers: number[]): Promise<void>;
}

export class PlaywrightCharacterFilesDriver implements CharacterFilesDriver {
  constructor(private page: Page) {}

  private get list(): Locator {
    return this.page.getByTestId("characters-modal");
  }

  private get question(): Locator {
    return this.page.getByTestId("import-choice-modal");
  }

  private rowsOf(name: string): Locator {
    return this.list.getByTestId("character-row").filter({
      has: this.page.getByTestId("character-row-name").getByText(name, { exact: true }),
    });
  }

  private async importFile(content: unknown): Promise<void> {
    const button = this.list.getByTestId("import-button");
    await chooseImportFile(this.page, button, "character.numenera", content);
  }

  async importNewCharacter(content: unknown): Promise<void> {
    await openingAnotherCharacter(this.page, () => this.importFile(content));
  }

  /** Until focus is inside, the question does not hear a key such as Escape. */
  async importUntilAsked(content: unknown): Promise<void> {
    await this.importFile(content);
    await expect(this.question.locator(":focus")).toHaveCount(1);
  }

  async replace(): Promise<void> {
    const opened = this.page.waitForEvent("load");
    const notStored = this.page.locator('[data-testid="save-indicator"][role="alert"]').waitFor();
    await this.question.getByTestId("import-replace").click();
    await Promise.any([opened, notStored]);
    await waitForCharacterSheetReady(this.page);
  }

  async addCopy(): Promise<void> {
    await openingAnotherCharacter(this.page, () =>
      this.question.getByTestId("import-add-copy").click()
    );
  }

  async expectAskedAbout(name: string): Promise<void> {
    await expect(this.question.getByTestId("import-replace")).toContainText(name);
    await expect(this.question.getByTestId("import-add-copy")).toBeVisible();
  }

  async expectNamed(name: string, count: number): Promise<void> {
    await expect(this.rowsOf(name)).toHaveCount(count);
  }

  async expectTiersOf(name: string, tiers: number[]): Promise<void> {
    for (const tier of tiers) {
      await expect(this.rowsOf(name).filter({ hasText: `Tier ${tier} ` })).toHaveCount(1);
    }
  }
}
