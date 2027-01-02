import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AppContext } from "@/app/appContext";
import type { ManualClock } from "@/services/manualClock";
import { DEFAULT_LAYOUT } from "@/types/layout";
import type { Character } from "@/types/character";
import { SCHEMA_VERSION } from "@/storage/storageConstants";
import { createCharacterWithItems } from "../factories/character";
import { abortWriteTransactions } from "./helpers/abortingTransaction";
import { find, named, openList, setupDeletions, store, tabOn } from "./helpers/charactersPage";
import { setupDownloadTest } from "./helpers/exportManagerFixture";

describe("exporting all characters", () => {
  const { alerts } = setupDeletions();
  let ctx: AppContext;
  let files: ReturnType<typeof setupDownloadTest>;

  /** The app on Kael, who is tier 2 on screen but not yet in storage. */
  beforeEach(async () => {
    window.__useManualClock = true;
    files = setupDownloadTest();
    vi.resetModules();
    const { createAppContext } = await import("@/app/appContext");
    await (await import("@/i18n/index")).initI18n();
    ctx = createAppContext();
    ctx.characterStore.show(named("Kael", { tier: 2 }));
  });

  afterEach(() => {
    delete window.__useManualClock;
    vi.unstubAllEnvs();
  });

  /** Moves the app from Kael as he is to a version that was recorded before. */
  async function showOldVersion(old: Character): Promise<void> {
    const { getVersionHistory } = await import("@/storage/storageFactory");
    const { VersionHistoryService } = await import("@/services/versionHistoryService");
    const { VersionState } = await import("@/services/versionState");
    const latest = ctx.characterStore.get();
    const history = await getVersionHistory();
    await history.saveVersion(old, "Initial state", 1);
    await history.saveVersion(latest, "Edited", 2);
    const service = new VersionHistoryService(history, ctx.clock);
    ctx.versionState = new VersionState(latest, history, service, ctx.clock);
    await ctx.versionState.init();
    ctx.characterStore.show(await ctx.versionState.navigateToVersion(0));
  }

  async function exported(): Promise<Record<string, unknown>> {
    await vi.waitFor(() => expect(files.downloads).toHaveLength(1));
    return JSON.parse(await files.contentOf(files.downloads[0]));
  }

  async function exportedCharacters(): Promise<Character[]> {
    const { characters } = await exported();
    return (characters as { character: Character }[]).map(({ character }) => character);
  }

  it("downloads one file, in which each entry holds what a file for one character does", async () => {
    const mira = named("Mira", { portrait: "data:image/png;,m" });
    await store({ current: named("Kael"), mira });
    await openList();
    expect(find("export-all-button")!.textContent!.trim()).toBe("Export all");

    find("export-all-button")!.click();

    const withLayout = { layout: DEFAULT_LAYOUT, sectionColumns: {} };
    expect(await exported()).toEqual({
      version: "1.0",
      schemaVersion: SCHEMA_VERSION,
      exportDate: "2026-01-15T10:00:00.000Z",
      characters: [
        { character: named("Kael", { tier: 2 }), ...withLayout },
        { character: mira, ...withLayout },
      ],
    });
    expect(alerts).toEqual([]);
    expect(find("characters-modal")).not.toBeNull();
  });

  it("names the file after the day where the user is", async () => {
    vi.stubEnv("TZ", "Pacific/Auckland");
    (ctx.clock as ManualClock).advance(90 * 60_000); // there half past midnight on the 16th
    await openList();

    find("export-all-button")!.click();

    await exported();
    expect(files.downloads[0].filename).toBe("numenera-characters-2026-01-16.numenera");
  });

  it("takes the open character from the screen even if it cannot be stored", async () => {
    await openList();
    abortWriteTransactions(new DOMException("full", "QuotaExceededError"));

    find("export-all-button")!.click();

    expect(await exportedCharacters()).toEqual([named("Kael", { tier: 2 }), named("Mira")]);
    expect(alerts).toEqual([]);
  });

  it("takes the latest state of the open character while an old version is shown", async () => {
    await showOldVersion(named("Kael", { tier: 1 }));
    await openList();

    find("export-all-button")!.click();

    expect((await exportedCharacters())[0].tier).toBe(2);
  });

  it("takes the others as another tab has left them since the list was opened", async () => {
    await openList();
    await store({ mira: named("Mira", { tier: 5 }), zed: named("Zed") });

    find("export-all-button")!.click();

    const characters = await exportedCharacters();
    expect(characters.map(({ name, tier }) => `${name} ${tier}`)).toEqual([
      "Kael 2",
      "Mira 5",
      "Zed 1",
    ]);
  });

  it("writes a file that an import reads back as it was", async () => {
    const mira = createCharacterWithItems({ name: "Mira", portrait: "data:image/png;,m" });
    await store({ mira });
    await openList();
    find("export-all-button")!.click();
    await exported();
    const text = await files.contentOf(files.downloads[0]);
    vi.stubGlobal("showOpenFilePicker", async () => [
      { getFile: async () => ({ text: async () => text }) },
    ]);

    const { importCharacterFromFile } = await import("@/storage/fileStorage");

    expect(await importCharacterFromFile()).toEqual({
      character: named("Kael", { tier: 2 }),
      otherCharacters: [mira],
      isList: true,
      leftOutCount: 0,
      warnings: [],
      repaired: [],
      layout: DEFAULT_LAYOUT,
      hasLayoutDifference: false,
      sectionColumns: {},
    });
  });

  describe("leaves out what cannot be read", () => {
    it.each([
      [["garbled"], "1 character could not be read and is missing from the file."],
      [["garbled", 7], "2 characters could not be read and are missing from the file."],
    ])("and says how many: %j", async (unreadable, message) => {
      await store({ mira: named("Mira"), ...unreadable });
      await openList();

      find("export-all-button")!.click();

      await vi.waitFor(() => expect(alerts).toEqual([message]));
      expect((await exportedCharacters()).map(({ name }) => name)).toEqual(["Kael", "Mira"]);
    });

    it("but exports nothing if the characters cannot be loaded, and can try again", async () => {
      await openList();
      vi.spyOn(IDBObjectStore.prototype, "getAll").mockImplementationOnce(() => {
        throw new DOMException("broken", "UnknownError");
      });

      find("export-all-button")!.click();

      await vi.waitFor(() =>
        expect(alerts).toEqual(["Failed to export character: An unexpected error occurred."])
      );
      expect(files.downloads).toEqual([]);
      find("export-all-button")!.click();
      await exported();
    });
  });

  it("downloads one file on a double click", async () => {
    await openList();

    find("export-all-button")!.click();
    find("export-all-button")!.click();

    await exported();
    await (await tabOn("mira")).loadRawCharacterStates(); // time for a second one
    expect(files.downloads).toHaveLength(1);
  });
});
