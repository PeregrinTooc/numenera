// Modal asking whether an imported character's layout replaces the current one.

import { html, TemplateResult } from "lit-html";
import { t } from "@/i18n/index";
import { ChoiceModal } from "./ChoiceModal";

interface LayoutChoiceModalConfig {
  onKeep: () => void;
  onUseImported: () => void;
}

/** Escape and the backdrop keep the current layout, as the "Keep" button does. */
export class LayoutChoiceModal extends ChoiceModal {
  constructor(config: LayoutChoiceModalConfig) {
    super({ onConfirm: config.onUseImported, onCancel: config.onKeep });
  }

  render(): TemplateResult {
    return this.renderChoice({
      name: "layout-choice-modal",
      title: t("layoutChoice.title"),
      message: t("layoutChoice.message"),
      buttons: this.renderButtons(),
    });
  }

  private renderButtons(): TemplateResult {
    return html`
      <button
        class="edit-modal-button confirm"
        @click=${this.handleCancel}
        data-testid="keep-current-layout"
      >
        ${t("layoutChoice.keep")}
      </button>
      <button
        class="edit-modal-button secondary"
        @click=${this.handleConfirm}
        data-testid="use-imported-layout"
      >
        ${t("layoutChoice.useImported")}
      </button>
    `;
  }
}
