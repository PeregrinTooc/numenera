import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  charactersAfterReload,
  named,
  setupDeletions,
  tabOn,
  useLocalStorageOnly,
} from "./helpers/charactersPage";

/** The next write of a new character succeeds; after it, replacing one fails. */
function failSecondWrite(): void {
  const { put, add } = IDBObjectStore.prototype;
  // Adding under a name that is taken fails, and the browser then aborts the transaction.
  vi.spyOn(IDBObjectStore.prototype, "put").mockImplementationOnce(put).mockImplementationOnce(add);
}

/** Makes localStorage full once `room` more characters are in it. Undo with `mockRestore`. */
function limitLocalStorage(room: number): { mockRestore: () => void } {
  const { setItem } = Storage.prototype;
  const lengthOf = (items: Record<string, string>): number => Object.values(items).join("").length;
  const limit = lengthOf({ ...localStorage }) + room;
  return vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (
    this: Storage,
    key,
    value
  ) {
    if (lengthOf({ ...localStorage, [key]: value }) > limit) {
      throw new DOMException("full", "QuotaExceededError");
    }
    setItem.call(this, key, value);
  });
}

describe("storing several characters", () => {
  const TEST_HERO = named("Test Hero");
  const NEW_MIRA = named("Mira", {
    tier: 5,
    textFields: { background: "Long ".repeat(200), notes: "" },
  });
  const TO_STORE = [
    { character: TEST_HERO },
    { character: named("Kael", { tier: 6 }), replaces: "current" },
    { character: NEW_MIRA, replaces: "mira" },
  ];
  setupDeletions();

  beforeEach(() => vi.resetModules());

  const storeAll = async (): Promise<string[]> =>
    (await import("@/characters/storedCharacters")).storeCharacters(TO_STORE);

  async function expectNothingStored(): Promise<void> {
    expect(await charactersAfterReload()).toEqual(["Kael (open)", "Mira"]);
    for (const id of ["current", "mira"]) {
      expect((await (await tabOn(id)).loadCharacterState())!.tier).toBe(1);
    }
  }

  it("stores none if one of them fails", async () => {
    failSecondWrite();

    await expect(storeAll()).rejects.toMatchObject({ name: "ConstraintError" });

    await expectNothingStored();
  });

  describe("in localStorage", () => {
    beforeEach(() => useLocalStorageOnly());

    it("stores all of them", async () => {
      await storeAll();

      expect(await charactersAfterReload()).toEqual(["Kael (open)", "Mira", "Test Hero"]);
    });

    it("puts back what was there if one of them has no room", async () => {
      const limited = limitLocalStorage(JSON.stringify(TEST_HERO).length + 100);

      await expect(storeAll()).rejects.toMatchObject({ name: "QuotaExceededError" });

      limited.mockRestore();
      await expectNothingStored();
    });
  });
});
