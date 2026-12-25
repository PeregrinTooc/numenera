import { render } from "lit-html";
import { CHARACTERS_REQUESTED_EVENT } from "@/components/Header";
import { ModalContainer } from "@/services/modalContainer";
import { loadRawCharacterStates, saveCharacterUnder } from "@/storage/storageFactory";
import { reportStorageWriteFailure } from "@/storage/storageWriteFailure";
import type { Character } from "@/types/character";
import { sanitizeCharacter } from "@/utils/characterSanitizer";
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
    const characters = await loadList();
    const opener = document.activeElement;
    const container = new ModalContainer();
    const close = (): void => {
      container.remove();
      if (opener instanceof HTMLElement) opener.focus();
    };

    const modal = new CharactersModal({
      characters,
      openId: openCharacterId,
      onOpen: (id) => {
        close();
        if (id !== openCharacterId) void this.leaveFor(id);
      },
      onClose: close,
    });
    render(modal.render(), container.getElement());
    container.focusElement('[data-testid="characters-modal"]');
  }
}
