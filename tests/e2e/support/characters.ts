import { FULL_CHARACTER } from "@/data/mockCharacters";
import type { Character } from "@/types/character";
import type { CharacterDsl } from "./character.js";
import type { CharactersDriver, StoredCharacter, StoredVersion } from "./charactersDriver.js";

// Descriptions as the app stores them: i18n keys, rendered in the viewer's language.
const INITIAL_STATE = "versionHistory.changes.initialState";
const SHINS_CHANGE = "versionHistory.changes.resources.shins";

/** Versions that differ in their shins; the latest is the character as it is. */
function historyOf(character: Character, count: number): StoredVersion[] {
  return Array.from({ length: count }, (_, position) => ({
    description: position === 0 ? INITIAL_STATE : SHINS_CHANGE,
    character: { ...character, shins: character.shins + count - 1 - position },
  }));
}

function stored(name: string, versionCount = 1): StoredCharacter {
  const character = { ...FULL_CHARACTER, name };
  return { character, versions: historyOf(character, versionCount) };
}

/**
 * My characters: those a scenario starts with, the list of them, switching and adding.
 * Each step that says what I start with stores them all again and opens the app on the first,
 * so these steps belong before any other change to the app's storage.
 */
export class CharactersDsl {
  private mine: StoredCharacter[] = [];

  constructor(
    private driver: CharactersDriver,
    private character: CharacterDsl
  ) {}

  async has(names: string[]): Promise<void> {
    this.mine = names.map((name) => stored(name));
    await this.storeAndOpen();
  }

  async is(name: string, details: Partial<Character>): Promise<void> {
    const mine = this.mineCalled(name);
    mine.character = { ...mine.character, ...details };
    mine.versions = historyOf(mine.character, mine.versions.length);
    await this.storeAndOpen();
  }

  async hasHistory(name: string, versionCount: number): Promise<void> {
    const mine = this.mineCalled(name);
    mine.versions = historyOf(mine.character, versionCount);
    await this.storeAndOpen();
  }

  /** Leaves the app closed: opening it is the upgrade. */
  async hadSingleCharacterBefore(name: string, versionCount: number): Promise<void> {
    await this.driver.replaceEverything([stored(name, versionCount)]);
  }

  async opensApp(): Promise<void> {
    await this.driver.openApp();
  }

  async reopensApp(): Promise<void> {
    await this.driver.reopenApp();
  }

  async opensList(): Promise<void> {
    await this.driver.openList();
  }

  async switchesTo(name: string): Promise<void> {
    await this.driver.openList();
    await this.driver.openCharacter(name);
    await this.expectOpen(name);
  }

  async triesToSwitchTo(name: string): Promise<void> {
    await this.driver.openList();
    await this.driver.tryToOpenCharacter(name);
  }

  async startsNew(): Promise<void> {
    await this.character.createsNewCharacter();
  }

  async addsExample(): Promise<void> {
    await this.character.loadsSampleCharacter();
  }

  async expectOpen(name: string): Promise<void> {
    await this.character.expectBasicInfoShows("name", name);
  }

  async expectListed(names: string[]): Promise<void> {
    await this.driver.expectNames(names);
  }

  async expectMarkedOpen(name: string): Promise<void> {
    await this.driver.expectOnlyOneMarkedOpen(name);
  }

  async expectDescribed(name: string, description: string): Promise<void> {
    await this.driver.expectDescribed(name, description);
  }

  private async storeAndOpen(): Promise<void> {
    await this.driver.replaceEverything(this.mine);
    await this.driver.openApp();
  }

  private mineCalled(name: string): StoredCharacter {
    const mine = this.mine.find(({ character }) => character.name === name);
    if (!mine) throw new Error(`No step gave me the character "${name}"`);
    return mine;
  }
}
