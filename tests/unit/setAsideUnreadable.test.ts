import { afterEach, describe, expect, it, vi } from "vitest";
import { setAsideUnreadable } from "@/app/setAsideUnreadable";
import { listStoredCharacters, loadCorruptedCharacterBackups } from "@/storage/storageFactory";
import { CHARACTER_STORE, seedStoredRecord } from "./helpers/seedStoredRecord";

describe("a damaged character in IndexedDB that is copied but cannot be removed", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("stays where it is, and the next load moves it without a second copy", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    await seedStoredRecord(CHARACTER_STORE, "mira", "{mira");
    vi.spyOn(IDBObjectStore.prototype, "delete").mockImplementationOnce(() => {
      throw new DOMException("delete failed", "UnknownError");
    });

    expect(await setAsideUnreadable(await listStoredCharacters())).toEqual([]);
    expect(await listStoredCharacters()).toEqual([{ id: "mira", raw: "{mira" }]);

    expect(await setAsideUnreadable(await listStoredCharacters())).toEqual(["mira"]);
    expect(await listStoredCharacters()).toEqual([]);
    expect(await loadCorruptedCharacterBackups()).toEqual([{ id: "mira", raw: "{mira" }]);
  });
});
