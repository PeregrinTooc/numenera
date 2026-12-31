# Styling Rules

**Context:** Styling detail supporting Rule #9 in `CLAUDE.md` (responsive across
all viewports). Where the theme is declared, and why class names must be
literal, is under Gotchas in `CLAUDE.md`.

---

## Mobile First

- Design for the mobile viewport first (320px and up), then add to it for larger
  screens with `md:`, `lg:` and `xl:` utilities.
- Test on actual devices when possible.

## Touch Targets

- Every interactive element is at least 44×44px.
- Leave enough space between tap targets.
- No interaction depends on hover alone.

## Theme and CSS

- Colours, breakpoints and fonts come from the theme, for example
  `bg-numenera-primary` rather than `bg-blue-600`.
- Don't restate theme values as prose elsewhere; a second copy drifts from the
  code.
- Use Tailwind utilities where possible. Write custom CSS only when necessary,
  in a file of the component it belongs to (`src/styles/components/`).
