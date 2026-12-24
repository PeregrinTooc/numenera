// Modal offering the kept copy of an unreadable character: download, discard, or decide later.

import { html, TemplateResult } from "lit-html";
import { t } from "@/i18n/index";
import { ChoiceModal } from "./ChoiceModal";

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
export class UnreadableCharacterModal extends ChoiceModal {
  private readonly onDiscard: () => void;
  private readonly progress: Progress;

  constructor(config: UnreadableCharacterModalConfig) {
    super({ onConfirm: config.onDownload, onCancel: config.onLater });
    this.onDiscard = config.onDiscard;
    this.progress = config.progress;
  }

  private renderProgress(): TemplateResult | undefined {
    if (this.progress.total === 1) return undefined;
    return html`
      <p class="choice-modal-progress" data-testid="unreadable-progress">
        ${t("unreadableCharacter.progress", { ...this.progress })}
      </p>
    `;
  }

  render(): TemplateResult {
    return this.renderChoice({
      name: "unreadable-modal",
      title: t("unreadableCharacter.title"),
      progress: this.renderProgress(),
      message: t("unreadableCharacter.message"),
      buttons: this.renderButtons(),
    });
  }

  private renderButtons(): TemplateResult {
    return html`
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
    `;
  }
}
