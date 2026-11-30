# TODO - Numenera Character Sheet

## 🔨 Development Workflow

**When starting a new feature:**

1. Move the topmost feature from this file to `CURRENT_FEATURE.md`
2. Delete it from this TODO file
3. Fill out the detailed planning sections in CURRENT_FEATURE.md
4. Implement the feature
5. When complete, move to FEATURES.md and delete CURRENT_FEATURE.md
6. Repeat with next feature

**File Purposes:**

- **TODO.md** (this file) - Backlog of lightweight feature requests
- **CURRENT_FEATURE.md** - Active work with full implementation details
- **FEATURES.md** - Completed, documented features

---

## 📝 Feature Request Template

When adding a new feature to this TODO, provide these **required** sections:

### Feature Name

**Overview** (Required)  
Brief description of what the feature does and why it's needed.

**Goals** (Required)

- What problems does this solve?
- What user needs does it address?

**E2E Tests** (Required)

- File: `tests/e2e/features/[name].feature`
- List expected Gherkin scenarios

_Note: Detailed planning (Architecture, Implementation Steps, Unit Tests, Edge Cases, Success Criteria) is done in CURRENT_FEATURE.md when you start working on the feature._

---

## 🚨 Must-Have (Technical Debt)

_None._

---

## 📋 Feature Backlog

### Visual Regression Tests for Component Styling

**Overview**  
The per-type card themes (cyphers blue, artifacts gold, …) are not guarded by
any test: the class-only `visualStyling` unit tests were removed because they
checked template class names, not the look. Needs its own design (Rule 2).

**Findings so far**

- Byte-equal screenshots are too brittle: font rasterising, compositing and
  browser versions differ between Windows dev machines and Linux CI. Use a pixel
  diff (`pixelmatch`) with a small tolerance instead.
- Generate and compare baselines in one pinned environment (the official
  Playwright Docker image, locally and in CI), one baseline per device profile.
- Screenshot single components (`locator.screenshot()`), not whole pages.
- Playwright's `toHaveScreenshot` needs its own test runner; our E2E runs
  Cucumber on the Playwright library, so the comparison and baseline store are
  ours to write.

### E2E: Vite Re-optimises Dependencies Mid-Run

The first dev-mode E2E run after a commit that adds a new bare import (e.g.
`lit-html/directives/if-defined.js`) can fail a few scenarios in the Before hook
with "Execution context was destroyed": Vite discovers the dependency on first
request, re-optimises and reloads the page. Starting the server in
`scripts/e2e.js` with `optimizeDeps: { force: true }` scans imports up front at
the cost of a few seconds per run. CI runs the production build and is not
affected.

### Stop Growing a Home-Made Component Framework

**Overview**  
lit-html renders the sheet, but getting state changes onto the screen is
hand-built, and it is growing into a framework of its own (about 1,000 lines in
`src/app/appEvents.ts`, `renderCharacterSheet.ts`,
`components/helpers/{characterEvents,SheetSections,CollectionBehavior,CardEditorBehavior,cardFormFields}.ts`
and `services/{modalService,modalContainer,modalBehavior,focusTrappingBehavior}.ts`):

- **Re-rendering by hand-routed events.** Components dispatch
  `character-updated`, `cyphers-updated`, `collection-updated`,
  `recovery-updated` and `settings-updated`. A table in `appEvents.ts` maps
  them to `rerenderSection`, and `SheetSections` gives each card section its
  own lit-html root so it can be re-rendered alone. Comments there record the
  bugs this produced: a double-render flash, listeners stacking once per
  render, a section with "no host of its own". Every new section touches the
  event name, the table and the render roots.
- **Two ways of changing state.** Field edits build a new character
  (`applyFieldUpdate`) and re-render the sheet; collections overwrite arrays on
  the shared character object (`writeCollection`, `Object.assign`) and fire
  events. `ctx.currentCharacter`, `ctx.characterBeforeUpdate` and
  `versionState`'s latest character are kept in step by hand.
- **A dialog system.** `ModalService`, `ModalContainer`, `ModalBehavior` and
  `FocusTrappingBehavior` rebuild what the native `<dialog>` element with
  `showModal()` provides: top layer, Escape, an inert page behind it.

The section-drag code (`SectionDragController`, mouse and touch inputs,
long-press, edge auto-scroll, live preview, slide) is the product's own
interaction design, not framework creep, and stays.

**Goals**

1. **One character store.** One owner, immutable updates, subscribers
   re-render on change. lit-html's diffing keeps whole-sheet re-renders cheap.
   Keyed lists (lit's `repeat` directive) should remove the reorder flash the
   per-section roots were added for. Removes the event-routing table and the
   second update style.
2. **Native `<dialog>` for modals.** Removes most of the modal and focus-trap
   code. Decide first: with a native dialog, Tab can move focus to the
   browser's own controls, so `card-modal-focus-trap.feature` and
   `value-editor.feature`'s "Tabbing never leaves the editor" need a decision
   on whether that is acceptable.
3. **Only if lifecycle pain remains after 1 and 2:** reconsider LitElement in
   light DOM (`createRenderRoot() { return this; }`). That answers the
   shadow-DOM objection in `docs/ARCHITECTURE.md`, the main reason it was
   rejected. Update the ARCHITECTURE decision record either way.

Each step is a refactor under the existing suite (Rule 6), done one at a time.

**E2E Tests**

- No new feature file: user-visible behaviour does not change, and the whole
  existing suite must stay green through each step.
- Step 2 may change the focus-trap scenarios named above, depending on the
  decision.

### Multiple Images

**Overview**  
Support multiple images per character including portrait, gear art, and reference images.

**Goals**

- Store multiple images for each character
- Switch between different character portraits
- Add reference images for equipment and abilities
- Manage image gallery per character

**E2E Tests**

- File: `tests/e2e/features/multiple-images.feature`
- Scenarios:
  - Upload multiple images for a character
  - Switch active portrait image
  - View image gallery
  - Delete images from gallery

### Game Reference Info Modals

**Overview**  
Add help modals with game reference information for character types, descriptors, foci, cyphers, artifacts, and oddities.

**Goals**

- Provide quick reference during character creation and playing
- Help new players understand game concepts
- Reduce need to consult rulebooks
- Critical Note: only refer publicly available information (wikis, other internet sources with stable links, they can be rendered in-modal ) and don't store this data in the app since it might breach IP rules!

**E2E Tests**

- File: `tests/e2e/features/reference-info-modals.feature`
- Scenarios:
  - Open character types info modal
  - View descriptor reference
  - Browse foci information
  - Search cypher reference
  - View artifact and oddity descriptions

### Character Sharing

**Overview**  
Share characters with other players via export links or shareable JSON.

**Goals**

- Generate shareable character link including the character data (without pictures)
- Export character for sharing
- Import shared character from others
- Preview shared character before importing

**E2E Tests**

- File: `tests/e2e/features/character-sharing.feature`
- Scenarios:
  - Generate shareable character link
  - Copy character JSON for sharing
  - Import character from shared link
  - Preview shared character

### Multiple Characters

**Overview**
Add the option to have multiple characters, switch between them and also store them in one file on export

### Import/Export Cards

**Overview**
Let the gamemaster prepare cards (cyphers, artifacts...) and export them as files by dragging them onto the desktop or the explorer/finder. Let players import them by dropping them into the character sheet (auto-detect type)

### App Icon

**Overview**
`public/icon.svg` and the PNGs rendered from it (`icon-192.png`, `icon-512.png`, `apple-touch-icon.png`) are a placeholder. Replace them with a designed icon; keep the motif inside the central 80% so the maskable icon is not cropped.

## 🔗 Related Documentation

- **[FEATURES.md](./FEATURES.md)** - Completed and documented features
- **[CURRENT_FEATURE.md](./CURRENT_FEATURE.md)** - Feature currently being implemented
- **[ARCHITECTURE.md](./ARCHITECTURE.md)** - System architecture and design decisions
- **[DEPLOYMENT.md](./DEPLOYMENT.md)** - Deployment and hosting setup

---
