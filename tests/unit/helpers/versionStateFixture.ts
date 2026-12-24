import { ManualClock } from "@/services/manualClock";
import { beforeEach } from "vitest";
import { FIRST_CHARACTER_ID } from "@/storage/characterId";
import { VersionHistoryService } from "@/services/versionHistoryService";
import { VersionState } from "@/services/versionState";
import type { VersionHistoryManager } from "@/storage/versionHistory";
import type { Character } from "@/types/character";
import { createTestCharacter } from "../../factories/character.js";
import { setupRealVersionHistory } from "./realVersionHistory";

export const createMockCharacter = (name: string): Character => createTestCharacter({ name });

export interface VersionStateFixture {
  readonly versionHistory: VersionHistoryManager;
  readonly mockCharacter: Character;
  readonly historyService: VersionHistoryService;
  readonly versionState: VersionState;
}

/**
 * Registers hooks giving each test a VersionState over a real history
 * manager (isolated fake-indexeddb database). Returns live accessors.
 */
export function setupVersionState(): VersionStateFixture {
  const history = setupRealVersionHistory();
  let mockCharacter: Character;
  let historyService: VersionHistoryService;
  let versionState: VersionState;

  beforeEach(() => {
    mockCharacter = createMockCharacter("Test Character");
    const clock = new ManualClock();
    historyService = new VersionHistoryService(FIRST_CHARACTER_ID, history.manager, clock);
    versionState = new VersionState(mockCharacter, history.manager, historyService, clock);
  });

  return {
    get versionHistory() {
      return history.manager;
    },
    get mockCharacter() {
      return mockCharacter;
    },
    get historyService() {
      return historyService;
    },
    get versionState() {
      return versionState;
    },
  };
}
