import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { askAboutUnreadableCharacters } from "@/app/askAboutUnreadable";
import { openInitialCharacter } from "@/app/initialCharacter";
import { listCharacters } from "@/app/storedCharacters";
import { FULL_CHARACTER } from "@/data/mockCharacters";
import { FIRST_CHARACTER_ID, type CharacterId } from "@/storage/characterId";
import { STORAGE_WRITE_FAILED_EVENT } from "@/storage/storageWriteFailure";
import {
  clearCharacterState,
  deleteCorruptedCharacterBackup,
  listStoredCharacters,
  loadCorruptedCharacterBackups,
  saveCharacterState,
} from "@/storage/storageFactory";
import { createTestCharacter } from "../../factories/character";
import { find, onScreen, setupApp } from "./appFixture";
import { setupDownloadTest } from "./exportManagerFixture";

export interface StorageBackend {
  /** Leaves `raw` where the app keeps character `id`, without the app. */
  seed(id: CharacterId, raw: unknown): Promise<void>;
  /** Makes every write fail for lack of space, until vi.restoreAllMocks(). */
  fillUp(): void;
  /** Makes every removal fail, until vi.restoreAllMocks(). */
  refuseRemoval(): void;
}

/** What happens to damaged characters, which must not depend on where they are stored. */
export function describeDamagedCharacters({ seed, fillUp, refuseRemoval }: StorageBackend): void {
  const app = setupApp();

  const loadApp = async (): Promise<void> => {
    await openInitialCharacter(app.ctx);
    await askAboutUnreadableCharacters(app.ctx);
  };
  const storeReadable = (id: CharacterId, name: string): Promise<void> =>
    saveCharacterState(id, createTestCharacter({ name }));
  const storedIds = async (): Promise<CharacterId[]> =>
    (await listStoredCharacters()).map(({ id }) => id).sort();
  /** localStorage keeps every copy as text, so the copies are compared as text. */
  const keptData = async (): Promise<string[]> =>
    (await loadCorruptedCharacterBackups())
      .map(({ raw }) => (typeof raw === "string" ? raw : JSON.stringify(raw)))
      .sort();
  const answer = async (choice: "download" | "discard" | "later"): Promise<void> => {
    find(`unreadable-${choice}-button`)!.click();
    await new Promise((resolve) => setTimeout(resolve));
  };

  beforeEach(async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    localStorage.clear();
    sessionStorage.clear();
    for (const { id } of await listStoredCharacters()) await clearCharacterState(id);
    for (const { id } of await loadCorruptedCharacterBackups()) {
      await deleteCorruptedCharacterBackup(id);
    }
  });

  afterEach(() => {
    vi.restoreAllMocks();
    find("unreadable-modal-backdrop")?.remove();
  });

  describe("setting them aside", () => {
    it.each<[string, unknown]>([
      ["text", "{garbled"],
      ["an array", [{ name: "Mira" }]],
      ["a number", 42],
    ])("keeps %s as it was and leaves the readable characters", async (_kind, raw) => {
      await storeReadable("kael", "Kael");
      await storeReadable("zoe", "Zoe");
      await seed("mira", raw);

      await loadApp();

      expect(onScreen().name).toBe("Kael");
      expect((await listCharacters()).map(({ name }) => name)).toEqual(["Kael", "Zoe"]);
      expect(await storedIds()).toEqual(["kael", "zoe"]);
      expect(await keptData()).toEqual([typeof raw === "string" ? raw : JSON.stringify(raw)]);
    });

    it("opens half a character, and leaves what is stored of it alone", async () => {
      const half = { name: "Mira", tier: 4, cyphers: "garbled" };
      await seed("mira", half);

      await loadApp();

      expect(onScreen().name).toBe("Mira");
      expect(await listStoredCharacters()).toEqual([{ id: "mira", raw: half }]);
      expect(await keptData()).toEqual([]);
    });

    it("puts one example in the place of the first when none can be read", async () => {
      await seed("anna", "{anna");
      await seed(FIRST_CHARACTER_ID, "{kael");

      await loadApp();

      expect(onScreen().name).toBe(FULL_CHARACTER.name);
      expect(await storedIds()).toEqual([FIRST_CHARACTER_ID]);
      expect(await keptData()).toEqual(["{anna", "{kael"]);
    });

    it("keeps a copy that is still there when the same character is damaged again", async () => {
      await seed(FIRST_CHARACTER_ID, "{first time");
      await loadApp();
      await answer("later");
      await seed(FIRST_CHARACTER_ID, "{second time");

      await loadApp();

      expect(await keptData()).toEqual(["{first time", "{second time"]);
    });

    it("keeps one copy of data that was copied before but not removed", async () => {
      await storeReadable("kael", "Kael");
      for (const raw of ["{first time", "{second time", "{second time"]) {
        await seed("mira", raw);
        await loadApp();
        await answer("later");
      }

      expect(await keptData()).toEqual(["{first time", "{second time"]);
    });
  });

  describe("when they cannot be copied", () => {
    const reported: Event[] = [];
    const report = (event: Event): void => void reported.push(event);

    beforeEach(() => {
      reported.length = 0;
      window.addEventListener(STORAGE_WRITE_FAILED_EVENT, report);
    });
    afterEach(() => window.removeEventListener(STORAGE_WRITE_FAILED_EVENT, report));

    it("leaves them where they are, says so, and opens a readable one", async () => {
      await storeReadable("kael", "Kael");
      await seed("mira", "{mira");
      fillUp();

      await loadApp();
      vi.restoreAllMocks();

      expect(onScreen().name).toBe("Kael");
      expect(await storedIds()).toEqual(["kael", "mira"]);
      expect(reported).toHaveLength(1);
      expect(find("unreadable-modal")).toBeNull();
    });

    it("does not store the example over them, nor the edits of it", async () => {
      await seed(FIRST_CHARACTER_ID, "{kael");
      fillUp();

      await loadApp();
      vi.restoreAllMocks();
      app.ctx.characterStore.edit((character) => ({ ...character, tier: 6 }));
      await app.ctx.autoSaveService.flush();

      expect(onScreen().name).toBe(FULL_CHARACTER.name);
      expect(await listStoredCharacters()).toContainEqual({
        id: FIRST_CHARACTER_ID,
        raw: "{kael",
      });
    });
  });

  it("does not store the example over one that was copied but cannot be removed", async () => {
    await seed(FIRST_CHARACTER_ID, "{kael");
    refuseRemoval();

    await loadApp();
    vi.restoreAllMocks();

    expect(onScreen().name).toBe(FULL_CHARACTER.name);
    expect(await listStoredCharacters()).toContainEqual({ id: FIRST_CHARACTER_ID, raw: "{kael" });
    expect(await keptData()).toEqual(["{kael"]);
  });

  describe("asking about them", () => {
    beforeEach(async () => {
      await storeReadable("kael", "Kael");
      await seed("zoe", "{zoe");
      await seed("anna", "{anna");
      await seed(FIRST_CHARACTER_ID, "{first");
    });

    it("asks one at a time, the first character's data first, then in a fixed order", async () => {
      const { downloads, contentOf } = setupDownloadTest();
      await loadApp();
      const progress: (string | undefined)[] = [];
      while (find("unreadable-modal")) {
        expect(document.querySelectorAll('[data-testid="unreadable-modal"]')).toHaveLength(1);
        progress.push(find("unreadable-progress")?.textContent?.trim());
        await answer("download");
      }

      expect(progress).toEqual(["1 of 3", "2 of 3", "3 of 3"]);
      expect(await Promise.all(downloads.map(contentOf))).toEqual(["{first", "{anna", "{zoe"]);
      expect(await keptData()).toEqual([]);
    });

    it("names each file after its own character", async () => {
      const { downloads } = setupDownloadTest();
      await loadApp();
      for (let count = 0; count < 3; count++) await answer("download");

      const [first, ...others] = downloads.map(({ filename }) => filename);
      expect(first).toMatch(/^numenera-unreadable-character-\d{4}-\d{2}-\d{2}\.json$/);
      expect(others).toEqual([
        first.replace(".json", "-anna.json"),
        first.replace(".json", "-zoe.json"),
      ]);
    });

    it("goes on to the next after every answer, and asks again about those put off", async () => {
      await loadApp();
      await answer("later");
      await answer("discard");
      await answer("later");
      expect(find("unreadable-modal")).toBeNull();
      expect(await keptData()).toEqual(["{first", "{zoe"]);

      await loadApp();

      expect(find("unreadable-progress")?.textContent?.trim()).toBe("1 of 2");
    });
  });

  it("does not count when there is one to ask about", async () => {
    await seed("mira", "{mira");

    await loadApp();

    expect(find("unreadable-modal")).not.toBeNull();
    expect(find("unreadable-progress")).toBeNull();
  });

  it("asks nothing when nothing is damaged", async () => {
    await storeReadable("kael", "Kael");

    await loadApp();

    expect(find("unreadable-modal")).toBeNull();
  });
}
