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
    // Dismissed as soon as it opens: until then the page answers nothing, the import included
    const message = this.page.waitForEvent("dialog").then(async (dialog) => {
      await dialog.dismiss();
      return dialog.message();
    });
    await importFile(this.page, this.clock, filename, content);
    return message;
  }
}
