import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { createAppContext, type AppContext } from "@/app/appContext";
import { registerAppEventListeners } from "@/app/appEvents";
import { initConflictDetection } from "@/app/conflictDetection";
import type { ConflictDetail } from "@/services/conflictDetectionService";
import { VersionHistoryService } from "@/services/versionHistoryService";
import { getVersionHistory } from "@/storage/storageFactory";
import { VersionHistoryManager } from "@/storage/versionHistory";
import { generateETag } from "@/utils/etag";
import { createTestCharacter } from "../factories/character";
import {
  installMockBroadcastChannel,
  MockBroadcastChannel,
} from "../factories/mockBroadcastChannel";
import { store } from "./helpers/charactersPage";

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
    ctx.versionHistoryService = new VersionHistoryService(history, ctx.clock);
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
    ctx.characterStore.replay(ctx.versionHistoryService!.undo()!);
    otherTabSaves(ctx);
    expect(conflicts).toBe(0);

    ctx.characterStore.replay(ctx.versionHistoryService!.redo()!);

    expect(conflicts).toBe(1);
  });

  it("announces the character that was recorded, not the one on screen", async () => {
    const ctx = await openTab();
    rename(ctx, "Recorded");
    ctx.characterStore.show(createTestCharacter({ name: "Old version" }));

    await ctx.versionHistoryService!.forceSquash();

    const channel = MockBroadcastChannel.latest();
    await vi.waitFor(() => expect(channel.posted("version-saved")).toHaveLength(1));
    expect(channel.posted("version-saved")[0].characterName).toBe("Recorded");
  });

  describe("when another tab is closed with changes it has not recorded", () => {
    const original = createTestCharacter({ name: "Original" });
    const changed = createTestCharacter({ name: "Changed there" });
    /** What the user is told, each with the hash of the other state. */
    let told: [how: "offered" | "asked", etag: string][];
    const onOffer = (event: Event): void => {
      told.push(["offered", (event as CustomEvent<{ etag: string }>).detail.etag]);
    };
    const onConflict = (event: Event): void => {
      told.push(["asked", (event as CustomEvent<ConflictDetail>).detail.remoteEtag]);
    };

    beforeEach(async () => {
      told = [];
      window.addEventListener("newer-version-available", onOffer);
      window.addEventListener("version-conflict", onConflict);
      const history = await getVersionHistory();
      await history.clear();
      await history.saveVersion(original, "initial", 0);
    });

    afterEach(() => {
      window.removeEventListener("newer-version-available", onOffer);
      window.removeEventListener("version-conflict", onConflict);
    });

    async function otherTabCloses(
      stored: Record<string, unknown>,
      mayReturn = false
    ): Promise<void> {
      await store(stored);
      MockBroadcastChannel.latest().receive({ type: "tab-closed", tabId: "other-tab", mayReturn });
    }

    async function expectTold(how: "offered" | "asked"): Promise<void> {
      const etag = await generateETag(changed);
      await vi.waitFor(() => expect(told).toEqual([[how, etag]]));
    }

    async function recordedNames(): Promise<string[]> {
      const versions = await (await getVersionHistory()).getAllVersions();
      return versions.map(({ character }) => character.name);
    }

    it("offers what that tab has stored", async () => {
      await openTab();

      await otherTabCloses({ current: changed });

      await expectTold("offered");
    });

    it("asks while an edit here is not recorded yet", async () => {
      const ctx = await openTab();
      rename(ctx, "Edited here");

      await otherTabCloses({ current: changed });

      await expectTold("asked");
    });

    it("says nothing while the latest state of this tab is stored", async () => {
      const ctx = await openTab();
      rename(ctx, "Edited here");

      await otherTabCloses({ current: ctx.characterStore.get() });

      // Any reaction to the first message would come before the one to this
      await otherTabCloses({ current: changed });
      await expectTold("asked");
    });

    it("says nothing about a character that was deleted", async () => {
      await openTab();

      await otherTabCloses({
        current: { ...changed, tier: 6 },
        "deletion-mark": { name: "Original" },
      });
      await otherTabCloses({ "deletion-mark": { name: "Original" } });

      await otherTabCloses({ current: changed });
      await expectTold("offered");
    });

    it("records them in the history", async () => {
      await openTab();

      await otherTabCloses({ current: changed });

      await vi.waitFor(async () =>
        expect(await recordedNames()).toEqual(["Original", "Changed there"])
      );
    });

    it("leaves recording them to a page that may return", async () => {
      await openTab();
      await otherTabCloses({ current: createTestCharacter({ name: "In the cache" }) }, true);
      await vi.waitFor(() => expect(told).toHaveLength(1));

      await otherTabCloses({ current: changed });

      await vi.waitFor(async () =>
        expect(await recordedNames()).toEqual(["Original", "Changed there"])
      );
    });
  });
});
