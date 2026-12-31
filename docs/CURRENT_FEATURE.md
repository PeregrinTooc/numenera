# Current Feature: Several Characters

Keep several characters, switch between them and store them in one file.
How it works: [ARCHITECTURE.md](./ARCHITECTURE.md#7-several-characters).
Scenarios: `tests/e2e/features/multiple-characters.feature`.

## Done

- The names of a character's data are in one place
- The list of characters, opened from the header; a click opens one
- "New character" and "Add example", at the foot of the list, add a character and open it
- The menu of a character in the list exports or deletes it; a tab that shows a character
  deleted elsewhere says so and opens another one

## To Come, One Pull Request Each

1. Move Import from the header into the list, and let it add a character or replace the
   open one
2. Export all characters in one file
