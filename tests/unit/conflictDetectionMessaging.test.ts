import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { ManualClock } from "@/services/manualClock";
import { CrossTabChannel } from "@/services/crossTabChannel";
import { FIRST_CHARACTER_ID } from "@/storage/characterId";
import { ConflictDetectionService, RecordedState } from "@/services/conflictDetectionService";
import {
  installMockBroadcastChannel,
  MockBroadcastChannel,
} from "../factories/mockBroadcastChannel";

describe("ConflictDetectionService messaging", () => {
  let clock: ManualClock;
  let unrecordedChanges: boolean;
  let recordedState: RecordedState;
  let restoreBroadcastChannel: () => void;

  beforeEach(() => {
    clock = new ManualClock();
    unrecordedChanges = false;
    recordedState = new RecordedState(FIRST_CHARACTER_ID, "own-etag", () => unrecordedChanges);
    restoreBroadcastChannel = installMockBroadcastChannel();
  });

  afterEach(() => {
    restoreBroadcastChannel();
    vi.restoreAllMocks();
  });

  describe("conflict detection", () => {
    it("should emit version-conflict when receiving version-saved with unrecorded changes", async () => {
      new ConflictDetectionService(new CrossTabChannel(), clock, () => recordedState);
      const mockChannel = MockBroadcastChannel.latest();
      const conflictHandler = vi.fn();

      window.addEventListener("version-conflict", conflictHandler);

      unrecordedChanges = true;

      const message = {
        type: "version-saved",
        tabId: "other-tab-123",
        etag: "different-etag",
        timestamp: clock.now(),
        characterName: "Remote Character",
      };

      mockChannel.receive(message);

      expect(conflictHandler).toHaveBeenCalled();

      window.removeEventListener("version-conflict", conflictHandler);
    });

    it("should emit newer-version-available when receiving version-saved without unrecorded changes", async () => {
      new ConflictDetectionService(new CrossTabChannel(), clock, () => recordedState);
      const mockChannel = MockBroadcastChannel.latest();
      const newerVersionHandler = vi.fn();

      window.addEventListener("newer-version-available", newerVersionHandler);

      const message = {
        type: "version-saved",
        tabId: "other-tab-123",
        etag: "different-etag",
        timestamp: clock.now(),
        characterName: "Remote Character",
      };

      mockChannel.receive(message);

      expect(newerVersionHandler).toHaveBeenCalled();

      window.removeEventListener("newer-version-available", newerVersionHandler);
    });

    it("should ignore messages from same tab", async () => {
      new ConflictDetectionService(new CrossTabChannel(), clock, () => recordedState);
      const mockChannel = MockBroadcastChannel.latest();
      const tabId = mockChannel.tabId;
      const conflictHandler = vi.fn();
      const newerVersionHandler = vi.fn();

      window.addEventListener("version-conflict", conflictHandler);
      window.addEventListener("newer-version-available", newerVersionHandler);

      unrecordedChanges = true;

      const message = {
        type: "version-saved",
        tabId: tabId,
        etag: "different-etag",
        timestamp: clock.now(),
        characterName: "Same Tab Character",
      };

      mockChannel.receive(message);

      expect(conflictHandler).not.toHaveBeenCalled();
      expect(newerVersionHandler).not.toHaveBeenCalled();

      window.removeEventListener("version-conflict", conflictHandler);
      window.removeEventListener("newer-version-available", newerVersionHandler);
    });

    it("should emit conflict when a change follows a newer remote version", async () => {
      const service = new ConflictDetectionService(
        new CrossTabChannel(),
        clock,
        () => recordedState
      );
      const mockChannel = MockBroadcastChannel.latest();
      const conflictHandler = vi.fn();

      window.addEventListener("version-conflict", conflictHandler);

      const message = {
        type: "version-saved",
        tabId: "other-tab-123",
        etag: "remote-etag",
        timestamp: clock.now(),
        characterName: "Remote Character",
      };

      mockChannel.receive(message);

      conflictHandler.mockClear();

      unrecordedChanges = true;
      service.checkForStaleState();

      expect(conflictHandler).toHaveBeenCalled();

      window.removeEventListener("version-conflict", conflictHandler);
    });
  });

  describe("close", () => {
    it("should broadcast tab-closed message on close", () => {
      const otherTabs = new CrossTabChannel();
      const mockChannel = MockBroadcastChannel.latest();

      mockChannel.postMessage.mockClear();

      otherTabs.close();

      expect(mockChannel.postMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          type: "tab-closed",
          tabId: expect.any(String),
        })
      );
    });

    it("should close the BroadcastChannel", () => {
      const otherTabs = new CrossTabChannel();
      const mockChannel = MockBroadcastChannel.latest();

      otherTabs.close();

      expect(mockChannel.close).toHaveBeenCalled();
    });
  });
});
