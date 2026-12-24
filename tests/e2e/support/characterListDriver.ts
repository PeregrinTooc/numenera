import { expect, type Locator, type Page } from "@playwright/test";
import { waitForCharacterSheetReady } from "./app-ready.js";
import { BASE_URL } from "./serverUrl.js";

/** The Characters list, the buttons in it, and the questions it asks. */
export interface CharacterListDriver {
  /** Opens the list unless it is open. */
  open(): Promise<void>;
  close(): Promise<void>;
  openCharacter(name: string): Promise<void>;
  addNew(): Promise<void>;
  addExample(): Promise<void>;
  exportAll(): Promise<void>;
  askToDelete(name: string): Promise<void>;
  confirmDeletion(): Promise<void>;
  exportThenDelete(): Promise<void>;
  cancelDeletion(): Promise<void>;
  reopenAppInNewTab(): Promise<Page>;
  expectClosed(): Promise<void>;
  expectNames(names: string[]): Promise<void>;
  expectIncludes(name: string): Promise<void>;
  expectCount(name: string, count: number): Promise<void>;
  expectOneOfTier(name: string, tier: number): Promise<void>;
  expectOnlyOneMarkedOpen(name: string): Promise<void>;
  expectDescribed(name: string, description: string): Promise<void>;
  expectDeletionChoices(remove: string, exportFirst: string, cancel: string): Promise<void>;
  expectNoDeletionQuestion(): Promise<void>;
}

function exactly(text: string): RegExp {
  return new RegExp(`^\\s*${text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*$`);
}

export class PlaywrightCharacterListDriver implements CharacterListDriver {
  constructor(private page: Page) {}

  private get list(): Locator {
    return this.page.getByTestId("characters-modal");
  }

  private get deletionQuestion(): Locator {
    return this.page.getByTestId("delete-character-modal");
  }

  private rows(name: string): Locator {
    return this.list.getByTestId("character-row").filter({
      has: this.page.getByTestId("character-row-name").filter({ hasText: exactly(name) }),
    });
  }

  async open(): Promise<void> {
    if (await this.list.isVisible()) return;
    await this.page.getByTestId("characters-button").click();
    await expect(this.list).toBeVisible();
  }

  async close(): Promise<void> {
    await this.list.getByTestId("characters-close").click();
    await this.expectClosed();
  }

  async openCharacter(name: string): Promise<void> {
    await this.rows(name).getByTestId("character-open").click();
    await this.expectClosed();
  }

  async addNew(): Promise<void> {
    await this.list.getByTestId("new-button").click();
    await this.expectClosed();
  }

  async addExample(): Promise<void> {
    await this.list.getByTestId("load-button").click();
    await this.expectClosed();
  }

  async exportAll(): Promise<void> {
    await this.list.getByTestId("export-all-button").click();
  }

  async askToDelete(name: string): Promise<void> {
    await this.rows(name).getByTestId("character-menu").click();
    await this.rows(name).getByTestId("character-delete").click();
    await expect(this.deletionQuestion).toBeVisible();
  }

  async confirmDeletion(): Promise<void> {
    await this.answerDeletion("delete-confirm");
  }

  async exportThenDelete(): Promise<void> {
    await this.answerDeletion("delete-export");
  }

  async cancelDeletion(): Promise<void> {
    await this.answerDeletion("delete-cancel");
  }

  private async answerDeletion(testId: string): Promise<void> {
    await this.deletionQuestion.getByTestId(testId).click();
    await expect(this.deletionQuestion).toBeHidden();
    await expect(this.list).toBeVisible();
  }

  async reopenAppInNewTab(): Promise<Page> {
    const context = this.page.context();
    await this.page.close();
    const tab = await context.newPage();
    await tab.goto(BASE_URL);
    await waitForCharacterSheetReady(tab);
    return tab;
  }

  async expectClosed(): Promise<void> {
    await expect(this.list).toBeHidden();
  }

  async expectNames(names: string[]): Promise<void> {
    await expect(this.list.getByTestId("character-row-name")).toHaveText(names);
  }

  async expectIncludes(name: string): Promise<void> {
    await expect(this.rows(name)).toBeVisible();
  }

  async expectCount(name: string, count: number): Promise<void> {
    await expect(this.rows(name)).toHaveCount(count);
  }

  async expectOneOfTier(name: string, tier: number): Promise<void> {
    const ofTier = this.page
      .getByTestId("character-row-summary")
      .filter({ hasText: new RegExp(`\\bTier ${tier}\\b`) });
    await expect(this.rows(name).filter({ has: ofTier })).toHaveCount(1);
  }

  async expectOnlyOneMarkedOpen(name: string): Promise<void> {
    const marked = '[data-testid="character-open"][aria-current="true"]';
    await expect(this.list.locator(marked)).toHaveCount(1);
    await expect(this.rows(name).locator(marked)).toHaveCount(1);
  }

  async expectDescribed(name: string, description: string): Promise<void> {
    await expect(this.rows(name).getByTestId("character-row-summary")).toHaveText(description);
  }

  async expectDeletionChoices(remove: string, exportFirst: string, cancel: string): Promise<void> {
    await expect(this.deletionQuestion.getByTestId("delete-confirm")).toHaveText(remove);
    await expect(this.deletionQuestion.getByTestId("delete-export")).toHaveText(exportFirst);
    await expect(this.deletionQuestion.getByTestId("delete-cancel")).toHaveText(cancel);
  }

  async expectNoDeletionQuestion(): Promise<void> {
    await expect(this.deletionQuestion).toBeHidden();
  }
}
