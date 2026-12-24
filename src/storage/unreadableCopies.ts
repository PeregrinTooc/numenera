import type { CharacterId } from "./characterId";
import type { ICharacterStorage } from "./ICharacterStorage";

/**
 * Keep a copy of a character's unreadable data next to those kept before. A character that is
 * damaged again while an earlier copy still waits for the user's answer gets one more, under
 * its id with a number. Data that is kept already, because removing the character failed after
 * copying it, is not copied again.
 */
export async function keepUnreadableCopy(
  storage: ICharacterStorage,
  id: CharacterId,
  raw: unknown
): Promise<void> {
  const copies = await storage.listCorruptedBackups();
  const kept = new Map(copies.map((copy) => [copy.id, asText(copy.raw)]));

  let copyId = id;
  for (let number = 2; kept.has(copyId); number++) {
    if (kept.get(copyId) === asText(raw)) return;
    copyId = `${id}-${number}`;
  }
  await storage.saveCorruptedBackup(copyId, raw);
}

/** localStorage gives every copy back as text, so only as text can data be compared with it. */
function asText(raw: unknown): string {
  return typeof raw === "string" ? raw : JSON.stringify(raw);
}
