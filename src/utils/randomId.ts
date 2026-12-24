/** An id that is in no use yet. */
export function createRandomId(): string {
  // crypto.randomUUID() is missing on plain HTTP at a network address, where the app also runs
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}
