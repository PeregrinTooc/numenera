import { saveCharacterState } from "@/storage/storageFactory";
import { reportStorageWriteFailure } from "@/storage/storageWriteFailure";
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
 * Continue with the version just restored in `opened`: unlike a version only looked at, it
 * is saved. Restoring takes a moment; if another character was opened meanwhile, that one
 * stays on screen.
 */
export async function showRestoredVersion(
  ctx: AppContext,
  opened: OpenCharacter,
  restored: Character
): Promise<void> {
  if (ctx.openCharacter !== opened) {
    await saveCharacterState(opened.id, restored).catch(reportStorageWriteFailure);
    return;
  }
  await ctx.actions.renderCharacterSheet(restored);
  await ctx.actions.updateVersionNavigator(false);
}
