# Current Feature: Several Characters

Keep several characters, switch between them and store them in one file.
How it works: [ARCHITECTURE.md](./ARCHITECTURE.md#7-several-characters).
Scenarios: `tests/e2e/features/multiple-characters.feature`.

## Done

- The names of a character's data are in one place
- The list of characters, opened from the header; a click opens one
- "New" and "Load Example" add a character instead of replacing the open one

## To Come, One Pull Request Each

1. Move New, Load Example and Import from the header into the list
2. Delete a character
3. Let an import add a character or replace the open one
4. Export all characters in one file
