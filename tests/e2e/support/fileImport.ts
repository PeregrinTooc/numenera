import type { Page } from "@playwright/test";
import { SCHEMA_VERSION } from "@/storage/storageConstants";
import { openCharactersList } from "./app-ready.js";

/**
 * Clicks the import button in the open list of characters and picks a file in the
 * native <input type="file">.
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

  const fileChooserPromise = page.waitForEvent("filechooser");
  await page.getByTestId("import-button").click();
  const fileChooser = await fileChooserPromise;
  await fileChooser.setFiles({
    name: filename,
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(content)),
  });
}

/** Opens the list of characters and imports a file from there. */
export async function importFile(page: Page, filename: string, content: unknown): Promise<void> {
  await openCharactersList(page);
  await chooseImportFile(page, filename, content);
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
