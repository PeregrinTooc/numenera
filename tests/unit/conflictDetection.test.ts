import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { createAppContext } from "@/app/appContext";
import { initConflictDetection } from "@/app/conflictDetection";
import { createTestCharacter } from "../factories/character";
import {
  installMockBroadcastChannel,
  MockBroadcastChannel,
} from "../factories/mockBroadcastChannel";

describe("conflict detection in the app", () => {
  let restoreBroadcastChannel: () => void;
  let conflicts: number;
  const countConflict = (): void => {
    conflicts += 1;
  };

  beforeEach(() => {
    restoreBroadcastChannel = installMockBroadcastChannel();
    conflicts = 0;
    window.addEventListener("version-conflict", countConflict);
  });

  afterEach(() => {
    window.removeEventListener("version-conflict", countConflict);
    restoreBroadcastChannel();
  });

  it("warns about another tab's save once the store reports an edit", async () => {
    const ctx = createAppContext();
    const character = createTestCharacter({ name: "Original" });
    ctx.characterStore.show(character);
    await initConflictDetection(ctx, character);

    ctx.characterStore.edit((shown) => ({ ...shown, name: "Edited here" }));
    MockBroadcastChannel.latest().receive({
      type: "version-saved",
      tabId: "other-tab",
      etag: "other-etag",
      timestamp: ctx.clock.now(),
    });

    expect(conflicts).toBe(1);
  });
});
