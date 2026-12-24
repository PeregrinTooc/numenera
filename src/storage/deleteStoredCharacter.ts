import { logger } from "@/utils/logger";
import type { CharacterId } from "./characterId";
import { deleteFileHandle } from "./fileHandleStore";
import { forgetOpenedCharacter } from "./lastOpenedCharacter";
import { clearCharacterState, deleteVersionHistory } from "./storageFactory";

/** Remove character `id` and all that is kept for it. Rejects when the character stays stored. */
export async function deleteStoredCharacter(id: CharacterId): Promise<void> {
  // First, as a version still being restored is saved as the character once it is recorded
  await deleteVersionHistory(id).catch((error) => {
    // Continuing is fine: there is none without IndexedDB, and nothing leads to it afterwards.
    logger.error("Failed to delete the version history:", error);
  });
  await clearCharacterState(id);

  forgetOpenedCharacter(id);
  // Not waited for: where IndexedDB never answers there is no file to forget
  deleteFileHandle(id).catch((error) => {
    // Continuing is fine: no other character gets this id.
    logger.error("Failed to forget the export file:", error);
  });
}
