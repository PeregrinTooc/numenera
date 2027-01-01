import { expect, type Page } from "@playwright/test";
import type { Character } from "@/types/character";
import { DEFAULT_LAYOUT } from "@/types/layout";
import { FULL_CHARACTER } from "./cardTestFixtures.js";
import type { CharacterFilesDriver } from "./characterFilesDriver.js";
import type { CharactersDsl } from "./characters.js";
import { numeneraFile, severalCharactersFile } from "./fileImport.js";
import type { PortraitDsl } from "./portrait.js";

/** The DSLs that act on another device. */
export interface OtherDevice {
  characters: CharactersDsl;
  characterFiles: CharacterFilesDsl;
  portrait: PortraitDsl;
}

function fileWith(name: string, changes: Partial<Character> = {}): unknown {
  return numeneraFile({ ...FULL_CHARACTER, name, ...changes });
}

/** Files that add to my characters or hold all of them. */
export class CharacterFilesDsl {
  private file: unknown;
  private otherDevice?: OtherDevice;

  constructor(
    private files: CharacterFilesDriver,
    private characters: CharactersDsl,
    private dslsFor: (page: Page) => OtherDevice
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
    await this.importsWithoutQuestion(fileWith(name));
  }

  async importsWithoutQuestion(file: unknown): Promise<void> {
    await this.characters.opensList();
    await this.files.importNewCharacter(file);
  }

  async exportsAll(): Promise<void> {
    await this.characters.opensList();
    this.file = await this.files.exportAll();
  }

  async importsFileOnOtherDevice(): Promise<void> {
    this.otherDevice = this.dslsFor(await this.files.openOtherDevice());
    await this.otherDevice.characterFiles.importsWithoutQuestion(this.file);
    await this.otherDevice.characterFiles.expectBackInList();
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

  expectFileHolds(name: string, tier: number): void {
    const { characters } = this.file as { characters: { character: Character }[] };
    expect(characters.map(({ character }) => character)).toContainEqual(
      expect.objectContaining({ name, tier })
    );
  }

  async expectOnOtherDevice(names: string[]): Promise<void> {
    for (const name of names) await this.other().characterFiles.expectNamed(name, 1);
  }

  async expectPortraitOnOtherDevice(name: string): Promise<void> {
    await this.other().characters.switchesTo(name);
    await this.other().portrait.expectShown();
  }

  async expectBackInList(): Promise<void> {
    await this.files.expectListShown();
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

  private other(): OtherDevice {
    if (!this.otherDevice) throw new Error("Nothing was done on another device");
    return this.otherDevice;
  }
}
