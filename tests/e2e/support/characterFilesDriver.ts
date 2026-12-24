import { expect, type Locator, type Page } from "@playwright/test";
import { waitForInitialVersionSaved } from "./app-ready.js";
import type { DeviceProfile } from "./device.js";
import { newDeviceContext } from "./deviceContext.js";
import { chooseImportFile } from "./fileImport.js";
import { BASE_URL } from "./serverUrl.js";

/** Bringing files in through the Characters list, here or on another device. */
export interface CharacterFilesDriver {
  /** The Characters list has to be open. */
  importFile(filename: string, content: unknown): Promise<void>;
  waitForQuestion(): Promise<void>;
  /** For a name that only one of my characters has. */
  replace(name: string): Promise<void>;
  addCopy(): Promise<void>;
  expectAskedAbout(name: string): Promise<void>;
  openOtherDevice(): Promise<Page>;
}

export class PlaywrightCharacterFilesDriver implements CharacterFilesDriver {
  constructor(
    private page: Page,
    private device: DeviceProfile
  ) {}

  private get question(): Locator {
    return this.page.getByTestId("import-choice-modal");
  }

  async importFile(filename: string, content: unknown): Promise<void> {
    await chooseImportFile(this.page, filename, content);
  }

  /** Until focus is inside, the question does not hear a key such as Escape. */
  async waitForQuestion(): Promise<void> {
    await expect(this.question.locator(":focus")).toHaveCount(1);
  }

  async replace(name: string): Promise<void> {
    await this.expectAskedAbout(name);
    await this.question.getByTestId("import-replace").click();
    await expect(this.question).toBeHidden();
  }

  async addCopy(): Promise<void> {
    await this.question.getByTestId("import-add-copy").click();
    await expect(this.question).toBeHidden();
  }

  async expectAskedAbout(name: string): Promise<void> {
    await expect(this.question).toContainText(name);
    await expect(this.question.getByTestId("import-replace")).toHaveCount(1);
    await expect(this.question.getByTestId("import-add-copy")).toBeVisible();
  }

  async openOtherDevice(): Promise<Page> {
    const browser = this.page.context().browser();
    if (!browser) throw new Error("This browser cannot provide a second device");
    const otherDevice = await newDeviceContext(browser, this.device);
    const page = await otherDevice.newPage();
    await page.goto(BASE_URL);
    await waitForInitialVersionSaved(page);
    return page;
  }
}
