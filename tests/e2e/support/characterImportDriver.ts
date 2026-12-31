import type { Page } from "@playwright/test";
import { openingAnotherCharacter } from "./app-ready.js";
import { importFile } from "./fileImport.js";

/** Importing files whose character has a name of its own. */
export interface CharacterImportDriver {
  importFile(filename: string, content: unknown): Promise<void>;
  importFileExpectingAlert(filename: string, content: unknown): Promise<string>;
  /** Resolves to the alert that says why; the open character stays. */
  tryToImportFile(filename: string, content: unknown): Promise<string>;
}

export class PlaywrightCharacterImportDriver implements CharacterImportDriver {
  constructor(private page: Page) {}

  async importFile(filename: string, content: unknown): Promise<void> {
    await openingAnotherCharacter(this.page, () => importFile(this.page, filename, content));
  }

  async importFileExpectingAlert(filename: string, content: unknown): Promise<string> {
    return this.closingAlert(() => this.importFile(filename, content));
  }

  async tryToImportFile(filename: string, content: unknown): Promise<string> {
    return this.closingAlert(() => importFile(this.page, filename, content));
  }

  /** The alert is closed while `action` still runs, as it blocks the page. */
  private async closingAlert(action: () => Promise<void>): Promise<string> {
    const [message] = await Promise.all([this.closeNextAlert(), action()]);
    return message;
  }

  private async closeNextAlert(): Promise<string> {
    const dialog = await this.page.waitForEvent("dialog");
    await dialog.dismiss();
    return dialog.message();
  }
}
