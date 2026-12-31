import { expect, type Locator, type Page } from "@playwright/test";
import type { Character } from "@/types/character";
import { generateETag } from "@/utils/etag";
import { openingAnotherCharacter, waitForInitialVersionSaved } from "./app-ready.js";
import { BASE_URL } from "./serverUrl.js";

// Spelled out instead of imported from the app: data it stored before must stay readable, so a
// renamed key has to fail a scenario.
const FIRST_CHARACTER_ID = "current";
const CHARACTER_DATABASE = "numenera-character-db";
const HISTORY_DATABASE = "numenera-version-history-db";

// A file of the app's origin that runs none of its code, and that the service worker of the
// production build serves as itself instead of answering with the app.
const PAGE_WITHOUT_APP = `${BASE_URL}/numenera/icon-192.png`;

const FIRST_VERSION_AT = Date.UTC(2026, 0, 14, 10, 0, 0);
const BETWEEN_VERSIONS_MS = 60_000;

export interface StoredVersion {
  description: string;
  character: Character;
}

/** A character as the app keeps it: its data and its history, oldest version first. */
export interface StoredCharacter {
  character: Character;
  versions: StoredVersion[];
}

interface DatabaseContents {
  name: string;
  store: string;
  /** Absent in a store that does not take the key from the value. */
  keyPath?: string;
  index?: string;
  records: { value: unknown; key?: string }[];
}

/** The characters in this browser: what is stored of them, and the list the app shows. */
export interface CharactersDriver {
  /** Closes the app and leaves exactly these characters, as if nothing else had ever been stored. */
  replaceEverything(characters: StoredCharacter[]): Promise<void>;
  openApp(): Promise<void>;
  /** Opens the app in a new tab, which knows only what the device remembers. */
  reopenApp(): Promise<void>;
  openList(): Promise<void>;
  openCharacter(name: string): Promise<void>;
  /** Clicks the character without waiting for it to open. */
  tryToOpenCharacter(name: string): Promise<void>;
  expectNames(names: string[]): Promise<void>;
  expectOnlyOneMarkedOpen(name: string): Promise<void>;
  expectDescribed(name: string, description: string): Promise<void>;
}

export class PlaywrightCharactersDriver implements CharactersDriver {
  constructor(private page: Page) {}

  async replaceEverything(characters: StoredCharacter[]): Promise<void> {
    await this.page.goto(PAGE_WITHOUT_APP);
    await this.page.evaluate(deleteAllStorage);
    const stored = characters.map((character, position) => ({
      ...character,
      id: position === 0 ? FIRST_CHARACTER_ID : crypto.randomUUID(),
    }));
    await this.page.evaluate(createDatabase, {
      name: CHARACTER_DATABASE,
      store: "characters",
      records: stored.map(({ id, character }) => ({ key: id, value: character })),
    });
    for (const { id, versions } of stored) {
      await this.page.evaluate(createDatabase, {
        name: id === FIRST_CHARACTER_ID ? HISTORY_DATABASE : `${HISTORY_DATABASE}:${id}`,
        store: "versions",
        keyPath: "id",
        index: "timestamp",
        records: await Promise.all(versions.map(versionRecord)),
      });
    }
  }

  async openApp(): Promise<void> {
    await this.page.goto(BASE_URL);
    await waitForInitialVersionSaved(this.page);
  }

  async reopenApp(): Promise<void> {
    await this.page.evaluate(() => window.sessionStorage.clear());
    await this.openApp();
  }

  private get list(): Locator {
    return this.page.getByTestId("characters-modal");
  }

  private row(name: string): Locator {
    return this.list.getByTestId("character-row").filter({
      has: this.page.getByTestId("character-row-name").getByText(name, { exact: true }),
    });
  }

  async openList(): Promise<void> {
    await this.page.getByTestId("characters-button").click();
    await expect(this.list).toBeVisible();
  }

  async openCharacter(name: string): Promise<void> {
    await openingAnotherCharacter(this.page, () => this.tryToOpenCharacter(name));
  }

  async tryToOpenCharacter(name: string): Promise<void> {
    await this.row(name).getByTestId("character-open").click();
  }

  async expectNames(names: string[]): Promise<void> {
    await expect(this.list.getByTestId("character-row-name")).toHaveText(names);
  }

  async expectOnlyOneMarkedOpen(name: string): Promise<void> {
    const marked = '[data-testid="character-open"][aria-current="true"]';
    await expect(this.list.locator(marked)).toHaveCount(1);
    await expect(this.row(name).locator(marked)).toHaveCount(1);
  }

  async expectDescribed(name: string, description: string): Promise<void> {
    await expect(this.row(name).getByTestId("character-row-summary")).toHaveText(description);
  }
}

async function versionRecord(
  { description, character }: StoredVersion,
  position: number
): Promise<{ value: unknown }> {
  const { portrait: _portrait, ...characterWithoutPortrait } = character;
  return {
    value: {
      id: crypto.randomUUID(),
      character: characterWithoutPortrait,
      timestamp: FIRST_VERSION_AT + position * BETWEEN_VERSIONS_MS,
      description,
      etag: await generateETag(character),
    },
  };
}

// The functions below run in the page, so each can use only its argument and browser globals.

async function deleteAllStorage(): Promise<void> {
  localStorage.clear();
  window.sessionStorage.clear();
  const databases = await indexedDB.databases();
  await Promise.all(
    databases.map(
      ({ name }) =>
        new Promise<void>((resolve, reject) => {
          const request = indexedDB.deleteDatabase(String(name));
          request.onsuccess = () => resolve();
          request.onerror = () => reject(request.error);
        })
    )
  );
}

function createDatabase(contents: DatabaseContents): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(contents.name, 1);
    request.onerror = () => reject(request.error);
    request.onupgradeneeded = () => {
      const { store: name, keyPath, index, records } = contents;
      const store = request.result.createObjectStore(name, keyPath ? { keyPath } : undefined);
      if (index) store.createIndex(index, index);
      for (const { value, key } of records) store.put(value, key);
    };
    request.onsuccess = () => {
      request.result.close();
      resolve();
    };
  });
}
