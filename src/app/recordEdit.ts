import { describeCharacterChange } from "@/services/versionDescriptions";
import type { VersionState } from "@/services/versionState";
import type { Character } from "@/types/character";
import { activeHistoryService, type AppContext } from "./appContext";
import { showContinuingNotice } from "./continuingNotice";
import { syncVersionWarning } from "./versionBanner";

/**
 * Tell conflict detection, version history and auto-save about a change the
 * user made. `ctx.currentCharacter` must already be `after`: auto-save writes it.
 */
export function recordEdit(ctx: AppContext, before: Character, after: Character): void {
  window.__conflictDetectionService?.markDirty(after);

  const service = activeHistoryService(ctx);
  if (ctx.versionState?.isViewingOldVersion()) {
    // Edits still waiting to be recorded were made to the latest version, not
    // to this one: record them on their own, so that they stay in the history.
    void service?.forceSquash();
    ctx.versionState.continueFromOldVersion(before, after);
    announceContinuation(ctx, ctx.versionState);
  } else if (service?.getBufferLength() === 0) {
    ctx.versionState?.forgetContinuation();
  }

  if (service) {
    if (service.getBufferLength() === 0) {
      service.setInitialState(before);
    }
    service.bufferChange(after, describeCharacterChange(before, after));
  }

  ctx.autoSaveService.requestSave();
}

/** Replace the old-version warning with the notice that the user continues from that version. */
export function announceContinuation(ctx: AppContext, versionState: VersionState): void {
  syncVersionWarning(ctx);
  void ctx.actions.updateVersionNavigator(false);

  const version = versionState.getContinuedVersionNumber();
  if (version !== null) showContinuingNotice(version);
}
