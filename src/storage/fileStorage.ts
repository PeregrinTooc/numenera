// Uses File System Access API for Chromium browsers, falls back to input element for others

import { Character } from "@/types/character";
import { Layout, isValidLayout } from "@/types/layout";
import {
  SectionColumns,
  columnChoicesDiffer,
  isValidSectionColumns,
  knownSectionColumns,
} from "@/types/sectionColumns";
import { SCHEMA_VERSION } from "./storageConstants.js";
import { sanitizeCharacter, type SanitizeResult } from "@/utils/characterSanitizer";
import { loadLayout, loadSectionColumns } from "./layoutStorage.js";
import { t } from "@/i18n/index";
import { isRecord } from "@/utils/typeGuards";
import { UserFacingError } from "@/utils/UserFacingError";

/** What a file holds of each character. */
export interface CharacterFileEntry {
  character: Character;
  layout?: Layout;
  sectionColumns?: SectionColumns;
}

/** A file for one character is itself its entry. */
export type CharacterFileContent = CharacterFileEntry | { characters: CharacterFileEntry[] };

export type CharacterFileData = CharacterFileContent & {
  version: string;
  schemaVersion: string;
  exportDate: string;
};

export interface ImportResult {
  /** The first one in the file; the layout and the column choices are those that came with it. */
  character: Character;
  otherCharacters: Character[];
  /** Whether the file has a list of characters, which can also hold a single one. */
  isList: boolean;
  /** How many entries of the list hold no character. */
  leftOutCount: number;
  /** About the file as a whole. */
  warnings: string[];
  /** The characters that were repaired, each with warnings of its own. */
  repaired: SanitizeResult[];
  layout?: Layout;
  hasLayoutDifference: boolean;
  sectionColumns?: SectionColumns;
}

/** The file type offered by the open and save pickers, labelled in the current language. */
export function characterFileTypes(): FilePickerAcceptType[] {
  return [
    {
      description: t("fileOperations.fileTypeDescription"),
      accept: { "application/json": [".numenera"] },
    },
  ];
}

/** Parse the file text into the top-level file object. */
function parseFileJson(text: string): Record<string, unknown> {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch (error) {
    throw new UserFacingError("errors.invalidJson", { cause: error });
  }

  if (data === null || typeof data !== "object") {
    throw new UserFacingError("errors.invalidData");
  }

  return data as Record<string, unknown>;
}

type CharacterEntry = Record<string, unknown>;

/**
 * The parts of the file that hold a character and its layout: the entries of its list, or the file
 * itself if it has none.
 */
function characterEntries(fileData: Record<string, unknown>): {
  entries: CharacterEntry[];
  leftOutCount: number;
} {
  const { character, characters } = fileData;
  if (!Array.isArray(characters)) return { entries: character ? [fileData] : [], leftOutCount: 0 };

  const entries = characters.filter(
    (entry): entry is CharacterEntry => isRecord(entry) && isRecord(entry.character)
  );
  return { entries, leftOutCount: characters.length - entries.length };
}

/** Warn about a schema mismatch but don't reject the file. */
function checkSchemaVersion(fileData: Record<string, unknown>, warnings: string[]): void {
  if (fileData.schemaVersion !== undefined && fileData.schemaVersion !== SCHEMA_VERSION) {
    warnings.push(
      t("fileOperations.schemaMismatch", {
        fileVersion: String(fileData.schemaVersion),
        currentVersion: SCHEMA_VERSION,
      })
    );
  }
}

/** The layout of an entry, if present and valid. */
function importLayout(entry: Record<string, unknown>, warnings: string[]): Layout | undefined {
  if (!entry.layout || !Array.isArray(entry.layout)) return undefined;
  if (!isValidLayout(entry.layout)) {
    warnings.push(t("fileOperations.invalidLayout"));
    return undefined;
  }
  return entry.layout;
}

/** Whether using the file's layout and column choices would change the sheet. */
function layoutDiffers(layout?: Layout, sectionColumns?: SectionColumns): boolean {
  const arrangementDiffers =
    layout !== undefined && JSON.stringify(layout) !== JSON.stringify(loadLayout());
  const columnsDiffer =
    sectionColumns !== undefined && columnChoicesDiffer(sectionColumns, loadSectionColumns());
  return arrangementDiffers || columnsDiffer;
}

/** The valid column choices of an entry, if present, with a warning when any were dropped. */
function importSectionColumns(
  entry: Record<string, unknown>,
  warnings: string[]
): SectionColumns | undefined {
  if (entry.sectionColumns === undefined) return undefined;
  if (!isValidSectionColumns(entry.sectionColumns)) {
    warnings.push(t("fileOperations.invalidSectionColumns"));
  }
  return knownSectionColumns(entry.sectionColumns);
}

/**
 * @throws Error only for completely invalid JSON or missing character data
 */
function parseCharacterFile(text: string): ImportResult {
  const fileData = parseFileJson(text);
  const { entries, leftOutCount } = characterEntries(fileData);
  if (entries.length === 0) throw new UserFacingError("errors.noCharacterData");

  const warnings: string[] = [];
  checkSchemaVersion(fileData, warnings);
  const sanitized = entries.map((entry) => sanitizeCharacter(entry.character));
  const [character, ...otherCharacters] = sanitized.map(({ character }) => character);
  const layout = importLayout(entries[0], warnings);
  const sectionColumns = importSectionColumns(entries[0], warnings);

  return {
    character,
    otherCharacters,
    isList: Array.isArray(fileData.characters),
    leftOutCount,
    warnings,
    repaired: sanitized.filter(({ warnings }) => warnings.length > 0),
    layout,
    hasLayoutDifference: layoutDiffers(layout, sectionColumns),
    sectionColumns,
  };
}

/**
 * @returns Import result with characters and warnings, or null if user cancels
 * @throws Error only for invalid JSON or missing character data
 */
async function importWithFileSystemAPI(): Promise<ImportResult | null> {
  try {
    if (!window.showOpenFilePicker) {
      throw new UserFacingError("errors.fileSystemUnavailable");
    }
    const [fileHandle] = await window.showOpenFilePicker({
      types: characterFileTypes(),
      multiple: false,
    });

    const file = await fileHandle.getFile();
    const text = await file.text();

    return parseCharacterFile(text);
  } catch (error: unknown) {
    if (error instanceof DOMException && error.name === "AbortError") {
      return null;
    }

    throw error;
  }
}

/**
 * @returns Import result with characters and warnings, or null if user cancels
 * @throws Error only for invalid JSON or missing character data
 */
async function importWithInputElement(): Promise<ImportResult | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".numenera";
    input.style.display = "none";

    input.onchange = async (e: Event) => {
      const file = (e.target as HTMLInputElement).files?.[0];

      document.body.removeChild(input);

      if (!file) {
        resolve(null);
        return;
      }

      try {
        const text = await file.text();
        const result = parseCharacterFile(text);
        resolve(result);
      } catch (error) {
        reject(error);
      }
    };

    input.oncancel = () => {
      document.body.removeChild(input);
      resolve(null);
    };

    document.body.appendChild(input);
    input.click();
  });
}

/**
 * @returns Import result with characters and warnings, or null if user cancels
 * @throws Error only for invalid JSON or missing character data
 */
export async function importCharacterFromFile(): Promise<ImportResult | null> {
  if ("showOpenFilePicker" in window) {
    return await importWithFileSystemAPI();
  } else {
    return await importWithInputElement();
  }
}
