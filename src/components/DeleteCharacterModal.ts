// Asks before a character is deleted: delete it, export it first, or keep it.

import { html, TemplateResult } from "lit-html";
import { t } from "@/i18n/index";
import { FocusTrappingBehavior } from "@/services/focusTrappingBehavior";
import { ModalBehavior } from "@/services/modalBehavior";
import { shownName } from "@/utils/characterSummary";

export interface DeleteCharacterModalConfig {
  name: string;
  onDelete: () => void;
  onExportThenDelete: () => void;
  onCancel: () => void;
}

/** Delete is the confirm action; Escape, backdrop and Cancel all keep the character. */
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
          class="edit-modal-content choice-modal"
          data-testid="delete-character-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-character-modal-title"
          aria-describedby="delete-character-modal-message"
        >
          <h2 id="delete-character-modal-title" class="edit-modal-title">
            ${t("characters.delete.title", { name: shownName(this.config.name) })}
          </h2>
          <p id="delete-character-modal-message" class="choice-modal-message">
            ${t("characters.delete.message")}
          </p>
          <div class="choice-modal-buttons">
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
          </div>
        </div>
      </div>
    `;
  }
}
