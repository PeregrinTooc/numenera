import { expect } from "@playwright/test";
import type { CharacterDsl } from "./character.js";
import type { CharacterImportDriver } from "./characterImportDriver.js";
import type { TestStorageHelper } from "./testStorageHelper.js";
import { numeneraFile, severalCharactersFile } from "./fileImport.js";
import { IMPORTABLE_CHARACTERS, characterWithDamagedAttack } from "./importableCharacters.js";

const OUT_OF_RANGE_FILE = "test-hero.numenera";

export class CharacterImportDsl {
  private alert?: string;

  constructor(
    private imports: CharacterImportDriver,
    private character: CharacterDsl,
    private storage: TestStorageHelper
  ) {}

  async importsCharacterWithTier(tier: number): Promise<void> {
    await this.imports.importFile(
      OUT_OF_RANGE_FILE,
      numeneraFile({ ...IMPORTABLE_CHARACTERS[OUT_OF_RANGE_FILE], tier })
    );
  }

  async importsCharacterFile(filename: string): Promise<void> {
    const character = IMPORTABLE_CHARACTERS[filename];
    if (character === undefined) throw new Error(`No importable character for ${filename}`);
    await this.imports.importFile(filename, numeneraFile(character));
    this.character.hasImported(character);
    await this.character.expectBasicInfoShows("name", character.name);
  }

  async importsCharacterWithDamagedAttack(name: string): Promise<void> {
    this.alert = await this.imports.importFileExpectingAlert(
      "damaged.numenera",
      numeneraFile(characterWithDamagedAttack(name))
    );
  }

  async importsSeveralWithDamagedAttackOf(names: string[], damaged: string): Promise<void> {
    const characters = names.map((name) =>
      name === damaged
        ? characterWithDamagedAttack(name)
        : { ...IMPORTABLE_CHARACTERS["test-hero.numenera"], name }
    );
    this.alert = await this.imports.importFileExpectingAlert(
      "damaged.numenera",
      severalCharactersFile(characters.map((character) => ({ character })))
    );
  }

  async hasSavedCharacterWithDamagedAttack(name: string): Promise<void> {
    await this.storage.setCharacter(characterWithDamagedAttack(name));
  }

  async importsFileWithoutCharacterData(): Promise<void> {
    this.alert = await this.imports.tryToImportFile("broken.numenera", {
      version: "1.0",
    });
  }

  expectAlertReads(message: string): void {
    expect(this.alert).toBe(message);
  }

  async expectCharacterNamed(name: string): Promise<void> {
    await this.character.expectBasicInfoShows("name", name);
  }
}
