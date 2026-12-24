import { FULL_CHARACTER, NEW_CHARACTER } from "@/data/mockCharacters";
import type { CharactersModalConfig, ListedCharacter } from "@/components/CharactersModal";
import { t } from "@/i18n/index";
import { ModalService, type CharactersDialog } from "@/services/modalService";
import { createCharacterId, type CharacterId } from "@/storage/characterId";
import type { Character } from "@/types/character";
import { describeError } from "@/utils/describeError";
import { logger } from "@/utils/logger";
import { getOpenCharacter, type AppContext } from "./appContext";
import { deleteCharacter, exportThenDeleteCharacter } from "./deleteCharacter";
import type { FileActions } from "./fileActions";
import { openCharacter } from "./openCharacter";
import { listCharacters } from "./storedCharacters";

/** Opens the Characters dialog and does what is chosen in it. */
export class CharacterList {
  /** Null while the list is closed. */
  private dialog: CharactersDialog | null = null;
  /** What is asked on top of the list. */
  private question: { characterId: CharacterId; close: () => void } | null = null;
  private isBusy = false;

  constructor(
    private readonly ctx: AppContext,
    private readonly files: FileActions
  ) {}

  open(): Promise<void> {
    return this.unlessBusy(async () => {
      this.dialog = ModalService.openCharactersModal(await this.describe());
    });
  }

  /** Bring the list up to date if it is on screen. */
  async refresh(): Promise<void> {
    if (!this.dialog) return;
    const config = await this.describe();
    const asksAbout = ({ id }: ListedCharacter): boolean => id === this.question?.characterId;
    if (!config.characters.some(asksAbout)) this.closeQuestion();
    this.dialog?.update(config);
  }

  private async describe(): Promise<CharactersModalConfig> {
    await this.ctx.autoSaveService.flush();
    const characters = await listCharacters();
    this.ctx.currentSheet?.setHeaderCharacterCount(characters.length);

    const { id: openId } = getOpenCharacter(this.ctx);
    return {
      characters,
      openId,
      onOpen: (id) => (id === openId ? this.close() : void this.switchTo(id)),
      onExport: (id) => void this.files.handleExportStored(id),
      onDelete: (character) => this.askToDelete(character),
      onNew: () => void this.switchTo(createCharacterId(), NEW_CHARACTER),
      onImport: () => void this.importFile(),
      onExportAll: () => void this.unlessBusy(() => this.files.handleExportAll()),
      onAddExample: () => void this.switchTo(createCharacterId(), FULL_CHARACTER),
      onClose: () => this.close(),
    };
  }

  private close(): void {
    this.dialog?.close();
    this.dialog = null;
    this.ctx.currentSheet?.focusCharactersButton();
  }

  private switchTo(id: CharacterId, newCharacter?: Character): Promise<void> {
    return this.unlessBusy(async () => {
      try {
        await openCharacter(this.ctx, id, newCharacter);
      } catch (error) {
        logger.error("Failed to open the character:", error);
        // Another tab may have deleted it
        if (!this.ctx.autoSaveService.hasUnsavedChanges()) return this.refresh();
        // Else closed, so that the save indicator can be read, which tells of the failed save
      }
      this.close();
    });
  }

  private askToDelete(character: ListedCharacter): void {
    const close = ModalService.openDeleteCharacterModal({
      name: character.name,
      onDelete: () => backToList(() => deleteCharacter(this.ctx, character)),
      onExportThenDelete: () => backToList(() => exportThenDeleteCharacter(this.ctx, character)),
      onCancel: () => backToList(() => Promise.resolve()),
    });
    this.question = { characterId: character.id, close };
    const backToList = (answer: () => Promise<void>): void =>
      void this.unlessBusy(async () => {
        await answer().catch(reportFailedDeletion);
        this.closeQuestion();
        await this.refresh();
      });
  }

  private closeQuestion(): void {
    this.question?.close();
    this.question = null;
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

function reportFailedDeletion(error: unknown): void {
  logger.error("Failed to delete the character:", error);
  alert(t("characters.delete.failed", { reason: describeError(error) }));
}
