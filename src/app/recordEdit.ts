import { describeCharacterChange } from "@/services/versionDescriptions";
import type { VersionState } from "@/services/versionState";
import type { Character } from "@/types/character";
import { getOpenCharacter, type AppContext } from "./appContext";
import type { CharacterHistory } from "./characterHistory";
import { showContinuingNotice } from "./continuingNotice";
import { syncVersionWarning } from "./versionBanner";

/**
 * Tell version history and auto-save about a change the user made.
 * The store must already hold `after`: auto-save writes it.
 */
export function recordEdit(ctx: AppContext, before: Character, after: Character): void {
  const { history } = getOpenCharacter(ctx);
  if (history) recordInHistory(ctx, history, before, after);

  ctx.autoSaveService.requestSave();
}

function recordInHistory(
  ctx: AppContext,
  { state, service }: CharacterHistory,
  before: Character,
  after: Character
): void {
  if (state.isViewingOldVersion()) {
    // Edits still waiting to be recorded were made to the latest version, not
    // to this one: record them on their own, so that they stay in the history.
    void service.forceSquash();
    state.continueFromOldVersion(before, after);
    announceContinuation(ctx, state);
  } else if (service.getBufferLength() === 0) {
    state.forgetContinuation();
  }

  if (service.getBufferLength() === 0) {
    service.setInitialState(before);
  }
  service.bufferChange(after, describeCharacterChange(before, after));
}

/** Replace the old-version warning with the notice that the user continues from that version. */
export function announceContinuation(ctx: AppContext, versionState: VersionState): void {
  syncVersionWarning(ctx);
  void ctx.actions.updateVersionNavigator(false);

  const version = versionState.getContinuedVersionNumber();
  if (version !== null) showContinuingNotice(version);
}
