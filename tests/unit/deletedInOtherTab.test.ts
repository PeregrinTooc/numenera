import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { openCharacter } from "@/app/openCharacter";
import { NEW_CHARACTER } from "@/data/mockCharacters";
import { AUTO_SAVE_DEBOUNCE_MS } from "@/services/autoSaveService";
import { SQUASH_DELAY_MS } from "@/services/versionHistoryService";
import type { CharacterId } from "@/storage/characterId";
import { lastOpenedCharacters } from "@/storage/lastOpenedCharacter";
import {
  clearCharacterState,
  getVersionHistory,
  listStoredCharacters,
  loadCharacterState,
  saveCharacterState,
} from "@/storage/storageFactory";
import { MockBroadcastChannel } from "../factories/mockBroadcastChannel";
import {
  askToDelete,
  find,
  holdHistory,
  inRow,
  listedNames,
  onScreen,
  openList,
  recordedVersions,
  setupApp,
  storeCharacter,
  withTier,
} from "./helpers/appFixture";
import { nextTick } from "./helpers/testSetup";

describe("a character is deleted in another tab", () => {
  const app = setupApp();
  let kael: CharacterId;
  let mira: CharacterId;

  beforeEach(async () => {
    const earlier = await listStoredCharacters();
    mira = await storeCharacter("Mira", [1, 2]);
    kael = await storeCharacter("Kael", [1, 2]);
    await openCharacter(app.ctx, kael);
    for (const { id } of earlier) await clearCharacterState(id);
  });

  afterEach(() => {
    find("character-deleted-notice-dismiss")?.click();
    find("characters-close")?.click();
  });

  async function deleteInOtherTab(id: CharacterId): Promise<void> {
    await clearCharacterState(id);
    await (await getVersionHistory(id)).clear();
  }

  function tellThisTab(characterId: CharacterId, characterName: string): void {
    MockBroadcastChannel.latest().receive({
      type: "character-deleted",
      tabId: "other-tab",
      characterId,
      characterName,
    });
  }

  function told(): Promise<void> {
    return vi.waitFor(() => expect(find("character-deleted-notice")).not.toBeNull());
  }

  async function expectGone(id: CharacterId): Promise<void> {
    app.clock.advance(SQUASH_DELAY_MS);
    window.dispatchEvent(new Event("beforeunload"));
    for (let tick = 0; tick < 5; tick++) await nextTick();
    expect(await loadCharacterState(id)).toBeNull();
    expect(await recordedVersions(id)).toEqual([]);
  }

  it("shows the first of the others instead, and says why until that is dismissed", async () => {
    await deleteInOtherTab(kael);
    tellThisTab(kael, "Kael");
    await told();

    expect(onScreen()).toEqual({ name: "Mira", versions: "Version 2 of 2" });
    expect(find("character-deleted-notice")?.textContent).toContain("Kael");
    expect(lastOpenedCharacters()).toEqual([mira, mira]);

    find("character-deleted-notice-dismiss")!.click();
    expect(find("character-deleted-notice")).toBeNull();
  });

  it("stays on another character, and only counts one less", async () => {
    app.ctx.characterStore.edit(withTier(5));
    await deleteInOtherTab(mira);
    tellThisTab(mira, "Mira");

    await vi.waitFor(() =>
      expect(find("characters-button")?.textContent?.trim()).toBe("Characters (1)")
    );
    expect(find("character-deleted-notice")).toBeNull();
    expect(onScreen().name).toBe("Kael");
    expect(app.ctx.characterStore.get().tier).toBe(5);
  });

  it.each([
    ["is not saved yet", 0],
    ["is being saved", AUTO_SAVE_DEBOUNCE_MS],
    ["is being recorded", SQUASH_DELAY_MS],
  ])("does not bring it back with an edit that %s", async (_, elapsed) => {
    await deleteInOtherTab(kael);
    app.ctx.characterStore.edit(withTier(5));
    app.clock.advance(elapsed);
    tellThisTab(kael, "Kael");
    await told();

    expect(onScreen().name).toBe("Mira");
    await expectGone(kael);
    expect((await loadCharacterState(mira))?.tier).toBe(2);
  });

  it("removes what this tab saved between the deletion and hearing of it", async () => {
    await deleteInOtherTab(kael);
    app.ctx.characterStore.edit(withTier(5));
    await openCharacter(app.ctx, mira);
    expect(await loadCharacterState(kael)).not.toBeNull();

    tellThisTab(kael, "Kael");

    await vi.waitFor(async () => expect(await loadCharacterState(kael)).toBeNull());
    await expectGone(kael);
  });

  it("leaves it also when it was still being opened", async () => {
    await openCharacter(app.ctx, mira);
    const release = await holdHistory(kael);
    const opened = openCharacter(app.ctx, kael);
    await nextTick();
    await clearCharacterState(kael);
    tellThisTab(kael, "Kael");
    await release();
    await opened;
    await told();

    expect(onScreen().name).toBe("Mira");
    await expectGone(kael);
  });

  it("opens the blank character the other tab has left, instead of adding one more", async () => {
    await clearCharacterState(mira);
    const blank = crypto.randomUUID();
    await saveCharacterState(blank, NEW_CHARACTER);
    await deleteInOtherTab(kael);

    tellThisTab(kael, "Kael");
    await told();

    expect(app.ctx.openCharacter?.id).toBe(blank);
    expect((await listStoredCharacters()).map(({ id }) => id)).toEqual([blank]);
  });

  it("closes a dialog that would change the deleted character", async () => {
    find("character-name")!.click();
    expect(find("edit-modal")).not.toBeNull();

    await deleteInOtherTab(kael);
    tellThisTab(kael, "Kael");
    await told();

    expect(find("edit-modal")).toBeNull();
  });

  it("takes it off a list that is on screen, and marks the one shown now", async () => {
    await openList();
    await deleteInOtherTab(kael);
    tellThisTab(kael, "Kael");

    await vi.waitFor(() => expect(listedNames()).toEqual(["Mira"]));
    expect(inRow(mira, "character-open").getAttribute("aria-current")).toBe("true");
  });

  describe("while a question is on top of the list", () => {
    let zed: CharacterId;

    beforeEach(async () => {
      zed = await storeCharacter("Zed");
      await openList();
    });

    afterEach(() => {
      find("delete-cancel")?.click();
    });

    async function deleteElsewhere(id: CharacterId, name: string): Promise<void> {
      await deleteInOtherTab(id);
      tellThisTab(id, name);
      await vi.waitFor(() => expect(inRow(id, "character-open")).toBeNull());
    }

    function pressEscape(): void {
      document.activeElement!.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true })
      );
    }

    it("leaves the focus there, so that Escape answers the question", async () => {
      askToDelete(zed);
      await deleteElsewhere(kael, "Kael");
      expect(document.activeElement).toBe(find("delete-cancel"));

      pressEscape();

      await vi.waitFor(() => expect(find("delete-character-modal")).toBeNull());
      expect(listedNames()).toEqual(["Mira", "Zed"]);
    });

    it("does not take the focus to the list either when nothing has it", async () => {
      askToDelete(zed);
      find("delete-cancel")!.blur();

      await deleteElsewhere(kael, "Kael");

      expect(find("characters-modal")!.contains(document.activeElement)).toBe(false);
    });

    it.each([
      ["the open one", () => kael, "Kael"],
      ["another one", () => zed, "Zed"],
    ])("takes the question away with the character it is about, %s", async (_, asked, name) => {
      askToDelete(asked());
      await deleteElsewhere(asked(), name);

      expect(find("delete-character-modal")).toBeNull();
      expect(find("characters-modal")!.contains(document.activeElement)).toBe(true);
    });
  });

  it("takes it off the list when it is tapped before this tab has heard of it", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    await openList();
    await deleteInOtherTab(mira);

    inRow(mira, "character-open").click();

    await vi.waitFor(() => expect(listedNames()).toEqual(["Kael"]));
    vi.restoreAllMocks();
    expect(onScreen().name).toBe("Kael");
  });

  it("goes on to the next one when that is deleted as well", async () => {
    const zed = await storeCharacter("Zed");
    await deleteInOtherTab(kael);
    await deleteInOtherTab(mira);
    tellThisTab(kael, "Kael");
    tellThisTab(mira, "Mira");
    await told();
    await app.ctx.lastOpening;

    expect(app.ctx.openCharacter?.id).toBe(zed);
  });
});
