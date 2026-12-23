import type { Character } from "@/types/character";

type EditListener = (before: Character, after: Character) => void;
type ReplayListener = (character: Character) => void;

/** Owns the character on screen. */
export class CharacterStore {
  private character: Character | null = null;
  private editListeners: EditListener[] = [];
  private replayListeners: ReplayListener[] = [];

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
    this.editListeners.forEach((listener) => listener(before, after));
  }

  /** Put back a character from the edit history (undo, redo): a change, but not a new edit. */
  replay(character: Character): void {
    this.character = character;
    this.replayListeners.forEach((listener) => listener(character));
  }

  onEdit(listener: EditListener): void {
    this.editListeners.push(listener);
  }

  onReplay(listener: ReplayListener): void {
    this.replayListeners.push(listener);
  }
}
