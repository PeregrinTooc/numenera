import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { createAppContext, type AppContext } from "@/app/appContext";
import { registerAppEventListeners } from "@/app/appEvents";
import { initConflictDetection } from "@/app/conflictDetection";
import { VersionHistoryService } from "@/services/versionHistoryService";
import { VersionState } from "@/services/versionState";
import { VersionHistoryManager } from "@/storage/versionHistory";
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

  async function openTab(): Promise<AppContext> {
    const ctx = createAppContext();
    const character = createTestCharacter({ name: "Original" });
    const history = new VersionHistoryManager();
    await history.init();
    const service = new VersionHistoryService(history, ctx.clock);
    const state = new VersionState(character, history, service, ctx.clock);
    ctx.openCharacter = { ...ctx.openCharacter, history: { state, service } };
    registerAppEventListeners(ctx);
    ctx.actions = {
      renderCharacterSheet: async (_character) => undefined,
      updateVersionNavigator: async () => undefined,
    };
    ctx.characterStore.show(character);
    await initConflictDetection(ctx, character);
    return ctx;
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
    ctx.characterStore.replay(ctx.openCharacter.history!.service.undo()!);
    otherTabSaves(ctx);
    expect(conflicts).toBe(0);

    ctx.characterStore.replay(ctx.openCharacter.history!.service.redo()!);

    expect(conflicts).toBe(1);
  });

  it("announces the character that was recorded, not the one on screen", async () => {
    const ctx = await openTab();
    rename(ctx, "Recorded");
    ctx.characterStore.show(createTestCharacter({ name: "Old version" }));

    await ctx.openCharacter.history!.service.forceSquash();

    const channel = MockBroadcastChannel.latest();
    await vi.waitFor(() => expect(channel.posted("version-saved")).toHaveLength(1));
    expect(channel.posted("version-saved")[0].characterName).toBe("Recorded");
  });
});
