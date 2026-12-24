// The Characters list: switch to a character, add one, or do something with one of them.

import { html, nothing, type TemplateResult } from "lit-html";
import { t } from "@/i18n/index";
import { FocusTrappingBehavior } from "@/services/focusTrappingBehavior";
import { ModalBehavior } from "@/services/modalBehavior";
import type { CharacterId } from "@/storage/characterId";
import type { Character } from "@/types/character";
import { summarizeCharacter } from "@/utils/characterSummary";

export interface ListedCharacter extends Character {
  id: CharacterId;
}

export interface CharactersModalConfig {
  characters: ListedCharacter[];
  openId: CharacterId;
  onOpen: (id: CharacterId) => void;
  onExport: (id: CharacterId) => void;
  onDelete: (character: ListedCharacter) => void;
  onNew: () => void;
  onImport: () => void;
  onAddExample: () => void;
  onExportAll: () => void;
  onClose: () => void;
}

export class CharactersModal extends ModalBehavior {
  /** The character whose menu is open. */
  private menuId: CharacterId | null = null;

  constructor(
    private config: CharactersModalConfig,
    private readonly requestRender: () => void
  ) {
    super({ onConfirm: config.onClose, onCancel: config.onClose });
  }

  protected handleKeyDown(e: KeyboardEvent): void {
    if (e.key === "Escape" && this.menuId !== null) {
      e.preventDefault();
      this.closeMenu(this.menuId);
      return;
    }
    super.handleKeyDown(e);
    if (e.key === "Tab") {
      FocusTrappingBehavior.handleTabKey(e, '[data-testid="characters-modal"]');
    }
  }

  /** While a menu is open, a click next to it closes the menu and does nothing else. */
  private handleClick(e: Event): void {
    if (this.menuId === null) {
      this.handleBackdropClick(e);
    } else if (!(e.target as Element).closest(".character-row-actions")) {
      e.stopPropagation();
      this.setMenu(null);
    }
  }

  /** Show other characters, or another one as the open one. */
  update(config: CharactersModalConfig): void {
    this.config = config;
    this.setMenu(null);
  }

  private setMenu(id: CharacterId | null): void {
    this.menuId = id;
    this.requestRender();
  }

  /** Takes the focus back to the button, as the item that has it goes away. */
  private closeMenu(id: CharacterId): void {
    document.getElementById(menuButtonId(id))?.focus();
    this.setMenu(null);
  }

  private chooseFromMenu(id: CharacterId, action: () => void): void {
    this.closeMenu(id);
    action();
  }

  render(): TemplateResult {
    return html`
      <div
        class="card-edit-modal-backdrop"
        @click=${{ handleEvent: (e: Event) => this.handleClick(e), capture: true }}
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

  private renderRow(character: ListedCharacter): TemplateResult {
    const { id } = character;
    const isOpen = id === this.config.openId;

    return html`
      <li
        class="character-row ${isOpen ? "character-row-current" : ""}"
        data-testid="character-row"
        data-character-id=${id}
      >
        <button
          class="character-row-open"
          data-testid="character-open"
          aria-current=${isOpen ? "true" : nothing}
          @click=${() => this.config.onOpen(id)}
        >
          ${renderPortrait(character)} ${renderIntroduction(character, isOpen)}
        </button>
        ${this.renderActions(character)}
      </li>
    `;
  }

  private renderActions(character: ListedCharacter): TemplateResult {
    const { id, name } = character;
    const isMenuOpen = id === this.menuId;
    return html`
      <div class="character-row-actions">
        <button
          id=${menuButtonId(id)}
          class="characters-icon-button"
          data-testid="character-menu"
          aria-label=${t("characters.menu", { name: shownName(name) })}
          aria-expanded=${isMenuOpen}
          @click=${() => this.setMenu(isMenuOpen ? null : id)}
        >
          <span aria-hidden="true">⋮</span>
        </button>
        ${isMenuOpen ? this.renderMenu(character) : nothing}
      </div>
    `;
  }

  private renderMenu(character: ListedCharacter): TemplateResult {
    const { id } = character;
    const { onExport, onDelete } = this.config;
    return html`
      <div class="character-row-menu">
        <button
          data-testid="character-export"
          @click=${() => this.chooseFromMenu(id, () => onExport(id))}
        >
          ${t("buttons.export")}
        </button>
        <button
          data-testid="character-delete"
          @click=${() => this.chooseFromMenu(id, () => onDelete(character))}
        >
          ${t("characters.delete.confirm")}
        </button>
      </div>
    `;
  }

  private renderFooter(): TemplateResult {
    const { onNew, onImport, onAddExample, onExportAll } = this.config;
    return html`
      <div class="characters-modal-footer">
        <button class="characters-primary" data-testid="new-button" @click=${onNew}>
          ${t("characters.new")}
        </button>
        <button data-testid="import-button" @click=${onImport}>${t("characters.import")}</button>
        <button data-testid="load-button" @click=${onAddExample}>
          ${t("characters.addExample")}
        </button>
        <button data-testid="export-all-button" @click=${onExportAll}>
          ${t("characters.exportAll")}
        </button>
      </div>
    `;
  }
}

function menuButtonId(id: CharacterId): string {
  return `character-menu-${id}`;
}

function renderPortrait({ portrait, name }: ListedCharacter): TemplateResult {
  const [firstLetter = "?"] = name.trim();
  return html`
    <span class="character-row-portrait" data-testid="character-row-portrait" aria-hidden="true"
      >${portrait ? html`<img src=${portrait} alt="" />` : firstLetter}</span
    >
  `;
}

function renderIntroduction(character: ListedCharacter, isOpen: boolean): TemplateResult {
  const isUnnamed = !character.name.trim();
  return html`
    <span class="character-row-text">
      <span
        class="character-row-name ${isUnnamed ? "character-row-unnamed" : ""}"
        data-testid="character-row-name"
        >${shownName(character.name)}</span
      >
      <span class="character-row-summary" data-testid="character-row-summary"
        >${summarizeCharacter(character)}</span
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

export function shownName(name: string): string {
  return name.trim() || t("characters.unnamed");
}
