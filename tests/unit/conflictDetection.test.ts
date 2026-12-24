import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { getOpenCharacter, type AppContext } from "@/app/appContext";
import { registerAppEventListeners } from "@/app/appEvents";
import { registerConflictDetection } from "@/app/conflictDetection";
import { createApp } from "@/app/createApp";
import { openCharacter } from "@/app/openCharacter";
import { CrossTabChannel } from "@/services/crossTabChannel";
import type { VersionHistoryService } from "@/services/versionHistoryService";
import { FIRST_CHARACTER_ID } from "@/storage/characterId";
import { createTestCharacter } from "../factories/character";
import {
  installMockBroadcastChannel,
  MockBroadcastChannel,
} from "../factories/mockBroadcastChannel";

import { find } from "./helpers/appFixture";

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

  async function openTab(): Promise<AppContext> {
    document.body.innerHTML = '<div id="app"></div>';
    const ctx = createApp();
    registerAppEventListeners(ctx);
    await openCharacter(ctx, FIRST_CHARACTER_ID, createTestCharacter({ name: "Original" }));
    registerConflictDetection(ctx, new CrossTabChannel());
    return ctx;
  }

  function historyOf(ctx: AppContext): VersionHistoryService {
    return getOpenCharacter(ctx).history!.service;
  }

  function otherTabSaves(ctx: AppContext): void {
    MockBroadcastChannel.latest().receive({
      type: "version-saved",
      tabId: "other-tab",
      etag: "other-etag",
      timestamp: ctx.clock.now(),
    });
  }

  function rename(ctx: AppContext, name: string): void {
    ctx.characterStore.edit((character) => ({ ...character, name }));
  }

  it("warns about another tab's save while an edit is not recorded yet", async () => {
    const ctx = await openTab();

    rename(ctx, "Edited here");
    otherTabSaves(ctx);

    expect(conflicts).toBe(1);
  });

  it("warns when a redo builds on a state another tab has replaced", async () => {
    const ctx = await openTab();
    rename(ctx, "Edited here");
    ctx.characterStore.replay(historyOf(ctx).undo()!);
    otherTabSaves(ctx);
    expect(conflicts).toBe(0);

    ctx.characterStore.replay(historyOf(ctx).redo()!);

    expect(conflicts).toBe(1);
  });

  it("announces the character that was recorded, not the one on screen", async () => {
    const ctx = await openTab();
    rename(ctx, "Recorded");
    ctx.characterStore.show(createTestCharacter({ name: "Old version" }));

    await historyOf(ctx).forceSquash();

    const channel = MockBroadcastChannel.latest();
    await vi.waitFor(() => expect(channel.posted("version-saved")).toHaveLength(1));
    expect(channel.posted("version-saved")[0].characterName).toBe("Recorded");
    // The navigator is updated last; the test must not end while the app still works on it
    await vi.waitFor(() => expect(find("version-counter")).not.toBeNull());
  });
});
