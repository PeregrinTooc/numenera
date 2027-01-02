/**
 * A note in localStorage that this browser keeps the characters in IndexedDB. It tells a browser
 * where IndexedDB never works, and localStorage takes its place, from one where it just failed.
 */

const MARKER_KEY = "numenera-characters-in-indexeddb";

export function markIndexedDBUsed(): void {
  try {
    localStorage.setItem(MARKER_KEY, "true");
  } catch (error) {
    // Continuing is fine: the characters are loaded, only a later failure would not be recognised.
    console.warn("Failed to remember that the characters are in IndexedDB:", error);
  }
}

export function wasIndexedDBUsed(): boolean {
  try {
    return localStorage.getItem(MARKER_KEY) !== null;
  } catch {
    // The browser can block its storage; then nothing was ever noted there.
    return false;
  }
}
