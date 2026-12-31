import { html, type TemplateResult } from "lit-html";
import { FocusTrappingBehavior } from "@/services/focusTrappingBehavior";
import { ModalBehavior } from "@/services/modalBehavior";
import { ModalContainer } from "@/services/modalContainer";

interface CharacterDialogConfig {
  testId: string;
  /** Where this question stands among several. */
  progress?: string;
  title: string;
  message: string;
  buttons: TemplateResult;
  /** What Escape and the backdrop do. */
  onDismiss: () => void;
}

/** Room for a dialog; closing it gives the focus back to where it came from. */
export function openContainer(): { container: ModalContainer; close: () => void } {
  const opener = document.activeElement;
  const container = new ModalContainer();
  const close = (): void => {
    container.remove();
    if (opener instanceof HTMLElement) opener.focus();
  };
  return { container, close };
}

/**
 * One dialog can follow another at the click of a button. The second click of a double click is
 * then not an answer to the one that has just appeared.
 */
const ignoreDoubleClick = {
  handleEvent: (e: MouseEvent): void => {
    if (e.detail > 1) e.stopPropagation();
  },
  capture: true,
};

/** A dialog over the list, about one of the characters. */
export class CharacterDialog extends ModalBehavior {
  constructor(private readonly config: CharacterDialogConfig) {
    super({ onConfirm: config.onDismiss, onCancel: config.onDismiss });
  }

  protected handleKeyDown(e: KeyboardEvent): void {
    super.handleKeyDown(e);
    if (e.key === "Tab") {
      FocusTrappingBehavior.handleTabKey(e, `[data-testid="${this.config.testId}"]`);
    }
  }

  render(): TemplateResult {
    const { testId, progress, title, message, buttons } = this.config;
    return html`
      <div
        class="edit-modal-backdrop"
        @click=${this.handleBackdropClick}
        @keydown=${this.handleKeyDown}
        data-testid="${testId}-backdrop"
      >
        <div
          class="edit-modal-content choice-modal character-dialog"
          @click=${ignoreDoubleClick}
          data-testid=${testId}
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="character-dialog-title"
          aria-describedby="character-dialog-progress character-dialog-message"
        >
          ${
            progress &&
            html`<p id="character-dialog-progress" class="character-dialog-progress">
              ${progress}
            </p>`
          }
          <h2 id="character-dialog-title" class="edit-modal-title">${title}</h2>
          <p id="character-dialog-message" class="choice-modal-message">${message}</p>
          <div class="choice-modal-buttons">${buttons}</div>
        </div>
      </div>
    `;
  }
}
