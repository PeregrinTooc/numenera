import { shownName, type ListedCharacter } from "@/components/CharactersModal";
import { t } from "@/i18n/index";
import type { CrossTabChannel } from "@/services/crossTabChannel";
import type { CharacterId } from "@/storage/characterId";
import { characterWriter } from "@/storage/characterWriter";
import { forgetCharacter } from "@/storage/forgetCharacter";
import { logger } from "@/utils/logger";
import { getOpenCharacter, type AppContext } from "./appContext";
import { showNotice } from "./notice";
import { exportManagerOf, leaveDeletedCharacter } from "./openCharacter";
import { loadStoredCharacter, saveEdits, syncCharacterCount } from "./storedCharacters";

type DeletedCharacter = Pick<ListedCharacter, "id" | "name">;

/** Delete a character, open or not, in every tab. Rejects when it is still stored. */
export async function deleteCharacter(
  ctx: AppContext,
  { id, name }: DeletedCharacter
): Promise<void> {
  await removeCharacter(ctx, id, () => characterWriter(id).delete());
  // Only now, so that a tab that has to open another character finds the one opened here
  window.dispatchEvent(
    new CustomEvent<DeletedCharacter>("character-deleted", { detail: { id, name } })
  );
}

/** Download the character as it is stored, edits of other tabs included, and then delete it. */
export async function exportThenDeleteCharacter(
  ctx: AppContext,
  character: DeletedCharacter
): Promise<void> {
  const { id } = character;
  if (getOpenCharacter(ctx).id === id) await saveEdits(ctx);
  await exportManagerOf(ctx, id).downloadFile(await loadStoredCharacter(id));

  await deleteCharacter(ctx, character);
}

/** Resolves to whether the character was open. */
async function removeCharacter(
  ctx: AppContext,
  id: CharacterId,
  remove: () => Promise<void>
): Promise<boolean> {
  const wasOpen = await leaveDeletedCharacter(ctx, id, remove);
  await forgetCharacter(id);
  void syncCharacterCount(ctx);
  return wasOpen;
}

/** Tell the other tabs what is deleted here, and follow what is deleted there. */
export function registerDeletionAcrossTabs(ctx: AppContext, otherTabs: CrossTabChannel): void {
  window.addEventListener("character-deleted", (event: Event) => {
    const { id, name } = (event as CustomEvent<DeletedCharacter>).detail;
    otherTabs.broadcast({ type: "character-deleted", characterId: id, characterName: name });
  });

  otherTabs.onMessage(({ type, characterId, characterName }) => {
    if (type !== "character-deleted" || !characterId) return;
    followDeletion(ctx, { id: characterId, name: characterName ?? "" }).catch((error) => {
      logger.error("Failed to follow the deletion in another tab:", error);
    });
  });
}

/** Removes the character again, as this tab may have saved it after it was deleted. */
async function followDeletion(ctx: AppContext, { id, name }: DeletedCharacter): Promise<void> {
  const wasOpen = await removeCharacter(ctx, id, () =>
    characterWriter(id)
      .delete()
      .catch((error) => {
        // Continuing is fine: the other tab has deleted it, so mostly nothing is left
        logger.error("Failed to remove the character again:", error);
      })
  );
  if (wasOpen) {
    showNotice(
      "character-deleted-notice",
      t("characters.delete.inOtherTab", { name: shownName(name) })
    );
  }
  await ctx.characterList?.refresh();
}
