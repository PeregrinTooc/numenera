import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { openCharacter } from "@/app/openCharacter";
import type { CharacterId } from "@/storage/characterId";
import { VERSION_HISTORY_DB_NAME } from "@/storage/storageConstants";
import type { CharacterVersion } from "@/types/versionHistory";
import { createTestCharacter } from "../factories/character";
import { MockBroadcastChannel } from "../factories/mockBroadcastChannel";
import { find, onScreen, setupApp, storeCharacter, withTier } from "./helpers/appFixture";
import { nextTick } from "./helpers/testSetup";

describe("versions of a character that is being opened", () => {
  const app = setupApp();
  let mira: CharacterId;
  const onConflict = vi.fn();

  beforeEach(async () => {
    mira = await storeCharacter("Mira");
    await openCharacter(app.ctx, await storeCharacter("Kael"));
    window.addEventListener("version-conflict", onConflict);
  });

  afterEach(() => {
    window.removeEventListener("version-conflict", onConflict);
    onConflict.mockReset();
    find("newer-version-dismiss")?.click();
  });

  /** What another tab does when it records a version of Mira: write it, then tell the others. */
  async function connectOtherTab(): Promise<() => void> {
    const open = indexedDB.open(`${VERSION_HISTORY_DB_NAME}-${mira}`);
    await new Promise((resolve) => (open.onsuccess = resolve));
    const version: CharacterVersion = {
      id: "from the other tab",
      character: createTestCharacter({ name: "Mira", tier: 6 }),
      timestamp: app.clock.now(),
      description: "tier 6",
      etag: "other-etag",
    };
    return () => {
      open.result.transaction("versions", "readwrite").objectStore("versions").put(version);
      MockBroadcastChannel.latest().receive({
        type: "version-saved",
        tabId: "other-tab",
        characterId: mira,
        etag: version.etag,
        timestamp: version.timestamp,
      });
    };
  }

  it("offers one that another tab records before the character is on screen", async () => {
    const recordInOtherTab = await connectOtherTab();
    // The last thing before the switch, when Mira has been loaded, is to finish what is typed
    const notes = find("character-notes") as HTMLTextAreaElement;
    notes.focus();
    notes.addEventListener("blur", recordInOtherTab, { once: true });

    await openCharacter(app.ctx, mira);

    expect(onScreen().name).toBe("Mira");
    await vi.waitFor(() => expect(find("newer-version-banner")).not.toBeNull());
    app.ctx.characterStore.edit(withTier(4));
    expect(onConflict).toHaveBeenCalledOnce();
  });

  it("offers nothing when no other tab has recorded one", async () => {
    await openCharacter(app.ctx, mira);
    await nextTick();

    expect(find("newer-version-banner")).toBeNull();
  });
});
