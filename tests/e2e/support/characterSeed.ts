import { FULL_CHARACTER } from "@/data/mockCharacters";
import type { Character } from "@/types/character";
import { PORTRAIT } from "./historySeed.js";
import {
  FIRST_CHARACTER_ID,
  type SeededCharacter,
  type SeededVersion,
  type StoredCharactersDriver,
} from "./storedCharactersDriver.js";

// Descriptions as the app stores them: i18n keys, rendered in the viewer's language.
const INITIAL_STATE = "versionHistory.changes.initialState";
const SHINS_CHANGE = "versionHistory.changes.resources.shins";

/** Versions that differ in their shins; the latest is the character as it is. */
function historyOf(character: Character, count: number): SeededVersion[] {
  return Array.from({ length: count }, (_, position) => ({
    description: position === 0 ? INITIAL_STATE : SHINS_CHANGE,
    character: { ...character, shins: character.shins + count - 1 - position },
  }));
}

function seeded(id: string, name: string, versionCount: number): SeededCharacter {
  const character = { ...FULL_CHARACTER, name };
  return { id, character, versions: historyOf(character, versionCount) };
}

/**
 * The characters a scenario starts with. Each step stores all of them again and opens the app
 * on the first, so these steps belong before any other change to the app's storage.
 */
export class CharacterSeedDsl {
  private characters: SeededCharacter[] = [];

  constructor(private stored: StoredCharactersDriver) {}

  async has(names: string[]): Promise<void> {
    this.characters = names.map((name, position) =>
      seeded(position === 0 ? FIRST_CHARACTER_ID : crypto.randomUUID(), name, 1)
    );
    await this.storeAndOpen();
  }

  async alsoHas(name: string): Promise<void> {
    this.characters.push(seeded(crypto.randomUUID(), name, 1));
    await this.storeAndOpen();
  }

  async is(name: string, changes: Partial<Character>): Promise<void> {
    const seed = this.seedOf(name);
    seed.character = { ...seed.character, ...changes };
    seed.versions = historyOf(seed.character, seed.versions.length);
    await this.storeAndOpen();
  }

  async hasPortrait(name: string): Promise<void> {
    await this.is(name, { portrait: PORTRAIT });
  }

  async hasHistory(name: string, versionCount: number): Promise<void> {
    const seed = this.seedOf(name);
    seed.versions = historyOf(seed.character, versionCount);
    await this.storeAndOpen();
  }

  /** Leaves the app closed: opening it is the upgrade. */
  async hadSingleCharacterBefore(name: string, versionCount: number): Promise<void> {
    this.characters = [seeded(FIRST_CHARACTER_ID, name, versionCount)];
    await this.stored.replaceEverything(this.characters);
  }

  async opensApp(): Promise<void> {
    await this.stored.openApp();
  }

  /** Damages the data under the running app, which notices when it next loads. */
  async isDamaged(name: string, text: string): Promise<void> {
    await this.stored.overwriteData(this.seedOf(name).id, text);
  }

  private async storeAndOpen(): Promise<void> {
    await this.stored.replaceEverything(this.characters);
    await this.stored.openApp();
  }

  private seedOf(name: string): SeededCharacter {
    const seed = this.characters.find(({ character }) => character.name === name);
    if (!seed) throw new Error(`No step gave me the character "${name}"`);
    return seed;
  }
}
