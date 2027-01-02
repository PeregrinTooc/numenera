import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ManualClock } from "@/services/manualClock";
import { IndexedDBStorageImpl } from "@/storage/indexedDBStorageImpl";
import { CHARACTER_DB_NAME, STORAGE_KEY } from "@/storage/storageConstants";
import type { Character } from "@/types/character";
import { createTestCharacter } from "../factories/character";
import { createEmptyDatabase } from "./helpers/indexedDBStorageFixture";

/** The storage layer as a freshly loaded page gets it: nothing opened or cached yet. */
async function startApp(): Promise<typeof import("@/storage/storageFactory")> {
  vi.resetModules();
  return import("@/storage/storageFactory");
}

async function storeCharacter(character: Character): Promise<void> {
  const storage = new IndexedDBStorageImpl(new ManualClock());
  await storage.init();
  await storage.save(character);
  storage.close();
}

/** As a browser can do where the user blocks site data: the call itself throws. */
function refuseDatabases(): void {
  vi.spyOn(indexedDB, "open").mockImplementation(() => {
    throw new DOMException("refused", "SecurityError");
  });
}

describe("storage startup", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal("indexedDB", new IDBFactory());
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("keeps the stored character when it cannot be read", async () => {
    await storeCharacter(createTestCharacter({ name: "Survivor" }));
    const failingRead = vi.spyOn(IDBObjectStore.prototype, "get").mockImplementation(() => {
      throw new DOMException("read failed", "UnknownError");
    });

    const duringFailure = await (await startApp()).loadCharacterState();
    failingRead.mockRestore();
    const afterwards = await (await startApp()).loadCharacterState();

    expect(duringFailure).toBeNull();
    expect(afterwards?.name).toBe("Survivor");
  });

  it("does not fall back to localStorage where the characters are in IndexedDB", async () => {
    await (await startApp()).saveCharacterState(createTestCharacter({ name: "Survivor" }));
    vi.spyOn(IDBObjectStore.prototype, "get").mockImplementation(() => {
      throw new DOMException("read failed", "UnknownError");
    });
    const { canLoadCharacters, saveCharacterState } = await startApp();

    expect(await canLoadCharacters()).toBe(false);

    await expect(saveCharacterState(createTestCharacter({ name: "Example" }))).rejects.toThrow();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it("keeps the character in localStorage where the browser refuses to open a database", async () => {
    refuseDatabases();

    await (await startApp()).saveCharacterState(createTestCharacter({ name: "Fallback" }));
    const afterwards = await (await startApp()).loadCharacterState();

    expect(afterwards?.name).toBe("Fallback");
  });

  it("does not fall back either when the browser refuses to open the database that holds them", async () => {
    await (await startApp()).saveCharacterState(createTestCharacter({ name: "Survivor" }));
    refuseDatabases();

    expect(await (await startApp()).canLoadCharacters()).toBe(false);
  });

  it("recreates a database that has no object store and keeps using it", async () => {
    await createEmptyDatabase(CHARACTER_DB_NAME);

    await (await startApp()).saveCharacterState(createTestCharacter({ name: "Fresh" }));
    const afterwards = await (await startApp()).loadCharacterState();

    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(afterwards?.name).toBe("Fresh");
  });
});
