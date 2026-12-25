import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ConflictMessage } from "@/services/crossTabChannel";
import { createTestCharacter } from "../factories/character";
import { createMockHandle } from "./helpers/exportManagerFixture";

type CharacterNamesModule = typeof import("@/characters/characterNames");

/** What a page that loads now takes for the open character. */
async function loadPage(): Promise<CharacterNamesModule> {
  vi.resetModules();
  return import("@/characters/characterNames");
}

/** A tab opened later: it shares the device with this one, but not the tab's own storage. */
function openNewTab(): Promise<CharacterNamesModule> {
  window.sessionStorage.clear();
  return loadPage();
}

describe("the open character", () => {
  beforeEach(() => {
    localStorage.clear();
    window.sessionStorage.clear();
  });

  afterEach(() => vi.restoreAllMocks());

  it("is the one from before there were several, until another is opened", async () => {
    const page = await loadPage();

    expect(page.openCharacterId).toBe("current");
  });

  it("is the one chosen in this tab", async () => {
    const page = await loadPage();

    page.openNextTime("mira");

    expect((await loadPage()).openCharacterId).toBe("mira");
  });

  it("is the one last opened on the device in a new tab", async () => {
    const page = await loadPage();

    page.openNextTime("mira");

    expect((await openNewTab()).openCharacterId).toBe("mira");
  });

  it("stays when another tab opens a different one", async () => {
    await loadPage();
    const tab = { ...window.sessionStorage };
    const otherPage = await openNewTab();

    otherPage.openNextTime("mira");
    window.sessionStorage.clear();
    Object.assign(window.sessionStorage, tab);

    expect((await loadPage()).openCharacterId).toBe("current");
  });

  it("is the first one where the browser blocks its storage", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("blocked", "SecurityError");
    });

    expect((await loadPage()).openCharacterId).toBe("current");
  });

  it("is the chosen one also when the device cannot remember it", async () => {
    const page = await loadPage();
    const setItem = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, key, value) {
      if (this === localStorage) throw new DOMException("full", "QuotaExceededError");
      setItem.call(this, key, value);
    });
    vi.spyOn(console, "warn").mockImplementation(() => {});

    page.openNextTime("mira");

    expect((await loadPage()).openCharacterId).toBe("mira");
  });
});

// Spelled out because data stored under a renamed key is not found again.
describe("the names of the characters' data", () => {
  it("are the old ones for the character from before there were several", async () => {
    const { characterNames, namesOf } = await openNewTab();

    expect(characterNames).toEqual(namesOf("current"));
    expect(characterNames).toEqual({
      recordKey: "current",
      unreadableBackupRecordKey: "unreadable-backup",
      localStorageKey: "numenera-character-state",
      unreadableBackupLocalStorageKey: "numenera-character-unreadable-backup",
      versionHistoryDatabase: "numenera-version-history-db",
      exportFileHandleKey: "lastExportFileHandle",
      tabChannel: "numenera-character-sync",
    });
  });

  it("carry the id for every further one", async () => {
    (await loadPage()).openNextTime("mira");
    const { characterNames, namesOf } = await loadPage();

    expect(characterNames).toEqual(namesOf("mira"));
    expect(characterNames).toEqual({
      recordKey: "mira",
      unreadableBackupRecordKey: "unreadable-backup:mira",
      localStorageKey: "numenera-character-state:mira",
      unreadableBackupLocalStorageKey: "numenera-character-unreadable-backup:mira",
      versionHistoryDatabase: "numenera-version-history-db:mira",
      exportFileHandleKey: "lastExportFileHandle:mira",
      tabChannel: "numenera-character-sync:mira",
    });
  });
});

describe("two characters", () => {
  /** The app's stores as a page that has the character `id` open uses them. */
  async function openPageOf(id: string): Promise<{
    storage: typeof import("@/storage/storageFactory");
    files: typeof import("@/storage/fileHandleStore");
    tabs: typeof import("@/services/crossTabChannel");
  }> {
    (await loadPage()).openNextTime(id);
    vi.resetModules();
    return {
      storage: await import("@/storage/storageFactory"),
      files: await import("@/storage/fileHandleStore"),
      tabs: await import("@/services/crossTabChannel"),
    };
  }

  async function dataOn(page: Awaited<ReturnType<typeof openPageOf>>): Promise<unknown> {
    const history = await page.storage.getVersionHistory();
    return {
      name: (await page.storage.loadCharacterState())?.name,
      versions: (await history.getAllVersions()).map(({ description }) => description),
      unreadable: await page.storage.loadCorruptedCharacterBackup(),
      exportFile: (await page.files.loadPersistedFileHandle())?.name,
    };
  }

  async function storeDataOf(id: string): Promise<void> {
    const { storage, files } = await openPageOf(id);
    const character = createTestCharacter({ name: `Name of ${id}` });
    await storage.saveCharacterState(character);
    await (await storage.getVersionHistory()).saveVersion(character, `Version of ${id}`, 1);
    await storage.saveCorruptedCharacterBackup(`Unreadable ${id}`);
    await files.persistFileHandle(createMockHandle(`${id}.json`));
  }

  it("keep their data, history, unreadable copy and export file apart", async () => {
    await storeDataOf("kael");
    expect(await dataOn(await openPageOf("mira"))).toEqual({
      name: undefined,
      versions: [],
      unreadable: null,
      exportFile: undefined,
    });

    await storeDataOf("mira");

    for (const id of ["kael", "mira"]) {
      expect(await dataOn(await openPageOf(id))).toEqual({
        name: `Name of ${id}`,
        versions: [`Version of ${id}`],
        unreadable: `Unreadable ${id}`,
        exportFile: `${id}.json`,
      });
    }
  });

  it("have tabs that hear only of their own character", async () => {
    const heard: ConflictMessage["characterName"][] = [];
    const { tabs: kael } = await openPageOf("kael");
    const { tabs: mira } = await openPageOf("mira");
    const channels = [
      new kael.CrossTabChannel(({ characterName }) => heard.push(characterName)),
      new mira.CrossTabChannel(() => {}),
      new kael.CrossTabChannel(() => {}),
    ];

    channels[1].broadcast({ type: "version-saved", characterName: "Mira" });
    channels[2].broadcast({ type: "version-saved", characterName: "Kael" });

    await vi.waitFor(() => expect(heard).toContain("Kael"));
    expect(heard).not.toContain("Mira");
    channels.forEach((channel) => channel.close());
  });
});
