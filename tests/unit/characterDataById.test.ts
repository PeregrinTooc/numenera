import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DEFAULT_START_MS } from "@/services/manualClock";
import { FIRST_CHARACTER_ID } from "@/storage/characterId";
import {
  deleteFileHandle,
  loadPersistedFileHandle,
  persistFileHandle,
} from "@/storage/fileHandleStore";
import type { ICharacterStorage } from "@/storage/ICharacterStorage";
import { LocalStorageImpl } from "@/storage/localStorageImpl";
import { getVersionHistory } from "@/storage/storageFactory";
import { VersionHistoryManager } from "@/storage/versionHistory";
import { createTestCharacter } from "../factories/character";
import { setupIndexedDBStorage } from "./helpers/indexedDBStorageFixture";

const SECOND_ID = "second-character";
const first = createTestCharacter({ name: "First" });
const second = createTestCharacter({ name: "Second" });

/** Structured clone, which IndexedDB stores with, only takes plain data in this environment. */
function fileHandle(name: string): FileSystemFileHandle {
  return { name, kind: "file" } as FileSystemFileHandle;
}

/**
 * Writes `value` as an app version already in use left it. The names are spelled out here
 * on purpose: a renamed constant must fail the tests, as it would lose the user's data.
 */
async function seed(database: string, store: string, key: string, value: unknown): Promise<void> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const open = indexedDB.open(database, 1);
    open.onupgradeneeded = () => open.result.createObjectStore(store);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => resolve(open.result);
  });
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(store, "readwrite");
    transaction.objectStore(store).put(value, key);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
  db.close();
}

describe("character data by id", () => {
  const indexedDBFixture = setupIndexedDBStorage();

  afterEach(async () => {
    await deleteFileHandle(FIRST_CHARACTER_ID);
    await deleteFileHandle(SECOND_ID);
  });

  describe("finds what is already stored as the first character's", () => {
    it("the character in IndexedDB", async () => {
      await seed("numenera-character-db", "characters", "current", first);

      expect(await indexedDBFixture.storage.load(FIRST_CHARACTER_ID)).toEqual(first);
    });

    it("the character in localStorage", async () => {
      localStorage.setItem("numenera-character-state", JSON.stringify(first));

      expect(await new LocalStorageImpl().load(FIRST_CHARACTER_ID)).toEqual(first);
    });

    it("the version history", async () => {
      const stored = new VersionHistoryManager("numenera-version-history-db");
      await stored.init();
      const version = await stored.saveVersion(first, "first save", DEFAULT_START_MS);

      const history = await getVersionHistory(FIRST_CHARACTER_ID);

      expect(await history.getVersionById(version.id)).toEqual(version);
    });

    it("the export file", async () => {
      await seed("FileHandles", "handles", "lastExportFileHandle", fileHandle("mine.numenera"));

      expect((await loadPersistedFileHandle(FIRST_CHARACTER_ID))?.name).toBe("mine.numenera");
    });
  });

  describe.each<[string, () => ICharacterStorage]>([
    ["IndexedDB", () => indexedDBFixture.storage],
    ["localStorage", () => new LocalStorageImpl()],
  ])("keeps two characters apart in %s", (_backend, currentStorage) => {
    let storage: ICharacterStorage;

    beforeEach(async () => {
      storage = currentStorage();
      await storage.save(FIRST_CHARACTER_ID, first);
      await storage.save(SECOND_ID, second);
    });

    it("when loading", async () => {
      expect(await storage.load(FIRST_CHARACTER_ID)).toEqual(first);
      expect(await storage.load(SECOND_ID)).toEqual(second);
    });

    it("when clearing one", async () => {
      await storage.clear(SECOND_ID);

      expect(await storage.load(FIRST_CHARACTER_ID)).toEqual(first);
      expect(await storage.load(SECOND_ID)).toBeNull();
    });
  });

  it("keeps the versions of two characters apart", async () => {
    const saved = await (
      await getVersionHistory(SECOND_ID)
    ).saveVersion(second, "second's save", DEFAULT_START_MS);

    const history = await getVersionHistory(FIRST_CHARACTER_ID);

    expect(await history.getVersionById(saved.id)).toBeNull();
  });

  it("keeps the export files of two characters apart", async () => {
    await persistFileHandle(FIRST_CHARACTER_ID, fileHandle("first.numenera"));
    await persistFileHandle(SECOND_ID, fileHandle("second.numenera"));
    await deleteFileHandle(SECOND_ID);

    expect((await loadPersistedFileHandle(FIRST_CHARACTER_ID))?.name).toBe("first.numenera");
    expect(await loadPersistedFileHandle(SECOND_ID)).toBeUndefined();
  });
});
