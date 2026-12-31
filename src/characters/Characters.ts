import { render } from "lit-html";
import { CHARACTERS_REQUESTED_EVENT } from "@/components/Header";
import { FULL_CHARACTER, NEW_CHARACTER } from "@/data/mockCharacters";
import { t } from "@/i18n/index";
import { reportStorageWriteFailure } from "@/storage/storageWriteFailure";
import type { Character } from "@/types/character";
import { alertFailure } from "@/utils/alertFailure";
import { openContainer } from "./CharacterDialog";
import {
  CharactersModal,
  shownName,
  type CharactersModalConfig,
  type ListedCharacter,
} from "./CharactersModal";
import { openCharacterId, openNextTime } from "./characterNames";
import { deletionQuestion, deletionReport } from "./DeleteCharacterModal";
import { openAnotherNextTime, reloadOtherPagesOf } from "./deletedOpenCharacter";
import { prepareImport } from "./importCharacter";
import {
  addCharacter,
  deleteCharacter,
  listCharacters,
  loadAllLatest,
  loadLatest,
} from "./storedCharacters";

function tellReadFailed(error: unknown): void {
  alertFailure(error, "Error reading the characters:", "characters.readFailed");
}

function tellExportFailed(error: unknown): void {
  alertFailure(error, "Error exporting character:", "fileOperations.exportFailed");
}

function tellImportFailed(error: unknown): void {
  alertFailure(error, "Error importing character:", "fileOperations.importFailed");
}

function tellDeleteFailed(error: unknown): void {
  alertFailure(error, "Error deleting character:", "characters.delete.failed");
}

function reloadPage(): void {
  window.location.reload();
}

/**
 * Tell that the open character was exported and deleted. The user leaves the page when the download
 * is safe: a browser can still be asking whether to start it, and reloading would cancel it.
 */
function reportDeletion(name: string): void {
  const { container } = openContainer();
  render(deletionReport(name, reloadPage).render(), container.getElement());
  container.focusElement('[data-testid="deleted-continue"]');
}

/** The characters on this device: lists them, opens one of them, adds, imports, exports or deletes one, exports all. */
export class Characters {
  private isLeaving = false;
  /** From the moment the list is asked for, as loading it takes a while. */
  private isListOpen = false;
  /** From the click until the last question about the file is answered. */
  private isImporting = false;
  private isExportingAll = false;

  /**
   * @param saveOpenCharacter Stores the latest state of the open character; rejects if it cannot.
   * @param download Downloads a character as a file.
   * @param latestOpenCharacter The latest state of the open character, stored or not.
   * @param downloadAll Downloads characters as one file.
   */
  constructor(
    private readonly saveOpenCharacter: () => Promise<void>,
    private readonly download: (character: Character) => Promise<void>,
    private readonly latestOpenCharacter: () => Character,
    private readonly downloadAll: (characters: Character[]) => Promise<void>
  ) {
    window.addEventListener(CHARACTERS_REQUESTED_EVENT, () => void this.showList());
  }

  /** Add a character to the others and open it. */
  async add(character: Character): Promise<void> {
    await this.leaveFor(() => addCharacter(character));
  }

  private async import(closeList: () => void): Promise<void> {
    if (this.isImporting) return;
    this.isImporting = true;
    try {
      const storeImport = await prepareImport();
      if (!storeImport) return;
      closeList();
      await this.leaveFor(storeImport);
    } catch (error) {
      tellImportFailed(error);
    } finally {
      this.isImporting = false;
    }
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

  private async exportAll(): Promise<void> {
    if (this.isExportingAll) return;
    this.isExportingAll = true;
    try {
      const { characters, unreadableCount } = await loadAllLatest(this.latestOpenCharacter());
      await this.downloadAll(characters);
      if (unreadableCount > 0) {
        alert(t("fileOperations.exportCharactersMissing", { count: unreadableCount }));
      }
    } catch (error) {
      tellExportFailed(error);
    } finally {
      this.isExportingAll = false;
    }
  }

  /** Resolves to whether the character is deleted; if not, the user is told. */
  private async delete(character: ListedCharacter): Promise<boolean> {
    try {
      await deleteCharacter(character);
    } catch (error) {
      tellDeleteFailed(error);
      return false;
    }
    // Chosen before any page reloads, so that all of them find the same one. If that fails, the
    // character is deleted all the same, and this page chooses again when it has reloaded.
    if (character.id === openCharacterId) {
      await openAnotherNextTime().catch(reportStorageWriteFailure);
    }
    reloadOtherPagesOf(character.id);
    return true;
  }

  private async exportThenDelete(character: ListedCharacter): Promise<boolean> {
    try {
      await this.export(character);
    } catch (error) {
      tellExportFailed(error);
      return false;
    }
    return this.delete(character);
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
      onImport: () => void this.import(close),
      onExportAll: () => void this.exportAll(),
      onAddExample: () => closeAndAdd(FULL_CHARACTER),
      onClose: close,
    };
  }

  private askToDelete(character: ListedCharacter, refreshList: () => void): void {
    const { container, close } = openContainer();
    const name = shownName(character.name);
    let isAnswered = false;
    // The question stays until `action` is done, so that nothing behind it can be used meanwhile.
    const answer =
      (action: () => Promise<boolean>, leavePage = reloadPage) =>
      (): void => {
        if (isAnswered) return;
        isAnswered = true;
        void action().then((isDeleted) => {
          close();
          refreshList();
          if (isDeleted && character.id === openCharacterId) leavePage();
        });
      };

    const question = deletionQuestion(name, {
      onDelete: answer(() => this.delete(character)),
      onExportThenDelete: answer(
        () => this.exportThenDelete(character),
        () => reportDeletion(name)
      ),
      onCancel: answer(() => Promise.resolve(false)),
    });
    render(question.render(), container.getElement());
    container.focusElement('[data-testid="delete-cancel"]');
  }
}
