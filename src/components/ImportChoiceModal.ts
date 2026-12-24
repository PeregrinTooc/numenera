// Modal asking what to do with an imported character whose name already exists.

import { html, type TemplateResult } from "lit-html";
import { t } from "@/i18n/index";
import { FocusTrappingBehavior } from "@/services/focusTrappingBehavior";
import { ModalBehavior } from "@/services/modalBehavior";
import type { CharacterId } from "@/storage/characterId";
import type { Character } from "@/types/character";
import { summarizeCharacter } from "@/utils/characterSummary";
import type { ListedCharacter } from "./CharactersModal";

interface ImportChoiceModalConfig {
  imported: Character;
  /** The characters that have its name already. */
  existing: ListedCharacter[];
  onReplace: (id: CharacterId) => void;
  onAddCopy: () => void;
  onCancel: () => void;
}

export class ImportChoiceModal extends ModalBehavior {
  constructor(private readonly config: ImportChoiceModalConfig) {
    super({ onConfirm: config.onAddCopy, onCancel: config.onCancel });
  }

  protected handleKeyDown(e: KeyboardEvent): void {
    super.handleKeyDown(e);
    if (e.key === "Tab") {
      FocusTrappingBehavior.handleTabKey(e, '[data-testid="import-choice-modal"]');
    }
  }

  render(): TemplateResult {
    const { imported, existing } = this.config;
    return html`
      <div
        class="edit-modal-backdrop"
        @click=${this.handleBackdropClick}
        @keydown=${this.handleKeyDown}
        data-testid="import-choice-modal-backdrop"
      >
        <div
          class="edit-modal-content choice-modal"
          data-testid="import-choice-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="import-choice-modal-title"
        >
          <h2 id="import-choice-modal-title" class="edit-modal-title">
            ${t("importChoice.title", { name: imported.name.trim() })}
          </h2>
          <p class="choice-modal-message">
            ${t("importChoice.message", { summary: summarizeCharacter(imported) })}
          </p>
          <div class="choice-modal-buttons">
            ${existing.map((character) => this.renderReplace(character))}
            <button
              class="edit-modal-button confirm"
              data-testid="import-add-copy"
              @click=${this.handleConfirm}
            >
              ${t("importChoice.addCopy")}
            </button>
            <button
              class="edit-modal-button secondary"
              data-testid="import-cancel"
              @click=${this.handleCancel}
            >
              ${t("importChoice.cancel")}
            </button>
          </div>
        </div>
      </div>
    `;
  }

  private renderReplace(character: ListedCharacter): TemplateResult {
    return html`
      <button
        class="edit-modal-button secondary import-choice-replace"
        data-testid="import-replace"
        data-character-id=${character.id}
        @click=${() => this.config.onReplace(character.id)}
      >
        <span>${t("importChoice.replace", { name: character.name.trim() })}</span>
        <span class="import-choice-summary">${summarizeCharacter(character)}</span>
      </button>
    `;
  }
}
