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
  character: Character;
  warnings: string[];
  layout?: Layout;
  hasLayoutDifference: boolean;
  sectionColumns?: SectionColumns;
}

/** The text of a file for one character. */
export function serializeCharacterFile(entry: CharacterFileEntry, now: number): string {
  return serialize(entry, now);
}

function serialize(content: object, now: number): string {
  const header = {
    version: "1.0",
    schemaVersion: SCHEMA_VERSION,
    exportDate: new Date(now).toISOString(),
  };
  return JSON.stringify({ ...header, ...content }, null, 2);
}

/** Parse the file text into the top-level file object that carries the character. */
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

  const fileData = data as Record<string, unknown>;
  if (!fileData.character) {
    throw new UserFacingError("errors.noCharacterData");
  }
  return fileData;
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

/** The file's layout, if present and valid. */
function importLayout(fileData: Record<string, unknown>, warnings: string[]): Layout | undefined {
  if (!fileData.layout || !Array.isArray(fileData.layout)) return undefined;
  if (!isValidLayout(fileData.layout)) {
    warnings.push(t("fileOperations.invalidLayout"));
    return undefined;
  }
  return fileData.layout;
}

/** Whether using the file's layout and column choices would change the sheet. */
function layoutDiffers(
  current: LayoutStore,
  layout?: Layout,
  sectionColumns?: SectionColumns
): boolean {
  const arrangementDiffers =
    layout !== undefined && JSON.stringify(layout) !== JSON.stringify(current.loadLayout());
  const columnsDiffer =
    sectionColumns !== undefined &&
    columnChoicesDiffer(sectionColumns, current.loadSectionColumns());
  return arrangementDiffers || columnsDiffer;
}

/** The file's valid column choices, if present, with a warning when any were dropped. */
function importSectionColumns(
  fileData: Record<string, unknown>,
  warnings: string[]
): SectionColumns | undefined {
  if (fileData.sectionColumns === undefined) return undefined;
  if (!isValidSectionColumns(fileData.sectionColumns)) {
    warnings.push(t("fileOperations.invalidSectionColumns"));
  }
  return knownSectionColumns(fileData.sectionColumns);
}

/**
 * @throws Error only for completely invalid JSON or missing character data
 */
export function parseCharacterFile(text: string, layoutStore: LayoutStore): ImportResult {
  const fileData = parseFileJson(text);

  const schemaWarnings: string[] = [];
  checkSchemaVersion(fileData, schemaWarnings);

  const sanitizeResult = sanitizeCharacter(fileData.character);

  const warnings = [...schemaWarnings, ...sanitizeResult.warnings];
  const layout = importLayout(fileData, warnings);
  const sectionColumns = importSectionColumns(fileData, warnings);

  return {
    character: sanitizeResult.character,
    warnings,
    layout,
    hasLayoutDifference: layoutDiffers(layoutStore, layout, sectionColumns),
    sectionColumns,
  };
}
