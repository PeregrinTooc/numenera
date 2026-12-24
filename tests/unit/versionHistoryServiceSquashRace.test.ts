import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { VersionHistoryManager } from "@/storage/versionHistory";
import { FIRST_CHARACTER_ID } from "@/storage/characterId";
import { VersionHistoryService } from "@/services/versionHistoryService";
import { ManualClock } from "@/services/manualClock";
import type { Character } from "@/types/character";
import { createTestCharacter as createMockCharacter } from "../factories/character";

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe("VersionHistoryService - edits during an in-flight squash", () => {
  let manager: VersionHistoryManager;
  let service: VersionHistoryService;
  let clock: ManualClock;
  let mockCharacter: Character;
  const testDbName = "test-version-history-squash-race-suite";

  beforeEach(async () => {
    manager = new VersionHistoryManager(testDbName);
    await manager.init();
    await manager.clear();
    await wait(100);

    // Squash timers fire only when a test advances the clock.
    clock = new ManualClock();
    service = new VersionHistoryService(FIRST_CHARACTER_ID, manager, clock, 1000);
    mockCharacter = createMockCharacter();
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    manager.close();
    await wait(100);

    await new Promise<void>((resolve) => {
      const request = indexedDB.deleteDatabase(testDbName);
      request.onsuccess = () => setTimeout(resolve, 100);
      request.onerror = () => setTimeout(resolve, 100);
      request.onblocked = () => setTimeout(resolve, 100);
    });
  });

  function holdNextSave(): () => void {
    let releaseSave: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      releaseSave = resolve;
    });
    const save = manager.saveVersion.bind(manager);
    vi.spyOn(manager, "saveVersion").mockImplementationOnce(
      async (character, description, savedAt) => {
        await gate;
        return save(character, description, savedAt);
      }
    );
    return releaseSave;
  }

  it("keeps an edit buffered while the squash is saving for the next squash", async () => {
    const releaseSave = holdNextSave();

    service.bufferChange({ ...mockCharacter, name: "Squashing Hero" }, "Changed name");
    const inFlight = service.forceSquash();
    service.bufferChange({ ...mockCharacter, name: "Late Hero" }, "Changed name");
    releaseSave();
    await inFlight;
    await service.forceSquash();

    const versions = await manager.getAllVersions();
    expect(versions.map((version) => version.character.name)).toEqual([
      "Squashing Hero",
      "Late Hero",
    ]);
  });

  it("records every buffered edit, also one made while a squash is saving", async () => {
    const releaseSave = holdNextSave();

    service.bufferChange({ ...mockCharacter, name: "Squashing Hero" }, "Changed name");
    void service.forceSquash();
    service.bufferChange({ ...mockCharacter, name: "Late Hero" }, "Changed name");
    const recorded = service.recordBuffer();
    releaseSave();
    await recorded;

    const versions = await manager.getAllVersions();
    expect(versions.map((version) => version.character.name)).toEqual([
      "Squashing Hero",
      "Late Hero",
    ]);
    expect(service.isTimerActive()).toBe(false);
  });

  it("squashes a late edit whose timer fired during the in-flight squash", async () => {
    const releaseSave = holdNextSave();

    service.bufferChange({ ...mockCharacter, name: "Squashing Hero" }, "Changed name");
    const inFlight = service.forceSquash();
    service.bufferChange({ ...mockCharacter, name: "Late Hero" }, "Changed name");
    // The late edit's timer fires while the first save is still pending.
    clock.advance(1000);
    releaseSave();
    await inFlight;
    clock.advance(1000);

    await vi.waitFor(async () => {
      const versions = await manager.getAllVersions();
      expect(versions.map((version) => version.character.name)).toEqual([
        "Squashing Hero",
        "Late Hero",
      ]);
    });
  });
});
