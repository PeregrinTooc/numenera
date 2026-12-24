# Numenera Character Sheet - Features

This document tracks all implemented and planned features for the Numenera Character Sheet application.

## ✅ Implemented Features

All features listed below have full BDD test coverage and are verified working.

### Core Character Management

#### Character Display & Storage

- **Character Display** ([character-display.feature](../tests/e2e/features/character-display.feature))
  - Display character name, descriptor, type, and focus
  - Show all character stats and pools
  - Display character portrait
- **Character Storage** ([character-storage.feature](../tests/e2e/features/character-storage.feature))
  - Save character data to localStorage
  - Load character data on page refresh
  - Persist all character changes

- **Character DOM Structure** ([domStructure.test.ts](../tests/unit/domStructure.test.ts))
  - Semantic HTML structure
  - Accessible component hierarchy
  - Proper data-testid attributes for testing
  - Migrated from E2E to unit tests (see "Testing Notes" below)

#### Multiple Characters

- **Characters List** ([multiple-characters.feature](../tests/e2e/features/multiple-characters.feature))
  - Every character with portrait, name and summary, sorted by name; the header
    keeps **Characters** and **Export**
  - New, Add example and Import add a character instead of replacing one
  - Each character has its own version history, undo and Quick Export file
  - The app opens on the tab's own character, else the last one used on this device
  - Upgrading moves no data: the character from before is the first in the list
- **Deleting a Character** ([multiple-characters.feature](../tests/e2e/features/multiple-characters.feature))
  - **Delete**, **Export, then delete** (always a download) or **Cancel**; the
    history goes too, and there is no undo
  - Another tab that shows the character opens the next one and says why
  - A deletion that fails is reported and changes nothing
- **Files with Several Characters** ([character-files.feature](../tests/e2e/features/character-files.feature))
  - **Export all** saves every character in one file, which Import reads
  - For a name that exists, Import asks to replace that character or add a copy;
    a replaced one keeps its history, so the import can be undone
  - Cancelling at any question imports nothing
- **One Layout for All**: the arrangement of the sheet is shared by all characters
  ([why this is a boundary](./ARCHITECTURE.md#7-the-layout-boundary))

#### Basic Information Editing

- **Basic Info Editing** ([basic-info-editing.feature](../tests/e2e/features/basic-info-editing.feature))
  - Edit character name, descriptor, type, focus
  - Edit tier, effort, XP, shins
  - Inline editing with validation

- **Additional Fields Editing** ([additional-fields-editing.feature](../tests/e2e/features/additional-fields-editing.feature))
  - Edit character type via dropdown (Nano, Glaive, Jack)
  - Edit background field (multi-line text)
  - Edit notes field (multi-line text)
  - Inline editing for text areas

- **Empty Fields Visibility** ([empty-fields-visibility.feature](../tests/e2e/features/empty-fields-visibility.feature))
  - Hide empty sections when no data
  - Show sections when data is added
  - Clean UI for new characters

#### Stats & Resources

- **Stat Pool Editing** ([stat-pool-editing.feature](../tests/e2e/features/stat-pool-editing.feature))
  - Edit Might, Speed, Intellect pools
  - Track current and maximum values
  - Visual indicators for pool status

- **Resource Tracker Editing** ([resource-tracker-editing.feature](../tests/e2e/features/resource-tracker-editing.feature))
  - XP badge with separate Current (unspent) and Total (lifetime) values,
    each editable on its own; legacy single-`xp` data fills both
  - Edit Shins (currency)
  - Edit Armor value
  - Edit Effort

- **Stats Visual Styling** ([visualStyling.test.ts](../tests/unit/visualStyling.test.ts))
  - Consistent stat display styling
  - Pool indicators with color coding
  - Responsive stat layout

#### Abilities & Enhancements

- **Ability Enhancements** ([abilitiesSection.test.ts](../tests/unit/abilitiesSection.test.ts))
  - Ability cost badges (pool cost display)
  - Pool type indicators (Might, Speed, Intellect)
  - Action type display (Action, Enabler, etc.)

### Combat & Special Features

- **Combat System** ([combat.feature](../tests/e2e/features/combat.feature))
  - Attacks management (damage, modifier, range, notes)
  - Attack card creation and editing
  - Armor badge in attacks section
  - Full CRUD operations for attacks

- **Recovery & Damage Tracking** ([recovery-damage-track.feature](../tests/e2e/features/recovery-damage-track.feature))
  - Recovery Rolls tracker (Action, 10 min, 1 hour, 10 hours)
  - Editable recovery modifier (1d6 + modifier)
  - Damage Track (Healthy, Impaired, Debilitated)
  - Green healing theme for recovery
  - Red warning theme for damage
  - Radio buttons for damage status
  - Checkboxes for recovery roll usage

### Card-Based Items

- **Card Creation** ([cyphers and equipment](../tests/e2e/features/card-creation-cyphers-equipment.feature), [artifacts and oddities](../tests/e2e/features/card-creation-artifacts-oddities.feature), [attacks](../tests/e2e/features/card-creation-attacks.feature), [abilities](../tests/e2e/features/card-creation-abilities.feature))
  - Create Cyphers, Equipment, Artifacts, Oddities
  - Create Special Abilities
  - Modal-based card editor
  - Form validation

- **Card Deletion** ([card-deletion.feature](../tests/e2e/features/card-deletion.feature))
  - Delete any card type
  - Confirmation dialogs
  - Data persistence after deletion

- **Card Modal Focus Trap** ([card-modal-focus-trap.feature](../tests/e2e/features/card-modal-focus-trap.feature))
  - Tab key cycles through modal inputs
  - Shift+Tab reverse cycling
  - Focus trapped within modal
  - Escape key closes modal
  - Accessibility compliance

### Visual Styling

- **Equipment Visual Styling** ([visualStyling.test.ts](../tests/unit/visualStyling.test.ts))
  - Consistent card styling for equipment
  - Hover states and interactions
  - Responsive card layout

- **Items Visual Styling** ([visualStyling.test.ts](../tests/unit/visualStyling.test.ts))
  - Unified styling for Artifacts, Oddities
  - Visual consistency across item types

- **Text Fields Visual Styling** ([visualStyling.test.ts](../tests/unit/visualStyling.test.ts))
  - Consistent text field appearance
  - Edit state indicators
  - Focus and hover states

- **Self-Hosted Fonts** ([third-party-requests.feature](../tests/e2e/features/third-party-requests.feature))
  - Cinzel, Caveat and Patrick Hand served from `public/fonts/` with their OFL licences
  - Opening the sheet requests nothing from another site (no visitor IP goes to Google)

> **Testing Notes.** DOM structure and visual styling were originally covered by
> five E2E feature files. They were migrated to `tests/unit/domStructure.test.ts`
> and `tests/unit/visualStyling.test.ts` to
> cut suite runtime; the old `.feature` files and their step definitions were
> deleted.

### Layout & Customization

- **Settings Gear** ([settings-gear.feature](../tests/e2e/features/settings-gear.feature))
  - Settings panel accessible from the Header
  - Runtime language switching (English/German) via flag icons
  - Remains clickable alongside the Version Navigator

- **Card Reordering** ([card-reordering.feature](../tests/e2e/features/card-reordering.feature))
  - Drag-and-drop reordering within a section (Cyphers, Equipment, Artifacts,
    Oddities, Abilities, Special Abilities, Attacks)
  - Card order persists with the character
  - Desktop click-and-drag; mobile long-tap activation
  - Card drag reordering is covered by automated E2E
    (card-reordering.feature) via real `dragTo()`

- **Section Re-arrangement** ([section-rearrangement.feature](../tests/e2e/features/section-rearrangement.feature))
  - Toggle a dedicated layout edit mode from the Header
  - Edit mode stays open until it is closed, also when a value changes, on undo and when
    moving between versions
  - Drag sections into a new order
  - Layout persists independently of character data and survives reload
  - Reset to the default layout from Settings
  - Layout included in character export
  - Drag reordering is covered by automated E2E — desktop via `dragSectionTo`,
    touch long-press via `TouchGesture` (see "Automated Section Drag/Drop
    Tests & Touch Long-Press Drag" below)
  - Importing a file with a different layout asks which to use (see "Layout
    Choice on Import" below)

- **Pairing Sections by Drag** ([section-rearrangement.feature](../tests/e2e/features/section-rearrangement.feature),
  spec: `docs/superpowers/specs/2026-10-31-section-pair-drag-design.md`)
  - Where you drop decides what happens: the top or bottom quarter of a
    section moves the dragged one into the gap above or below its row; the
    middle half pairs the two side by side, the dragged section on the left or
    right half you chose
  - Dropping on a section that is already paired takes its slot and pushes it
    out to its own row, below the pair when coming from above, above it when
    coming from below; dropping on your own partner swaps the pair's sides
  - Dragging one half of a pair into a gap takes it out of the pair
  - Basic Info, Stats and Recovery/Damage never pair
  - Below Tailwind's `lg` breakpoint (pairs stack) dropping only reorders; the
    seam between a stacked pair's halves breaks the pair and puts the dragged
    section between them
  - Preview while hovering: an insertion line, an orange ghost of the dragged
    section, a green ghost of a section about to be pushed out, filling in
    over 300 ms
  - After 300 ms with the pointer still, the sheet shows the resulting layout
    (not saved until the drop; cancelling restores the layout); it holds until
    the pointer moves on
  - The sections slide into the live preview, and back when it is cancelled
    (not under reduced motion)
  - The section under the pointer keeps its place on screen when the live
    preview appears or is cancelled: the page scrolls instead
  - Mouse and touch (long-press), including touch pairing on wide screens

- **Section Columns and Frames** ([section-columns.feature](../tests/e2e/features/section-columns.feature),
  spec: `docs/superpowers/specs/2026-11-03-section-columns-and-frames-design.md`)
  - Card sections (Abilities, Special Abilities, Attacks, Cyphers, Items) lay
    out their cards by their own width: one column when narrow (paired side by
    side, phones), the section's setting when at least 40rem wide (CSS
    container query)
  - In layout edit mode, a card section wide enough for two columns shows a
    one/two-column switch at its top-right corner; the choice is stored with
    the layout (`numenera-section-columns`), exported with the character, and
    cleared by Reset Layout; a stored or imported choice for a section this
    version does not know is dropped on its own, keeping the others
  - Defaults are the previous look: Abilities, Cyphers and Items two columns;
    Special Abilities and Attacks one
  - Every section sits in the same brown frame (`.section-box`); Background
    and Notes lose their amber box; Recovery/Damage keeps its green and red
    boxes inside the frame
  - Cyphers' max-cyphers badge and Items' shins badge sit at the top left of
    their heading row
  - The comparison view applies the same width rule and each section's column
    choice (no switch)
  - An ability card's badges wrap under its name when the card is narrow

### Automated Section Drag/Drop Tests & Touch Long-Press Drag

- **Touch Long-Press Section Dragging**
  - Sections can be reordered on touch devices: in layout edit mode,
    long-press a section (250 ms) and drag it onto another section; the drop
    zones work as for the mouse (see "Pairing Sections by Drag" above)
  - A quick swipe still scrolls the page
  - Held within 64 px of the top or bottom edge, the drag scrolls the page,
    faster the closer to the edge (up to 900 px/s), so a section can be
    dropped onto one that was off screen. No live preview appears while the
    page scrolls (`EdgeAutoScroll`)

- **Automated Section Drag E2E Coverage** ([section-rearrangement.feature](../tests/e2e/features/section-rearrangement.feature))
  - The desktop and touch section-drag scenarios run automatically
  - Desktop drags run in a full-height viewport
    (`tests/e2e/support/sections.ts`) because `locator.dragTo()` scrolls
    mid-drag otherwise
  - Touch drags use real CDP touch input (`TouchGesture`)
  - Spec: `docs/superpowers/specs/2026-09-26-section-dnd-e2e-design.md`

### Layout Robustness

- **No Horizontal Scroll With Long Text** ([character-display.feature](../tests/e2e/features/character-display.feature))
  - A 50-character unbroken name wraps instead of stretching the sheet
    sideways, checked at 320, 390, 393, 834 and 1280 px
  - Attack headers wrap their badges onto a new line on narrow screens
  - Names, quotes, `&` and `<…>` are shown verbatim, never parsed as HTML
- **Sheet Toolbar** ([sheet-toolbar.feature](../tests/e2e/features/sheet-toolbar.feature))
  - The version navigator and the Edit Layout button share one sticky toolbar above the sheet
    instead of floating over it (`position: fixed`); at rest neither covers any part of the sheet
  - Fixes the Edit Layout button covering the Effort badge on iPad Pro, and the navigator covering
    top-right section badges on every viewport once version history exists
  - The bar is transparent and click-through (`pointer-events: none`, controls opt back in), so
    while scrolling only the two controls float, never the gap between them

### Per-Device E2E Testing

- **Rule 9 Enforced by the Suite** ([testing.md](./rules/testing.md))
  - The Cucumber suite runs once per device profile via `DEVICE`:
    desktop, Pixel 5, iPhone 12 and iPad Pro (the last two on WebKit)
  - CI runs all four profiles; a deploy needs every one green
  - Device-specific exclusions are tagged (`@not-phone`, `@touch`)
    with a comment explaining why
- **No Reruns for Unchanged Inputs** ([DEPLOYMENT.md](./DEPLOYMENT.md))
  - A content fingerprint that leaves out documentation decides whether
    anything needs testing: docs-only commits skip the pre-commit tests, the
    pre-push E2E run and every CI job
  - A second fingerprint that also leaves out tests and tooling skips the
    redeploy when the app itself did not change

### File Management

- **Character File Export** ([character-file-export.feature](../tests/e2e/features/character-file-export.feature))
  - Export character as JSON file
  - "Save As..." functionality
  - Browser download dialog

- **Character File Import** ([character-file-import.feature](../tests/e2e/features/character-file-import.feature))
  - Import adds the character from the file, or replaces one of the same name
    (see [Files with Several Characters](#multiple-characters))
  - Data validation on import

- **Layout Choice on Import** ([import-layout-choice.feature](../tests/e2e/features/import-layout-choice.feature))
  - The character is imported right away; when the file's section arrangement
    or column choices differ from the sheet's, a prompt offers "Keep current
    layout" (focused; also Escape and the backdrop) or "Use imported layout"
  - Using the imported layout applies only what the file carries: a file
    without column choices keeps the current ones; column choices the app
    cannot use are dropped with their own warning
  - Import warnings are shown first, the prompt once they are closed
  - Layout is not part of version history: undoing an import restores the
    character, not the layout

### Cloud Storage Integration

- **Export Enhancement** ([export-enhancement.feature](../tests/e2e/features/export-enhancement.feature))
  - File System Access API detection
  - Quick Export button (when API available)
  - "Save As..." renamed from "Export"
  - File handle persistence
  - Graceful degradation for unsupported browsers

- **Auto-Save Indicator** ([auto-save-indicator.feature](../tests/e2e/features/auto-save-indicator.feature))
  - Debounced auto-save (300ms after edits)
  - Save indicator component (lower-right corner)
  - Timestamp display on save
  - Subtle, non-intrusive styling
- **Save Failure Indication** ([storage-failure.feature](../tests/e2e/features/storage-failure.feature))
  - The indicator turns into a red alert when a change cannot be saved ("Changes could not be saved")
  - A full storage is called out separately ("Storage is full — changes are not being saved")
  - Covers every change, including portrait upload, card add/remove/reorder and recovery checkboxes
  - Replaces the last-saved time and clears on the next successful save

- **IndexedDB Storage** ([indexedDBStorageImpl.test.ts](../tests/unit/indexedDBStorageImpl.test.ts), [storageFactory.test.ts](../tests/unit/storageFactory.test.ts))
  - IndexedDB primary storage
  - localStorage fallback
  - Data migration from localStorage
  - Browser sync capability
  - Persistence across browser restarts
  - Unit-tested only; no dedicated E2E feature file

### Internationalization

- **i18n Support** ([i18n.feature](../tests/e2e/features/i18n.feature))
  - English language (development)
  - German language (production)
  - Runtime language switching
  - File-picker type label ("Numenera character files") translated
  - Translated UI labels and messages
  - Localized date/time formats

### Data Validation

- **Data Validation Enhancement** ([character-file-import.feature](../tests/e2e/features/character-file-import.feature), [characterSanitizer.test.ts](../tests/unit/characterSanitizer.test.ts))
  - Semantic versioning for schema (1.0.0 format)
  - Lenient import: accepts files with different schema versions
  - Character sanitization: fixes invalid data instead of rejecting
  - Default values for all missing fields
  - Warning messages for corrected values
  - Graceful handling of corrupted/manually edited files
  - i18n support for validation warnings
  - 43+ unit tests for sanitization logic

### Storage Robustness

- **IndexedDB Auto-Recovery**
  - Deletes and recreates the character database only when its object store is missing
  - Keeps the stored data when a read fails, and uses localStorage for that session
  - Validates object store existence before operations
  - Graceful fallback to localStorage if IndexedDB recreation fails
  - Prevents app crashes from Safari/browser storage corruption
  - Migration skips gracefully when database is not ready
  - Unit tests for object store validation

- **Unreadable Character Is Kept** ([unreadable-character.feature](../tests/e2e/features/unreadable-character.feature))
  - Stored data that cannot be read (e.g. text that is not valid JSON) is no longer deleted
  - The raw value is copied to a backup record of its own (IndexedDB and localStorage fallback) and only then removed from the characters; if copying fails, it stays where it is and the save indicator says so
  - A copy never replaces another one: a character damaged again gets a second copy
  - The other characters open as usual; the example character takes the place of a damaged one only when no other is left
  - A modal on every load asks about each copy, one after the other: Download (saves the raw data as a file, then removes the copy), Discard (removes the copy) or Ask me later (keeps it; Escape and backdrop click do the same)

- **Auto-Save Flush on Page Unload** ([auto-save-indicator.feature](../tests/e2e/features/auto-save-indicator.feature))
  - An edit made inside the 300 ms debounce window survives a reload or tab close
  - `AutoSaveService.flush()` saves only when a save is pending (or awaits an in-flight one)
  - `src/app/bootstrap.ts` flushes on `beforeunload` and `pagehide`, when the tab is hidden and
    when the window loses the focus
  - Root cause of the remaining loss: the IndexedDB write issued during unload committed too late;
    `IndexedDBStorageImpl.saveInternal` now calls an explicit `transaction.commit()` after `put`
    (without it 8 of 10 diagnostic reloads lost the edit on Pixel 5; with it 0 of 10 on Pixel 5,
    Desktop Chrome and iPhone 12)
  - Scenario "Edit made immediately before reload is not lost" passed 3 of 3 runs on desktop,
    pixel5, iphone12 and ipadpro; no `@known-issue-webkit-unload` tag needed

### Installable App (PWA)

- **Install and Offline Use** ([pwa-support.feature](../tests/e2e/features/pwa-support.feature))
  - `vite-plugin-pwa` generates a web app manifest and a Workbox service worker from the
    production build; the sheet can be installed to the home screen or as a desktop app
  - The service worker precaches the HTML, JS, CSS and fonts on the first visit, so the sheet
    opens and edits are saved without a connection (character data was already in IndexedDB)
  - A newer version waits instead of taking over open tabs; a banner (`UpdateBanner`) offers
    Reload, which activates it and reloads the page
  - Service workers exist only in the production build, so the scenarios are tagged
    `@prod-only` and run under `test:e2e:prod`

### Version History

- **Version History (Character Time Travel)** ([navigation](../tests/e2e/features/version-history-navigation.feature), [undo and redo](../tests/e2e/features/version-history-undo-redo.feature), [descriptions](../tests/e2e/features/version-history-descriptions.feature), [continuing from an old version](../tests/e2e/features/continuing-from-old-version.feature))
  - Store up to 99 character versions in IndexedDB
  - Navigate through version history with arrow buttons
  - Restore any previous version; an edit still waiting to be recorded gets its
    own version first
  - Smart squashing (buffers edits, saves after 5s inactivity)
  - Combined descriptions for squashed versions
  - Meaningful, translated version descriptions for card/collection edits
    (e.g. "Added cypher", "Removed ability", "Modified equipment") instead
    of a generic "Updated character", via `detectChanges`
  - Descriptions are stored as i18n keys and translated when shown, so the
    whole history follows a language switch (scenario "Version descriptions
    follow a language switch")
  - On app boot, descriptions stored as text are rewritten as keys: English or
    German change texts, the old field-edit labels ("Changed Might pool") and
    the "Restored: " prefix map to their keys, unknown text is kept as stored.
    The old "Updated character" literal (bare or inside a squashed
    description) is recomputed from the version's snapshot diff instead.
    Safe to re-run every load, no migration flag
  - Version Navigator UI (version counter, navigation buttons)
  - Warning banner when viewing old versions; the version's age ("5 minutes ago",
    "vor 5 Minuten") follows the language (scenario "The age of an old version is
    given in German")
  - Edit from old version creates new version (no read-only mode)
  - Portrait excluded from versioning
  - Export from old version works
  - Edits still in the squash buffer when the page closes are recovered on the next load:
    `reconcileVersionHistory` compares the stored character's etag with the latest version
    and rebuilds the missing version, described from the diff. Replaces the old async
    `beforeunload` flush, which WebKit never completed; scenario "Buffered edit survives a
    reload before the squash timer expires" runs on every device profile
  - **Buffer-Based Undo/Redo (Ctrl+Z/Y)**:
    - Undo/redo buffered changes before squash timer fires
    - Granular undo of individual edits within the 5s buffer window
    - Redo stack for undone changes
    - After squash: Ctrl+Z/Y navigates through saved versions
    - Works with all edit types (fields, cards, stats, recovery rolls, damage)
    - The shortcuts also work while a checkbox or radio button has the focus; text
      fields and dialogs keep the browser's own undo
  - **Continuing from an old version**: an edit made to an old version becomes
    the latest character, and a dismissible notice names the version it came
    from. Undoing that edit returns to the old version
  - Multi-tab conflict detection ([tab-conflict.feature](../tests/e2e/features/tab-conflict.feature)):
    every edit or import not yet recorded in the history counts as a local change
    - BroadcastChannel API for cross-tab communication
    - ETag-based conflict detection
    - Conflict resolution modal UI
    - Unit tests for ConflictDetectionService and ConflictWarningModal

- **Version Comparison View** ([version-comparison.feature](../tests/e2e/features/version-comparison.feature))
  - Opt-in, off by default; toggled from Settings and persists across reload
  - Opens to the two most recent versions; each pane navigates independently
  - Change header lists every changed field between the two panes (not just top 3)
  - Field/card highlighting: changed (yellow, both panes), added (green,
    right pane only), removed (red, left pane only); renamed cards show as
    remove + add rather than a modify
  - Per-pane restore (creates a new latest version with a
    "Restored: <description>" label); other pane keeps pointing at the same
    version even across a 99-version FIFO eviction
  - Read-only: no editing or add/delete controls inside comparison view
  - Unavailable on phone-width viewports (falls back to single-pane
    navigation); available from tablet width up

---

## Related Documentation

- [TODO.md](./TODO.md) - Development roadmap and planned features
- [ARCHITECTURE.md](./ARCHITECTURE.md) - System architecture and design decisions
- [DEPLOYMENT.md](./DEPLOYMENT.md) - Deployment and hosting setup

---

**Last Updated**: December 23, 2026
