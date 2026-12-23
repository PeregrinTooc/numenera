import { ensureBodyContainer } from "./bodyContainer";
import { render } from "lit-html";
import { saveCharacterState } from "@/storage/storageFactory";
import { reportStorageWriteFailure } from "@/storage/storageWriteFailure";
import { CharacterSheet } from "@/components/CharacterSheet";
import { FULL_CHARACTER, NEW_CHARACTER } from "@/data/mockCharacters";
import { applyFieldUpdate } from "@/utils/characterFieldUpdate";
import { createFileActions } from "./fileActions";
import { syncVersionWarning } from "./versionBanner";
import { hideContinuingNotice } from "./continuingNotice";
import type { AppContext } from "./appContext";
import type { Character } from "@/types/character";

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

  const needsNewSheet = !ctx.currentSheet || !ctx.currentSheet.isForCharacter(character);

  if (needsNewSheet) {
    const fileActions = createFileActions(ctx, character, app);
    ctx.currentSheet = new CharacterSheet(
      character,
      ctx.clock,
      async () => {
        void renderCharacterSheet(ctx, FULL_CHARACTER);
        await saveCharacterState(FULL_CHARACTER);
      },
      async () => {
        void renderCharacterSheet(ctx, NEW_CHARACTER);
        await saveCharacterState(NEW_CHARACTER);
      },
      fileActions.handleLoadFromFile,
      fileActions.handleExport,
      (field, value) =>
        ctx.characterStore.edit((current) => applyFieldUpdate(current, field, value)),
      fileActions.handleQuickExport,
      fileActions.handleSaveAs
    );
  }

  if (ctx.currentSheet) {
    ctx.currentSheet.setHeaderHasRememberedLocation(ctx.exportManager.hasRememberedLocation());
    ctx.currentSheet.mount(app);
  }

  // Skip immediate save only when explicitly requested (e.g., during field updates that use debounced auto-save)
  if (!skipImmediateSave) {
    // Another character took the screen
    hideContinuingNotice();
    // A failed write is reported to the user; the sheet still renders.
    await saveCharacterState(character).catch(reportStorageWriteFailure);
  }

  const indicatorContainer = ensureBodyContainer("save-indicator-container");
  render(ctx.saveIndicator.render(), indicatorContainer);

  syncVersionWarning(ctx);

  // This must happen AFTER rendering but BEFORE any component can dispatch character-updated
  ctx.characterBeforeUpdate = globalThis.structuredClone(ctx.characterStore.get());
}
