import { expect, type Locator, type Page } from "@playwright/test";
import {
  openingAnotherCharacter,
  waitForCharacterSheetReady,
  waitForInitialVersionSaved,
} from "./app-ready.js";
import type { DeviceProfile } from "./device.js";
import { newDeviceContext } from "./deviceContext.js";
import { recordSavesAsTheBrowserWould, savedFile } from "./exportCapture.js";
import { chooseImportFile } from "./fileImport.js";
import { BASE_URL } from "./serverUrl.js";

/** Importing and exporting files from the list of characters, which has to be open. */
export interface CharacterFilesDriver {
  /** For characters the app adds without a question. */
  importNewCharacter(content: unknown): Promise<void>;
  /** For a character whose name one of mine has. */
  importUntilAsked(content: unknown): Promise<void>;
  /** Resolves once the character is open or could not be stored. */
  replace(): Promise<void>;
  addCopy(): Promise<void>;
  /** Resolves to the content of the file. */
  exportAll(): Promise<unknown>;
  /** Opens the app on a device where it was never used. */
  openOtherDevice(): Promise<Page>;
  expectListShown(): Promise<void>;
  expectAskedAbout(name: string): Promise<void>;
  expectNamed(name: string, count: number): Promise<void>;
  expectTiersOf(name: string, tiers: number[]): Promise<void>;
}

export class PlaywrightCharacterFilesDriver implements CharacterFilesDriver {
  constructor(
    private page: Page,
    private device: DeviceProfile
  ) {}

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
    await chooseImportFile(this.page, "character.numenera", content);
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

  async exportAll(): Promise<unknown> {
    await recordSavesAsTheBrowserWould(this.page);
    await this.list.getByTestId("export-all-button").click();
    return JSON.parse((await savedFile(this.page)).data);
  }

  async openOtherDevice(): Promise<Page> {
    const browser = this.page.context().browser();
    if (!browser) throw new Error("This browser cannot provide a second device");
    const page = await (await newDeviceContext(browser, this.device)).newPage();
    await page.goto(BASE_URL);
    await waitForInitialVersionSaved(page);
    return page;
  }

  async expectListShown(): Promise<void> {
    await expect(this.list).toBeVisible();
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
