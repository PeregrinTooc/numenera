import { expect } from "@playwright/test";
import { AUTO_SAVE_DEBOUNCE_MS } from "@/services/autoSaveService";
import type { CharacterDsl } from "./character.js";
import type { ClockDriver } from "./clockDriver.js";
import type { SaveIndicatorDriver } from "./saveIndicatorDriver.js";

const RAPID_EDITS = 5;

export class SaveIndicatorDsl {
  private notedTime?: string;
  private saveTimes: number[] = [];

  constructor(
    private indicator: SaveIndicatorDriver,
    private character: CharacterDsl,
    private clock: ClockDriver
  ) {}

  async notesTheSaveTime(): Promise<void> {
    this.notedTime = await this.indicator.text();
  }

  async letsTimePass(seconds: number): Promise<void> {
    await this.clock.advance(seconds * 1000);
  }

  async renamesCharacterRapidly(): Promise<void> {
    await this.indicator.startRecordingSaves();
    for (let edit = 1; edit <= RAPID_EDITS; edit++) {
      await this.character.changeBasicInfoWithoutWaitingForSave("name", `Hero ${edit}`);
    }
    await this.clock.advance(AUTO_SAVE_DEBOUNCE_MS);
    this.saveTimes = await this.indicator.settledSaveTimes();
  }

  async expectVisible(): Promise<void> {
    await this.indicator.expectVisible();
  }

  async expectShowsTime(): Promise<void> {
    await this.indicator.expectShowsTime();
  }

  async expectShows(text: string): Promise<void> {
    await this.indicator.expectShowsText(text);
  }

  async expectDoesNotShow(text: string): Promise<void> {
    await this.indicator.expectNotShowingText(text);
  }

  async expectReportsStorageFull(): Promise<void> {
    await this.indicator.expectAlertShowing("Storage is full");
  }

  async expectReportsSaveFailed(): Promise<void> {
    await this.indicator.expectAlertShowing("Changes could not be saved");
  }

  async expectNoStorageProblem(): Promise<void> {
    await this.indicator.expectNoAlert();
  }

  async expectInsideViewport(): Promise<void> {
    await this.indicator.expectInsideViewport();
  }

  async expectTimeChanged(): Promise<void> {
    await this.clock.advance(AUTO_SAVE_DEBOUNCE_MS);
    await expect.poll(() => this.indicator.text()).not.toBe(this.notedTime);
  }

  expectSavedExactlyOnce(): void {
    expect(this.saveTimes).toEqual([AUTO_SAVE_DEBOUNCE_MS]);
  }

  async expectInLowerRightCorner(): Promise<void> {
    await this.indicator.expectInLowerRightCorner();
  }

  async expectSubtleStyling(): Promise<void> {
    await this.indicator.expectSubtleStyling();
  }
}
