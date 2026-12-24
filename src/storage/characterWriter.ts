import type { Character } from "@/types/character";
import type { CharacterId } from "./characterId";
import { clearCharacterState, saveCharacterState } from "./storageFactory";

const writers = new Map<CharacterId, CharacterWriter>();

/** The writer of character `id`. After a deletion there is a new one, should the id be used again. */
export function characterWriter(id: CharacterId): CharacterWriter {
  const writer = writers.get(id) ?? new CharacterWriter(id);
  writers.set(id, writer);
  return writer;
}

/**
 * Saves a character until it is deleted. Whoever has it open shares one writer, so that no save
 * brings it back that comes late, such as of an edit or of a version still being restored.
 */
export class CharacterWriter {
  private deleted: Promise<boolean> = Promise.resolve(false);

  constructor(private readonly id: CharacterId) {}

  /** Waits for a deletion under way, and does nothing once that has succeeded. */
  async save(character: Character): Promise<void> {
    if (await this.deleted) return;
    await saveCharacterState(this.id, character);
  }

  /** Resolves once a deletion under way has succeeded or failed. */
  isDeleted(): Promise<boolean> {
    return this.deleted;
  }

  /** Rejects when the character stays stored; the saves that have waited are then made. */
  async delete(): Promise<void> {
    // In the same number of steps as a save, so that one asked for earlier is made before
    const deletion = this.deleted.then(() => clearCharacterState(this.id));
    this.deleted = deletion.then(
      () => true,
      () => false
    );
    await deletion;
    writers.delete(this.id);
  }
}
