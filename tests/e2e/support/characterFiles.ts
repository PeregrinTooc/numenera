import type { Character } from "@/types/character";
import { DEFAULT_LAYOUT } from "@/types/layout";
import { FULL_CHARACTER } from "./cardTestFixtures.js";
import type { CharacterFilesDriver } from "./characterFilesDriver.js";
import type { CharactersDsl } from "./characters.js";
import { numeneraFile, severalCharactersFile } from "./fileImport.js";

function fileWith(name: string, changes: Partial<Character> = {}): unknown {
  return numeneraFile({ ...FULL_CHARACTER, name, ...changes });
}

/** Files that add to my characters. */
export class CharacterFilesDsl {
  private file: unknown;

  constructor(
    private files: CharacterFilesDriver,
    private characters: CharactersDsl
  ) {}

  hasFileHolding(names: string[]): void {
    this.file = severalCharactersFile(
      names.map((name) => ({
        character: { ...FULL_CHARACTER, name },
        layout: DEFAULT_LAYOUT,
        sectionColumns: {},
      }))
    );
  }

  async imports(name: string): Promise<void> {
    await this.characters.opensList();
    await this.files.importNewCharacter(fileWith(name));
  }

  async importsNameIHave(name: string, tier: number): Promise<void> {
    this.file = fileWith(name, { tier });
    await this.importsFileWithNameIHave();
  }

  async importsFileWithNameIHave(): Promise<void> {
    await this.characters.opensList();
    await this.files.importUntilAsked(this.file);
  }

  async replaces(name: string): Promise<void> {
    await this.expectAskedAbout(name);
    await this.files.replace();
  }

  async addsCopy(): Promise<void> {
    await this.files.addCopy();
  }

  async expectAskedAbout(name: string): Promise<void> {
    await this.files.expectAskedAbout(name);
  }

  async expectNamed(name: string, count: number): Promise<void> {
    await this.characters.opensList();
    await this.files.expectNamed(name, count);
  }

  async expectNamedOfTiers(name: string, count: number, tiers: number[]): Promise<void> {
    await this.expectNamed(name, count);
    await this.files.expectTiersOf(name, tiers);
  }
}
