import { ensureBodyContainer } from "./bodyContainer";
import { render } from "lit-html";
import { saveCharacterState } from "@/storage/storageFactory";
import { reportStorageWriteFailure } from "@/storage/storageWriteFailure";
import { CharacterSheet } from "@/components/CharacterSheet";
import { FULL_CHARACTER, NEW_CHARACTER } from "@/data/mockCharacters";
import { createFileActions } from "./fileActions";
import { syncVersionWarning } from "./versionBanner";
import { hideContinuingNotice } from "./continuingNotice";
import { getOpenCharacter, type AppContext } from "./appContext";
import type { Character } from "@/types/character";

function createSheet(ctx: AppContext, character: Character): CharacterSheet {
  const fileActions = createFileActions(ctx);
  return new CharacterSheet(
    character,
    ctx.clock,
    getOpenCharacter(ctx).layoutStore,
    () => void renderCharacterSheet(ctx, FULL_CHARACTER),
    () => void renderCharacterSheet(ctx, NEW_CHARACTER),
    fileActions.handleLoadFromFile,
    fileActions.handleExport,
    (change) => ctx.characterStore.edit(change),
    fileActions.handleQuickExport,
    fileActions.handleSaveAs
  );
}

/** Show `character` as the content of the open character, and save it unless told not to. */
export async function renderCharacterSheet(
  ctx: AppContext,
  character: Character,
  skipImmediateSave = false
): Promise<void> {
  const app = document.getElementById("app");
  if (!app) return;

  const { id, exportManager, history } = getOpenCharacter(ctx);
  ctx.characterStore.show(character);

  // Keep VersionState's latestCharacter current so "Return to latest" and the
  // post-squash auto-navigate reflect the session's edits. Skip while viewing a
  // historical version: `character` is that old version's data, not a live edit.
  if (history && !history.state.isViewingOldVersion()) {
    history.state.setLatestCharacter(character);
  }

  ctx.currentSheet ??= createSheet(ctx, character);
  ctx.currentSheet.showCharacter(character);
  ctx.currentSheet.setHeaderHasRememberedLocation(exportManager.hasRememberedLocation());
  ctx.currentSheet.mount(app);

  // Skip immediate save only when explicitly requested (e.g., during field updates that use debounced auto-save)
  if (!skipImmediateSave) {
    // Another character took the screen
    hideContinuingNotice();
    // A failed write is reported to the user; the sheet still renders.
    await saveCharacterState(id, character).catch(reportStorageWriteFailure);
  }

  const indicatorContainer = ensureBodyContainer("save-indicator-container");
  render(ctx.saveIndicator.render(), indicatorContainer);

  syncVersionWarning(ctx);
}
