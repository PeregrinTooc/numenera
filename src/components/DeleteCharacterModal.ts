// Asks before a character is deleted: delete it, export it first, or keep it.

import { html, TemplateResult } from "lit-html";
import { t } from "@/i18n/index";
import { ChoiceModal } from "./ChoiceModal";
import { shownName } from "./CharactersModal";

export interface DeleteCharacterModalConfig {
  name: string;
  onDelete: () => void;
  onExportThenDelete: () => void;
  onCancel: () => void;
}

/** Delete is the confirm action; Escape, backdrop and Cancel all keep the character. */
export class DeleteCharacterModal extends ChoiceModal {
  constructor(private readonly config: DeleteCharacterModalConfig) {
    super({ onConfirm: config.onDelete, onCancel: config.onCancel });
  }

  render(): TemplateResult {
    return this.renderChoice({
      name: "delete-character-modal",
      title: t("characters.delete.title", { name: shownName(this.config.name) }),
      message: t("characters.delete.message"),
      announcesMessage: true,
      buttons: this.renderButtons(),
    });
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
