import { render } from "lit-html";
import { CharactersModal, type CharactersModalConfig } from "@/components/CharactersModal";
import {
  DeleteCharacterModal,
  type DeleteCharacterModalConfig,
} from "@/components/DeleteCharacterModal";
import { EditFieldModal } from "@/components/EditFieldModal";
import { UnreadableCharacterModal } from "@/components/UnreadableCharacterModal";
import { LayoutChoiceModal } from "@/components/LayoutChoiceModal";
import { PortraitDisplayModal } from "@/components/PortraitDisplayModal";
import { FieldType } from "@/utils/fieldValidation";
import { ModalContainer } from "@/services/modalContainer";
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
  static openUnreadableCharacterModal(handlers: {
    onDownload: () => void;
    onDiscard: () => void;
    onLater: () => void;
  }): void {
    const container = new ModalContainer();
    const closeAfter = closingAfter(container);

    const modal = new UnreadableCharacterModal({
      onDownload: closeAfter(handlers.onDownload),
      onDiscard: closeAfter(handlers.onDiscard),
      onLater: closeAfter(handlers.onLater),
    });

    render(modal.render(), container.getElement());
    container.focusElement('[data-testid="unreadable-download-button"]');
  }

  /**
   * Opens the modal asking whether an imported layout replaces the current
   * one. Every choice closes it.
   */
  static openLayoutChoiceModal(handlers: { onKeep: () => void; onUseImported: () => void }): void {
    const container = new ModalContainer();
    const closeAfter = closingAfter(container);

    const modal = new LayoutChoiceModal({
      onKeep: closeAfter(handlers.onKeep),
      onUseImported: closeAfter(handlers.onUseImported),
    });

    render(modal.render(), container.getElement());
    container.focusElement('[data-testid="keep-current-layout"]');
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
        if (document.activeElement === document.body) focus();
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
