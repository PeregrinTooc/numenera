# Architecture

How the app is designed, and why where the reason is known. The rules that new
designs follow are in [rules/architecture.md](./rules/architecture.md).

## Table of Contents

- [Components](#components)
- [Application and Sheet Structure](#application-and-sheet-structure)
- [Modals](#modals)
- [Collections](#collections)
- [Character State](#character-state)
- [Storage](#storage)
- [Version History](#version-history)
- [Several Tabs](#several-tabs)
- [Several Characters](#several-characters)

---

## Components

**Each component is a plain TypeScript class whose `render()` returns a
`lit-html` template.** A component's markup and logic sit together, as a change
usually touches both. TypeScript checks the expressions in a template, not its
markup.

Rejected:

- **Lit Element web components**, which were tried and reverted: shadow DOM broke
  the E2E tests, and the timing of element registration left the page blank.
  Custom elements suit libraries shared between frameworks; the components of
  one app gain nothing from them.
- **HTML files imported as strings**: they lose `lit-html`'s conditions, loops
  and event binding, and need an interpolation of their own.
- **JSX**: it would mean moving to React or Preact for no gain.

---

## Application and Sheet Structure

`src/` is divided mostly by kind of code (`app/`, `components/`, `services/`,
`storage/`, `utils/`, `types/`). `characters/` is divided by subject: which
character is open, and the list of [several characters](#several-characters).
Folders per feature were otherwise rejected as more structure than the app calls
for.

### Application Bootstrap (`src/app/`)

`main.ts` only creates one `AppContext` (all mutable app state: current sheet,
character store, `VersionState`, services, navigator, banner, compare view) and
wires the modules together. The modules take the context as a parameter and never
import `main.ts`; rendering and version navigation call each other through
`ctx.actions`, so that neither imports the other.

| Module                     | Responsibility                                                         |
| -------------------------- | ---------------------------------------------------------------------- |
| `appContext.ts`            | `AppContext` / `AppActions` types and `createAppContext()`             |
| `bootstrap.ts`             | Boot sequence on `DOMContentLoaded`                                    |
| `characterStore.ts`        | Owns the character on screen (see [Character State](#character-state)) |
| `renderCharacterSheet.ts`  | Shows a character on the sheet, which it creates on first use          |
| `recordEdit.ts`            | Reports every edit to history and auto-save                            |
| `conflictDetection.ts`     | Sets up multi-tab conflict detection: unrecorded edits can conflict    |
| `versionBanner.ts`         | Old-version warning banner                                             |
| `continuingNotice.ts`      | Notice that an edit continues from an old version                      |
| `versionNavigation.ts`     | Version navigator and squash listener                                  |
| `showVersion.ts`           | Shows a version moved to, or continues with a restored one             |
| `undoRedo.ts`              | Undo/redo and their keyboard shortcuts                                 |
| `compareViewController.ts` | Opens and closes the Comparison View                                   |
| `fileActions.ts`           | Export, quick export and save-as handlers                              |
| `appEvents.ts`             | What follows an edit or a replay in the character store                |
| `saveFeedback.ts`          | Save indicator updates and storage-write-failure display               |
| `testHooks.ts`             | `window.__test*` E2E hooks and the `Window` type declarations          |
| `bodyContainer.ts`         | The elements under `<body>` that banners and notices render into       |
| `unreadableCharacter.ts`   | Keeps a copy of stored data that cannot be read and asks what to do    |
| `updatePrompt.ts`          | Registers the service worker and offers a newer version                |

### Component Hierarchy

```
Character sheet
├── Header: sheet-wide actions (files, characters, settings)
├── Sections, arranged and reordered by the user
│   ├── Field sections: single values edited in place
│   │   └── Fields (a value, a pool, a track, free text)
│   └── Collection sections: lists the user adds to and reorders
│       └── Cards: one entry each, edited in a card editor
└── Overlays: modals, version navigation, comparison view, banners and notices
```

1. **Fields** render one value of the character (a stat pool, a damage track,
   free text), edit it in place and report each change upward.
2. **Cards** render one entry of a collection; editing one opens the card editor.
3. **Sections** group fields, or a collection, under a heading. A collection
   section owns adding, removing and reordering its cards and its empty state.
   The user arranges sections in the sheet's layout.
4. **The sheet** composes the header and the sections and owns their layout and
   the dragging of whole sections.
5. **Overlays** sit above the sheet, outside its template.
6. **Behaviours** (`components/helpers/`) hold logic several components share,
   such as card editing, collection reordering and section dragging.

Each kind has one job, so a change to how cards are edited touches the card
editing behaviour and not every collection, and a new collection is a new card
type.

---

## Modals

**Modals share their behaviour in small pieces that each one picks from**, so
that they act alike and a fix is made once.

| Piece                   | Responsibility                                             |
| ----------------------- | ---------------------------------------------------------- |
| `ModalBehavior`         | Base class: confirm, cancel, click on the backdrop, Escape |
| `FocusTrappingBehavior` | Keeps Tab and Shift+Tab inside the modal                   |
| `renderModalButtons()`  | The cancel and confirm icon buttons                        |
| `ModalContainer`        | The element under `<body>` that a modal is rendered into   |

These extend `ModalBehavior` and use `FocusTrappingBehavior`:

| Component                  | Purpose                                                 | Buttons                |
| -------------------------- | ------------------------------------------------------- | ---------------------- |
| `EditFieldModal`           | Edits and validates one field                           | `renderModalButtons()` |
| `CardEditModal`            | Wraps the edit form of a card                           | `renderModalButtons()` |
| `LayoutChoiceModal`        | Asks whether an imported layout replaces the current    | Its own                |
| `UnreadableCharacterModal` | Offers the kept copy of a character that cannot be read | Its own                |
| `CharactersModal`          | Lists the characters                                    | Its own                |
| `CharacterDialog`          | Asks or tells about one character: deleting, replacing  | Its own                |

Two dialogs do not extend it:

- `PortraitDisplayModal` shows the enlarged portrait and handles Escape and
  backdrop clicks itself.
- `ConflictWarningModal` asks which version to keep when another tab has saved
  one. It uses none of the shared pieces: Escape loads the other tab's version,
  and a click on the backdrop does nothing.

The function that opens a modal creates its container, moves the focus into it
and removes it once a choice has been made. Those in `characters/` then give the
focus back to where it came from; the others do not. A click cancels only on the
backdrop itself, and Enter confirms only in `EditFieldModal`.

---

## Collections

**Every collection of cards (abilities, special abilities, attacks, cyphers,
equipment, artifacts, oddities) is added to, edited, deleted from and reordered
by the same code.**

| Helper (`components/helpers/`)                | Responsibility                                                                                  |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `CollectionSection` (`CollectionBehavior.ts`) | One collection: its card components and the add, update, delete and reorder edits               |
| `characterCollections.ts`                     | `readCollection()` and `withCollection()`, a copy of the character with one collection replaced |
| `CollectionDragReorder`                       | Drag-and-drop within one list, previewed with CSS `order` until the drop                        |
| `collectionRendering.ts`                      | `renderAddButton()`, `renderCollection()` and `renderEmptyState()`                              |
| `CardEditorBehavior.ts`                       | `createEditHandler()` opens the card editor; `renderCardButtons()` draws edit and delete        |

A section component names its collection once, with the collection key, the card
class and the empty item a new card starts from:

```typescript
this.cyphers = new CollectionSection(character, edit, {
  collectionKey: "cyphers",
  ItemComponentClass: CypherItem,
  emptyItem: { name: "", level: "", effect: "" },
});
```

`ItemsBox` holds one such section each for equipment, artifacts and oddities.

### Why

- A change to how collections behave is made in one place.
- A new collection needs a card class and a configuration.
- Card classes only render and edit one entry; they receive `onUpdate` and
  `onDelete` callbacks and know nothing about the character.

### Card Transitions and Reordering

The drag preview sets CSS `order` on the cards and the drop clears it. Cards stay
in the DOM and take on their new content, so a card's transition must leave
`order` out: `transition: all` would animate it back from the preview and show a
wrong order after the drop.

---

## Character State

**`CharacterStore` (`src/app/characterStore.ts`) owns the character on screen.
Everything that has to follow a change subscribes to it.**

Without an owner, every call site that changed the character had to remember to
render, save, record history and tell conflict detection, and some forgot.

### How a Change Flows

| Call                | Used for                                                          | What follows                                                                                                                                                                                         |
| ------------------- | ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `edit(change)`      | A change the user makes to the character                          | `onEdit` listeners: `recordEdit` (version history, auto-save) and a re-render (`appEvents.ts`), and conflict detection checks whether another tab has saved a newer version (`conflictDetection.ts`) |
| `replay(character)` | Undo and redo within the edit history                             | `onReplay` listeners: re-render, version navigator update and auto-save (`appEvents.ts`), and the same conflict check. It is not recorded as a new edit                                              |
| `show(character)`   | Another character takes the screen: page load, version navigation | No listeners. `renderCharacterSheet()` calls it and renders                                                                                                                                          |

`renderCharacterSheet()` also saves the character it shows, unless called with
`skipImmediateSave`, as edits, replays and version navigation do.

### What Follows for the Sheet

- **The sheet's components are handed an `EditCharacter` function**, their one way
  to change the character.
- **One `CharacterSheet` lives for the whole session**, so layout edit mode and
  header state survive a change of character. `showCharacter()` rebuilds the
  section components for a new character object. Layout edit mode stays open
  until the user closes it, also across edits, undo and version navigation.
- **The sheet is one lit-html root.** Every section is part of its template.
- **Text being typed** in Background and Notes stays in the text area and is
  applied with `edit` on blur. lit-html writes `.value` only when it differs from
  the value it wrote last, so a re-render in between does not overwrite it.

---

## Storage

**Character data goes through `storageFactory`**, which stores it in IndexedDB,
or in localStorage in a browser where IndexedDB has never worked. Both are
behind `ICharacterStorage`, so the rest of the app does not know which one it is.

- **A database is deleted only when it holds nothing.** One without its object
  store is recreated; one that fails to load is left as it is, as the character
  may still be there.
- **Where IndexedDB has worked before, a failure stops the app at startup**, and a dialog
  asks the user to reload. Going on in localStorage would show the example character under
  the names of the user's own: edits would end up in its version history, and deleting the
  example would delete that history. A marker in localStorage, set whenever IndexedDB
  starts, tells the two cases apart. A dismissible notice was rejected, as it would leave
  all of this possible.
- **A copy in localStorage moves to IndexedDB** once that works, but only if
  IndexedDB has nothing for the character, so that a stale copy cannot replace
  newer data.
- **Edits are saved shortly after the last one**, and at once when the page is
  hidden or left. An IndexedDB write is committed immediately, so that a save
  issued while the page unloads still lands.
- **A failed write is shown to the user** by the save indicator, so that nobody
  believes something was saved that was not.
- **A stored character is read back as `unknown`** until the sanitizer has made a character of
  it. Data that cannot become one is copied aside before the default character
  takes its place, and offered for download until the user takes or discards it.

Preferences are not character data and have modules of their own in `storage/`:
the layout, the column choices and whether the comparison view is on. The handle
of the last export file is kept in IndexedDB, as it cannot be put in
localStorage.

An exported file carries a schema version and the layout. An import goes through
the same sanitizer and tells the user what it had to adjust. A file with another
schema version is warned about, not refused.

---

## Version History

**Edits are collected in memory and recorded as one version once the user
pauses.** Until then each can be undone on its own; after that, undo steps back
through the versions. Every character has a history of its own, which drops its
oldest version when full.

- **Versions leave the portrait out.** The current one is shown with them, so
  restoring a version does not lose it.
- **Versions are sanitized before they are shown**, as they can be older than the
  current shape of `Character`.
- **Waiting edits are not recorded while the page unloads**: recording takes
  several steps, and WebKit ends the page first. The auto-save has stored the character, so the
  next start records the version that is missing.
- **`VersionState` holds the version list, the position and the latest character,
  not the displayed one.** While an old version is on screen, auto-save writes
  the latest character.

**Editing an old version continues from it.** The edited copy becomes the latest
character and stays on screen, a notice names the version it came from, and
undoing that first edit returns to the old version. Read-only old versions and a
confirmation dialog were rejected: Ctrl+Z steps from recent edits into older
versions without a break, so either would interrupt undoing and carrying on.

**Restoring a version records waiting edits first**, so that they are kept and
the restored version comes last.

The comparison view shows two versions side by side. It is opt-in and not offered
on a phone. It draws its own read-only sheet, as the sheet's components need an
edit function and some look elements up in the whole document. Each side holds on
to its version by id, because a full history shifts the positions.

---

## Several Tabs

**Tabs showing the same character tell each other when they record edits as a
version**,
over a `BroadcastChannel` of that character. They compare versions by a hash of
the character without its portrait.

- A tab with edits not yet recorded asks which to keep. Loading the other one
  reloads the page.
- A tab without any says that a newer version exists and offers to reload. If the
  user edits it instead, it asks then.
- Tabs that start together may all find the same version missing from the history.
  `saveVersionIfChanged` compares with the latest version and saves in one transaction, so
  only the first tab adds it.
- A tab that goes with edits not yet recorded says so (`tab-closed`, sent on `pagehide`, as phones
  can close a tab without `beforeunload`). Its auto-save has stored them, so the other tabs compare
  the stored character with their own latest state. If they differ, they offer it or ask, as for a
  recorded version, and record it in the history. Without this, their next edit would overwrite it.
- A page in the back/forward cache hears nothing. When it comes back, it records its
  waiting edits in the history and reloads (`bootstrap.ts`), so it shows what is stored. The
  history can then hold those edits twice, as an open tab has recorded them when the page left.

---

## Several Characters

**`src/characters/` knows which character is open. Opening another one reloads the
page, so the open character never changes during the life of a page.**

### How It Works

- `characterNames.ts` decides once, when the page loads, which character is open: the
  one of this tab (sessionStorage), else the last one opened on this device
  (localStorage), else the one from before there were several. It keeps the answer for
  the tab, so that another tab can show a different character.
- Storage, version history, the remembered export file and the tab channel take their
  names from it and need not know that there are several characters.
- `Characters.ts` lists, opens, adds, imports, exports and deletes characters. The header only dispatches
  `characters-requested`. To open one it saves the current character, remembers the
  choice and reloads. If saving fails, the page stays and the save indicator says so.
- Before the page leaves a character, its waiting edits are recorded in its history. A later
  import may replace the stored state, and then they would be nowhere else.
- The section layout belongs to the user, not to a character.

### Importing

- A file holds one character, or a list `characters` whose entries each hold what a file for one
  does. `fileStorage.ts` tells them apart by that list and leaves out entries without a character.
- `importCharacter.ts` asks and tells the user everything about a file first: for each character
  whose name exists, which one it replaces, then what was left out or repaired, and whose layout
  to use. A list has one layout to offer, that of its first character. Only then are the
  characters stored, all of them or none, then the layout, and the page reloads. So a cancelled
  or failed import has nothing to undo.
- The imported character opens. After a list the open one stays open, and the page shows the list of
  characters once it has reloaded; a note in sessionStorage says so.
- Replacing stores the imported state under the names of the existing character. Its history is
  not touched: when the page starts, `reconcileVersionHistory` adds a version, as for any
  stored state that is newer than the history.
- Another tab that shows the replaced character would store its own state over the imported one
  with its next edit, so it is told to reload, by the message that also follows a deletion.

### Exporting All

- "Export all" writes a list that an import can read. `ExportManager` puts the same header and the
  same entries into it as into a file for one character.
- The open character comes from the screen, the others from storage at that moment. Nothing is
  saved first, so a full storage does not keep the user from taking the characters elsewhere.
- What is unreadable is left out and counted, as it would come back as a blank character.

### Deleting

- One transaction removes the character's record and leaves a **mark** that the id is
  deleted. If it fails, nothing has changed. The version history, the unreadable copy, the
  export file handle and a copy in localStorage are removed afterwards, each on its own: the
  mark hides whatever cannot be removed.
- The mark is there because another tab can still save the character afterwards. It cannot
  look first: a save on unload has to be issued and committed at once. So it may write, and
  whoever lists or opens characters treats a marked id as gone. Ids are never reused, so
  marks stay.
- The mark is kept where the character was deleted. One in localStorage, from a time when
  IndexedDB did not work, does not hide a record in IndexedDB, which may be another state.
- `deletedOpenCharacter.ts` is the one place where a page leaves a deleted character: when it
  starts, it removes what a late save has left, chooses the first of the others, reloads and
  then tells the user. The message `character-deleted` on the character's tab channel makes a
  running page reload, and so does coming back from the back/forward cache.
- The tab that deletes its own character has chosen the next one before it sends that message,
  so it has nothing to tell. It reloads at once, except after "Export, then delete": a
  browser can still be asking whether to download the file, and a reload would cancel that.
  A message then covers the page until the user goes on.

### Why

Swapping the character in a running page was tried. Everything that holds state for it
(timers, the undo buffer, version state, open dialogs, conflict detection) had to be
told, and what was forgotten mixed two characters. A page load starts all of that afresh,
and what it needs already exists: an edit not yet in the version history is recovered
as after any reload.
