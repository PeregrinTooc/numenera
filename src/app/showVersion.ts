import type { AppContext } from "./appContext";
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

/** Continue with the version just restored: unlike a version only looked at, it is saved. */
export async function showRestoredVersion(ctx: AppContext, restored: Character): Promise<void> {
  await ctx.actions.renderCharacterSheet(restored);
  await ctx.actions.updateVersionNavigator(false);
}
