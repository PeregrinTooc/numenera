// Modal asking what to do with an imported character whose name already exists.

import { html, type TemplateResult } from "lit-html";
import { t } from "@/i18n/index";
import type { CharacterId } from "@/storage/characterId";
import type { Character } from "@/types/character";
import { summarizeCharacter } from "@/utils/characterSummary";
import { ChoiceModal } from "./ChoiceModal";
import type { ListedCharacter } from "./CharactersModal";

interface ImportChoiceModalConfig {
  imported: Character;
  /** The characters that have its name already. */
  existing: ListedCharacter[];
  onReplace: (id: CharacterId) => void;
  onAddCopy: () => void;
  onCancel: () => void;
}

export class ImportChoiceModal extends ChoiceModal {
  constructor(private readonly config: ImportChoiceModalConfig) {
    super({ onConfirm: config.onAddCopy, onCancel: config.onCancel });
  }

  render(): TemplateResult {
    const { imported } = this.config;
    return this.renderChoice({
      name: "import-choice-modal",
      title: t("importChoice.title", { name: imported.name.trim() }),
      message: t("importChoice.message", { summary: summarizeCharacter(imported) }),
      buttons: this.renderButtons(),
    });
  }

  private renderButtons(): TemplateResult {
    return html`
      ${this.config.existing.map((character) => this.renderReplace(character))}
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
