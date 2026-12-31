/**
 * The names under which the character's own data is stored on the user's devices.
 * Data stored under an old name is not found again, so renaming one loses it.
 */
export const characterNames = {
  /** Records in the character database. */
  recordKey: "current",
  unreadableBackupRecordKey: "unreadable-backup",

  /** Stand-ins for these records in localStorage, where IndexedDB is unavailable. */
  localStorageKey: "numenera-character-state",
  unreadableBackupLocalStorageKey: "numenera-character-unreadable-backup",

  versionHistoryDatabase: "numenera-version-history-db",
  exportFileHandleKey: "lastExportFileHandle",
  tabChannel: "numenera-character-sync",
} as const;
