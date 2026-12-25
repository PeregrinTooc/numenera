import { afterEach, describe, expect, it } from "vitest";
import { ManualClock } from "@/services/manualClock";
import { persistFileHandle } from "@/storage/fileHandleStore";
import { openDatabase, runRequest } from "@/storage/idb";
import { IndexedDBStorageImpl } from "@/storage/indexedDBStorageImpl";
import { LocalStorageImpl } from "@/storage/localStorageImpl";
import { VersionHistoryManager } from "@/storage/versionHistory";
import { createTestCharacter } from "../factories/character";
import { createMockHandle } from "./helpers/exportManagerFixture";

async function readRecord(database: string, store: string, key: string): Promise<unknown> {
  const db = await openDatabase(
    database,
    1,
    () => {},
    (cause) => cause
  );
  try {
    return await runRequest(
      db,
      store,
      "readonly",
      (objectStore) => objectStore.get(key),
      () => new Error(`Failed to read ${key}`)
    );
  } finally {
    db.close();
  }
}

// The names are spelled out because renaming one loses the data users have stored under it.
describe("stored names", () => {
  afterEach(() => localStorage.clear());

  it("keeps the character in localStorage under its name", async () => {
    const character = createTestCharacter();

    await new LocalStorageImpl().save(character);

    expect(localStorage.getItem("numenera-character-state")).toBe(JSON.stringify(character));
  });

  it("keeps the unreadable copy in localStorage under its name", async () => {
    await new LocalStorageImpl().saveCorruptedBackup("{broken");

    expect(localStorage.getItem("numenera-character-unreadable-backup")).toBe("{broken");
  });

  it("keeps the unreadable copy in IndexedDB under its name", async () => {
    const storage = new IndexedDBStorageImpl(new ManualClock());
    await storage.init();

    await storage.saveCorruptedBackup("{broken");
    storage.close();

    expect(await readRecord("numenera-character-db", "characters", "unreadable-backup")).toBe(
      "{broken"
    );
  });

  it("keeps the version history in the database of its name", async () => {
    const history = new VersionHistoryManager();
    await history.init();

    const version = await history.saveVersion(createTestCharacter(), "Edited", 1);
    history.close();

    expect(await readRecord("numenera-version-history-db", "versions", version.id)).toEqual(
      version
    );
  });

  it("keeps the export file handle under its name", async () => {
    await persistFileHandle(createMockHandle("nano.json"));

    expect(await readRecord("FileHandles", "handles", "lastExportFileHandle")).toMatchObject({
      name: "nano.json",
    });
  });
});
