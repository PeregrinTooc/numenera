import { ModalService } from "@/services/modalService";
import type { StoredCharacterRecord } from "@/storage/ICharacterStorage";
import type { CharacterId } from "@/storage/characterId";
import {
  deleteCorruptedCharacterBackup,
  loadCorruptedCharacterBackups,
} from "@/storage/storageFactory";
import { downloadTextFile } from "@/utils/downloadFile";
import { logger } from "@/utils/logger";
import type { AppContext } from "./appContext";
import {
  firstCharacterFirst,
  serializeUnreadable,
  unreadableFilename,
} from "./unreadableCharacter";

/**
 * While copies of unreadable characters are kept, ask on every load what to do with each.
 * Resolves once the first question is on screen, as the app is usable behind it.
 */
export async function askAboutUnreadableCharacters(ctx: AppContext): Promise<void> {
  const copies = firstCharacterFirst(await loadCorruptedCharacterBackups());
  void askOneByOne(ctx, copies);
}

async function askOneByOne(ctx: AppContext, copies: StoredCharacterRecord[]): Promise<void> {
  for (const [index, copy] of copies.entries()) {
    await askAbout(ctx, copy, { current: index + 1, total: copies.length });
  }
}

function askAbout(
  ctx: AppContext,
  { id, raw }: StoredCharacterRecord,
  progress: { current: number; total: number }
): Promise<void> {
  return new Promise((answered) => {
    ModalService.openUnreadableCharacterModal({
      progress,
      onDownload: () => {
        const filename = unreadableFilename(id, new Date(ctx.clock.now()));
        downloadTextFile(filename, serializeUnreadable(raw), "application/json", ctx.clock);
        void discard(id);
        answered();
      },
      onDiscard: () => {
        void discard(id);
        answered();
      },
      onLater: answered,
    });
  });
}

async function discard(id: CharacterId): Promise<void> {
  try {
    await deleteCorruptedCharacterBackup(id);
  } catch (error) {
    // Continuing is fine: the copy is still kept, and the next load asks about it again.
    logger.error("Failed to remove the copy of an unreadable character:", error);
  }
}
