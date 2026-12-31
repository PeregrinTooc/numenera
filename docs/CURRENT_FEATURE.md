# Current Feature: Several Characters

Keep several characters, switch between them and store them in one file.
How it works: [ARCHITECTURE.md](./ARCHITECTURE.md#several-characters).
Scenarios: `tests/e2e/features/multiple-characters.feature` and `character-files.feature`.

## Done

- The names of a character's data are in one place
- The list of characters, opened from the header; a click opens one
- "New character" and "Add example", at the foot of the list, add a character and open it
- The menu of a character in the list exports or deletes it; a tab that shows a character
  deleted elsewhere says so and opens another one
- "Import file", at the foot of the list, adds a character, or asks what to do if I have one of
  that name; the header no longer imports
- "Import file" also reads a file with several characters: it adds all of them and asks about each
  name I have

## To Come, One Pull Request Each

1. Export all characters in one file
