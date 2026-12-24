import type { Page } from "@playwright/test";
import type { CharacterDsl } from "./character.js";
import type { CharactersDsl } from "./characters.js";
import type { FileExportDsl } from "./fileExport.js";
import type { TabConflictDriver } from "./tabConflictDriver.js";
import type { VersionHistoryDsl } from "./versionHistory.js";

/** The DSLs that act on the other tab. */
export interface OtherTab {
  character: CharacterDsl;
  history: VersionHistoryDsl;
  characters: CharactersDsl;
  fileExport: FileExportDsl;
}

export class TabConflictDsl {
  private other?: OtherTab;

  constructor(
    private driver: TabConflictDriver,
    private dslsFor: (page: Page) => OtherTab
  ) {}

  async opensOtherTab(): Promise<void> {
    this.other = this.dslsFor(await this.driver.openOtherTab());
  }

  async opensOtherTabOn(name: string): Promise<void> {
    await this.opensOtherTab();
    await this.otherTab().characters.switchesTo(name);
  }

  /** Returns once this tab has heard of the change, so what it does not say then, it never says. */
  async recordsNameChangeInOtherTab(name: string): Promise<void> {
    await this.driver.untilRecordedVersionHeard(async () => {
      await this.otherTab().character.changeBasicInfo("name", name);
      await this.otherTab().history.editsHaveSettled();
    });
  }

  async recordsNameChangeWhileAway(name: string): Promise<void> {
    await this.otherTab().character.changeBasicInfo("name", name);
    await this.otherTab().history.editsHaveSettled();
  }

  async leavesApp(): Promise<void> {
    await this.driver.leaveApp();
  }

  async goesBackToApp(): Promise<void> {
    await this.driver.goBackToApp();
  }

  async deletesInOtherTab(name: string): Promise<void> {
    await this.driver.whileHidden(() => this.otherTab().characters.hasDeleted(name));
  }

  async exportsThenDeletesInOtherTab(name: string): Promise<void> {
    await this.driver.whileHidden(() => this.exportsThenDeletesThere(name));
  }

  async exportsThenDeletesInOtherWindow(name: string): Promise<void> {
    await this.driver.whileInOtherWindow(() => this.exportsThenDeletesThere(name));
  }

  private async exportsThenDeletesThere(name: string): Promise<void> {
    await this.otherTab().characters.asksToDelete(name);
    await this.otherTab().characters.exportsThenDeletes();
  }

  async expectDownloadedInOtherTab(name: string, tier: number): Promise<void> {
    await this.otherTab().fileExport.expectDownloadHolds(name, tier);
  }

  async expectNotesDownloadedInOtherTab(notes: string): Promise<void> {
    await this.otherTab().fileExport.expectDownloadHoldsNotes(notes);
  }

  async expectToldOfDeletion(name: string): Promise<void> {
    await this.driver.expectDeletionNotice(name);
  }

  async expectWarned(): Promise<void> {
    await this.driver.expectConflictWarning(true);
  }

  async expectNotWarned(): Promise<void> {
    await this.driver.expectConflictWarning(false);
  }

  async expectNewerVersionOffered(): Promise<void> {
    await this.driver.expectNewerVersionOffered();
  }
  async expectNoNewerVersionOffered(): Promise<void> {
    await this.driver.expectNoNewerVersionOffered();
  }

  private otherTab(): OtherTab {
    if (!this.other) throw new Error("No other tab is open");
    return this.other;
  }
}
