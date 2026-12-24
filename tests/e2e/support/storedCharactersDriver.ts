import type { Page } from "@playwright/test";
import type { Character } from "@/types/character";
import { generateETag } from "@/utils/etag";
import { waitForInitialVersionSaved } from "./app-ready.js";
import { BASE_URL } from "./serverUrl.js";

export const FIRST_CHARACTER_ID = "current";

// The layout docs/rules/architecture.md lays down, spelled out here instead of imported from the
// app: data the app stored before must stay readable, so a renamed key has to fail a scenario.
const CHARACTER_DATABASE = "numenera-character-db";
const CHARACTER_STORE = "characters";
const HISTORY_DATABASE = "numenera-version-history-db";
const HISTORY_STORE = "versions";
const UNREADABLE_KEY = "unreadable-backup";

// A file of the app's origin that runs none of its code, and that the service worker of the
// production build serves as itself instead of answering with the app.
const PAGE_WITHOUT_APP = `${BASE_URL}/numenera/icon-192.png`;

const FIRST_VERSION_AT = Date.UTC(2026, 0, 14, 10, 0, 0);
const BETWEEN_VERSIONS_MS = 60_000;

export interface SeededVersion {
  description: string;
  character: Character;
}

/** A character as the app keeps it: its data and its history, oldest version first. */
export interface SeededCharacter {
  id: string;
  character: Character;
  versions: SeededVersion[];
}

interface StoreRecord {
  value: unknown;
  /** Absent in a store that takes the key from the value. */
  key?: string;
}

interface DatabaseContents {
  name: string;
  store: string;
  keyPath?: string;
  index?: string;
  records: StoreRecord[];
}

/** What the app has stored in this browser, read and written without the app. */
export interface StoredCharactersDriver {
  /** Closes the app and leaves exactly these characters, as if nothing else had ever been stored. */
  replaceEverything(characters: SeededCharacter[]): Promise<void>;
  overwriteData(id: string, data: unknown): Promise<void>;
  unreadableData(): Promise<unknown[]>;
  openApp(): Promise<void>;
}

export class PlaywrightStoredCharactersDriver implements StoredCharactersDriver {
  constructor(private page: Page) {}

  async replaceEverything(characters: SeededCharacter[]): Promise<void> {
    await this.page.goto(PAGE_WITHOUT_APP);
    await this.page.evaluate(deleteAllStorage);
    const records = characters.map(({ id, character }) => ({ key: id, value: character }));
    await this.createDatabase({ name: CHARACTER_DATABASE, store: CHARACTER_STORE, records });
    for (const { id, versions } of characters) await this.createHistory(id, versions);
  }

  async overwriteData(id: string, data: unknown): Promise<void> {
    await this.page.evaluate(putRecord, {
      name: CHARACTER_DATABASE,
      store: CHARACTER_STORE,
      records: [{ key: id, value: data }],
    });
  }

  async unreadableData(): Promise<unknown[]> {
    return this.page.evaluate(readRecordsByKeyPrefix, {
      name: CHARACTER_DATABASE,
      store: CHARACTER_STORE,
      prefix: UNREADABLE_KEY,
    });
  }

  async openApp(): Promise<void> {
    await this.page.goto(BASE_URL);
    await waitForInitialVersionSaved(this.page);
  }

  private async createHistory(id: string, versions: SeededVersion[]): Promise<void> {
    const records = await Promise.all(
      versions.map(async ({ description, character }, position) => {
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
      })
    );
    await this.createDatabase({
      name: id === FIRST_CHARACTER_ID ? HISTORY_DATABASE : `${HISTORY_DATABASE}-${id}`,
      store: HISTORY_STORE,
      keyPath: "id",
      index: "timestamp",
      records,
    });
  }

  private async createDatabase(contents: DatabaseContents): Promise<void> {
    await this.page.evaluate(createDatabase, contents);
  }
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
      const store = request.result.createObjectStore(
        contents.store,
        contents.keyPath === undefined ? undefined : { keyPath: contents.keyPath }
      );
      if (contents.index !== undefined) store.createIndex(contents.index, contents.index);
      for (const { value, key } of contents.records) store.put(value, key);
    };
    request.onsuccess = () => {
      request.result.close();
      resolve();
    };
  });
}

function putRecord(target: DatabaseContents): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(target.name);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const database = request.result;
      const transaction = database.transaction(target.store, "readwrite");
      for (const { value, key } of target.records) {
        transaction.objectStore(target.store).put(value, key);
      }
      transaction.onabort = () => reject(transaction.error);
      transaction.oncomplete = () => {
        database.close();
        resolve();
      };
    };
  });
}

function readRecordsByKeyPrefix(target: {
  name: string;
  store: string;
  prefix: string;
}): Promise<unknown[]> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(target.name);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const database = request.result;
      const store = database.transaction(target.store, "readonly").objectStore(target.store);
      const keys = store.getAllKeys();
      const values = store.getAll();
      values.onerror = () => reject(values.error);
      values.onsuccess = () => {
        database.close();
        resolve(
          (values.result as unknown[]).filter((_value, position) =>
            String(keys.result[position]).startsWith(target.prefix)
          )
        );
      };
    };
  });
}
