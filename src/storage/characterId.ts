import { createRandomId } from "@/utils/randomId";

export type CharacterId = string;

/**
 * The character kept from before there were several. Its data stays under the names it was
 * always stored under, which is why an upgrade has nothing to move.
 */
export const FIRST_CHARACTER_ID: CharacterId = "current";

/** An id for one more character. */
export function createCharacterId(): CharacterId {
  return createRandomId();
}
