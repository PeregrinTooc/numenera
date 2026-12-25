// Uses File System Access API for Chromium browsers, falls back to input element for others

import type { LayoutStore } from "./layoutStore";
import { t } from "@/i18n/index";
import { UserFacingError } from "@/utils/UserFacingError";
import { parseCharacterFile, type ImportResult } from "./characterFile";

/** The file type offered by the open and save pickers, labelled in the current language. */
export function characterFileTypes(): FilePickerAcceptType[] {
  return [
    {
      description: t("fileOperations.fileTypeDescription"),
      accept: { "application/json": [".numenera"] },
    },
  ];
}

/**
 * @returns Import result with character and warnings, or null if user cancels
 * @throws Error only for invalid JSON or missing character data
 */
async function importWithFileSystemAPI(layoutStore: LayoutStore): Promise<ImportResult | null> {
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

    return parseCharacterFile(text, layoutStore);
  } catch (error: unknown) {
    if (error instanceof DOMException && error.name === "AbortError") {
      return null;
    }

    throw error;
  }
}

/**
 * @returns Import result with character and warnings, or null if user cancels
 * @throws Error only for invalid JSON or missing character data
 */
async function importWithInputElement(layoutStore: LayoutStore): Promise<ImportResult | null> {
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
        const result = parseCharacterFile(text, layoutStore);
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
 * @returns Import result with character and warnings, or null if user cancels
 * @throws Error only for invalid JSON or missing character data
 */
export async function importCharacterFromFile(
  layoutStore: LayoutStore
): Promise<ImportResult | null> {
  if ("showOpenFilePicker" in window) {
    return await importWithFileSystemAPI(layoutStore);
  } else {
    return await importWithInputElement(layoutStore);
  }
}
