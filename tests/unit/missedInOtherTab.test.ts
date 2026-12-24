import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { openCharacter } from "@/app/openCharacter";
import { AUTO_SAVE_DEBOUNCE_MS } from "@/services/autoSaveService";
import { SQUASH_DELAY_MS } from "@/services/versionHistoryService";
import type { CharacterId } from "@/storage/characterId";
import {
  clearCharacterState,
  getVersionHistory,
  listStoredCharacters,
  loadCharacterState,
} from "@/storage/storageFactory";
import { createTestCharacter } from "../factories/character";
import {
  find,
  listedNames,
  onScreen,
  openList,
  recordedVersions,
  setupApp,
  storeCharacter,
  storedTier,
  withTier,
} from "./helpers/appFixture";
import { enterBackForwardCache, returnFromBackForwardCache } from "./helpers/pageLifecycle";
import { nextTick } from "./helpers/testSetup";

describe("what another tab did while this page was in the back/forward cache", () => {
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
    vi.restoreAllMocks();
    find("character-deleted-notice-dismiss")?.click();
    find("newer-version-dismiss")?.click();
    find("characters-close")?.click();
  });

  async function deleteInOtherTab(id: CharacterId): Promise<void> {
    await clearCharacterState(id);
    await (await getVersionHistory(id)).clear();
  }

  function toldOfDeletion(): Promise<void> {
    return vi.waitFor(() => expect(find("character-deleted-notice")).not.toBeNull());
  }

  async function letEverythingFinish(): Promise<void> {
    for (let tick = 0; tick < 5; tick++) await nextTick();
  }

  /** Runs what a browser runs before it turns to the next timer or tap, but no reply of a database. */
  async function finishTask(): Promise<void> {
    for (let step = 0; step < 20; step++) await Promise.resolve();
  }

  it("leaves the open character that was deleted, and says why", async () => {
    enterBackForwardCache();
    await deleteInOtherTab(kael);
    returnFromBackForwardCache();
    await toldOfDeletion();

    expect(find("character-deleted-notice")?.textContent).toContain("Kael");
    expect(onScreen()).toEqual({ name: "Mira", versions: "Version 2 of 2" });
  });

  it("does not bring it back with what is done here right after the return", async () => {
    app.ctx.characterStore.edit(withTier(4));
    enterBackForwardCache();
    await letEverythingFinish();
    await deleteInOtherTab(kael);
    returnFromBackForwardCache();
    await finishTask();
    app.ctx.characterStore.edit(withTier(5));
    app.clock.advance(SQUASH_DELAY_MS);
    await toldOfDeletion();
    await letEverythingFinish();

    expect(await loadCharacterState(kael)).toBeNull();
    expect(await recordedVersions(kael)).toEqual([]);
  });

  it("takes another one off the list that is on screen", async () => {
    await openList();
    enterBackForwardCache();
    await deleteInOtherTab(mira);
    returnFromBackForwardCache();

    await vi.waitFor(() => expect(listedNames()).toEqual(["Kael"]));
    expect(find("character-deleted-notice")).toBeNull();
    expect(onScreen().name).toBe("Kael");
  });

  it("offers a version that was recorded", async () => {
    enterBackForwardCache();
    const history = await getVersionHistory(kael);
    await history.saveVersion(createTestCharacter({ name: "Kael", tier: 6 }), "tier 6", 0);
    returnFromBackForwardCache();

    await vi.waitFor(() => expect(find("newer-version-banner")).not.toBeNull());
  });

  it.each([
    ["the storage is full", () => true],
    ["the character is too large for it", (store: string) => store === "characters"],
  ])("does not take a character for deleted that was never saved, as %s", async (_, isFull) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const realPut = IDBObjectStore.prototype.put;
    vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(function (
      this: IDBObjectStore,
      ...args
    ) {
      if (isFull(this.name)) throw new DOMException("full", "QuotaExceededError");
      return realPut.apply(this, args);
    });
    await openCharacter(app.ctx, crypto.randomUUID(), createTestCharacter({ name: "Zed" }));
    app.ctx.characterStore.edit(withTier(5));
    app.clock.advance(AUTO_SAVE_DEBOUNCE_MS);
    await letEverythingFinish();

    enterBackForwardCache();
    returnFromBackForwardCache();
    await letEverythingFinish();

    expect(onScreen().name).toBe("Zed");
    vi.restoreAllMocks();
    await app.ctx.autoSaveService.flush();
    expect(await storedTier(app.ctx.openCharacter!.id)).toBe(5);
  });
});
