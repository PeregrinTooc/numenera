import { render } from "lit-html";
import { CHARACTERS_REQUESTED_EVENT } from "@/components/Header";
import { FULL_CHARACTER, NEW_CHARACTER } from "@/data/mockCharacters";
import { t } from "@/i18n/index";
import { ModalContainer } from "@/services/modalContainer";
import { loadRawCharacterStates, saveCharacterUnder } from "@/storage/storageFactory";
import { reportStorageWriteFailure } from "@/storage/storageWriteFailure";
import type { Character } from "@/types/character";
import { sanitizeCharacter } from "@/utils/characterSanitizer";
import { describeError } from "@/utils/describeError";
import { CharactersModal, type ListedCharacter } from "./CharactersModal";
import { namesOf, openCharacterId, openNextTime } from "./characterNames";

/** By name; those without one come last. */
function compareNames({ name: a }: ListedCharacter, { name: b }: ListedCharacter): number {
  if (!a.trim() !== !b.trim()) return a.trim() ? -1 : 1;
  return a.localeCompare(b);
}

async function loadList(): Promise<ListedCharacter[]> {
  return Array.from(await loadRawCharacterStates(), ([id, raw]) => ({
    ...sanitizeCharacter(raw).character,
    id,
  })).sort(compareNames);
}

/** The characters on this device: lists them, opens one of them, adds one. */
export class Characters {
  private isLeaving = false;
  /** From the moment the list is asked for, as loading it takes a while. */
  private isListOpen = false;

  /** @param saveOpenCharacter Stores the latest state of the open character; rejects if it cannot. */
  constructor(private readonly saveOpenCharacter: () => Promise<void>) {
    window.addEventListener(CHARACTERS_REQUESTED_EVENT, () => void this.showList());
  }

  /** Add a character to the others and open it. */
  async add(character: Character): Promise<void> {
    const id = crypto.randomUUID();
    await this.leaveFor(id, () => saveCharacterUnder(namesOf(id), character));
  }

  /**
   * Reload the page with the character `id`, once `prepare` has run. If anything cannot be
   * stored, the page stays as it is and the user is told.
   */
  private async leaveFor(id: string, prepare?: () => Promise<void>): Promise<void> {
    // A second click can arrive before the page is gone
    if (this.isLeaving) return;
    this.isLeaving = true;
    try {
      await this.saveOpenCharacter();
      await prepare?.();
      openNextTime(id);
      window.location.reload();
    } catch (error) {
      this.isLeaving = false;
      reportStorageWriteFailure(error);
    }
  }

  private async showList(): Promise<void> {
    if (this.isListOpen) return;
    this.isListOpen = true;
    try {
      this.showDialog(await loadList());
    } catch (error) {
      this.isListOpen = false;
      console.error("Error reading the characters:", error);
      alert(t("characters.readFailed", { reason: describeError(error) }));
    }
  }

  private showDialog(characters: ListedCharacter[]): void {
    const opener = document.activeElement;
    const container = new ModalContainer();
    const close = (): void => {
      container.remove();
      this.isListOpen = false;
      if (opener instanceof HTMLElement) opener.focus();
    };

    // Closed first: the save indicator, which says so when adding fails, is behind the list.
    const closeAndAdd = (character: Character): void => {
      close();
      void this.add(character);
    };

    const modal = new CharactersModal({
      characters,
      openId: openCharacterId,
      onOpen: (id) => {
        close();
        if (id !== openCharacterId) void this.leaveFor(id);
      },
      onNew: () => closeAndAdd(NEW_CHARACTER),
      onAddExample: () => closeAndAdd(FULL_CHARACTER),
      onClose: close,
    });
    render(modal.render(), container.getElement());
    container.focusElement('[data-testid="characters-modal"]');
  }
}
