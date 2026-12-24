import { ensureBodyContainer } from "./bodyContainer";
import { render } from "lit-html";
import { FIRST_CHARACTER_ID } from "@/storage/characterId";
import { saveCharacterState } from "@/storage/storageFactory";
import { reportStorageWriteFailure } from "@/storage/storageWriteFailure";
import { CharacterSheet } from "@/components/CharacterSheet";
import { FULL_CHARACTER, NEW_CHARACTER } from "@/data/mockCharacters";
import { createFileActions } from "./fileActions";
import { syncVersionWarning } from "./versionBanner";
import { hideContinuingNotice } from "./continuingNotice";
import type { AppContext } from "./appContext";
import type { Character } from "@/types/character";

function createSheet(ctx: AppContext, character: Character, app: HTMLElement): CharacterSheet {
  const fileActions = createFileActions(ctx, app);
  return new CharacterSheet(
    character,
    ctx.clock,
    ctx.layoutStore,
    async () => {
      void renderCharacterSheet(ctx, FULL_CHARACTER);
      await saveCharacterState(FIRST_CHARACTER_ID, FULL_CHARACTER);
    },
    async () => {
      void renderCharacterSheet(ctx, NEW_CHARACTER);
      await saveCharacterState(FIRST_CHARACTER_ID, NEW_CHARACTER);
    },
    fileActions.handleLoadFromFile,
    fileActions.handleExport,
    (change) => ctx.characterStore.edit(change),
    fileActions.handleQuickExport,
    fileActions.handleSaveAs
  );
}

export async function renderCharacterSheet(
  ctx: AppContext,
  character: Character,
  skipImmediateSave = false
): Promise<void> {
  const app = document.getElementById("app");
  if (!app) return;

  ctx.characterStore.show(character);

  // Keep VersionState's latestCharacter current so "Return to latest" and the
  // post-squash auto-navigate reflect the session's edits. Skip while viewing a
  // historical version: `character` is that old version's data, not a live edit.
  if (ctx.versionState && !ctx.versionState.isViewingOldVersion()) {
    ctx.versionState.setLatestCharacter(character);
  }

  ctx.currentSheet ??= createSheet(ctx, character, app);
  ctx.currentSheet.showCharacter(character);
  // An edit or a step in the history keeps the arrangement on screen, even if
  // another tab has stored a different one
  if (!skipImmediateSave) ctx.currentSheet.useLayoutStore(ctx.layoutStore);
  ctx.currentSheet.setHeaderHasRememberedLocation(ctx.exportManager.hasRememberedLocation());
  ctx.currentSheet.mount(app);

  // Skip immediate save only when explicitly requested (e.g., during field updates that use debounced auto-save)
  if (!skipImmediateSave) {
    // Another character took the screen
    hideContinuingNotice();
    // A failed write is reported to the user; the sheet still renders.
    await saveCharacterState(FIRST_CHARACTER_ID, character).catch(reportStorageWriteFailure);
  }

  const indicatorContainer = ensureBodyContainer("save-indicator-container");
  render(ctx.saveIndicator.render(), indicatorContainer);

  syncVersionWarning(ctx);
}
