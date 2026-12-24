import { expect, type Page } from "@playwright/test";
import { FULL_CHARACTER } from "@/data/mockCharacters";
import type { Character } from "@/types/character";
import { DEFAULT_LAYOUT } from "@/types/layout";
import type { CharacterDsl } from "./character.js";
import type { CharacterListDriver } from "./characterListDriver.js";
import type { CharactersDsl } from "./characters.js";
import type { CharacterFilesDriver } from "./characterFilesDriver.js";
import type { FileExportDsl } from "./fileExport.js";
import { numeneraFile, severalCharactersFile } from "./fileImport.js";
import type { PortraitDsl } from "./portrait.js";

/** The DSLs that act on another device. */
export interface OtherDevice {
  characters: CharactersDsl;
  characterFiles: CharacterFilesDsl;
  portrait: PortraitDsl;
}

interface CharacterFile {
  filename: string;
  content: unknown;
  /** The character the app opens once the file is imported. */
  opens: string;
}

function charactersIn(content: unknown): Character[] {
  const { characters } = content as { characters: { character: Character }[] };
  return characters.map(({ character }) => character);
}

function fileWithOne(name: string, changes: Partial<Character> = {}): CharacterFile {
  return {
    filename: "one-character.numenera",
    content: numeneraFile({ ...FULL_CHARACTER, name, ...changes }),
    opens: name,
  };
}

/** Files that add to my characters or hold all of them. */
export class CharacterFilesDsl {
  private file?: CharacterFile;
  private otherDevice?: OtherDevice;

  constructor(
    private files: CharacterFilesDriver,
    private list: CharacterListDriver,
    private character: CharacterDsl,
    private exports: FileExportDsl,
    private dslsFor: (page: Page) => OtherDevice
  ) {}

  hasFileHolding(names: string[]): void {
    const entries = names.map((name) => ({
      character: { ...FULL_CHARACTER, name },
      layout: DEFAULT_LAYOUT,
      sectionColumns: {},
    }));
    this.file = {
      filename: "several-characters.numenera",
      content: severalCharactersFile(entries),
      opens: names[0],
    };
  }

  async importsCharacter(name: string): Promise<void> {
    await this.importsWithoutQuestion(fileWithOne(name));
  }

  async importsCharacterWithNameIHave(name: string, tier: number): Promise<void> {
    this.file = fileWithOne(name, { tier });
    await this.importsFileWithNameIHave();
  }

  async importsFileWithNameIHave(): Promise<void> {
    await this.bringsIn(this.currentFile());
    await this.files.waitForQuestion();
  }

  async replaces(name: string): Promise<void> {
    await this.files.replace(name);
    await this.expectImported(this.currentFile());
  }

  async addsCopy(): Promise<void> {
    await this.files.addCopy();
    await this.expectImported(this.currentFile());
  }

  async exportsAll(): Promise<void> {
    await this.exports.watchSaves();
    await this.list.open();
    await this.list.exportAll();
    const { filename, data } = await this.exports.savedFile();
    const content: unknown = JSON.parse(data);
    this.file = { filename, content, opens: charactersIn(content)[0].name };
  }

  async importsFileOnOtherDevice(): Promise<void> {
    this.otherDevice = this.dslsFor(await this.files.openOtherDevice());
    await this.otherDevice.characterFiles.importsWithoutQuestion(this.currentFile());
  }

  expectFileHolds(name: string, tier: number): void {
    expect(charactersIn(this.currentFile().content)).toContainEqual(
      expect.objectContaining({ name, tier })
    );
  }

  async expectAskedAbout(name: string): Promise<void> {
    await this.files.expectAskedAbout(name);
  }

  async expectOnOtherDevice(names: string[]): Promise<void> {
    await this.other().characters.expectInclude(names);
  }

  async expectPortraitOnOtherDevice(name: string): Promise<void> {
    await this.other().characters.switchesTo(name);
    await this.other().portrait.expectShown();
  }

  private async importsWithoutQuestion(file: CharacterFile): Promise<void> {
    await this.bringsIn(file);
    await this.expectImported(file);
  }

  private async bringsIn({ filename, content }: CharacterFile): Promise<void> {
    await this.list.open();
    await this.files.importFile(filename, content);
  }

  private async expectImported(file: CharacterFile): Promise<void> {
    await this.character.expectBasicInfoShows("name", file.opens);
    await this.list.expectClosed();
  }

  private currentFile(): CharacterFile {
    if (!this.file) throw new Error("No step produced a file");
    return this.file;
  }

  private other(): OtherDevice {
    if (!this.otherDevice) throw new Error("Nothing was done on another device");
    return this.otherDevice;
  }
}
