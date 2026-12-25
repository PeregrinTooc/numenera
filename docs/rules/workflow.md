# Workflow Rules

**Context:** Development process detail supporting Rules #1, #2, #3, #6, #10 and
#13 in `CLAUDE.md`. Each rule's requirement, rationale, and exception are stated
there — this file adds only what that summary doesn't: templates, the canonical
example, and process detail.

---

## Rule #1 — Approval Before Merge

### In Practice:

```
1. Run all tests
2. Run the Rule #12 review checklist (design.md) against the change
3. Open a pull request with a summary, the test state and the checklist result
4. Name every change to an existing test, and why it was needed
5. Wait for the maintainer to approve or merge
```

CI fails a pull request with more than 30 changed files. The maintainer can allow a
larger one with the label `large change`. Nobody else sets it, assistants included.

---

## Rule #2 — BDD First

### Feature File Format:

```gherkin
Feature: Brief feature description
    As a [user type]
    I want to [action]
    So that [benefit]

    Scenario: Specific scenario name
        Given [initial state]
        When [action occurs]
        And [another action]
        Then [expected outcome]
        And [another outcome]
```

### Guidelines:

- Write from the user's perspective, not the implementation's
- Use present tense
- Be specific but not implementation-focused
- One feature per file; multiple scenarios per feature when appropriate
- Reuse existing step phrases: look them up in `tests/e2e/STEP_CATALOG.md`
  (local and generated — created by `npm install`, refreshed by
  `npm run docs:steps`) before inventing a new one

**Reference:** See `testing.md` for a full worked feature file.

---

## Rule #3 — TDD Always

The canonical Red-Green-Refactor cycle, referenced by other rule files instead
of repeating it:

```typescript
// 1. RED - Write failing test
describe("StatPool", () => {
  it("should reduce current when spending points", () => {
    const pool = new StatPool(10, 0);
    pool.spend(3);
    expect(pool.current).toBe(7); // FAILS - spend() not implemented
  });
});

// 2. GREEN - Minimal implementation
class StatPool {
  constructor(
    public pool: number,
    public edge: number
  ) {
    this.current = pool;
  }
  current: number;

  spend(points: number): void {
    this.current -= points; // Simplest code to pass
  }
}

// 3. REFACTOR - Improve while keeping green
class StatPool {
  // ... (add validation, error handling, etc.)
  spend(points: number): void {
    if (points < 0) throw new Error("Cannot spend negative");
    if (points > this.current) throw new Error("Insufficient points");
    this.current -= points;
  }
}
```

---

## Rule #6 — Make the Change Easy, Then Make the Easy Change

### Example:

```
Task: Add validation to character creation

Hard way: Add validation in multiple places, duplicate logic

Easy way:
1. First: Extract character creation to single function (refactor)
2. Ensure tests still pass
3. Then: Add validation to that one function (feature)
4. Much simpler, less error-prone
```

### Refactoring:

- It gets a pull request of its own, ahead of the feature that needs it.
- No test changes, except one that is badly designed or asserts the very structure
  that is about to change.
- A change in behaviour, however small, is not part of it.

### Work That Spans Several Pull Requests:

- At most three are open at once. Get one merged before opening the next.
- Each leaves `main` ready to be released.
- One that builds on another still open has that one's branch as its base, so that it
  shows only its own files. Its description starts with "Builds on #N".
- They are reviewed and merged from the earliest to the latest. Once one is merged, the
  next gets `main` as its base, and only then is it merged.
- When a review changes one, carry the change over to every open pull request it
  affects.
- The limits hold for subagents too, however much of the work they take on.

---

## Rule #10 — One Test at a Time

### In Practice:

```
❌ BAD:
- Write 5 tests
- Try to make them all pass
- Get confused about which to fix first
- Lose track of what's working

✅ GOOD:
- Write 1 test
- Make it pass
- Commit (if appropriate)
- Write next test
- Clear progress, always working code
```

---

## Rule #13 — Agree on the Structure First

The scenarios say what the user sees. This is about what the code looks like, and it
goes into the chat, not only into a document: the maintainer may be on a phone.

### What to Present:

```
1. How it works, in about five sentences: what is new, and what existing code has
   to know about it
2. The simplest alternative, the one that changes least, and why not that one
3. Roughly how many files, how many existing tests change, and which pull requests
4. The question: "Is this how you pictured it?"
```

Then wait. If the simplest alternative looks workable, try it out before arguing
against it. Mention every decision that shapes the rest, also one that seems obvious.

### When to Come Back:

Stop and take the structure back to the maintainer when:

- the change grows to twice the estimate;
- a refactoring needs a well-designed test to change;
- a review finds several bugs around the same mechanism.

These are signs that the design is wrong, not a list of things to fix.

---

## When to Ask vs. Decide

The structure of a change is always agreed on (Rule #13). For the rest, reserve
`AskUserQuestion` for decisions you genuinely cannot resolve from the request, the
code, or a sensible default. If one reading is obviously right, take it, say so,
and keep going.

```
User: "Make it better"

You: [AskUserQuestion]
  question: "What would you like improved?"
  options:
    - "UI/styling"           — visual polish and layout
    - "Performance"          — rendering and save throughput
    - "Code structure"       — refactoring for maintainability
    - "New features"         — pick the next item from TODO.md
```

---

## Commit Frequency

- Commit after each working feature (all tests green)
- Never commit broken code
- Push regularly to trigger CI/CD

**Reference:** See `git.md` for commit format and standards.

---

## Related Rules

- **Testing:** See `testing.md` for test structure and requirements
- **Git:** See `git.md` for commit and push standards
- **Code Quality:** See `code-quality.md` for code standards
