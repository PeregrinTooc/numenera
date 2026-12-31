import { render } from "lit-html";
import { CHARACTERS_REQUESTED_EVENT } from "@/components/Header";
import { FULL_CHARACTER, NEW_CHARACTER } from "@/data/mockCharacters";
import { ModalContainer } from "@/services/modalContainer";
import { reportStorageWriteFailure } from "@/storage/storageWriteFailure";
import type { Character } from "@/types/character";
import { alertFailure } from "@/utils/alertFailure";
import {
  CharactersModal,
  shownName,
  type CharactersModalConfig,
  type ListedCharacter,
} from "./CharactersModal";
import { openCharacterId, openNextTime } from "./characterNames";
import { DeleteCharacterModal } from "./DeleteCharacterModal";
import { openAnotherNextTime, reloadPagesOf } from "./deletedOpenCharacter";
import { addCharacter, deleteCharacter, listCharacters, loadLatest } from "./storedCharacters";

/** Room for a dialog; closing it gives the focus back to where it came from. */
function openContainer(): { container: ModalContainer; close: () => void } {
  const opener = document.activeElement;
  const container = new ModalContainer();
  const close = (): void => {
    container.remove();
    if (opener instanceof HTMLElement) opener.focus();
  };
  return { container, close };
}

function tellReadFailed(error: unknown): void {
  alertFailure(error, "Error reading the characters:", "characters.readFailed");
}

function tellExportFailed(error: unknown): void {
  alertFailure(error, "Error exporting character:", "fileOperations.exportFailed");
}

function tellDeleteFailed(error: unknown): void {
  alertFailure(error, "Error deleting character:", "characters.delete.failed");
}

/** The characters on this device: lists them, opens one of them, adds, exports or deletes one. */
export class Characters {
  private isLeaving = false;
  /** From the moment the list is asked for, as loading it takes a while. */
  private isListOpen = false;

  /**
   * @param saveOpenCharacter Stores the latest state of the open character; rejects if it cannot.
   * @param download Downloads a character as a file.
   */
  constructor(
    private readonly saveOpenCharacter: () => Promise<void>,
    private readonly download: (character: Character) => Promise<void>
  ) {
    window.addEventListener(CHARACTERS_REQUESTED_EVENT, () => void this.showList());
  }

  /** Add a character to the others and open it. */
  async add(character: Character): Promise<void> {
    await this.leaveFor(() => addCharacter(character));
  }

  /**
   * Reload the page with the character whose id `getId` resolves to. If anything cannot be
   * stored, the page stays as it is and the user is told.
   */
  private async leaveFor(getId: () => Promise<string>): Promise<void> {
    // A second click can arrive before the page is gone
    if (this.isLeaving) return;
    this.isLeaving = true;
    try {
      await this.saveOpenCharacter();
      openNextTime(await getId());
      window.location.reload();
    } catch (error) {
      this.isLeaving = false;
      reportStorageWriteFailure(error);
    }
  }

  private async export(character: ListedCharacter): Promise<void> {
    if (character.id === openCharacterId) await this.saveOpenCharacter();
    await this.download(await loadLatest(character));
  }

  private async delete(character: ListedCharacter): Promise<void> {
    await deleteCharacter(character);
    // Chosen before this page reloads, which then has nothing to tell the user. If that fails,
    // the character is deleted all the same, and the page chooses again when it has reloaded.
    if (character.id === openCharacterId) {
      await openAnotherNextTime().catch(reportStorageWriteFailure);
    }
    reloadPagesOf(character.id);
  }

  private async showList(): Promise<void> {
    if (this.isListOpen) return;
    this.isListOpen = true;
    try {
      this.showDialog(await listCharacters());
    } catch (error) {
      this.isListOpen = false;
      tellReadFailed(error);
    }
  }

  private showDialog(characters: ListedCharacter[]): void {
    const { container, close: closeContainer } = openContainer();
    const focusList = (): void => container.focusElement('[data-testid="characters-modal"]');
    const close = (): void => {
      closeContainer();
      this.isListOpen = false;
    };
    const refresh = async (): Promise<void> => {
      modal.showCharacters(await listCharacters());
      // The row that had the focus may be gone
      if (document.activeElement === document.body) focusList();
    };

    const modal = new CharactersModal(
      this.listActions(close, () => void refresh().catch(tellReadFailed)),
      (content) => render(content, container.getElement())
    );
    modal.showCharacters(characters);
    focusList();
  }

  private listActions(close: () => void, refresh: () => void): CharactersModalConfig {
    // Closed first: the save indicator, which says so when adding fails, is behind the list.
    const closeAndAdd = (character: Character): void => {
      close();
      void this.add(character);
    };
    return {
      openId: openCharacterId,
      onOpen: (id) => {
        close();
        if (id !== openCharacterId) void this.leaveFor(() => Promise.resolve(id));
      },
      onExport: (character) => void this.export(character).catch(tellExportFailed),
      onDelete: (character) => this.askToDelete(character, refresh),
      onNew: () => closeAndAdd(NEW_CHARACTER),
      onAddExample: () => closeAndAdd(FULL_CHARACTER),
      onClose: close,
    };
  }

  private askToDelete(character: ListedCharacter, onAnswered: () => void): void {
    const { container, close } = openContainer();
    const answer = (action: () => Promise<void>) => (): void => {
      close();
      void action().then(onAnswered);
    };
    const deleteIt = (): Promise<void> => this.delete(character).catch(tellDeleteFailed);

    const modal = new DeleteCharacterModal({
      name: shownName(character.name),
      onDelete: answer(deleteIt),
      onExportThenDelete: answer(() => this.export(character).then(deleteIt, tellExportFailed)),
      onCancel: answer(() => Promise.resolve()),
    });
    render(modal.render(), container.getElement());
    container.focusElement('[data-testid="delete-cancel"]');
  }
}
