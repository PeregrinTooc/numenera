// Modal offering the kept copy of an unreadable character: download, discard, or decide later.

import { html, nothing, TemplateResult } from "lit-html";
import { t } from "@/i18n/index";
import { ModalBehavior } from "@/services/modalBehavior";
import { FocusTrappingBehavior } from "@/services/focusTrappingBehavior";

/** Which of several questions, asked one after the other, this one is. */
interface Progress {
  current: number;
  total: number;
}

export interface UnreadableCharacterModalConfig {
  progress: Progress;
  onDownload: () => void;
  onDiscard: () => void;
  onLater: () => void;
}

/**
 * The next question has its buttons in the same place, where the second click of a double
 * click would answer it unread.
 */
function unlessDoubleClick(answer: () => void): (event: MouseEvent) => void {
  return (event) => {
    if (event.detail < 2) answer();
  };
}

/** Download is the confirm action; Escape, backdrop and "Ask me later" all keep the data. */
export class UnreadableCharacterModal extends ModalBehavior {
  private readonly onDiscard: () => void;
  private readonly progress: Progress;

  constructor(config: UnreadableCharacterModalConfig) {
    super({ onConfirm: config.onDownload, onCancel: config.onLater });
    this.onDiscard = config.onDiscard;
    this.progress = config.progress;
  }

  protected handleKeyDown(e: KeyboardEvent): void {
    super.handleKeyDown(e);
    if (e.key === "Tab") {
      FocusTrappingBehavior.handleTabKey(e, '[data-testid="unreadable-modal"]');
    }
  }

  private renderProgress(): TemplateResult | typeof nothing {
    if (this.progress.total === 1) return nothing;
    return html`
      <p class="choice-modal-progress" data-testid="unreadable-progress">
        ${t("unreadableCharacter.progress", { ...this.progress })}
      </p>
    `;
  }

  render(): TemplateResult {
    return html`
      <div
        class="edit-modal-backdrop"
        @click=${this.handleBackdropClick}
        @keydown=${this.handleKeyDown}
        data-testid="unreadable-modal-backdrop"
      >
        <div
          class="edit-modal-content choice-modal"
          data-testid="unreadable-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="unreadable-modal-title"
        >
          <h2 id="unreadable-modal-title" class="edit-modal-title">
            ${t("unreadableCharacter.title")}
          </h2>
          ${this.renderProgress()}
          <p class="choice-modal-message">${t("unreadableCharacter.message")}</p>
          <div class="choice-modal-buttons">
            <button
              class="edit-modal-button confirm"
              @click=${unlessDoubleClick(this.handleConfirm)}
              data-testid="unreadable-download-button"
            >
              ${t("unreadableCharacter.download")}
            </button>
            <button
              class="edit-modal-button cancel"
              @click=${unlessDoubleClick(this.onDiscard)}
              data-testid="unreadable-discard-button"
            >
              ${t("unreadableCharacter.discard")}
            </button>
            <button
              class="edit-modal-button secondary"
              @click=${unlessDoubleClick(this.handleCancel)}
              data-testid="unreadable-later-button"
            >
              ${t("unreadableCharacter.later")}
            </button>
          </div>
        </div>
      </div>
    `;
  }
}
