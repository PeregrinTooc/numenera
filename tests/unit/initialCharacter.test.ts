import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { openInitialCharacter } from "@/app/initialCharacter";
import { openCharacter } from "@/app/openCharacter";
import { FULL_CHARACTER } from "@/data/mockCharacters";
import { FIRST_CHARACTER_ID, type CharacterId } from "@/storage/characterId";
import { OPENED_CHARACTER_STORAGE_KEY } from "@/storage/storageConstants";
import { rememberOpenedCharacter } from "@/storage/lastOpenedCharacter";
import {
  clearCharacterState,
  listStoredCharacters,
  loadCorruptedCharacterBackups,
  saveCharacterState,
} from "@/storage/storageFactory";
import { createTestCharacter } from "../factories/character";
import {
  find,
  listedNames,
  onScreen,
  openList,
  setupApp,
  storeCharacter,
} from "./helpers/appFixture";
import { CHARACTER_STORE, seedStoredRecord } from "./helpers/seedStoredRecord";

describe("the character the app opens on", () => {
  const app = setupApp();

  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();
    vi.spyOn(console, "warn").mockImplementation(() => {});
    for (const { id } of await listStoredCharacters()) await clearCharacterState(id);
  });

  it("is the first by name when none was opened before", async () => {
    await storeCharacter("");
    await storeCharacter("Mira");
    await storeCharacter("Kael");

    await openInitialCharacter(app.ctx);

    expect(onScreen().name).toBe("Kael");
  });

  it("is the one opened last on this device, in a new tab", async () => {
    await openCharacter(app.ctx, await storeCharacter("Kael"));
    await openCharacter(app.ctx, await storeCharacter("Mira"));
    sessionStorage.clear();

    await openInitialCharacter(app.ctx);

    expect(onScreen().name).toBe("Mira");
  });

  it("is this tab's own, whatever another tab opened since", async () => {
    await storeCharacter("Kael");
    const mira = await storeCharacter("Mira");
    rememberOpenedCharacter(mira);
    const anotherTabOpens = await storeCharacter("Zoe");
    localStorage.setItem(OPENED_CHARACTER_STORAGE_KEY, anotherTabOpens);

    await openInitialCharacter(app.ctx);

    expect(onScreen().name).toBe("Mira");
  });

  it("is another one when the character opened last is gone", async () => {
    const mira = await storeCharacter("Mira");
    await storeCharacter("Kael");
    rememberOpenedCharacter(mira);
    await clearCharacterState(mira);

    await openInitialCharacter(app.ctx);

    expect(onScreen().name).toBe("Kael");
  });

  it("is the example when nothing is stored", async () => {
    await openInitialCharacter(app.ctx);

    expect(onScreen().name).toBe(FULL_CHARACTER.name);
    expect((await listStoredCharacters()).map(({ id }) => id)).toEqual([FIRST_CHARACTER_ID]);
  });

  it("is the example in place of the only character, when that is unreadable", async () => {
    await seedStoredRecord(CHARACTER_STORE, "damaged", "{raw");

    await openInitialCharacter(app.ctx);

    expect(onScreen().name).toBe(FULL_CHARACTER.name);
    expect(await loadCorruptedCharacterBackups()).toEqual([{ id: "damaged", raw: "{raw" }]);
    expect(await listStoredCharacters()).toEqual([{ id: "damaged", raw: FULL_CHARACTER }]);
  });

  it("is a readable one, also when the one opened last has become unreadable", async () => {
    await seedStoredRecord(CHARACTER_STORE, "damaged", "{raw");
    rememberOpenedCharacter("damaged");
    const mira = await storeCharacter("Mira");

    await openInitialCharacter(app.ctx);

    expect(onScreen().name).toBe("Mira");
    expect((await listStoredCharacters()).map(({ id }) => id)).toEqual([mira]);
  });

  describe("when the one to open fails to open", () => {
    let kael: CharacterId;

    beforeEach(async () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      kael = await storeCharacter("Kael");
      rememberOpenedCharacter(kael);
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    /** Runs `then` once the app has read the list of the characters, before it loads one. */
    function onceListed(then: () => void): void {
      const getAll = IDBObjectStore.prototype.getAll;
      vi.spyOn(IDBObjectStore.prototype, "getAll").mockImplementationOnce(function (
        this: IDBObjectStore
      ) {
        const request = getAll.call(this);
        then();
        return request;
      });
    }

    it("is another one if that cannot be read, and all are in the list", async () => {
      await storeCharacter("Mira");
      const get = IDBObjectStore.prototype.get;
      vi.spyOn(IDBObjectStore.prototype, "get").mockImplementation(function (
        this: IDBObjectStore,
        key
      ) {
        if (key === kael) throw new DOMException("broken", "UnknownError");
        return get.call(this, key);
      });

      await openInitialCharacter(app.ctx);

      expect(onScreen().name).toBe("Mira");
      await openList();
      expect(listedNames()).toEqual(["Kael", "Mira"]);
      find("characters-close")!.click();
    });

    it("is another one if a tab deletes that one meanwhile", async () => {
      await storeCharacter("Mira");
      onceListed(() => void clearCharacterState(kael));

      await openInitialCharacter(app.ctx);

      expect(onScreen().name).toBe("Mira");
    });

    it("is the blank one that a tab leaves which deletes the last one meanwhile", async () => {
      onceListed(() => {
        void saveCharacterState("blank", createTestCharacter({ name: "" }));
        void clearCharacterState(kael);
      });

      await openInitialCharacter(app.ctx);

      expect(onScreen().name).toBe("");
      expect(await listStoredCharacters()).toHaveLength(1);
    });
  });
});
