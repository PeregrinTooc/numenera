import { getVersionHistory } from "@/storage/storageFactory";
import type { CharacterId } from "@/storage/characterId";
import type { Clock } from "@/services/clock";
import { RecordedState } from "@/services/conflictDetectionService";
import { migrateLegacyVersionDescriptions } from "@/services/versionDescriptionMigration";
import { reconcileVersionHistory } from "@/services/versionHistoryReconciliation";
import { VersionHistoryService } from "@/services/versionHistoryService";
import { VersionState } from "@/services/versionState";
import { generateETag } from "@/utils/etag";
import type { Character } from "@/types/character";

/** The versions of one character, and the edits still waiting to become one. */
export interface CharacterHistory {
  readonly state: VersionState;
  readonly service: VersionHistoryService;
  readonly recorded: RecordedState;
}

/**
 * Bring the stored versions of character `id` up to date with `character` and open them.
 * `isNew`: the character is not stored yet, so no edit of it can have been lost.
 */
export async function openCharacterHistory(
  id: CharacterId,
  character: Character,
  isNew: boolean,
  clock: Clock
): Promise<CharacterHistory> {
  const versionHistory = await getVersionHistory(id);
  const versions = await versionHistory.getAllVersions();

  // Must complete before VersionState reads the versions, so that it sees the
  // migrated descriptions.
  await migrateLegacyVersionDescriptions(versionHistory, versions);

  if (versions.length === 0) {
    await versionHistory.saveVersion(character, "versionHistory.changes.initialState", clock.now());
  } else if (!isNew) {
    await reconcileVersionHistory(versionHistory, character, clock);
  }

  const service = new VersionHistoryService(id, versionHistory, clock);
  const state = new VersionState(character, versionHistory, service, clock);
  await state.init();

  const recorded = new RecordedState(
    id,
    await generateETag(character),
    () => service.getBufferLength() > 0
  );
  return { state, service, recorded };
}
