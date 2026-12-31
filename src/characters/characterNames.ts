/** Which character this tab has open, and what a character's data is called. */

export interface CharacterNames {
  /** Records in the character database. */
  recordKey: string;
  unreadableBackupRecordKey: string;

  /** Stand-ins for these records in localStorage, where IndexedDB is unavailable. */
  localStorageKey: string;
  unreadableBackupLocalStorageKey: string;

  versionHistoryDatabase: string;
  exportFileHandleKey: string;
  tabChannel: string;
}

/** The character from the time when the app kept a single one: its names carry no id. */
const FIRST_CHARACTER_ID = "current";
const LOCAL_STORAGE_KEY = "numenera-character-state";
const UNREADABLE_BACKUP_RECORD_KEY = "unreadable-backup";
const DELETION_MARK_RECORD_KEY = "deletion-mark";

function suffixOf(id: string): string {
  return id === FIRST_CHARACTER_ID ? "" : `:${id}`;
}

/** The id that follows `prefix` in a name, null if the name has another prefix. */
function idAfter(prefix: string, name: string): string | null {
  if (name === prefix) return FIRST_CHARACTER_ID;
  return name.startsWith(`${prefix}:`) ? name.slice(prefix.length + 1) : null;
}

/**
 * The names under which the data of the character `id` is stored on the user's devices.
 * Data stored under an old name is not found again, so renaming one loses it.
 */
export function namesOf(id: string): CharacterNames {
  const suffix = suffixOf(id);
  return {
    recordKey: id,
    unreadableBackupRecordKey: `${UNREADABLE_BACKUP_RECORD_KEY}${suffix}`,
    localStorageKey: `${LOCAL_STORAGE_KEY}${suffix}`,
    unreadableBackupLocalStorageKey: `numenera-character-unreadable-backup${suffix}`,
    versionHistoryDatabase: `numenera-version-history-db${suffix}`,
    exportFileHandleKey: `lastExportFileHandle${suffix}`,
    tabChannel: `numenera-character-sync${suffix}`,
  };
}

/**
 * What stays of a deleted character. A tab can still save the character after another one has
 * deleted it; the mark says that it is gone all the same.
 */
export interface DeletionMark {
  name: string;
}

/** Where the mark of the character with these names is kept: apart from its data, which it outlives. */
export function deletionMarkNamesOf({ recordKey: id }: CharacterNames): {
  recordKey: string;
  localStorageKey: string;
} {
  const suffix = suffixOf(id);
  return {
    recordKey: `${DELETION_MARK_RECORD_KEY}${suffix}`,
    localStorageKey: `numenera-character-deletion-mark${suffix}`,
  };
}

/** The id of the character in this record of the character database, null if it holds something else. */
export function idOfRecord(key: string): string | null {
  const isCharacter = [UNREADABLE_BACKUP_RECORD_KEY, DELETION_MARK_RECORD_KEY].every(
    (prefix) => idAfter(prefix, key) === null
  );
  return isCharacter ? key : null;
}

/** The id of the character that this record of the character database marks as deleted, else null. */
export function idOfDeletionMark(key: string): string | null {
  return idAfter(DELETION_MARK_RECORD_KEY, key);
}

/** The id of the character kept in localStorage under `key`, null if there is none. */
export function idOfLocalStorageItem(key: string): string | null {
  return idAfter(LOCAL_STORAGE_KEY, key);
}

/** In sessionStorage the character of this tab, in localStorage the last one opened on this device. */
const OPEN_CHARACTER_KEY = "numenera-open-character";

function findOpenCharacter(): string {
  try {
    const { sessionStorage } = window;
    const id =
      sessionStorage.getItem(OPEN_CHARACTER_KEY) ??
      localStorage.getItem(OPEN_CHARACTER_KEY) ??
      FIRST_CHARACTER_ID;
    // Kept for this tab, which would otherwise follow when another one opens a different character.
    sessionStorage.setItem(OPEN_CHARACTER_KEY, id);
    return id;
  } catch {
    // The browser can block its storage; then no choice was ever remembered.
    return FIRST_CHARACTER_ID;
  }
}

/** Let this tab, and every new one on this device, open the character `id` when it loads. */
export function openNextTime(id: string): void {
  window.sessionStorage.setItem(OPEN_CHARACTER_KEY, id);
  try {
    localStorage.setItem(OPEN_CHARACTER_KEY, id);
  } catch (error) {
    // Continuing is fine: this tab opens the character, only a new one would open another.
    console.warn("Failed to remember the open character on this device:", error);
  }
}

/** Stays the same for the life of the page: opening another character reloads it. */
export const openCharacterId = findOpenCharacter();

/** The names of the open character's data. */
export const characterNames = namesOf(openCharacterId);
