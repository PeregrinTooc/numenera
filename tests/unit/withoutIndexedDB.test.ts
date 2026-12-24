import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { AppContext } from "@/app/appContext";
import { bootstrap } from "@/app/bootstrap";
import { createApp } from "@/app/createApp";
import { deleteCharacter } from "@/app/deleteCharacter";
import { openCharacter } from "@/app/openCharacter";
import { FULL_CHARACTER } from "@/data/mockCharacters";
import { loadCharacterState, saveCharacterState } from "@/storage/storageFactory";
import { createTestCharacter } from "../factories/character";
import { installMockBroadcastChannel } from "../factories/mockBroadcastChannel";
import { onScreen, storedTier, withTier } from "./helpers/appFixture";

describe("a browser whose IndexedDB never answers", () => {
  let ctx: AppContext;

  beforeAll(async () => {
    vi.useFakeTimers();
    vi.stubGlobal("indexedDB", { open: () => ({}) });
    vi.spyOn(console, "error").mockImplementation(() => {});
    installMockBroadcastChannel();
    localStorage.clear();
    document.body.innerHTML = '<div id="app"></div>';
    ctx = createApp();
    void bootstrap(ctx);
    await vi.advanceTimersByTimeAsync(1000);
  });

  afterAll(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("still shows a character, without versions", () => {
    expect(onScreen()).toEqual({ name: FULL_CHARACTER.name, versions: null });
    expect(window.__bootComplete).toBe(true);
  });

  it("keeps the edits of each character apart", async () => {
    await saveCharacterState("kael", createTestCharacter({ name: "Kael", tier: 1 }));
    await saveCharacterState("mira", createTestCharacter({ name: "Mira", tier: 2 }));

    await openCharacter(ctx, "kael");
    ctx.characterStore.edit(withTier(5));
    await openCharacter(ctx, "mira");

    expect(onScreen().name).toBe("Mira");
    expect(await storedTier("kael")).toBe(5);
    expect(await storedTier("mira")).toBe(2);
  });

  it("deletes a character", async () => {
    await saveCharacterState("zed", createTestCharacter({ name: "Zed" }));
    await openCharacter(ctx, "zed");

    await deleteCharacter(ctx, { id: "zed", name: "Zed" });

    expect(onScreen().name).not.toBe("Zed");
    expect(await loadCharacterState("zed")).toBeNull();
  });

  it("keeps a character on screen that cannot be deleted, and rejects", async () => {
    await saveCharacterState("zoe", createTestCharacter({ name: "Zoe" }));
    await openCharacter(ctx, "zoe");
    const remove = vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw new DOMException("refused", "SecurityError");
    });

    await expect(deleteCharacter(ctx, { id: "zoe", name: "Zoe" })).rejects.toThrow("refused");
    remove.mockRestore();

    expect(onScreen().name).toBe("Zoe");
    expect((await loadCharacterState("zoe"))?.name).toBe("Zoe");
  });
});
