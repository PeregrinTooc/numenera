# Current Feature: Several Characters

Keep several characters, switch between them and store them in one file.
How it works: [ARCHITECTURE.md](./ARCHITECTURE.md#7-several-characters).
Scenarios: `tests/e2e/features/multiple-characters.feature`.

## Done

- The names of a character's data are in one place
- The list of characters, opened from the header; a click opens one
- "New character" and "Add example", at the foot of the list, add a character and open it

## To Come, One Pull Request Each

1. Delete a character
2. Move Import from the header into the list, and let it add a character or replace the
   open one
3. Export all characters in one file
