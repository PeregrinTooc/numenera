// Modal offering the kept copy of an unreadable character: download, discard, or decide later.

import { html, TemplateResult } from "lit-html";
import { t } from "@/i18n/index";
import { ChoiceModal } from "./ChoiceModal";

interface UnreadableCharacterModalConfig {
  onDownload: () => void;
  onDiscard: () => void;
  onLater: () => void;
}

/** Download is the confirm action; Escape, backdrop and "Ask me later" all keep the data. */
export class UnreadableCharacterModal extends ChoiceModal {
  private onDiscard: () => void;

  constructor(config: UnreadableCharacterModalConfig) {
    super({ onConfirm: config.onDownload, onCancel: config.onLater });
    this.onDiscard = config.onDiscard;
  }

  render(): TemplateResult {
    return this.renderChoice({
      name: "unreadable-modal",
      title: t("unreadableCharacter.title"),
      message: t("unreadableCharacter.message"),
      buttons: this.renderButtons(),
    });
  }

  private renderButtons(): TemplateResult {
    return html`
      <button
        class="edit-modal-button confirm"
        @click=${this.handleConfirm}
        data-testid="unreadable-download-button"
      >
        ${t("unreadableCharacter.download")}
      </button>
      <button
        class="edit-modal-button cancel"
        @click=${this.onDiscard}
        data-testid="unreadable-discard-button"
      >
        ${t("unreadableCharacter.discard")}
      </button>
      <button
        class="edit-modal-button secondary"
        @click=${this.handleCancel}
        data-testid="unreadable-later-button"
      >
        ${t("unreadableCharacter.later")}
      </button>
    `;
  }
}
