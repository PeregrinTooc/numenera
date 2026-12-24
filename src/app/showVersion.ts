import { t } from "@/i18n/index";
import { reportStorageWriteFailure } from "@/storage/storageWriteFailure";
import { logger } from "@/utils/logger";
import type { VersionState } from "@/services/versionState";
import type { AppContext, OpenCharacter } from "./appContext";
import type { Character } from "@/types/character";

/**
 * Put the character of the version moved to on screen and bring the navigator
 * up to date. Null means there was no version to move to.
 */
export async function showVersion(ctx: AppContext, character: Character | null): Promise<void> {
  if (!character) return;
  await ctx.actions.renderCharacterSheet(character, true);
  await ctx.actions.updateVersionNavigator(false);
}

/**
 * Make the version at `index` of `opened` the latest one, and continue with it. Resolves to
 * whether that worked. The user is told when not, unless the character was deleted meanwhile.
 */
export async function restoreVersion(
  ctx: AppContext,
  opened: OpenCharacter,
  versionState: VersionState,
  index: number
): Promise<boolean> {
  try {
    await versionState.restoreVersionAtIndex(index);
  } catch (error) {
    logger.error("Failed to restore the version:", error);
    if (!(await opened.writer.isDeleted())) alert(t("versionHistory.restoreFailed"));
    return false;
  }
  await showRestoredVersion(ctx, opened, versionState.getLatestCharacter());
  return true;
}

/**
 * Continue with the version just restored in `opened`: unlike a version only looked at, it
 * is saved. Restoring takes a moment; if another character was opened meanwhile, that one
 * stays on screen.
 */
async function showRestoredVersion(
  ctx: AppContext,
  opened: OpenCharacter,
  restored: Character
): Promise<void> {
  if (ctx.openCharacter !== opened) {
    await opened.writer.save(restored).catch(reportStorageWriteFailure);
    return;
  }
  await ctx.actions.renderCharacterSheet(restored);
  await ctx.actions.updateVersionNavigator(false);
}
