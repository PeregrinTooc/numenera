# Architecture Decisions

This document explains key architectural decisions made for the Numenera Character Sheet project.

## Table of Contents

1. [Component Template Co-location](#1-component-template-co-location)
2. [Class-Based Components vs Lit Element](#2-class-based-components-vs-lit-element)
3. [Component Organization Strategy](#3-component-organization-strategy)
4. [Modal System Architecture](#4-modal-system-architecture)
5. [Container & Collection Patterns](#5-container--collection-patterns)
6. [One Character Store](#6-one-character-store)
7. [Several Characters](#7-several-characters)

---

## 1. Component Template Co-location

### Decision

**Templates (HTML) are co-located with component logic (TypeScript) using lit-html tagged template literals.**

```typescript
// Example: src/components/StatPool.ts
export class StatPool {
  render(): TemplateResult {
    return html`
      <div class="stat-pool">
        <h3>${this.name}</h3>
        <div>Pool: ${this.pool}</div>
      </div>
    `;
  }
}
```

### Rationale

1. **Industry Standard Pattern**
   - React pioneered this with JSX (2013), now the dominant pattern
   - Vue Single File Components co-locate template/script/style
   - Svelte components keep everything together
   - Angular recommends inline templates for small components
   - **Our choice (lit-html) is designed for this pattern**

2. **Component Cohesion Over File Type Separation**
   - Modern view: "Separation of concerns" = separating by **component**, not file type
   - A Button component should contain all Button-related code in one place
   - Changes to a component typically require modifying both template and logic together

3. **Type Safety & IDE Support**
   - lit-html templates are **type-checked by TypeScript**
   - Full IDE support: autocomplete, refactoring, error highlighting
   - Template variables are validated at compile time

4. **Excellent Tooling**
   - IDEs (VSCode, WebStorm) provide syntax highlighting for lit-html
   - Prettier formats templates
   - ESLint can lint template expressions
   - Works seamlessly with AI coding assistants

5. **Simplicity**
   - No template interpolation logic needed
   - No build-time template compilation
   - Direct mapping between code and output

### Alternatives Considered

#### A. External HTML Files with String Imports

```typescript
import templateHtml from "./StatPool.html?raw";
// Would need custom interpolation logic
```

**Rejected because:**

- Lose lit-html features (conditionals, loops, event handlers)
- Need custom interpolation system
- No type safety for template variables
- Goes against framework design
- More complex with no real benefit

#### B. Lit Element Web Components

```typescript
@customElement("stat-pool")
export class StatPool extends LitElement {
  @property() name: string;
  render() {
    return html`...`;
  }
}
```

**Rejected because:**

- Shadow DOM encapsulation broke E2E tests
- Web component registration timing issues
- Over-engineering for internal components
- Added complexity without clear benefits
- **Tested and reverted** (see Git history for details)

#### C. JSX/TSX (React-style)

```tsx
export class StatPool {
  render() {
    return <div className="stat-pool">{this.name}</div>;
  }
}
```

**Rejected because:**

- Would require switching to React/Preact
- Major paradigm shift from current lit-html
- Unnecessary dependency change
- Not worth the migration effort

### Conclusion

Template co-location with lit-html is the right choice because:

- ✅ Aligns with modern best practices
- ✅ Leverages TypeScript type system
- ✅ Excellent tooling support
- ✅ Simple and maintainable
- ✅ Works with the framework, not against it

---

## 2. Class-Based Components vs Lit Element

### Decision

**Use plain TypeScript classes with lit-html templates, NOT Lit Element web components.**

```typescript
// Our approach: Plain class with render() method
export class StatPool {
  constructor(
    private name: string,
    private pool: number
  ) {}

  render(): TemplateResult {
    return html`<div>...</div>`;
  }
}
```

### Rationale

1. **Simplicity**
   - Just classes with `render()` methods
   - No decorators, no lifecycle hooks (unless needed)
   - Easy to understand and test

2. **Flexibility**
   - Not locked into web component lifecycle
   - Can compose components however we want
   - No shadow DOM complications

3. **Testing**
   - E2E tests can directly access elements
   - No shadow root penetration needed
   - Simpler test setup

4. **Performance**
   - No custom element registration overhead
   - Immediate rendering (no web component connectedCallback delay)
   - Lighter runtime

5. **Pragmatic**
   - Web components are great for **library authors** (cross-framework components)
   - For **application code**, simpler is better
   - Don't need custom element features

### Alternatives Considered

#### A. Lit Element Web Components

```typescript
@customElement("stat-pool")
export class StatPool extends LitElement {
  @property() name: string;
  static styles = css`...`;
  render() {
    return html`...`;
  }
}
```

**Actually tried this (see Git history), then reverted because:**

- ❌ E2E tests failed (shadow DOM encapsulation issues)
- ❌ Page rendered blank (registration timing problems)
- ❌ Added complexity without clear benefits
- ❌ Fighting framework instead of working with it
- ❌ Over-engineered for our use case

Key learning: Web components are for **reusable library components**, not **internal app components**.

### Conclusion

Plain classes + lit-html is better than Lit Element because:

- ✅ Simpler architecture
- ✅ Tests work reliably
- ✅ No unnecessary abstraction
- ✅ Easier to maintain
- ✅ Sufficient for our needs

---

## 3. Component Organization Strategy

### Decision

**Hierarchical component structure with clear separation of concerns.**

### Application Bootstrap (`src/app/`)

`main.ts` only creates one `AppContext` (all mutable app state: current sheet,
character store, `VersionState`, services, navigator, banner, compare view) and
wires the modules together. The modules take the context as a parameter and never
import `main.ts`; rendering and version navigation call each other through
`ctx.actions`, so there is no import cycle.

| Module                     | Responsibility                                                         |
| -------------------------- | ---------------------------------------------------------------------- |
| `appContext.ts`            | `AppContext` / `AppActions` types and `createAppContext()`             |
| `bootstrap.ts`             | Boot sequence on `DOMContentLoaded`                                    |
| `characterStore.ts`        | Owns the character on screen (see [section 6](#6-one-character-store)) |
| `renderCharacterSheet.ts`  | Shows a character on the sheet, which it creates on first use          |
| `recordEdit.ts`            | Reports every edit to history and auto-save                            |
| `conflictDetection.ts`     | Sets up multi-tab conflict detection: unrecorded edits can conflict    |
| `versionBanner.ts`         | Old-version warning banner and read-only button state                  |
| `continuingNotice.ts`      | Notice that an edit continues from an old version                      |
| `versionNavigation.ts`     | Version navigator and squash listener                                  |
| `showVersion.ts`           | Shows a version moved to, or continues with a restored one             |
| `undoRedo.ts`              | Undo/redo and their keyboard shortcuts                                 |
| `compareViewController.ts` | Opens and closes the Comparison View                                   |
| `fileActions.ts`           | Import, export, quick export and save-as handlers                      |
| `appEvents.ts`             | What follows an edit or a replay in the character store                |
| `saveFeedback.ts`          | Save indicator updates and storage-write-failure display               |
| `testHooks.ts`             | `window.__test*` E2E hooks and the `Window` type declarations          |

### Component Hierarchy

```
Character sheet
├── Header: sheet-wide actions (files, settings)
├── Sections, arranged and reordered by the user
│   ├── Field sections: single values edited in place
│   │   └── Fields (a value, a pool, a track, free text)
│   └── Collection sections: lists the user adds to and reorders
│       └── Cards: one entry each, edited in a card editor
└── Overlays: modals, version navigation, comparison view
```

### Component Types

1. **Fields** render one value of the character (a stat pool, a damage track,
   free text), edit it in place and report each change upward.
2. **Cards** render one entry of a collection; editing one opens the card editor.
3. **Sections** group fields, or a collection, under a heading. A collection
   section owns adding, removing and reordering its cards and its empty state.
   The user arranges sections in the sheet's layout.
4. **The sheet** composes the header and the sections and owns their layout and
   the dragging of whole sections.
5. **Overlays** (modals, version navigation, comparison view) sit above the
   sheet and are driven by the app layer.
6. **Behaviours** (`components/helpers/`) hold logic several components share,
   such as card editing, collection reordering and section dragging.

### Benefits of This Structure

1. **Single responsibility**: each kind of component has one job, so a change to
   how cards are edited touches the card editing behaviour, not every collection.
2. **Reuse**: all collections share one section, reordering and editing
   implementation; a new collection is a new card type.
3. **Testability**: components are plain classes rendering `lit-html`
   templates, unit-tested in jsdom; E2E scenarios cover the composed sheet.

### Alternatives Considered

#### A. Monolithic main.ts (Original Approach)

- All HTML templates in one 365-line file
- **Rejected**: Hard to maintain, poor organization

#### B. Flat Component Structure

- All components at same level (no hierarchy)
- **Rejected**: Harder to understand relationships, no clear composition pattern

#### C. Feature-Based Folders

```
src/
├── stats/
│   ├── Stats.ts
│   └── StatPool.ts
├── items/
│   ├── Cyphers.ts
│   └── CypherItem.ts
```

- **Rejected**: Unnecessary complexity for current size, prefer simplicity

### Refactoring Impact

**Before refactoring:**

- `main.ts`: 365 lines
- All logic and templates in one file
- Hard to navigate and maintain

**After refactoring:**

- `main.ts`: 48 lines (87% reduction!)
- 13 focused component files
- Clear separation of concerns
- Same functionality, better organization

### Conclusion

Hierarchical component organization provides:

- ✅ Clear structure and relationships
- ✅ High reusability
- ✅ Easy maintenance
- ✅ Good scalability
- ✅ Excellent code quality

---

---

## 4. Modal System Architecture

### Decision

**Shared modal behavior for confirming, cancelling, keyboard shortcuts and focus trapping, in small pieces a modal picks from.**

```typescript
// Base class: confirm, cancel, backdrop click, Escape
export class ModalBehavior {
  protected handleConfirm(): void;
  protected handleCancel(): void;
  protected handleBackdropClick(e: Event): void;
  protected handleKeyDown(e: KeyboardEvent): void;
}

// Keeps Tab and Shift+Tab inside the modal the selector finds
export class FocusTrappingBehavior {
  static handleTabKey(e: KeyboardEvent, modalSelector: string): void;
}

// The cancel and confirm icon buttons
export function renderModalButtons(config: {
  onConfirm: () => void;
  onCancel: () => void;
  confirmDisabled?: boolean;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmTestId?: string;
  cancelTestId?: string;
}): TemplateResult;

// The element in document.body that a modal is rendered into
export class ModalContainer {
  getElement(): HTMLElement;
  remove(): void;
  focusElement(selector: string, select?: boolean): void;
}
```

### Rationale

1. **Consistent user experience**: every modal that extends `ModalBehavior` treats
   Escape and a click on the backdrop as cancelling, and keeps Tab inside.
2. **Maintainability**: a fix to this behavior is made once.
3. **Reusability**: a new modal supplies its content and says what confirming and
   cancelling mean.

### Components Using Modal System

These extend `ModalBehavior` and use `FocusTrappingBehavior`:

| Component                  | Purpose                                                 | Buttons                | Opened by                                     |
| -------------------------- | ------------------------------------------------------- | ---------------------- | --------------------------------------------- |
| `EditFieldModal`           | Edits and validates one field                           | `renderModalButtons()` | `ModalService.openEditModal()`                |
| `CardEditModal`            | Wraps the edit form of a card                           | `renderModalButtons()` | `openCardEditModal()` (`CardEditModal.ts`)    |
| `LayoutChoiceModal`        | Asks whether an imported layout replaces the current    | Its own                | `ModalService.openLayoutChoiceModal()`        |
| `UnreadableCharacterModal` | Offers the kept copy of a character that cannot be read | Its own                | `ModalService.openUnreadableCharacterModal()` |

Two dialogs do not extend `ModalBehavior`:

- `PortraitDisplayModal` shows the enlarged portrait. `ModalService` opens it in a
  `ModalContainer`; it handles Escape and backdrop clicks itself.
- `ConflictWarningModal` asks which version to keep when another tab has saved
  one. It uses none of the shared pieces: Escape loads the other tab's version,
  and a click on the backdrop does nothing.

### Modal Behavior Features

1. **Backdrop click**: cancels, but only when the backdrop itself was clicked, not
   something inside the modal.
2. **Keyboard**
   - Escape: cancels
   - Tab and Shift+Tab: move through the modal's controls and wrap around
   - Enter: confirms (`EditFieldModal` only)
3. **Focus**: the opening function moves focus into the modal. Closing does not
   return it to the element that opened the modal.
4. **Lifecycle**: the opening function creates a `ModalContainer`, renders the modal
   into it, and removes it once a choice has been made.

---

## 5. Container & Collection Patterns

### Decision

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

`ItemsBox` holds three such sections, the other collection components one each.

### Rationale

- A change to how collections behave is made in one place.
- A new collection needs a card class and a configuration.
- Card classes only render and edit one entry; they receive `onUpdate` and
  `onDelete` callbacks and know nothing about the character.

---

## 6. One Character Store

### Decision

**`CharacterStore` (`src/app/characterStore.ts`) owns the character on screen.
Everything that has to follow a change subscribes to it.**

### Rationale

Without an owner, every call site that changed the character had to remember to
render, save, record history and tell conflict detection, and some forgot.

### How a Change Flows

| Call                | Used for                                                                  | What follows                                                                                                                                                                                         |
| ------------------- | ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `edit(change)`      | A change the user makes to the character                                  | `onEdit` listeners: `recordEdit` (version history, auto-save) and a re-render (`appEvents.ts`), and conflict detection checks whether another tab has saved a newer version (`conflictDetection.ts`) |
| `replay(character)` | Undo and redo within the edit history                                     | `onReplay` listeners: re-render, version navigator update and auto-save (`appEvents.ts`), and the same conflict check. It is not recorded as a new edit                                              |
| `show(character)`   | Another character takes the screen: page load, import, version navigation | No listeners. `renderCharacterSheet()` calls it and renders                                                                                                                                          |

`renderCharacterSheet()` also saves the character it shows, unless called with
`skipImmediateSave`, as edits, replays and version navigation do. Import records
its own history entry (`fileActions.ts`).

### Rules That Follow

- **A character is never mutated.** A change returns a new object; the previous
  one stays intact for history.
- **The sheet's components change the character only through `edit`.** They are
  handed an `EditCharacter` function and neither save nor record it themselves.
- **One `CharacterSheet` lives for the whole session**, so layout edit mode and
  header state survive a change of character. `showCharacter()` rebuilds the
  section components for a new character object.
- **The sheet is one lit-html root.** Every section is part of its template.
- **Text being typed** in Background and Notes stays in the text area and is
  applied with `edit` on blur. lit-html writes `.value` only when it differs from
  the value it wrote last, so a re-render in between does not overwrite it.
- **`VersionState` holds the version list, the position and the latest
  character, not the displayed one.** While an old version is on screen,
  auto-save writes the latest character.

### Behaviour Decisions

**Editing an old version continues from it.** The edited copy becomes the latest
character and stays on screen, a notice names the version it came from, and
undoing that first edit returns to the old version. Read-only old versions and a
confirmation dialog were rejected: Ctrl+Z steps from recent edits into older
versions without a break, so either would interrupt undoing and carrying on.

**Restoring a version records waiting edits first.** An edit waits a few seconds
before it is recorded. A restore records it right away, so that it is kept and
the restored version comes last.

**Layout edit mode stays open until the user closes it**, also across edits, undo
and version navigation.

### Card Transitions and Reordering

The drag preview sets CSS `order` on the cards and the drop clears it. Cards stay
in the DOM and take on their new content, so a card's transition must leave
`order` out: `transition: all` would animate it back from the preview and show a
wrong order after the drop.

---

## 7. Several Characters

### Decision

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

- `importCharacter.ts` asks and tells the user everything about a file first: which character
  it replaces if its name exists, what was repaired, whose layout to use. Only then is the
  character stored, then the layout, and the page reloads with it. So a cancelled or failed
  import has nothing to undo.
- Replacing stores the imported state under the names of the existing character. Its history is
  not touched: when the page starts, `reconcileVersionHistory` adds a version, as for any
  stored state that is newer than the history.
- Another tab that shows the replaced character would store its own state over the imported one
  with its next edit, so it is told to reload, by the message that also follows a deletion.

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
  then tells the user. A running page only needs a reason to look: the message
  `character-deleted` on the character's tab channel makes it reload, and so it looks when it
  comes back from the back/forward cache.
- The tab that deletes its own character has chosen the next one before it sends that message,
  so it has nothing to tell. It reloads at once, except after "Export, then delete": a
  browser can still be asking whether to download the file, and a reload would cancel that.
  A message then covers the page until the user goes on.

### Rationale

Swapping the character in a running page was tried. Everything that holds state for it
(timers, the undo buffer, version state, open dialogs, conflict detection) had to be
told, and what was forgotten mixed two characters. A page load starts all of that afresh,
and what it needs already exists: an edit not yet in the version history is recovered
as after any reload.

---

## Summary

These seven architectural decisions work together to create a maintainable, testable, and scalable architecture:

1. **Co-located templates** = Modern best practice, excellent tooling
2. **Class-based components** = Simple, flexible, testable
3. **Hierarchical organization** = Clear structure, high reusability
4. **Modal system** = Shared behavior, consistent UX
5. **Collection patterns** = Generic helpers, DRY principle, type safety
6. **One character store** = Every change is rendered, saved and recorded in one place
7. **Several characters** = Opening another one is a page load, so no state is carried over

The result: Clean, maintainable code that follows industry standards while remaining pragmatic and fit-for-purpose.
