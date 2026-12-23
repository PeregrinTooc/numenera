import { describeCharacterChange } from "@/services/versionDescriptions";
import type { Character } from "@/types/character";
import { activeHistoryService, type AppContext } from "./appContext";

/**
 * Tell conflict detection, version history and auto-save about a change the
 * user made. `ctx.currentCharacter` must already be `after`: auto-save writes it.
 */
export function recordEdit(ctx: AppContext, before: Character, after: Character): void {
  window.__conflictDetectionService?.markDirty(after);

  const service = activeHistoryService(ctx);
  if (service) {
    if (service.getBufferLength() === 0) {
      service.setInitialState(before);
    }
    service.bufferChange(after, describeCharacterChange(before, after));
  }

  ctx.autoSaveService.requestSave();
}
