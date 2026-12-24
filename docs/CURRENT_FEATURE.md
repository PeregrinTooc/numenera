# CURRENT FEATURE: Multiple Characters

**Status:** design agreed on 2026-12-23; plan and feature files in review.

## Overview

Keep several characters, switch between them, and store all of them in one file.
New, Load example and Import add a character instead of replacing the one on
screen.

## Behaviour

The scenarios are the specification:
[`multiple-characters.feature`](../tests/e2e/features/multiple-characters.feature)
and [`character-files.feature`](../tests/e2e/features/character-files.feature).

- The app opens on a character, not on a start screen. The tab's own character
  comes first, then the one used last on this device, then the first in the list.
- The header keeps **Characters** and **Export**. New, Import, Add example and
  Export all are in the Characters list. The list is sorted by name.
- Switching saves and records pending edits first, and leaves an old version.
- Import asks **Replace** or **Add as a copy** for each name that already exists.
  When several characters share the name, each is offered for replacing. Escape
  cancels the whole import, also of a file with several characters.
- Deleting removes the character, its history and its remembered export file. There
  is no undo. The confirmation offers **Delete**, **Export, then delete** and
  **Cancel**. If the open character is deleted, the first in the list opens.
- **Export, then delete** always downloads the file, without asking where to save
  it, and deletes as soon as the download is triggered. The files are tiny, so a
  failing download is not expected.
- Exporting from the list reads the stored character, not a copy in memory, so it
  includes edits made in another tab. Auto-save stores an edit after 300 ms; a tab
  that is hidden stores it at once, as phones freeze hidden tabs. A tab whose
  character is deleted drops its waiting save, which would bring the character back.

## Storage: nothing is moved

| What               | First character (as today)               | Every further character                       |
| ------------------ | ---------------------------------------- | --------------------------------------------- |
| Character          | key `current` in `numenera-character-db` | key `<uuid>` in the same object store         |
| Without IndexedDB  | `numenera-character-state`               | `numenera-character-state:<uuid>`             |
| Version history    | database `numenera-version-history-db`   | database `numenera-version-history-db-<uuid>` |
| Export file handle | key `lastExportFileHandle`               | key `lastExportFileHandle:<uuid>`             |
| Unreadable copy    | key `unreadable-backup`                  | key `unreadable-backup:<uuid>`                |

- `current` becomes the id of the first character. An upgrade writes nothing.
- The list is read from the stored characters. There is no separate index that
  could disagree with them.
- **No database version is raised.** Checked in Chromium against the app as it is:
  raising it is blocked while a tab with the old app is open, and the old app then
  cannot open the database and shows the example character. Extra records in the
  object store survive the old app's boot, saves and reloads.
- Ids stay on the device. Files carry none; import matches by name.
- A deleted character's history is cleared, not dropped: dropping a database is
  blocked while another tab has it open.
- Data left in localStorage is adopted per character, only when IndexedDB does
  not have that character.

## The layout boundary

All characters share one layout for now. Whether each should have its own is
undecided, so the decision gets a boundary: **which layout a character uses is
decided in one place, and nothing else knows the answer.**

Today `CharacterSheet`, `DiffCharacterSheet`, `SettingsGear`, `exportManager` and
`fileStorage` each import `layoutStorage` directly, so each of them assumes one
global layout.

```ts
/** Where the open character's arrangement of the sheet is kept. */
interface LayoutStore {
  loadLayout(): Layout;
  saveLayout(layout: Layout): void;
  resetLayout(): Layout;
  hasCustomLayout(): boolean;
  loadSectionColumns(): SectionColumns;
  saveSectionColumns(columns: SectionColumns): void;
}
```

1. The open character carries its `LayoutStore`. Only the code that opens a
   character chooses which one; today it always chooses the shared one.
2. Those five receive the store and no longer import `layoutStorage`.
3. The sheet reads the layout each time a character is opened, not once at boot.
4. Files hold a layout per character, also in a file with all characters. The
   file format is the part that could not be changed cheaply later.

Going character-specific then means a second key in `layoutStorage`, one changed
line where a character is opened, and a decision on what a new character starts
with. The scenario "My layout stays the same whichever character is open" is the
one that changes. Until then there is no id parameter, setting or per-character
key for layouts.

## The open character

Version state, history service, remembered export file and layout store all belong
to one character. They become one object, replaced as a whole when another
character is opened, so that no part can stay behind. Window and store listeners
are registered once at boot and read the open character when they run.

## File format

A single export is unchanged, so older versions of the app can read it. A file with
all characters holds the same content per character:

```json
{
  "version": "1.0",
  "schemaVersion": "1.0.0",
  "exportDate": "…",
  "characters": [{ "character": {}, "layout": [], "sectionColumns": {} }]
}
```

An older app rejects this file with its "no character data" message. After an
import of several characters the first one opens, and its layout is the one offered.

## Problems to fix on the way

1. **A failed read deletes the character database.** `openVerifiedIndexedDB`
   deletes it when the test load at startup fails for any reason. Delete it only
   when the object store is missing, as then it holds nothing.
2. **One remembered export file for the whole app.** After switching, Quick Export
   would write one character into another's file.
3. **One unreadable copy.** A second damaged character would overwrite the first.
   A damaged character is set aside and leaves the list; the example character
   takes its place only when no other character is left, as today. A copy that is still
   kept is never replaced: the same character damaged again gets a further copy.

## Steps

Each step is one commit, or a few, with the whole suite green (Rules 6 and 10).
A scenario loses its `@wip` tag when its step starts.

**Make the change easy: nothing visible changes**

1. Delete the database only when its object store is missing (problem 1).
2. `LayoutStore`: hand it to the five modules that import `layoutStorage`.
3. The open character as one object; boot opens it.
4. Storage, history and the export file handle by character id.

**Several characters**

5. The Characters list, switching and New; Add example.
6. The header: move New, Import and Load example into the list.
7. Tabs: messages name their character; a message without one, from a tab with the
   old app, is about `current`.
8. Deleting, also from another tab.
9. Damaged characters (problem 3).

**Files**

10. Quick Export per character (problem 2).
11. Import adds, or asks for a name that exists.
12. Export all, and import of that file.

**Finish**

13. `ARCHITECTURE.md` (the open character, the layout boundary),
    `docs/rules/architecture.md` (its data model says there is no id, and one fixed
    key), `FEATURES.md`; delete this file.

## Existing scenarios that change

- `character-storage.feature`: Load and New are reached through the list.
- `character-file-import.feature`: "Import replaces current character" goes.
- `export-enhancement.feature`: the Import button is no longer in the header.
- `version-history-undo-redo.feature`: Import is blocked on an old version today,
  because it replaces the character. It becomes available, as it opens another one.
- `version-history-undo-redo.feature`: "Importing a character creates a version" holds
  only when the import replaces the character.
- `tab-conflict.feature`: "An imported character counts as a change of mine" holds
  only when the import replaces the character.

## Known limits

- **Replacing by import also replaces the portrait**, which the history does not
  keep. This is how import works today.
- A tab still running the old app shows only the first character, and may offer a
  newer version when a new tab records another character. Reloading is harmless.
