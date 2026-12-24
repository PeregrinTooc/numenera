import { FULL_CHARACTER, NEW_CHARACTER } from "@/data/mockCharacters";
import { ModalService } from "@/services/modalService";
import { createCharacterId, type CharacterId } from "@/storage/characterId";
import type { Character } from "@/types/character";
import { logger } from "@/utils/logger";
import { getOpenCharacter, type AppContext } from "./appContext";
import type { FileActions } from "./fileActions";
import { openCharacter } from "./openCharacter";
import { listCharacters } from "./storedCharacters";

/** Opens the Characters dialog and does what is chosen in it. */
export class CharacterList {
  private closeModal: () => void = () => undefined;
  private isBusy = false;

  constructor(
    private readonly ctx: AppContext,
    private readonly files: FileActions
  ) {}

  open(): Promise<void> {
    return this.unlessBusy(async () => {
      await this.ctx.autoSaveService.flush();
      const characters = await listCharacters();
      this.ctx.currentSheet?.setHeaderCharacterCount(characters.length);

      const { id: openId } = getOpenCharacter(this.ctx);
      this.closeModal = ModalService.openCharactersModal({
        characters,
        openId,
        onOpen: (id) => (id === openId ? this.close() : void this.switchTo(id)),
        onExport: (id) => void this.files.handleExportStored(id),
        onNew: () => void this.switchTo(createCharacterId(), NEW_CHARACTER),
        onImport: () => void this.importFile(),
        onExportAll: () => void this.unlessBusy(() => this.files.handleExportAll()),
        onAddExample: () => void this.switchTo(createCharacterId(), FULL_CHARACTER),
        onClose: () => this.close(),
      });
    });
  }

  private close(): void {
    this.closeModal();
    this.ctx.currentSheet?.focusCharactersButton();
  }

  private switchTo(id: CharacterId, newCharacter?: Character): Promise<void> {
    return this.unlessBusy(async () => {
      try {
        await openCharacter(this.ctx, id, newCharacter);
      } catch (error) {
        // The open character stays on screen, where the save indicator tells of a failed save
        logger.error("Failed to open the character:", error);
      }
      this.close();
    });
  }

  private importFile(): Promise<void> {
    return this.unlessBusy(async () => {
      if (await this.files.handleImport()) this.close();
    });
  }

  /** The second tap of a double tap must not do the same again, such as add another character. */
  private async unlessBusy(action: () => Promise<void>): Promise<void> {
    if (this.isBusy) return;
    this.isBusy = true;
    try {
      await action();
    } finally {
      this.isBusy = false;
    }
  }
}
