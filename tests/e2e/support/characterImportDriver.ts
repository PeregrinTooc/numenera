import type { Page } from "@playwright/test";
import type { ClockDriver } from "./clockDriver.js";
import { importFile } from "./fileImport.js";

export interface CharacterImportDriver {
  importFile(filename: string, content: unknown): Promise<void>;
  importFileExpectingAlert(filename: string, content: unknown): Promise<string>;
}

export class PlaywrightCharacterImportDriver implements CharacterImportDriver {
  constructor(
    private page: Page,
    private clock: ClockDriver
  ) {}

  async importFile(filename: string, content: unknown): Promise<void> {
    await importFile(this.page, this.clock, filename, content);
  }

  async importFileExpectingAlert(filename: string, content: unknown): Promise<string> {
    // Closed while the import still runs: the open alert blocks the page
    const [message] = await Promise.all([
      this.closeNextAlert(),
      importFile(this.page, this.clock, filename, content),
    ]);
    return message;
  }

  private async closeNextAlert(): Promise<string> {
    const dialog = await this.page.waitForEvent("dialog");
    await dialog.dismiss();
    return dialog.message();
  }
}
