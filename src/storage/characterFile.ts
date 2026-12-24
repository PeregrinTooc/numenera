// The .numenera file format: what is written on export, and what an import makes of a file.

import type { Character } from "@/types/character";
import { type Layout, isValidLayout } from "@/types/layout";
import {
  type SectionColumns,
  columnChoicesDiffer,
  isValidSectionColumns,
  knownSectionColumns,
} from "@/types/sectionColumns";
import { sanitizeCharacter } from "@/utils/characterSanitizer";
import { isRecord } from "@/utils/typeGuards";
import { UserFacingError } from "@/utils/UserFacingError";
import { t } from "@/i18n/index";
import type { LayoutStore } from "./layoutStore";
import { SCHEMA_VERSION } from "./storageConstants";

/** What a file holds per character. */
export interface CharacterFileEntry {
  character: Character;
  layout: Layout;
  sectionColumns: SectionColumns;
}

export interface ImportResult {
  /** At least one, in the order of the file. */
  characters: Character[];
  /** How many more the file names that hold nothing a character can be read from. */
  unreadableCount: number;
  warnings: string[];
  /** The arrangement of the sheet that came with the first character. */
  layout?: Layout;
  sectionColumns?: SectionColumns;
}

/** The text of a file for one character. */
export function serializeCharacterFile(entry: CharacterFileEntry, now: number): string {
  return serialize(entry, now);
}

/** The text of a file for several characters, each with what a file for one holds. */
export function serializeAllCharactersFile(characters: CharacterFileEntry[], now: number): string {
  return serialize({ characters }, now);
}

function serialize(content: object, now: number): string {
  const header = {
    version: "1.0",
    schemaVersion: SCHEMA_VERSION,
    exportDate: new Date(now).toISOString(),
  };
  return JSON.stringify({ ...header, ...content }, null, 2);
}

function parseFileJson(text: string): Record<string, unknown> {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch (error) {
    throw new UserFacingError("errors.invalidJson", { cause: error });
  }

  if (!isRecord(data)) throw new UserFacingError("errors.invalidData");
  return data;
}

/** The content per character: a file for one is laid out like an entry itself. */
function entriesOf(fileData: Record<string, unknown>): unknown[] {
  return Array.isArray(fileData.characters) ? fileData.characters : [fileData];
}

function holdsCharacter(entry: unknown): entry is Record<string, unknown> {
  return isRecord(entry) && isRecord(entry.character);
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

/** The entry's layout, if present and valid. */
function importLayout(entry: Record<string, unknown>, warnings: string[]): Layout | undefined {
  if (!entry.layout || !Array.isArray(entry.layout)) return undefined;
  if (!isValidLayout(entry.layout)) {
    warnings.push(t("fileOperations.invalidLayout"));
    return undefined;
  }
  return entry.layout;
}

/** Whether using the imported layout and column choices would change the sheet. */
export function layoutDiffers(
  current: LayoutStore,
  { layout, sectionColumns }: ImportResult
): boolean {
  const arrangementDiffers =
    layout !== undefined && JSON.stringify(layout) !== JSON.stringify(current.loadLayout());
  const columnsDiffer =
    sectionColumns !== undefined &&
    columnChoicesDiffer(sectionColumns, current.loadSectionColumns());
  return arrangementDiffers || columnsDiffer;
}

/** The entry's valid column choices, if present, with a warning when any were dropped. */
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

/** @throws UserFacingError when the file holds no character at all */
export function parseCharacterFile(text: string): ImportResult {
  const fileData = parseFileJson(text);
  const entries = entriesOf(fileData);
  const readable = entries.filter(holdsCharacter);
  if (readable.length === 0) throw new UserFacingError("errors.noCharacterData");

  const warnings: string[] = [];
  checkSchemaVersion(fileData, warnings);
  const characters = readable.map((entry) => {
    const sanitized = sanitizeCharacter(entry.character);
    warnings.push(...sanitized.warnings);
    return sanitized.character;
  });

  return {
    characters,
    unreadableCount: entries.length - readable.length,
    warnings,
    layout: importLayout(readable[0], warnings),
    sectionColumns: importSectionColumns(readable[0], warnings),
  };
}
