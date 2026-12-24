import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_START_MS } from "@/services/manualClock";
import { FIRST_CHARACTER_ID } from "@/storage/characterId";
import { loadPersistedFileHandle } from "@/storage/fileHandleStore";
import { CHARACTER_DB_NAME, STORAGE_KEY } from "@/storage/storageConstants";
import { VersionHistoryManager } from "@/storage/versionHistory";
import { createTestCharacter } from "../factories/character";
import { createEmptyDatabase } from "./helpers/indexedDBStorageFixture";
import { CHARACTER_STORE, FILE_HANDLE_STORE, seedStoredRecord } from "./helpers/seedStoredRecord";

const SECOND_ID = "5b1f8a52-3c1d-4d0e-9d53-1f6f0a7f9c21";

/** The storage layer as a freshly loaded page gets it: nothing opened or cached yet. */
async function startApp(): Promise<typeof import("@/storage/storageFactory")> {
  vi.resetModules();
  return import("@/storage/storageFactory");
}

/** Makes every read from IndexedDB fail until the returned function is called. */
function breakReads(): () => void {
  const realTransaction = IDBDatabase.prototype.transaction;
  const broken = vi.spyOn(IDBDatabase.prototype, "transaction").mockImplementation(function (
    this: IDBDatabase,
    ...args: Parameters<IDBDatabase["transaction"]>
  ) {
    if (args[1] === "readonly") throw new DOMException("read failed", "UnknownError");
    return realTransaction.apply(this, args);
  });
  return () => broken.mockRestore();
}

describe("storage startup", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal("indexedDB", new IDBFactory());
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("keeps the stored character when reading it fails once", async () => {
    await seedStoredRecord(CHARACTER_STORE, "current", createTestCharacter({ name: "Survivor" }));
    const repairReads = breakReads();

    const duringFailure = await (await startApp()).loadCharacterState(FIRST_CHARACTER_ID);
    repairReads();
    const afterwards = await (await startApp()).loadCharacterState(FIRST_CHARACTER_ID);

    expect(duringFailure).toBeNull();
    expect(afterwards?.name).toBe("Survivor");
  });

  it("falls back to localStorage when the characters cannot be listed", async () => {
    await seedStoredRecord(CHARACTER_STORE, SECOND_ID, createTestCharacter({ name: "Unlisted" }));
    vi.spyOn(IDBObjectStore.prototype, "getAll").mockImplementation(() => {
      throw new DOMException("read failed", "UnknownError");
    });

    expect(await (await startApp()).listStoredCharacters()).toEqual([]);
  });

  it("recreates a database that has no object store and keeps using it", async () => {
    await createEmptyDatabase(CHARACTER_DB_NAME);

    await (
      await startApp()
    ).saveCharacterState(FIRST_CHARACTER_ID, createTestCharacter({ name: "Fresh" }));

    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect((await (await startApp()).loadCharacterState(FIRST_CHARACTER_ID))?.name).toBe("Fresh");
  });

  it("finds what the app stored when it had a single character as the first character's", async () => {
    const character = createTestCharacter({ name: "Original" });
    await seedStoredRecord(CHARACTER_STORE, "current", character);
    await seedStoredRecord(CHARACTER_STORE, "unreadable-backup", "{damaged");
    await seedStoredRecord(FILE_HANDLE_STORE, "lastExportFileHandle", { name: "mine.numenera" });
    const history = new VersionHistoryManager("numenera-version-history-db");
    await history.init();
    const version = await history.saveVersion(character, "first save", DEFAULT_START_MS);

    const storage = await startApp();

    expect(await storage.listStoredCharacters()).toEqual([
      { id: FIRST_CHARACTER_ID, raw: character },
    ]);
    expect(await storage.loadCorruptedCharacterBackups()).toEqual([
      { id: FIRST_CHARACTER_ID, raw: "{damaged" },
    ]);
    expect((await loadPersistedFileHandle(FIRST_CHARACTER_ID))?.name).toBe("mine.numenera");
    const firstHistory = await storage.getVersionHistory(FIRST_CHARACTER_ID);
    expect(await firstHistory.getAllVersions()).toEqual([version]);
  });
});
