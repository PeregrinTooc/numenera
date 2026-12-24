export type CharacterId = string;

/**
 * The character kept from before there were several. Its data stays under the names it was
 * always stored under, which is why an upgrade has nothing to move.
 */
export const FIRST_CHARACTER_ID: CharacterId = "current";

/** An id for one more character. */
export function createCharacterId(): CharacterId {
  // crypto.randomUUID() is missing on plain HTTP at a network address, where the app also runs
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}
