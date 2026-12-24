import type { Clock } from "@/services/clock";
import type { Character } from "@/types/character";
import type { CharacterId } from "./characterId";
import { serializeCharacterFile, type CharacterFileEntry } from "./characterFile";
import {
  HANDLE_STORAGE_KEY,
  persistFileHandle,
  deleteFileHandle,
  loadPersistedFileHandle,
} from "./fileHandleStore";
import type { LayoutStore } from "./layoutStore";
import {
  canChooseSaveLocation,
  chooseSaveLocation,
  downloadCharacterFile,
  writeToFile,
} from "./saveFile";
import { UserFacingError } from "@/utils/UserFacingError";

/** Exports one character and remembers the file it was last saved to. */
export class ExportManager {
  private fileHandle: FileSystemFileHandle | null = null;
  private initPromise: Promise<void>;

  constructor(
    private readonly characterId: CharacterId,
    private readonly clock: Clock,
    private readonly layoutStore: LayoutStore
  ) {
    // Start loading persisted handle but don't block constructor
    this.initPromise = this.loadPersistedHandle().catch((error) => {
      console.warn("Failed to load persisted handle during init:", error);
    });
  }

  /** Resolves once the remembered location has been read from storage. */
  whenReady(): Promise<void> {
    return this.initPromise;
  }

  supportsFileSystemAccess(): boolean {
    return canChooseSaveLocation();
  }

  /** False until `whenReady()` has resolved. */
  hasRememberedLocation(): boolean {
    return this.fileHandle !== null;
  }

  /**
   * Export character - behavior depends on API support and state
   * - Chromium + no handle: Prompt for location, save handle
   * - Chromium + has handle: Not used (Quick Export button shown instead)
   * - Non-Chromium: Traditional download
   */
  async export(character: Character): Promise<void> {
    await this.whenReady();

    if (this.supportsFileSystemAccess()) {
      await this.chooseAndRememberLocation(character);
    } else {
      await this.downloadFile(character);
    }
  }

  async quickExport(character: Character): Promise<void> {
    if (!this.fileHandle) {
      throw new UserFacingError("errors.noRememberedLocation");
    }

    try {
      await this.writeToHandle(this.fileHandle, character);

      window.dispatchEvent(
        new CustomEvent("export-success", {
          detail: { filename: this.fileHandle.name },
        })
      );
    } catch (error) {
      if (error instanceof DOMException) {
        if (error.name === "NotAllowedError") {
          throw new UserFacingError("errors.permissionDenied", { cause: error });
        }
        if (error.name === "QuotaExceededError") {
          throw new UserFacingError("errors.diskFull", { cause: error });
        }
      }
      throw error;
    }
  }

  async saveAs(character: Character): Promise<void> {
    await this.chooseAndRememberLocation(character);
  }

  clearRememberedLocation(): void {
    this.fileHandle = null;
    localStorage.removeItem(HANDLE_STORAGE_KEY);
    deleteFileHandle(this.characterId).catch((error) => {
      console.warn("Failed to delete persisted file handle:", error);
    });
    window.dispatchEvent(new CustomEvent("export-handle-updated"));
  }

  private async chooseAndRememberLocation(character: Character): Promise<void> {
    const handle = await chooseSaveLocation(this.generateFilename(character));
    if (!handle) return;

    await this.writeToHandle(handle, character);
    this.fileHandle = handle;
    await persistFileHandle(this.characterId, handle);

    window.dispatchEvent(new CustomEvent("export-handle-updated"));
  }

  private async writeToHandle(handle: FileSystemFileHandle, character: Character): Promise<void> {
    await writeToFile(handle, this.serialize(character));
  }

  /** Download the file, neither asking where to save it nor using the remembered one. */
  async downloadFile(character: Character): Promise<void> {
    const filename = this.generateFilename(character);
    downloadCharacterFile(filename, this.serialize(character), this.clock);
  }

  /** What an exported file holds for the character, the layout it uses included. */
  fileEntryFor(character: Character): CharacterFileEntry {
    return {
      character,
      layout: this.layoutStore.loadLayout(),
      sectionColumns: this.layoutStore.loadSectionColumns(),
    };
  }

  private serialize(character: Character): string {
    return serializeCharacterFile(this.fileEntryFor(character), this.clock.now());
  }

  private generateFilename(character: Character): string {
    const trimmed = character.name.trim();
    if (!trimmed) return "character.numenera";

    const sanitized = trimmed
      .toLowerCase()
      .replace(/\s+/g, "-")
      .replace(/[^a-z0-9-_]/g, "")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "");

    return `${sanitized}.numenera`;
  }

  private async loadPersistedHandle(): Promise<void> {
    const handle = await loadPersistedFileHandle(this.characterId);
    if (handle) {
      this.fileHandle = handle;
    }
  }
}
