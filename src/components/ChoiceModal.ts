// The frame of a modal that asks one question and offers a button per answer.

import { html, type TemplateResult } from "lit-html";
import { ModalBehavior } from "@/services/modalBehavior";

interface Choice {
  /** Test id of the dialog; the backdrop and the title derive theirs from it. */
  name: string;
  title: string;
  message: string;
  buttons: TemplateResult;
}

export abstract class ChoiceModal extends ModalBehavior {
  protected renderChoice({ name, title, message, buttons }: Choice): TemplateResult {
    return html`
      <div
        class="edit-modal-backdrop"
        @click=${this.handleBackdropClick}
        @keydown=${this.handleKeyDown}
        data-testid="${name}-backdrop"
      >
        <div
          class="edit-modal-content choice-modal"
          data-testid=${name}
          role="dialog"
          aria-modal="true"
          aria-labelledby="${name}-title"
        >
          <h2 id="${name}-title" class="edit-modal-title">${title}</h2>
          <p class="choice-modal-message">${message}</p>
          <div class="choice-modal-buttons">${buttons}</div>
        </div>
      </div>
    `;
  }
}
