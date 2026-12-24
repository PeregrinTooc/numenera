import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { openCharacter } from "@/app/openCharacter";
import { t } from "@/i18n/index";
import { AUTO_SAVE_DEBOUNCE_MS } from "@/services/autoSaveService";
import { SQUASH_DELAY_MS } from "@/services/versionHistoryService";
import type { CharacterId } from "@/storage/characterId";
import {
  clearCharacterState,
  getVersionHistory,
  listStoredCharacters,
  loadCharacterState,
} from "@/storage/storageFactory";
import { persistFileHandle } from "@/storage/fileHandleStore";
import { MockBroadcastChannel } from "../factories/mockBroadcastChannel";
import {
  askToDelete,
  deleteAsAsked,
  find,
  holdHistory,
  listedNames,
  onScreen,
  openList,
  recordedVersions,
  setupApp,
  storeCharacter,
  withTier,
} from "./helpers/appFixture";
import { setupDownloadTest } from "./helpers/exportManagerFixture";
import { nextTick } from "./helpers/testSetup";

describe("deleting a character", () => {
  const app = setupApp();
  let kael: CharacterId;
  let mira: CharacterId;

  beforeEach(async () => {
    const earlier = await listStoredCharacters();
    mira = await storeCharacter("Mira", [1, 2]);
    kael = await storeCharacter("Kael", [1, 2]);
    await openCharacter(app.ctx, kael);
    for (const { id } of earlier) await clearCharacterState(id);
    MockBroadcastChannel.latest().postMessage.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    find("delete-cancel")?.click();
    find("characters-close")?.click();
  });

  async function deleteFromList(id: CharacterId, answer = "delete-confirm"): Promise<void> {
    await openList();
    askToDelete(id);
    await deleteAsAsked(id, answer);
  }

  /** Lets everything run that could still save or record the character. */
  async function letTimePass(): Promise<void> {
    app.clock.advance(SQUASH_DELAY_MS);
    window.dispatchEvent(new Event("pagehide"));
    for (let tick = 0; tick < 5; tick++) await nextTick();
  }

  async function expectGone(id: CharacterId): Promise<void> {
    expect(await loadCharacterState(id)).toBeNull();
    expect(await recordedVersions(id)).toEqual([]);
  }

  it("takes it off the list, which stays open, and off the count", async () => {
    await deleteFromList(mira);

    expect(listedNames()).toEqual(["Kael"]);
    expect(find("characters-button")?.textContent?.trim()).toBe("Characters (1)");
    expect(onScreen().name).toBe("Kael");
    await expectGone(mira);
  });

  it("asks first, naming it and what is lost, with the focus on Cancel", async () => {
    await openList();
    askToDelete(mira);

    const question = find("delete-character-modal")!;
    expect(question.textContent).toContain("Mira");
    expect(question.textContent).toContain(t("characters.delete.message"));
    expect(document.activeElement).toBe(find("delete-cancel"));
  });

  it("keeps it on Escape", async () => {
    await openList();
    askToDelete(mira);

    find("delete-cancel")!.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true })
    );
    await nextTick();

    expect(find("delete-character-modal")).toBeNull();
    expect(listedNames()).toEqual(["Kael", "Mira"]);
    expect((await loadCharacterState(mira))?.name).toBe("Mira");
  });

  it.each([
    ["not saved yet", 0],
    ["being saved", AUTO_SAVE_DEBOUNCE_MS],
    ["being recorded", SQUASH_DELAY_MS],
  ])("does not bring the open one back with an edit that is %s", async (_, elapsed) => {
    await openList();
    app.ctx.characterStore.edit(withTier(5));
    app.clock.advance(elapsed);

    askToDelete(kael);
    await deleteAsAsked(kael);
    await letTimePass();

    expect(onScreen().name).toBe("Mira");
    expect(listedNames()).toEqual(["Mira"]);
    await expectGone(kael);
    expect((await loadCharacterState(mira))?.tier).toBe(2);
    expect(await recordedVersions(mira)).toEqual(["Mira 1", "Mira 2"]);
  });

  it("drops an edit made while the next character is being opened", async () => {
    const release = await holdHistory(mira);
    await openList();
    askToDelete(kael);
    const deleted = deleteAsAsked(kael);
    await nextTick();
    app.ctx.characterStore.edit(withTier(6));
    app.clock.advance(AUTO_SAVE_DEBOUNCE_MS);
    await release();
    await deleted;
    await letTimePass();

    expect(onScreen().name).toBe("Mira");
    await expectGone(kael);
  });

  it("does not bring it back with a version still being restored", async () => {
    find("version-nav-backward")!.click();
    await vi.waitFor(() => expect(find("version-restore-button")).not.toBeNull());
    await openList();
    askToDelete(kael);
    find("version-restore-button")!.click();
    await deleteAsAsked(kael);
    await letTimePass();

    await expectGone(kael);
  });

  it("reports a restore that finds the history closed by the deletion", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    find("version-nav-backward")!.click();
    await vi.waitFor(() => expect(find("version-restore-button")).not.toBeNull());
    (await getVersionHistory(kael)).close();

    find("version-restore-button")!.click();

    await vi.waitFor(() =>
      expect(consoleError).toHaveBeenCalledWith("Failed to restore the version:", expect.any(Error))
    );
  });

  it("exports it with the edit just made, as a download even if it has a file, then deletes it", async () => {
    const { downloads, contentOf } = setupDownloadTest();
    const picker = vi.fn();
    window.showSaveFilePicker = picker;
    await persistFileHandle(mira, { name: "mira.numenera" } as FileSystemFileHandle);
    await openCharacter(app.ctx, mira);
    await openList();
    app.ctx.characterStore.edit(withTier(5));

    askToDelete(mira);
    await deleteAsAsked(mira, "delete-export");
    delete window.showSaveFilePicker;

    expect(picker).not.toHaveBeenCalled();
    expect(downloads).toHaveLength(1);
    expect(JSON.parse(await contentOf(downloads[0])).character).toMatchObject({
      name: "Mira",
      tier: 5,
    });
    await expectGone(mira);
  });

  it("deletes nothing when the export fails, and says so", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const alert = vi.spyOn(window, "alert").mockImplementation(() => undefined);
    vi.spyOn(URL, "createObjectURL").mockImplementation(() => {
      throw new Error("no download");
    });
    await openList();
    askToDelete(kael);
    find("delete-export")!.click();
    await vi.waitFor(() => expect(find("delete-character-modal")).toBeNull());

    expect(alert.mock.calls[0][0]).toContain("The character was not deleted");
    expect(onScreen()).toEqual({ name: "Kael", versions: "Version 2 of 2" });
    expect(await recordedVersions(kael)).toEqual(["Kael 1", "Kael 2"]);
    expect((await loadCharacterState(kael))?.tier).toBe(2);
  });

  it("leaves a blank character when it was the last one", async () => {
    await clearCharacterState(mira);

    await deleteFromList(kael);

    expect(onScreen()).toEqual({ name: "", versions: null });
    expect(listedNames()).toEqual(["Unnamed character"]);
    await expectGone(kael);
  });

  describe("when the storage is full", () => {
    beforeEach(() => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(() => {
        throw new DOMException("full", "QuotaExceededError");
      });
    });

    it("deletes the open one, whose edits cannot be saved", async () => {
      app.ctx.characterStore.edit(withTier(5));
      app.clock.advance(AUTO_SAVE_DEBOUNCE_MS);
      await nextTick();
      expect(find("save-indicator")?.textContent).toContain(t("autoSave.storageFull"));

      await deleteFromList(kael);
      vi.restoreAllMocks();
      await letTimePass();

      expect(onScreen().name).toBe("Mira");
      expect(find("save-indicator")?.textContent).not.toContain(t("autoSave.storageFull"));
      await expectGone(kael);
    });

    it("exports and deletes another one, whatever becomes of the open one", async () => {
      const { downloads } = setupDownloadTest();
      app.ctx.characterStore.edit(withTier(5));

      await deleteFromList(mira, "delete-export");

      expect(downloads.map(({ filename }) => filename)).toEqual(["mira.numenera"]);
      await expectGone(mira);
      expect(app.ctx.characterStore.get().tier).toBe(5);
    });
  });

  it("says so when it could not be deleted, and keeps it in the list", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const alert = vi.spyOn(window, "alert").mockImplementation(() => undefined);
    vi.spyOn(IDBObjectStore.prototype, "delete").mockImplementation(() => {
      throw new DOMException("broken", "UnknownError");
    });

    await openList();
    askToDelete(mira);
    find("delete-confirm")!.click();
    await vi.waitFor(() => expect(alert).toHaveBeenCalledOnce());

    expect(alert.mock.calls[0][0]).toContain("The character was not deleted");
    expect(listedNames()).toEqual(["Kael", "Mira"]);
    expect(MockBroadcastChannel.latest().posted("character-deleted")).toEqual([]);
  });

  it("tells the other tabs once it is gone and what follows it is stored", async () => {
    await clearCharacterState(mira);
    const storedWhenTold: ReturnType<typeof listStoredCharacters>[] = [];
    MockBroadcastChannel.latest().postMessage.mockImplementation(({ type }: { type: string }) => {
      if (type === "character-deleted") storedWhenTold.push(listStoredCharacters());
    });

    await deleteFromList(kael);

    expect(MockBroadcastChannel.latest().posted("character-deleted")).toEqual([
      expect.objectContaining({ characterId: kael, characterName: "Kael" }),
    ]);
    const [stored] = await Promise.all(storedWhenTold);
    expect(stored.map(({ id }) => id)).toEqual([app.ctx.openCharacter?.id]);
  });
});
