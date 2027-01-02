import type { Page } from "@playwright/test";
import type { CharacterDsl } from "./character.js";
import type { CharactersDsl } from "./characters.js";
import type { TabConflictDriver } from "./tabConflictDriver.js";
import type { VersionHistoryDsl } from "./versionHistory.js";

/** The DSLs that act on the other tab. */
export interface OtherTab {
  character: CharacterDsl;
  characters: CharactersDsl;
  history: VersionHistoryDsl;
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

  async opensInOtherTab(name: string): Promise<void> {
    await this.opensOtherTab();
    await this.otherTab().characters.switchesTo(name);
  }

  async recordsNameChangeInOtherTab(name: string): Promise<void> {
    await this.otherTab().character.changeBasicInfo("name", name);
    await this.otherTab().history.editsHaveSettled();
  }

  async changesNameInOtherTabAndClosesIt(name: string): Promise<void> {
    await this.otherTab().character.changeBasicInfo("name", name);
    await this.driver.closeOtherTab();
  }

  async leavesPageKeptByBrowser(): Promise<void> {
    await this.driver.leaveIntoPageCache();
  }

  async returnsToKeptPage(): Promise<void> {
    await this.driver.returnFromPageCache();
  }

  async deletesInOtherTab(name: string): Promise<void> {
    await this.otherTab().characters.comesToFront();
    await this.otherTab().characters.deletes(name);
  }

  /** Both windows are visible, so this one has no occasion to save first. */
  async deletesInOtherWindow(name: string): Promise<void> {
    await this.otherTab().characters.deletes(name);
  }

  async exportsThenDeletesInOtherTab(name: string): Promise<void> {
    await this.otherTab().characters.comesToFront();
    await this.otherTab().characters.asksToDelete(name);
    await this.otherTab().characters.exportsThenDeletes();
  }

  async expectDownloadedInOtherTab(name: string, tier: number): Promise<void> {
    await this.otherTab().characters.expectDownloaded({ name, tier });
  }

  async expectTierInOtherTab(tier: number): Promise<void> {
    await this.otherTab().character.expectBasicInfoShows("tier", tier);
  }

  async expectWarned(): Promise<void> {
    await this.driver.expectConflictWarning(true);
  }

  async expectNotWarned(): Promise<void> {
    await this.driver.expectConflictWarning(false);
  }

  async expectNewerVersionOffered(): Promise<void> {
    await this.driver.expectNewerVersionOffered(true);
  }

  async expectNoNewerVersionOffered(): Promise<void> {
    await this.driver.expectNewerVersionOffered(false);
  }

  private otherTab(): OtherTab {
    if (!this.other) throw new Error("No other tab is open");
    return this.other;
  }
}
