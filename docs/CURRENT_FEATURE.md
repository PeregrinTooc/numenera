# CURRENT FEATURE: One Character Store

**Status:** plan approved. The bugs below are fixed; the refactoring comes next.

Step 1 of "Stop Growing a Home-Made Component Framework"; the other steps stay in
`TODO.md`.

## Overview

The character has no single owner. `ctx.currentCharacter`,
`ctx.characterBeforeUpdate`, `VersionState`'s latest and displayed characters
and the reference every section component holds are kept in step by hand. A
change reaches the screen, storage, version history and conflict detection only
if its call site remembers each of them, and call sites forgot some, which caused the bugs below.

`recordEdit` (`src/app/recordEdit.ts`) now informs history, conflict detection
and auto-save for every edit, but each call site still renders its own way, and
field edits, card edits, undo and navigation each update the character
differently.

## Bugs this caused (fixed)

1. **Undo is lost on reload.** Edit the name, wait for the save, undo: the sheet
   shows the old name, storage keeps the edited one, and a reload brings the
   edit back.
2. **A portrait does not appear after upload** until the page is reloaded.
3. **Card edits raise no conflict warning.** With an unsaved-to-history change
   in another tab, a field edit here raises `version-conflict`; deleting a
   cypher does not.
4. **An edit on an old version disappears from the screen.** Once it is recorded
   as a version, the sheet shows the previous latest character while storage and
   history hold the edited one. The next edit then saves over it.

Fixed before the refactoring, each with its own scenarios and commit, so that the
suite now guards the behaviour through every step below.

## Design

`src/app/characterStore.ts` owns the character on screen:

```ts
type ChangeKind = "edit" | "show";

interface CharacterChange {
  previous: Character;
  current: Character;
  kind: ChangeKind;
}

class CharacterStore {
  get(): Character;
  /** A user's change: rendered, saved, recorded in history, marked dirty. */
  edit(change: (character: Character) => Character): void;
  /** Another character takes the screen (load, import, navigation): rendered only. */
  show(character: Character): void;
  subscribe(listener: (change: CharacterChange) => void): void;
}
```

- **Immutable.** `edit` takes a function returning a new character; nothing
  mutates the one in the store. `previous` replaces `characterBeforeUpdate` and
  its `structuredClone` per render.
- **Subscribers, registered once at boot:** the sheet, auto-save, version
  history, conflict detection. No component calls any of them.
- **Components** read `store.get()` when they render and call `store.edit()`.
  One `CharacterSheet` lives for the whole session.
- **Rendering.** Every change renders the whole sheet in one lit-html root. Card
  lists are keyed with `repeat`. The per-section roots, `rerenderSection` and
  the event table go.
- **Text being typed** in background and notes stays in the text area and is
  applied with `edit` on blur. A render in between leaves it alone, because
  lit-html only writes a value that differs from the one it wrote last.
- **`VersionState`** keeps the version list, the index and the latest character;
  the displayed character is the store's. An edit makes the edited character the
  latest, also when it started from an old version.
- **Unchanged:** the 5 s history squash, the save debounce and the storage
  adapters.

Removed at the end: `appEvents.ts`, `characterEvents.ts`, `writeCollection`,
`persistCharacterState` calls in components, and the `character-updated`,
`cyphers-updated`, `collection-updated`, `recovery-updated` and
`settings-updated` events.

## Steps

Each step is one commit with the whole suite green.

1. **Store, field edits first.** Add `CharacterStore` test-first and route field
   updates through it.
2. **One sheet for the session.** Edits, undo and navigation show another
   character on the same sheet. This comes before the cards: otherwise moving
   them to `edit` would rebuild the sheet, and close layout edit mode, on every
   card change.
3. **Cards.** `CollectionSection` and `CollectionDragReorder` use `edit`.
4. **Recovery, damage, text fields.**
5. **Undo and redo.**
6. **Version navigation.** The store owns the displayed character.
7. **Conflict detection** subscribes to the store.
8. **One render root.** Key the card lists, then drop the section roots, the
   events and what is left of the event table.
9. **Docs.** `ARCHITECTURE.md` (its card-collection section still describes
   `createAddHandler` and `createItemInstances`), `FEATURES.md`; delete this file.

## E2E Tests

The existing suite guards the refactoring. One behaviour changes, see decision 2:
its scenario is in `section-rearrangement.feature`. The
scenarios for the fixed bugs are in `version-history-undo-redo.feature`,
`basic-info-editing.feature`, `tab-conflict.feature` and
`continuing-from-old-version.feature`.

## Risks

- **Reorder flash.** The section roots were added against it. Step 8 comes last
  so it can be dropped alone if keyed lists do not prevent the flash.
- **Card keys.** Cards have no id in the data model, and names can repeat. The
  existing `repeat` in `Abilities.ts` is the starting point; step 8 must settle a
  key that survives duplicates and reordering.
- **Unit tests** construct components with a character and listen for the old
  events (9 files), so they change with their component.

## Decisions

1. **Editing an old version continues from it** (decided 2026-12-23). The edited
   copy becomes the latest character and stays on screen. On the first edit the
   old-version banner gives way to a notice: "Continuing from version 1. Your
   newer version is still in the history." Read-only old versions and a
   confirmation dialog were rejected: Ctrl+Z steps from recent edits into older
   versions without a break, so either would interrupt undoing and carrying on.
   - The notice stays until it is dismissed or the user moves to another version.
   - Undoing that first edit returns to the old version, and its banner with it.

2. **Layout edit mode stays open until the user closes it** (decided 2026-12-23).
   It used to close when a value changed, on undo and on version navigation, but
   not when a card changed.

## Progress

- [x] Plan approved
- [x] Bugs fixed
- [x] Steps 1–4
- [ ] Steps 5–9
