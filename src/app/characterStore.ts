import type { Character } from "@/types/character";

type EditListener = (before: Character, after: Character) => void;

/** Owns the character on screen. */
export class CharacterStore {
  private character: Character | null = null;
  private listeners: EditListener[] = [];

  get(): Character {
    if (!this.character) throw new Error("No character is shown yet");
    return this.character;
  }

  /** Let another character take the screen (load, import, navigation). */
  show(character: Character): void {
    this.character = character;
  }

  /** Apply a change the user made; `change` returns a new character. */
  edit(change: (character: Character) => Character): void {
    const before = this.get();
    const after = change(before);
    this.character = after;
    this.listeners.forEach((listener) => listener(before, after));
  }

  onEdit(listener: EditListener): void {
    this.listeners.push(listener);
  }
}
