import { html, nothing, type TemplateResult } from "lit-html";
import { t } from "@/i18n/index";
import { FocusTrappingBehavior } from "@/services/focusTrappingBehavior";
import { ModalBehavior } from "@/services/modalBehavior";
import type { Character } from "@/types/character";

export interface ListedCharacter extends Character {
  id: string;
}

interface CharactersModalConfig {
  characters: ListedCharacter[];
  openId: string;
  onOpen: (id: string) => void;
  onNew: () => void;
  onAddExample: () => void;
  onClose: () => void;
}

/** The list of all characters: a click on one opens it, the footer adds another. */
export class CharactersModal extends ModalBehavior {
  constructor(private readonly config: CharactersModalConfig) {
    super({ onConfirm: config.onClose, onCancel: config.onClose });
  }

  protected handleKeyDown(e: KeyboardEvent): void {
    super.handleKeyDown(e);
    if (e.key === "Tab") {
      FocusTrappingBehavior.handleTabKey(e, '[data-testid="characters-modal"]');
    }
  }

  render(): TemplateResult {
    return html`
      <div
        class="card-edit-modal-backdrop"
        @click=${this.handleBackdropClick}
        @keydown=${this.handleKeyDown}
        data-testid="characters-modal-backdrop"
      >
        <div
          class="card-edit-modal-container characters-modal"
          data-testid="characters-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="characters-modal-title"
          tabindex="-1"
        >
          <div class="characters-modal-header">
            <h2 id="characters-modal-title">${t("characters.title")}</h2>
            <button
              class="characters-icon-button"
              data-testid="characters-close"
              aria-label=${t("buttons.close")}
              @click=${this.handleCancel}
            >
              <span aria-hidden="true">×</span>
            </button>
          </div>
          <ul class="characters-list">
            ${this.config.characters.map((character) => this.renderRow(character))}
          </ul>
          ${this.renderFooter()}
        </div>
      </div>
    `;
  }

  private renderFooter(): TemplateResult {
    const { onNew, onAddExample } = this.config;
    return html`
      <div class="characters-modal-footer">
        <button class="characters-primary" data-testid="new-button" @click=${onNew}>
          ${t("characters.new")}
        </button>
        <button data-testid="load-button" @click=${onAddExample}>
          ${t("characters.addExample")}
        </button>
      </div>
    `;
  }

  private renderRow(character: ListedCharacter): TemplateResult {
    const { openId, onOpen } = this.config;
    const isOpen = character.id === openId;
    return html`
      <li
        class="character-row ${isOpen ? "character-row-current" : ""}"
        data-testid="character-row"
      >
        <button
          class="character-row-open"
          data-testid="character-open"
          aria-current=${isOpen ? "true" : nothing}
          @click=${() => onOpen(character.id)}
        >
          ${renderPortrait(character)} ${renderIntroduction(character, isOpen)}
        </button>
      </li>
    `;
  }
}

function renderPortrait({ portrait, name }: Character): TemplateResult {
  const [firstLetter = "?"] = name.trim();
  return html`
    <span class="character-row-portrait" data-testid="character-row-portrait" aria-hidden="true"
      >${portrait ? html`<img src=${portrait} alt="" />` : firstLetter}</span
    >
  `;
}

function renderIntroduction(character: Character, isOpen: boolean): TemplateResult {
  const name = character.name.trim();
  return html`
    <span class="character-row-text">
      <span
        class="character-row-name ${name ? "" : "character-row-unnamed"}"
        data-testid="character-row-name"
        >${name || t("characters.unnamed")}</span
      >
      <span class="character-row-summary" data-testid="character-row-summary"
        >${summarize(character)}</span
      >
      ${
        isOpen
          ? html`<span class="character-row-mark"
              ><span aria-hidden="true">✓</span> ${t("characters.openNow")}</span
            >`
          : nothing
      }
    </span>
  `;
}

/** The sentence on top of the sheet, shortened to what is filled in. */
function summarize({ tier, descriptor, type, focus }: Character): string {
  const whatItIs = [descriptor.trim(), type.trim()].filter(Boolean);
  const intro = [t("character.tier"), tier, ...whatItIs].join(" ");
  if (!focus.trim()) return intro;

  const connector = whatItIs.length > 0 ? t("character.sentence.connector") : "·";
  return `${intro} ${connector} ${focus.trim()}`;
}
