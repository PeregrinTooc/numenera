import { expect, type Page } from "@playwright/test";
import type { ClockDriver } from "./clockDriver.js";
import { IMPORT_FEEDBACK_DELAY_MS } from "@/app/importFeedback";
import { PlaywrightCharacterListDriver } from "./characterListDriver.js";
import { SCHEMA_VERSION } from "@/storage/storageConstants";

/**
 * Clicks the Import button in the Characters list and picks a file in the native <input type="file">.
 *
 * The File System Access picker is removed first so every engine takes the
 * <input type="file"> path (WebKit and Firefox have no picker anyway), which
 * Playwright can answer with its `filechooser` event.
 */
export async function chooseImportFile(
  page: Page,
  filename: string,
  content: unknown
): Promise<void> {
  await page.evaluate(() => {
    const pickerWindow = window as unknown as { showOpenFilePicker?: unknown };
    delete pickerWindow.showOpenFilePicker;
  });

  await new PlaywrightCharacterListDriver(page).open();
  const fileChooserPromise = page.waitForEvent("filechooser");
  await page.getByTestId("import-button").click();
  const fileChooser = await fileChooserPromise;
  await fileChooser.setFiles({
    name: filename,
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(content)),
  });
}

/**
 * Imports a file through the app's real import flow: Import button, file
 * input, parser and sanitizer.
 *
 * The app shows import warnings and the layout prompt a moment after the
 * character appears, so the clock is advanced past that moment once the
 * character is on the sheet. A file with no character has nothing to wait for.
 */
export async function importFile(
  page: Page,
  clock: ClockDriver,
  filename: string,
  content: unknown
): Promise<void> {
  await chooseImportFile(page, filename, content);

  const name = importedName(content);
  if (name === undefined) return;
  const shown = page.getByTestId("character-name");
  // Advancing while the import is still parsing is harmless: nothing is pending yet.
  await expect
    .poll(async () => {
      await clock.advance(IMPORT_FEEDBACK_DELAY_MS);
      return (await shown.textContent())?.trim();
    })
    .toBe(name);
  // By the time the list closes, what the app has to say about the file is on its clock
  await expect(page.getByTestId("characters-modal")).toBeHidden();
  await clock.advance(IMPORT_FEEDBACK_DELAY_MS);
}

function importedName(content: unknown): string | undefined {
  if (typeof content !== "object" || content === null || !("character" in content)) return;
  const { character } = content;
  if (typeof character !== "object" || character === null || !("name" in character)) return;
  return typeof character.name === "string" ? character.name : undefined;
}

export function numeneraFile(
  character: unknown,
  schemaVersion: string = SCHEMA_VERSION
): Record<string, unknown> {
  return { ...fileHeader(schemaVersion), character };
}

/** A file holding several characters, each entry with what a file for one character holds. */
export function severalCharactersFile(characters: unknown[]): Record<string, unknown> {
  return { ...fileHeader(SCHEMA_VERSION), characters };
}

function fileHeader(schemaVersion: string): Record<string, unknown> {
  return { version: "1.0", schemaVersion, exportDate: new Date().toISOString() };
}
