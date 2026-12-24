import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { openCharacter } from "@/app/openCharacter";
import { changeLanguage } from "@/i18n/index";
import type { CharacterId } from "@/storage/characterId";
import { persistFileHandle } from "@/storage/fileHandleStore";
import { FILE_HANDLES_DB_NAME } from "@/storage/storageConstants";
import { loadCharacterState } from "@/storage/storageFactory";
import { MockBroadcastChannel } from "../factories/mockBroadcastChannel";
import {
  connectStoreHold,
  find,
  onScreen,
  recordedVersions,
  setupApp,
  storeCharacter,
  storedTier,
  withTier,
} from "./helpers/appFixture";
import { enterBackForwardCache, returnFromBackForwardCache } from "./helpers/pageLifecycle";
import { nextTick } from "./helpers/testSetup";

describe("what the app listens to follows the open character", () => {
  beforeAll(() => {
    window.showSaveFilePicker = vi.fn();
  });
  const app = setupApp();
  let kael: CharacterId;
  let mira: CharacterId;

  beforeEach(async () => {
    kael = await storeCharacter("Kael", [1, 2]);
    mira = await storeCharacter("Mira", [3]);
    await openCharacter(app.ctx, kael);
  });

  function press(key: string): void {
    document.body.dispatchEvent(
      new KeyboardEvent("keydown", { key, ctrlKey: true, bubbles: true, cancelable: true })
    );
  }

  function otherTabRecords(characterId: CharacterId): void {
    MockBroadcastChannel.latest().receive({
      type: "version-saved",
      tabId: "other-tab",
      etag: "other-etag",
      timestamp: app.clock.now(),
      characterId,
    });
  }

  it("undo does not reach the edits of the character left", async () => {
    app.ctx.characterStore.edit(withTier(5));
    await openCharacter(app.ctx, mira);

    press("z");
    await nextTick();

    expect(onScreen().name).toBe("Mira");
    expect(app.ctx.characterStore.get().tier).toBe(3);
  });

  it("undo and redo work on the character opened", async () => {
    await openCharacter(app.ctx, mira);
    app.ctx.characterStore.edit(withTier(4));

    press("z");
    expect(app.ctx.characterStore.get().tier).toBe(3);
    press("y");
    expect(app.ctx.characterStore.get().tier).toBe(4);
  });

  it("leaving the page saves the character opened", async () => {
    await openCharacter(app.ctx, mira);
    app.ctx.characterStore.edit(withTier(4));

    enterBackForwardCache();
    returnFromBackForwardCache();

    await vi.waitFor(async () => expect(await storedTier(mira)).toBe(4));
    expect(await storedTier(kael)).toBe(2);
  });

  it("hiding the tab saves at once, without waiting for the pause after an edit", async () => {
    app.ctx.characterStore.edit(withTier(4));

    vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    document.dispatchEvent(new Event("visibilitychange"));
    vi.restoreAllMocks();

    await vi.waitFor(async () => expect(await storedTier(kael)).toBe(4));
  });

  it("turning to another window saves the text just typed, which its field gives up first", async () => {
    const notes = find("character-notes") as HTMLTextAreaElement;
    notes.focus();
    notes.value = "Met Mira";

    notes.blur();
    window.dispatchEvent(new Event("blur"));

    await vi.waitFor(async () =>
      expect((await loadCharacterState(kael))?.textFields.notes).toBe("Met Mira")
    );
  });

  it("changing the language keeps the open character, unsaved edits included", async () => {
    await openCharacter(app.ctx, mira);
    app.ctx.characterStore.edit(withTier(5));

    await changeLanguage("de");
    await nextTick();
    const shown = { ...onScreen(), tier: app.ctx.characterStore.get().tier };
    await changeLanguage("en");

    expect(shown).toEqual({ name: "Mira", versions: null, tier: 5 });
  });

  it("a version another tab recorded of the character left raises no conflict", async () => {
    const onConflict = vi.fn();
    window.addEventListener("version-conflict", onConflict);
    otherTabRecords(kael);
    await openCharacter(app.ctx, mira);

    app.ctx.characterStore.edit(withTier(4));

    window.removeEventListener("version-conflict", onConflict);
    expect(onConflict).not.toHaveBeenCalled();
  });

  it("an edit of the character opened conflicts with a version another tab records", async () => {
    const onConflict = vi.fn();
    window.addEventListener("version-conflict", onConflict);
    await openCharacter(app.ctx, mira);
    app.ctx.characterStore.edit(withTier(4));

    otherTabRecords(mira);

    window.removeEventListener("version-conflict", onConflict);
    expect(onConflict).toHaveBeenCalledOnce();
  });

  it("Quick Export is offered only for the character that has a file, however late it is known", async () => {
    await persistFileHandle(mira, { name: "mira.numenera" } as FileSystemFileHandle);

    const files = await connectStoreHold(FILE_HANDLES_DB_NAME, "handles");
    files.hold();

    await openCharacter(app.ctx, mira);
    expect(find("quick-export-button")).toBeNull();
    await files.release();
    await vi.waitFor(() => expect(find("quick-export-button")).not.toBeNull());
    await openCharacter(app.ctx, kael);

    expect(find("quick-export-button")).toBeNull();
    expect(find("export-button")).not.toBeNull();
  });

  it("the test hooks act on the character opened", async () => {
    await openCharacter(app.ctx, mira);

    expect((await window.__testStorage?.loadCharacterState())?.name).toBe("Mira");
    expect(await window.__testVersionHistory?.getAllVersions()).toHaveLength(1);
    expect(await recordedVersions(mira)).toEqual(["Mira 3"]);
    expect(window.__versionHistoryService).toBe(app.ctx.openCharacter?.history?.service);
  });
});
