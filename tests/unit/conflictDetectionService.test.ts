import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { DEFAULT_START_MS, ManualClock } from "@/services/manualClock";
import { ConflictDetectionService, type ConflictDetail } from "@/services/conflictDetectionService";
import { generateETag } from "@/utils/etag";
import { createTestCharacter } from "../factories/character";
import {
  installMockBroadcastChannel,
  MockBroadcastChannel,
} from "../factories/mockBroadcastChannel";

describe("ConflictDetectionService", () => {
  let clock: ManualClock;
  let restoreBroadcastChannel: () => void;
  let conflicts: ConflictDetail[];
  let unrecordedChanges: boolean;
  const onConflict = (event: Event): void => {
    conflicts.push((event as CustomEvent<ConflictDetail>).detail);
  };

  beforeEach(() => {
    clock = new ManualClock();
    restoreBroadcastChannel = installMockBroadcastChannel();
    conflicts = [];
    unrecordedChanges = false;
    window.addEventListener("version-conflict", onConflict);
  });

  afterEach(() => {
    window.removeEventListener("version-conflict", onConflict);
    restoreBroadcastChannel();
    vi.restoreAllMocks();
  });

  function openService(): { service: ConflictDetectionService; channel: MockBroadcastChannel } {
    const service = new ConflictDetectionService(clock, () => unrecordedChanges);
    return { service, channel: MockBroadcastChannel.latest() };
  }

  function otherTabSavesVersion(channel: MockBroadcastChannel, etag = "remote-etag"): void {
    channel.receive({
      type: "version-saved",
      tabId: "other-tab-123",
      etag,
      timestamp: clock.now(),
      characterName: "Remote Character",
    });
  }

  describe("initialization", () => {
    it("should create a BroadcastChannel with correct name", () => {
      const { service, channel } = openService();

      expect(channel.name).toBe("numenera-character-sync");
      service.close();
    });

    it("should broadcast tab-opened message on creation", () => {
      const { service, channel } = openService();

      expect(channel.postMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          type: "tab-opened",
          tabId: expect.any(String),
        })
      );
      service.close();
    });

    it("should generate unique tab IDs", () => {
      const first = openService();
      const second = openService();

      expect(first.channel.tabId).not.toBe(second.channel.tabId);

      first.service.close();
      second.service.close();
    });
  });

  describe("unrecorded changes", () => {
    it("raises no conflict while there are none", () => {
      const { service, channel } = openService();

      otherTabSavesVersion(channel);

      expect(conflicts).toHaveLength(0);
      service.close();
    });

    it("raises a conflict when another tab saves while there are some", () => {
      const { service, channel } = openService();

      unrecordedChanges = true;
      otherTabSavesVersion(channel);

      expect(conflicts).toHaveLength(1);
      service.close();
    });

    it("raises no conflict when another tab saves the character this tab holds", async () => {
      const { service, channel } = openService();
      const held = createTestCharacter({ name: "Held" });
      await service.setCurrentEtag(held);

      unrecordedChanges = true;
      otherTabSavesVersion(channel, await generateETag(held));

      expect(conflicts).toHaveLength(0);
      service.close();
    });

    it("raises no conflict over a newer version while there are still none", () => {
      const { service, channel } = openService();

      otherTabSavesVersion(channel);
      service.checkForStaleState();

      expect(conflicts).toHaveLength(0);
      service.close();
    });
  });

  describe("leaving the page", () => {
    it("tells the other tabs about changes that are not recorded yet", () => {
      const { channel } = openService();

      unrecordedChanges = true;
      window.dispatchEvent(new Event("pagehide"));

      expect(channel.posted("tab-closed")).toHaveLength(1);
    });

    it("tells them nothing without such changes", () => {
      const { channel } = openService();

      window.dispatchEvent(new Event("pagehide"));

      expect(channel.posted("tab-closed")).toHaveLength(0);
    });
  });

  describe("notifyVersionSaved", () => {
    it("should broadcast version-saved message", async () => {
      const { service, channel } = openService();
      const mockCharacter = createTestCharacter({ name: "Test Character" });

      await service.notifyVersionSaved(mockCharacter);

      expect(channel.postMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          type: "version-saved",
          tabId: expect.any(String),
          etag: expect.any(String),
          timestamp: DEFAULT_START_MS,
          characterName: "Test Character",
        })
      );

      service.close();
    });

    it("raises no conflict when another tab saves the character this tab saved last", async () => {
      const { service, channel } = openService();
      const saved = createTestCharacter({ name: "Saved" });
      await service.setCurrentEtag(createTestCharacter({ name: "Original" }));
      await service.notifyVersionSaved(saved);

      unrecordedChanges = true;
      otherTabSavesVersion(channel, await generateETag(saved));

      expect(conflicts).toHaveLength(0);
      service.close();
    });

    it("reports the remote save time when editing starts after a remote save", async () => {
      const { service, channel } = openService();
      await service.setCurrentEtag(createTestCharacter({ name: "Original" }));
      otherTabSavesVersion(channel);
      clock.advance(60_000);

      unrecordedChanges = true;
      service.checkForStaleState();

      expect(conflicts).toHaveLength(1);
      expect(conflicts[0].remoteTimestamp).toBe(DEFAULT_START_MS);
      service.close();
    });
  });
});
