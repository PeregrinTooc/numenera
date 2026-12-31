# Architecture Rules

**Context:** The rules that guide how we design, including Rule #11 in
`CLAUDE.md`. How the app is built today, and why, is in `docs/ARCHITECTURE.md`.
Where the code breaks a rule, `docs/RULE_VIOLATIONS.md` lists it.

---

## Boundaries and Dependencies

- **Imports point inward and never form a circle.** The UI (`main.ts`, `app/`,
  `components/` and whatever shows something in `characters/`) uses logic and
  storage, never the reverse, so that these can change and be tested without it.
- **Undecided? Draw a boundary.** An open question stays behind a module
  boundary, without either option being built, so that changing our mind stays
  cheap.
- **External data is untrusted until verified.** Files, stored data and messages
  can be damaged, outdated or edited by hand.
- **Keep dependencies few, small and focused.** Each one adds to the bundle and
  has to be kept up to date.

---

## Rule #11 — Storage Through Adapters Only

- **Components never touch browser storage; character data goes through
  `storageFactory`.** One place decides where the character lives, so the storage
  can change without touching components. The contract of an adapter is
  `src/storage/ICharacterStorage.ts`.

---

## Character State

- **`CharacterStore` owns the character on screen; components change it only
  through the `edit` function they are given, and neither save nor record it.**
  Rendering, saving, version history and conflict detection then follow from
  every change. UI state, such as an open editor or a drag in progress, stays in
  the component.
- **A character is never mutated; a change returns a new object.** Version
  history and undo keep the earlier ones.
- **No global state library.** The store already owns the state that is shared.

---

## Components

- **A component is a plain class whose `render()` returns a lit-html template.**
  No LitElement and no shadow DOM: both were tried and reverted.
- **Components declare their markup; they never build it by hand.** No
  `innerHTML` or `createElement`, and event handlers are bound in the template,
  so that rendering keeps the DOM and its handlers in step with the data.
- **A component does one thing, hides its state and is used only through its
  public methods.** It can then change without its users changing.

---

## Time

- **All time goes through the injected `Clock`** (`@/services/clock`), so that
  tests can move time themselves. The app creates one clock in
  `createAppContext` and passes it to whatever needs it. ESLint rejects direct
  timers and reads of the current time in `src/` (`eslint.config.js`).
