import type { Page } from "@playwright/test";
import type { CharacterDsl } from "./character.js";
import type { TabConflictDriver } from "./tabConflictDriver.js";
import type { VersionHistoryDsl } from "./versionHistory.js";

/** The DSLs that act on the other tab. */
export interface OtherTab {
  character: CharacterDsl;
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

  async recordsNameChangeInOtherTab(name: string): Promise<void> {
    if (!this.other) throw new Error("No other tab is open");
    await this.other.character.changeBasicInfo("name", name);
    await this.other.history.editsHaveSettled();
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
}
