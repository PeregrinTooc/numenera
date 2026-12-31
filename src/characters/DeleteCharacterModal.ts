import { html, type TemplateResult } from "lit-html";
import { t } from "@/i18n/index";
import { FocusTrappingBehavior } from "@/services/focusTrappingBehavior";
import { ModalBehavior } from "@/services/modalBehavior";

interface DeleteCharacterModalConfig {
  testId: string;
  title: string;
  message: string;
  buttons: TemplateResult;
  /** What Escape and the backdrop do. */
  onDismiss: () => void;
}

/** A dialog over the list, about deleting one of the characters in it. */
export class DeleteCharacterModal extends ModalBehavior {
  constructor(private readonly config: DeleteCharacterModalConfig) {
    super({ onConfirm: config.onDismiss, onCancel: config.onDismiss });
  }

  protected handleKeyDown(e: KeyboardEvent): void {
    super.handleKeyDown(e);
    if (e.key === "Tab") {
      FocusTrappingBehavior.handleTabKey(e, `[data-testid="${this.config.testId}"]`);
    }
  }

  render(): TemplateResult {
    const { testId, title, message, buttons } = this.config;
    return html`
      <div
        class="edit-modal-backdrop"
        @click=${this.handleBackdropClick}
        @keydown=${this.handleKeyDown}
        data-testid="${testId}-backdrop"
      >
        <div
          class="edit-modal-content choice-modal delete-character-modal"
          data-testid=${testId}
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="delete-character-modal-title"
          aria-describedby="delete-character-modal-message"
        >
          <h2 id="delete-character-modal-title" class="edit-modal-title">${title}</h2>
          <p id="delete-character-modal-message" class="choice-modal-message">${message}</p>
          <div class="choice-modal-buttons">${buttons}</div>
        </div>
      </div>
    `;
  }
}

interface DeletionAnswers {
  onDelete: () => void;
  onExportThenDelete: () => void;
  onCancel: () => void;
}

/** Asks before the character is deleted. */
export function deletionQuestion(name: string, answers: DeletionAnswers): DeleteCharacterModal {
  const { onDelete, onExportThenDelete, onCancel } = answers;
  return new DeleteCharacterModal({
    testId: "delete-character-modal",
    title: t("characters.delete.title", { name }),
    message: t("characters.delete.message"),
    buttons: html`
      <button class="edit-modal-button cancel" data-testid="delete-confirm" @click=${onDelete}>
        ${t("characters.delete.confirm")}
      </button>
      <button
        class="edit-modal-button confirm"
        data-testid="delete-export"
        @click=${onExportThenDelete}
      >
        ${t("characters.delete.exportFirst")}
      </button>
      <button class="edit-modal-button secondary" data-testid="delete-cancel" @click=${onCancel}>
        ${t("modal.edit.cancel")}
      </button>
    `,
    onDismiss: onCancel,
  });
}

/** Says that the open character was exported and deleted. */
export function deletionReport(name: string, onContinue: () => void): DeleteCharacterModal {
  return new DeleteCharacterModal({
    testId: "character-deleted-modal",
    title: t("characters.delete.exported", { name }),
    message: t("characters.delete.waitForDownload"),
    buttons: html`
      <button class="edit-modal-button confirm" data-testid="deleted-continue" @click=${onContinue}>
        ${t("characters.delete.continue")}
      </button>
    `,
    onDismiss: onContinue,
  });
}
