import { logger } from "@/utils/logger";
import type { CharacterId } from "./characterId";
import { deleteFileHandle } from "./fileHandleStore";
import { forgetOpenedCharacter } from "./lastOpenedCharacter";
import { deleteVersionHistory } from "./storageFactory";

/** Remove what is kept about character `id`, which has been deleted. */
export async function forgetCharacter(id: CharacterId): Promise<void> {
  await deleteVersionHistory(id).catch((error) => {
    // Continuing is fine: there is none without IndexedDB, and nothing leads to it afterwards.
    logger.error("Failed to delete the version history:", error);
  });
  forgetOpenedCharacter(id);
  // Not waited for: where IndexedDB never answers there is no file to forget
  deleteFileHandle(id).catch((error) => {
    // Continuing is fine: no other character gets this id.
    logger.error("Failed to forget the export file:", error);
  });
}
