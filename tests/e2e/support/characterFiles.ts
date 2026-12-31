import type { Character } from "@/types/character";
import { FULL_CHARACTER } from "./cardTestFixtures.js";
import type { CharacterFilesDriver } from "./characterFilesDriver.js";
import type { CharactersDsl } from "./characters.js";
import { numeneraFile } from "./fileImport.js";

function fileWith(name: string, changes: Partial<Character> = {}): unknown {
  return numeneraFile({ ...FULL_CHARACTER, name, ...changes });
}

/** Files that add to my characters. */
export class CharacterFilesDsl {
  constructor(
    private files: CharacterFilesDriver,
    private characters: CharactersDsl
  ) {}

  async imports(name: string): Promise<void> {
    await this.characters.opensList();
    await this.files.importNewCharacter(fileWith(name));
  }

  async importsNameIHave(name: string, tier: number): Promise<void> {
    await this.characters.opensList();
    await this.files.importUntilAsked(fileWith(name, { tier }));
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
