import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CHARACTER_DB_NAME, STORAGE_KEY } from "@/storage/storageConstants";
import { createTestCharacter } from "../factories/character";
import { createEmptyDatabase } from "./helpers/indexedDBStorageFixture";
import { seedStoredRecord } from "./helpers/seedStoredRecord";

/** The storage layer as a freshly loaded page gets it: nothing opened or cached yet. */
async function startApp(): Promise<typeof import("@/storage/storageFactory")> {
  vi.resetModules();
  return import("@/storage/storageFactory");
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
    await seedStoredRecord("current", createTestCharacter({ name: "Survivor" }));
    const failingRead = vi.spyOn(IDBObjectStore.prototype, "get").mockImplementation(() => {
      throw new DOMException("read failed", "UnknownError");
    });

    const duringFailure = await (await startApp()).loadCharacterState();
    failingRead.mockRestore();
    const afterwards = await (await startApp()).loadCharacterState();

    expect(duringFailure).toBeNull();
    expect(afterwards?.name).toBe("Survivor");
  });

  it("recreates a database that has no object store and keeps using it", async () => {
    await createEmptyDatabase(CHARACTER_DB_NAME);

    await (await startApp()).saveCharacterState(createTestCharacter({ name: "Fresh" }));

    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect((await (await startApp()).loadCharacterState())?.name).toBe("Fresh");
  });
});
