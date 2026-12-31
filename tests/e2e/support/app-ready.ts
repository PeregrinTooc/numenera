import type { Page } from "@playwright/test";
import type { VersionHistoryService } from "@/services/versionHistoryService";
import "./testStorageHelper.js";

// Exposed by src/main.ts once its bootstrap has set up version history.
declare global {
  interface Window {
    __versionHistoryService?: VersionHistoryService | null;
  }
}

/**
 * Wait for the character sheet page to be fully ready after a navigation:
 * rendered, the app's own initial persist-to-storage has landed, AND the
 * whole boot has finished.
 *
 * "load"/"domcontentloaded" fire before the app's async bootstrap
 * (renderCharacterSheet -> saveCharacterState, see src/main.ts) has run.
 * Steps that read or write storage right after navigating can race that
 * bootstrap save — reading storage before it lands returns null, and a
 * step that only writes when it sees a non-null character silently
 * no-ops. Waiting for both the rendered DOM and a persisted character
 * closes that window.
 *
 * The bootstrap also renders the sheet long before it finishes: the version
 * history service and, last of all, the undo/redo keyboard shortcuts come
 * several IndexedDB reads later. A step that buffers versions or presses
 * Ctrl+Z as soon as the sheet is visible can run before they exist — on
 * WebKit under CI load, often enough to fail.
 */
export async function waitForCharacterSheetReady(page: Page): Promise<void> {
  await page.waitForSelector('[data-testid="character-name"]');
  await page.waitForFunction(async () => {
    if (!window.__testStorage) return false;
    const character = await window.__testStorage.loadCharacterState();
    return character !== null;
  });
  await page.waitForFunction(() => window.__bootComplete === true);
}

/** Opens the list of characters. */
export async function openCharactersList(page: Page): Promise<void> {
  await page.getByTestId("characters-button").click();
  await page.getByTestId("characters-modal").waitFor();
}

/** Runs `action`, which opens another character, and waits for the page that then shows it. */
export async function openingAnotherCharacter(
  page: Page,
  action: () => Promise<void>
): Promise<void> {
  const reloaded = page.waitForEvent("load");
  await action();
  await reloaded;
  await waitForCharacterSheetReady(page);
}

/**
 * Wait until the app's bootstrap has saved its initial version and rendered
 * the version navigator (initVersionHistory in src/app/bootstrap.ts).
 *
 * Steps that add versions through storageHelper.createVersions would otherwise
 * race that initial save for the same IndexedDB "versions" store. The
 * bootstrap saves Version 1 whenever the store is empty, so after a
 * navigation at least one version always appears.
 */
export async function waitForInitialVersionSaved(page: Page): Promise<void> {
  await waitForCharacterSheetReady(page);
  await page.waitForFunction(async () => {
    if (!window.__testVersionHistory) return false;
    const versions = await window.__testVersionHistory.getAllVersions();
    return versions.length >= 1;
  });
}
