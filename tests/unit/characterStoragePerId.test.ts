import { beforeEach, describe, expect, it } from "vitest";
import { FIRST_CHARACTER_ID } from "@/storage/characterId";
import type { ICharacterStorage } from "@/storage/ICharacterStorage";
import { LocalStorageImpl } from "@/storage/localStorageImpl";
import type { Character } from "@/types/character";
import { createTestCharacter } from "../factories/character";
import { setupIndexedDBStorage } from "./helpers/indexedDBStorageFixture";

const SECOND_ID = "7d3c0e9a-6f0b-4c57-9a53-0d6c1f2b8e11";
const first = createTestCharacter({ name: "First" });
const second = createTestCharacter({ name: "Second" });

describe("character storage by id", () => {
  const indexedDBFixture = setupIndexedDBStorage();

  describe.each<[string, () => ICharacterStorage]>([
    ["IndexedDB", () => indexedDBFixture.storage],
    ["localStorage", () => new LocalStorageImpl()],
  ])("in %s", (_backend, currentStorage) => {
    let storage: ICharacterStorage;

    beforeEach(async () => {
      storage = currentStorage();
      await storage.clear(SECOND_ID);
      await storage.clearCorruptedBackup(FIRST_CHARACTER_ID);
      await storage.clearCorruptedBackup(SECOND_ID);
    });

    it("lists every stored character with its id", async () => {
      expect(await storage.list()).toEqual([]);

      await storage.save(FIRST_CHARACTER_ID, first);
      await storage.save(SECOND_ID, second);

      const listed = await storage.list();
      expect(listed).toHaveLength(2);
      expect(listed).toContainEqual({ id: FIRST_CHARACTER_ID, raw: first });
      expect(listed).toContainEqual({ id: SECOND_ID, raw: second });
    });

    it("lists nothing for a record without a value, as loading it finds nothing", async () => {
      await storage.save(SECOND_ID, null as unknown as Character);

      expect(await storage.load(SECOND_ID)).toBeNull();
      expect(await storage.list()).toEqual([]);
    });

    it("keeps each character under its own id", async () => {
      await storage.save(FIRST_CHARACTER_ID, first);
      await storage.save(SECOND_ID, second);

      expect(await storage.load(FIRST_CHARACTER_ID)).toEqual(first);
      expect(await storage.load(SECOND_ID)).toEqual(second);
    });

    it("clears one character and leaves the others", async () => {
      await storage.save(FIRST_CHARACTER_ID, first);
      await storage.save(SECOND_ID, second);

      await storage.clear(FIRST_CHARACTER_ID);

      expect(await storage.load(FIRST_CHARACTER_ID)).toBeNull();
      expect(await storage.load(SECOND_ID)).toEqual(second);
    });

    it("keeps one unreadable copy per character", async () => {
      await storage.saveCorruptedBackup(FIRST_CHARACTER_ID, "{first");
      await storage.saveCorruptedBackup(SECOND_ID, "{second");

      const kept = await storage.listCorruptedBackups();
      expect(kept).toHaveLength(2);
      expect(kept).toContainEqual({ id: FIRST_CHARACTER_ID, raw: "{first" });
      expect(kept).toContainEqual({ id: SECOND_ID, raw: "{second" });

      await storage.clearCorruptedBackup(FIRST_CHARACTER_ID);
      expect(await storage.listCorruptedBackups()).toEqual([{ id: SECOND_ID, raw: "{second" }]);
    });

    it("does not list unreadable copies as characters", async () => {
      await storage.save(SECOND_ID, second);
      await storage.saveCorruptedBackup(FIRST_CHARACTER_ID, "{first");
      await storage.saveCorruptedBackup(SECOND_ID, "{second");

      expect(await storage.list()).toEqual([{ id: SECOND_ID, raw: second }]);
    });
  });
});
