import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { openCharacter } from "@/app/openCharacter";
import { SQUASH_DELAY_MS } from "@/services/versionHistoryService";
import { FIRST_CHARACTER_ID, type CharacterId } from "@/storage/characterId";
import { createTestCharacter } from "../factories/character";
import { MockBroadcastChannel } from "../factories/mockBroadcastChannel";
import { find, setupApp, storeCharacter, withTier } from "./helpers/appFixture";

describe("what tabs tell each other names its character", () => {
  const app = setupApp();
  let kael: CharacterId;
  let mira: CharacterId;
  let conflicts: number;
  const countConflict = (): void => {
    conflicts += 1;
  };

  beforeEach(async () => {
    kael = await storeCharacter("Kael");
    mira = await storeCharacter("Mira");
    await openCharacter(app.ctx, kael);
    MockBroadcastChannel.latest().postMessage.mockClear();
    conflicts = 0;
    window.addEventListener("version-conflict", countConflict);
  });

  afterEach(() => {
    window.removeEventListener("version-conflict", countConflict);
  });

  function otherTabRecords(characterId?: CharacterId): void {
    MockBroadcastChannel.latest().receive({
      type: "version-saved",
      tabId: "other-tab",
      etag: "other-etag",
      timestamp: app.clock.now(),
      characterId,
    });
  }

  it("a version of a character this tab does not show conflicts with nothing", () => {
    app.ctx.characterStore.edit(withTier(4));

    otherTabRecords(mira);
    expect(conflicts).toBe(0);

    otherTabRecords(kael);
    expect(conflicts).toBe(1);
  });

  it("a version from a tab with the old app is one of the first character", async () => {
    app.ctx.characterStore.edit(withTier(4));
    otherTabRecords();
    expect(conflicts).toBe(0);

    await openCharacter(app.ctx, FIRST_CHARACTER_ID, createTestCharacter({ name: "Veteran" }));
    app.ctx.characterStore.edit(withTier(4));
    otherTabRecords();
    expect(conflicts).toBe(1);
  });

  it("what is said about a character goes when another one is opened", async () => {
    otherTabRecords(kael);
    app.ctx.characterStore.edit(withTier(4));
    expect(find("newer-version-banner")).not.toBeNull();
    expect(find("conflict-modal")).not.toBeNull();

    await openCharacter(app.ctx, mira);

    expect(find("newer-version-banner")).toBeNull();
    expect(find("conflict-modal")).toBeNull();
  });

  it("a version recorded when leaving a character is announced as one of that character", async () => {
    app.ctx.characterStore.edit(withTier(4));
    await openCharacter(app.ctx, mira);
    app.ctx.characterStore.edit(withTier(5));
    app.clock.advance(SQUASH_DELAY_MS);

    const announced = (): unknown[] =>
      MockBroadcastChannel.latest()
        .posted("version-saved")
        .map(({ characterId, characterName }) => [characterId, characterName]);
    await vi.waitFor(() =>
      expect(announced()).toEqual([
        [kael, "Kael"],
        [mira, "Mira"],
      ])
    );
  });
});
