# CLAUDE.md

Guidance for Claude Code (and any AI assistant) working in this repository.

This file is the entry point. It holds the non-negotiable rules and the facts you
need most often. Detailed guidance lives in `docs/rules/` — read the relevant file
when you need depth.

---

## Project Snapshot

A responsive single-page web app for managing Numenera P&P RPG characters.

| Aspect      | Choice                                                              |
| ----------- | ------------------------------------------------------------------- |
| Language    | TypeScript (strict)                                                 |
| Build       | Vite 7                                                              |
| Rendering   | Plain classes with `lit-html` templates (**not** LitElement)        |
| Styling     | Tailwind CSS v4 (`@theme` in `src/styles/main.css`) + component CSS |
| i18n        | i18next (`en` development, `de` production)                         |
| Persistence | IndexedDB primary, localStorage fallback, behind a storage adapter  |
| Unit tests  | Vitest + jsdom + fake-indexeddb                                     |
| E2E tests   | Cucumber (Gherkin) driving Playwright                               |
| CI/CD       | GitHub Actions → GitHub Pages                                       |

Why plain classes instead of LitElement, and other significant decisions:
see `docs/ARCHITECTURE.md`.

---

## Commands

```bash
npm run dev              # dev server on http://localhost:3000
npm run dev:lan          # same over HTTPS on the network, for testing on other devices
npm run build            # tsc && vite build
npm run preview          # preview production build

npm run test:unit        # Vitest, all unit tests
npm run test:unit:watch  # Vitest watch mode
npm run test:e2e -- tests/e2e/features/some.feature   # one feature file
npm run test:e2e:all     # every feature file
npm run test:e2e:prod    # against the production build (what CI runs)
npm run test:e2e:current # only scenarios tagged @current

npm run lint             # ESLint
npm run format           # Prettier write
npm run typecheck:tests  # type-check src/ and tests/ (tsconfig.test.json)
npm run check:i18n       # verify every t() key exists in en.json AND de.json
```

**Never invoke `cucumber-js` directly.** The npm scripts go through
`scripts/e2e.js`, which starts Vite on a free port with `--strictPort`, hands
that port to Cucumber as `E2E_PORT`, and tears the server down afterwards.
Without `E2E_PORT` the support code refuses to start. Set `E2E_PORT` yourself to
pin a port.

### Filtering test runs

Every `test:unit*` and `test:e2e*` script accepts extra arguments after `--`,
which are forwarded to the underlying test runner — narrow a run to a file, a
name pattern, or both instead of running the whole suite.

```bash
# Vitest: positional filepath pattern, -t for a test-name pattern
npm run test:unit -- tests/unit/abilitiesBox.test.ts
npm run test:unit -- -t "renders correctly"
npm run test:unit:watch -- tests/unit/abilitiesBox.test.ts

# Cucumber: --name for a scenario-name pattern, plus any cucumber-js CLI flag
npm run test:e2e -- tests/e2e/features/some.feature --name "some scenario"
npm run test:e2e:all -- --name "some scenario"
npm run test:e2e:current -- --name "some scenario"
npm run test:e2e:prod -- --name "some scenario"
```

---

## Layout

```
src/
├── app/          # bootstrap, rendering, version navigation (main.ts stays thin)
├── characters/   # which character is open, what its data is called, the list
├── types/        # TypeScript interfaces & types
├── storage/      # persistence layer (adapters, factory, import/export)
├── services/     # cross-cutting services (auto-save, version history, modals)
├── components/   # UI components, one class per file
│   └── helpers/  # shared component behaviours
├── utils/        # pure utility functions
├── i18n/         # i18next setup + locales/{en,de}.json
├── data/         # mock/default characters
└── styles/       # main.css + components/ + utilities/
tests/
├── unit/         # Vitest specs
└── e2e/
    ├── features/         # Gherkin .feature files
    ├── step-definitions/ # step implementations
    └── support/          # world, hooks, helpers
docs/
├── rules/        # the detailed rules this file points to
├── ARCHITECTURE.md, FEATURES.md, TODO.md, CURRENT_FEATURE.md, ...
```

---

## The 13 Rules

**These rules are ABSOLUTE and NON-NEGOTIABLE.** Each one states
`Exception: None` in its detail file, and that is meant literally.

Where the codebase currently violates a rule, the **code** is wrong, not the
rule. Fix the violation; do not relax the rule and do not copy the violating
pattern. Outstanding violations are tracked in `docs/RULE_VIOLATIONS.md`.

If a rule ever appears genuinely impossible or self-contradictory, raise it with
the maintainer rather than quietly working around it.

### 1. The maintainer approves before anything is merged

Open a pull request that shows what changed, why, and the state of the tests.
Merge only when the maintainer says so. Commits on a branch need no approval, so
the pull request has to be small enough to review: at most 30 changed files.
→ `docs/rules/workflow.md`, `docs/rules/git.md`

### 2. BDD first — no feature code without a feature file

Write the `.feature` file in `tests/e2e/features/` first, in Gherkin, describing
user-visible behaviour. Bug fixes get a scenario too.
→ `docs/rules/workflow.md`

### 3. TDD always — Red, Green, Refactor

One failing test, minimal code to pass it, refactor with tests green, repeat.
→ `docs/rules/workflow.md`, `docs/rules/testing.md`

### 4. i18n everything — no hardcoded user-facing text

`import { t } from "../i18n/index.js";` then `${t("your.key")}`. Every key must
exist in **both** `en.json` and `de.json`. The pre-commit hook blocks commits
that violate this. Technical attributes (`class`, `data-testid`, `role`) are not
translated.
→ `docs/rules/i18n.md`

### 5. TypeScript strict — no `any`

Explicit return types on exports. `unknown` plus a type guard when the type is
genuinely unknown. `interface` for object shapes, `type` for unions.
→ `docs/rules/code-quality.md`

### 6. Make the change easy, then make the easy change

Refactor first so the feature becomes trivial, keeping tests green throughout.
A refactoring gets its own pull request and changes no well-designed test. Work may
span several pull requests, with at most three open at once.
→ `docs/rules/workflow.md`

### 7. Conventional commits, non-interactive

`type(scope): subject`. Use one `-m` flag per paragraph — never embed newlines in
a single `-m`. Chain with `&&`, not `;`. Keep messages concise and don't mention
test state.
→ `docs/rules/git.md`

### 8. Commit only working code

Unit tests, the linter and every new or changed E2E scenario pass first. Husky
enforces the first two; CI runs the whole E2E suite before a merge.
→ `docs/rules/git.md`

### 9. Responsive across all viewports

Desktop Chrome, Pixel 5, iPhone 12, iPad Pro — run per profile via `DEVICE`
(see `docs/rules/testing.md`). Features must work on all of them.
→ `docs/rules/testing.md`, `docs/rules/styling.md`

### 10. One test at a time

Never leave several tests failing at once. Each passing test informs the next.
→ `docs/rules/workflow.md`

### 11. Storage through adapters only

Never touch `localStorage` directly from a component. Go through
`src/storage/storageFactory.ts` (`saveCharacterState` / `loadCharacterState` /
`clearCharacterState`), which selects IndexedDB or localStorage at runtime.
→ `docs/rules/architecture.md`

### 12. Simple design — no design smells

No overlong units, no duplication, nothing speculative (YAGNI), no defensive
checks without a contract in evidence, no comments that restate code, describe
absent features or narrate history, and no tests that mock, spy on or reach into
code inside the same architectural boundary. **Every review** — the Rule 1
presentation, `/code-review`, reviewer agents, `tdd-wrapup` and `refactor` —
runs the checklist in `docs/rules/design.md` against the change and reports the
result.
→ `docs/rules/design.md`

### 13. Agree on the structure before writing code

Before a change that adds a module, moves a responsibility or needs more than one
pull request, describe in the chat how it works, the simplest alternative and how
much it touches. Ask how the maintainer pictures it, and wait for the answer. Come
back when the work outgrows what was agreed.
→ `docs/rules/workflow.md`

---

## Decision Tree

```
Starting a task?
├─ New module, moved role or
│  more than one PR?           Yes → agree on the structure first (Rule 13)
├─ Feature file exists?        No → write it first (Rule 2)
├─ Test exists for this?       No → write it first (Rule 3)
├─ Needs refactoring first?    Yes → refactor first (Rule 6)
├─ Adding user-facing text?    Yes → use t() and add both locales (Rule 4)
├─ Several tests failing?      Yes → focus on one (Rule 10)
├─ All tests passing?          No → fix them (Rule 8)
├─ Design smell in the change? Yes → remove it (Rule 12)
├─ Three PRs open?             Yes → get one of them merged first (Rule 6)
└─ Ready for review?           → open a pull request (Rule 1)
```

---

## Gotchas

- **Use `@/` path aliases for src imports** (Rule 5), e.g.
  `import { t } from "@/i18n/index";`. Aliases are configured in
  `tsconfig.json`, `vite.config.ts` and `vitest.config.ts`.
- **Formatting is Prettier's job.** Run `npm run format`; don't hand-format.
- **Tailwind theme values live in the `@theme` block of `src/styles/main.css`**
  as `--color-*`, `--breakpoint-*` and `--font-*` custom properties. That is the
  only place Tailwind v4 reads; there is no `tailwind.config.js`.
- **Tailwind class names must be literal.** Constructing them
  (`` `bg-${theme}-100` ``) means the class is never generated in the production
  build, because Tailwind scans source for literal strings.
- **Version history excludes the portrait** — see `src/storage/versionHistory.ts`.
- **Where docs live:** `docs/FEATURES.md` is completed work, `docs/TODO.md` is the
  backlog, `docs/CURRENT_FEATURE.md` is the feature in flight. Move entries
  between them as work progresses; keep them accurate.

---

## Detailed Rules

| Topic                                        | File                         |
| -------------------------------------------- | ---------------------------- |
| BDD/TDD process, refactoring, commits        | `docs/rules/workflow.md`     |
| TypeScript, linting, errors, organisation    | `docs/rules/code-quality.md` |
| Translation keys and the pre-commit hook     | `docs/rules/i18n.md`         |
| Commit format, branches, Husky hooks         | `docs/rules/git.md`          |
| Test structure, viewports, mocking           | `docs/rules/testing.md`      |
| Boundaries, storage, state, components, time | `docs/rules/architecture.md` |
| Mobile first, touch targets, theme, CSS      | `docs/rules/styling.md`      |
| Numenera game mechanics and validation       | `docs/rules/numenera.md`     |
| Design smells and the review checklist       | `docs/rules/design.md`       |

Project documentation (not rules): `docs/ARCHITECTURE.md`, `docs/FEATURES.md`,
`docs/TODO.md`, `docs/CURRENT_FEATURE.md`, `docs/I18N.md`,
`docs/REFACTORING_LOG.md`.
