import type { Page } from "@playwright/test";
import type { CharacterDsl } from "./character.js";
import type { CharacterListDriver } from "./characterListDriver.js";
import type { FileExportDsl } from "./fileExport.js";

/** My characters: the list of them, switching, adding and deleting. */
export class CharactersDsl {
  constructor(
    private list: CharacterListDriver,
    private character: CharacterDsl,
    private files: FileExportDsl
  ) {}

  async opensList(): Promise<void> {
    await this.list.open();
  }

  async switchesTo(name: string): Promise<void> {
    await this.list.open();
    await this.list.openCharacter(name);
    await this.expectOpen(name);
  }

  async startsNew(): Promise<void> {
    await this.character.createsNewCharacter();
    await this.expectOpen("");
  }

  async addsExample(): Promise<void> {
    await this.character.loadsSampleCharacter();
    await this.character.expectSampleCharacterDisplayed();
  }

  async asksToDelete(name: string): Promise<void> {
    await this.list.open();
    await this.list.askToDelete(name);
  }

  async confirmsDeleting(): Promise<void> {
    await this.list.confirmDeletion();
  }

  async exportsThenDeletes(): Promise<void> {
    await this.files.watchSaves();
    await this.list.exportThenDelete();
  }

  async decidesAgainstDeleting(): Promise<void> {
    await this.list.cancelDeletion();
  }

  async hasDeleted(name: string): Promise<void> {
    await this.asksToDelete(name);
    await this.confirmsDeleting();
  }

  /** Closes the tab and opens the app in a new one, which knows only what the device remembers. */
  async reopensApp(): Promise<Page> {
    return this.list.reopenAppInNewTab();
  }

  async expectOpen(name: string): Promise<void> {
    await this.character.expectBasicInfoShows("name", name);
  }

  async expectListed(names: string[]): Promise<void> {
    await this.list.expectNames(names);
  }

  async expectInclude(names: string[]): Promise<void> {
    await this.list.open();
    for (const name of names) await this.list.expectIncludes(name);
  }

  async expectNamed(name: string, count: number): Promise<void> {
    await this.list.open();
    await this.list.expectCount(name, count);
  }

  async expectNamedOfTiers(name: string, count: number, tiers: number[]): Promise<void> {
    await this.expectNamed(name, count);
    for (const tier of tiers) await this.list.expectOneOfTier(name, tier);
  }

  async expectMarkedOpen(name: string): Promise<void> {
    await this.list.expectOnlyOneMarkedOpen(name);
  }

  async expectDescribed(name: string, description: string): Promise<void> {
    await this.list.expectDescribed(name, description);
  }

  async expectDeletionChoices(remove: string, exportFirst: string, cancel: string): Promise<void> {
    await this.list.expectDeletionChoices(remove, exportFirst, cancel);
  }

  async expectNotAskedToDelete(): Promise<void> {
    await this.list.expectNoDeletionQuestion();
  }
}
