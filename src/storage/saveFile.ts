import { downloadTextFile } from "@/utils/downloadFile";
import type { Clock } from "@/services/clock";
import { characterFileTypes } from "./fileStorage";

/** Whether the browser lets the user choose where a file goes, instead of downloading it. */
export function canChooseSaveLocation(): boolean {
  return "showSaveFilePicker" in window;
}

/** The file the user chose to save to, or null when they cancelled. */
export async function chooseSaveLocation(filename: string): Promise<FileSystemFileHandle | null> {
  try {
    return await window.showSaveFilePicker!({
      suggestedName: filename,
      types: characterFileTypes(),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      return null;
    }
    throw error;
  }
}

export async function writeToFile(handle: FileSystemFileHandle, content: string): Promise<void> {
  const writable = await handle.createWritable();
  await writable.write(content);
  await writable.close();
}

export function downloadCharacterFile(filename: string, content: string, clock: Clock): void {
  downloadTextFile(filename, content, "application/json", clock);
}
