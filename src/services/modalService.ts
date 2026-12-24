import { render } from "lit-html";
import {
  CharactersModal,
  type CharactersModalConfig,
  type ListedCharacter,
} from "@/components/CharactersModal";
import {
  DeleteCharacterModal,
  type DeleteCharacterModalConfig,
} from "@/components/DeleteCharacterModal";
import { EditFieldModal } from "@/components/EditFieldModal";
import { ImportChoiceModal } from "@/components/ImportChoiceModal";
import {
  UnreadableCharacterModal,
  type UnreadableCharacterModalConfig,
} from "@/components/UnreadableCharacterModal";
import { LayoutChoiceModal } from "@/components/LayoutChoiceModal";
import { PortraitDisplayModal } from "@/components/PortraitDisplayModal";
import { FieldType } from "@/utils/fieldValidation";
import { ModalContainer } from "@/services/modalContainer";
import type { CharacterId } from "@/storage/characterId";
import type { Character } from "@/types/character";
import type { VersionHistoryService } from "./versionHistoryService.js";
import { getVersionHistoryService } from "./versionHistoryServiceAccess.js";

export interface ModalConfig {
  fieldType: FieldType;
  currentValue: string | number;
  onConfirm: (newValue: string | number) => void;
  onCancel?: () => void;
  versionHistoryService?: VersionHistoryService;
}

export interface CharactersDialog {
  update: (config: CharactersModalConfig) => void;
  close: () => void;
}

/** What to do with an imported character whose name exists: `replaces` is null to add it. */
export interface ImportAnswer {
  replaces: CharacterId | null;
}

/** Wraps a choice's handler so the modal closes once it has run. */
function closingAfter(container: ModalContainer): (handler: () => void) => () => void {
  return (handler) => () => {
    handler();
    container.remove();
  };
}

export class ModalService {
  static openEditModal(config: ModalConfig): void {
    const container = new ModalContainer();
    container.removeWithCharacter();

    const modal = new EditFieldModal({
      fieldType: config.fieldType,
      currentValue: config.currentValue,
      onConfirm: (newValue) => {
        config.onConfirm(newValue);
        container.remove();
      },
      onCancel: () => {
        config.onCancel?.();
        container.remove();
      },
      versionHistoryService: config.versionHistoryService,
    });

    render(modal.render(), container.getElement());

    container.focusElement('[data-testid="edit-modal-input"]', true);
  }

  static openPortraitModal(portraitSrc: string): void {
    const container = new ModalContainer();
    container.removeWithCharacter();

    const modal = new PortraitDisplayModal({
      portraitSrc,
      onClose: () => {
        container.remove();
      },
    });

    render(modal.render(), container.getElement());

    container.focusElement(".portrait-display-backdrop");
  }

  /**
   * Opens the modal offering a kept copy of an unreadable character.
   * Every choice closes it; the handlers decide what happens to the data.
   */
  static openUnreadableCharacterModal(config: UnreadableCharacterModalConfig): void {
    const container = new ModalContainer();
    const closeAfter = closingAfter(container);

    const modal = new UnreadableCharacterModal({
      progress: config.progress,
      onDownload: closeAfter(config.onDownload),
      onDiscard: closeAfter(config.onDiscard),
      onLater: closeAfter(config.onLater),
    });

    render(modal.render(), container.getElement());
    container.focusElement('[data-testid="unreadable-download-button"]');
  }

  /**
   * Opens the modal asking whether an imported layout replaces the one of the
   * open character. Every choice closes it.
   */
  static openLayoutChoiceModal(handlers: { onKeep: () => void; onUseImported: () => void }): void {
    const container = new ModalContainer();
    container.removeWithCharacter();
    const closeAfter = closingAfter(container);

    const modal = new LayoutChoiceModal({
      onKeep: closeAfter(handlers.onKeep),
      onUseImported: closeAfter(handlers.onUseImported),
    });

    render(modal.render(), container.getElement());
    container.focusElement('[data-testid="keep-current-layout"]');
  }

  /**
   * Asks what to do with `imported`, whose name the characters `existing` have already.
   * Resolves to null when the user cancels the import; the focus then returns to where it was.
   */
  static askHowToImport(
    imported: Character,
    existing: ListedCharacter[]
  ): Promise<ImportAnswer | null> {
    const container = new ModalContainer();
    const focusedBefore = document.activeElement as HTMLElement | null;

    return new Promise((resolve) => {
      const answer = (given: ImportAnswer | null): void => {
        container.remove();
        focusedBefore?.focus();
        resolve(given);
      };
      const modal = new ImportChoiceModal({
        imported,
        existing,
        onReplace: (id) => answer({ replaces: id }),
        onAddCopy: () => answer({ replaces: null }),
        onCancel: () => answer(null),
      });

      render(modal.render(), container.getElement());
      container.focusElement('[data-testid="import-add-copy"]');
    });
  }

  /** Asks before a character is deleted. The question stays until the returned function closes it. */
  static openDeleteCharacterModal(config: DeleteCharacterModalConfig): () => void {
    const container = new ModalContainer();
    const askedFrom = document.activeElement as HTMLElement;

    render(new DeleteCharacterModal(config).render(), container.getElement());
    container.focusElement('[data-testid="delete-cancel"]');
    return () => {
      container.remove();
      askedFrom.focus();
    };
  }

  /** Opens the Characters list, which stays until it is closed through what is returned. */
  static openCharactersModal(config: CharactersModalConfig): CharactersDialog {
    const container = new ModalContainer();
    const show = (): void => {
      render(modal.render(), container.getElement());
    };
    const modal = new CharactersModal(config, show);

    const focus = (): void => {
      container.focusElement('[data-testid="characters-modal"]');
      container.focusElement('[aria-current="true"]');
    };

    show();
    focus();
    return {
      update: (changed) => {
        modal.update(changed);
        // The element that had the focus may be gone with its row
        if (document.activeElement === document.body && container.isOnTop()) focus();
      },
      close: () => container.remove(),
    };
  }
}

/** Open the edit modal for one field and hand the confirmed value to `onConfirm`. */
export function openFieldEditor(
  fieldType: FieldType,
  currentValue: string | number,
  onConfirm: (newValue: string | number) => void
): void {
  ModalService.openEditModal({
    fieldType,
    currentValue,
    onConfirm,
    versionHistoryService: getVersionHistoryService(),
  });
}
