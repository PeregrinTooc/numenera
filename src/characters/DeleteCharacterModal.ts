import { html, type TemplateResult } from "lit-html";
import { t } from "@/i18n/index";
import { FocusTrappingBehavior } from "@/services/focusTrappingBehavior";
import { ModalBehavior } from "@/services/modalBehavior";

interface DeleteCharacterModalConfig {
  name: string;
  onDelete: () => void;
  onExportThenDelete: () => void;
  onCancel: () => void;
}

/** Asks before a character is deleted. Escape and the backdrop keep it, as Cancel does. */
export class DeleteCharacterModal extends ModalBehavior {
  constructor(private readonly config: DeleteCharacterModalConfig) {
    super({ onConfirm: config.onDelete, onCancel: config.onCancel });
  }

  protected handleKeyDown(e: KeyboardEvent): void {
    super.handleKeyDown(e);
    if (e.key === "Tab") {
      FocusTrappingBehavior.handleTabKey(e, '[data-testid="delete-character-modal"]');
    }
  }

  render(): TemplateResult {
    return html`
      <div
        class="edit-modal-backdrop"
        @click=${this.handleBackdropClick}
        @keydown=${this.handleKeyDown}
        data-testid="delete-character-modal-backdrop"
      >
        <div
          class="edit-modal-content choice-modal delete-character-modal"
          data-testid="delete-character-modal"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="delete-character-modal-title"
          aria-describedby="delete-character-modal-message"
        >
          <h2 id="delete-character-modal-title" class="edit-modal-title">
            ${t("characters.delete.title", { name: this.config.name })}
          </h2>
          <p id="delete-character-modal-message" class="choice-modal-message">
            ${t("characters.delete.message")}
          </p>
          <div class="choice-modal-buttons">${this.renderButtons()}</div>
        </div>
      </div>
    `;
  }

  private renderButtons(): TemplateResult {
    return html`
      <button
        class="edit-modal-button cancel"
        data-testid="delete-confirm"
        @click=${this.handleConfirm}
      >
        ${t("characters.delete.confirm")}
      </button>
      <button
        class="edit-modal-button confirm"
        data-testid="delete-export"
        @click=${this.config.onExportThenDelete}
      >
        ${t("characters.delete.exportFirst")}
      </button>
      <button
        class="edit-modal-button secondary"
        data-testid="delete-cancel"
        @click=${this.handleCancel}
      >
        ${t("modal.edit.cancel")}
      </button>
    `;
  }
}
