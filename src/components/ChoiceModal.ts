// The frame of a modal that asks one question and offers a button per answer.

import { html, nothing, type TemplateResult } from "lit-html";
import { ModalBehavior } from "@/services/modalBehavior";

interface Choice {
  /** Test id of the dialog; the backdrop, the title and the message derive theirs from it. */
  name: string;
  title: string;
  message: string;
  /** Has assistive technology read the message out along with the title. */
  announcesMessage?: boolean;
  /** Shown between the title and the message. */
  progress?: TemplateResult;
  buttons: TemplateResult;
}

export abstract class ChoiceModal extends ModalBehavior {
  protected renderChoice(choice: Choice): TemplateResult {
    const { name, title, message, announcesMessage, progress, buttons } = choice;
    const messageId = announcesMessage ? `${name}-message` : nothing;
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
          aria-describedby=${messageId}
        >
          <h2 id="${name}-title" class="edit-modal-title">${title}</h2>
          ${progress}
          <p id=${messageId} class="choice-modal-message">${message}</p>
          <div class="choice-modal-buttons">${buttons}</div>
        </div>
      </div>
    `;
  }
}
