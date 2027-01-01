import { html, nothing, type TemplateResult } from "lit-html";
import { t } from "@/i18n/index";
import { FocusTrappingBehavior } from "@/services/focusTrappingBehavior";
import { ModalBehavior } from "@/services/modalBehavior";
import type { Character } from "@/types/character";

export interface ListedCharacter extends Character {
  id: string;
}

export interface CharactersModalConfig {
  openId: string;
  onOpen: (id: string) => void;
  onExport: (character: ListedCharacter) => void;
  onDelete: (character: ListedCharacter) => void;
  onNew: () => void;
  onImport: () => void;
  onExportAll: () => void;
  onAddExample: () => void;
  onClose: () => void;
}

/**
 * The list of all characters: a click on one opens it, its menu exports or deletes it, the footer
 * adds others and exports all.
 */
export class CharactersModal extends ModalBehavior {
  private characters: ListedCharacter[] = [];
  /** The character whose menu is open. */
  private menuId: string | null = null;

  /** @param draw Puts the list on screen, now and whenever it changes. */
  constructor(
    private readonly config: CharactersModalConfig,
    private readonly draw: (content: TemplateResult) => void
  ) {
    super({ onConfirm: config.onClose, onCancel: config.onClose });
  }

  showCharacters(characters: ListedCharacter[]): void {
    this.characters = characters;
    this.showMenuOf(null);
  }

  private showMenuOf(id: string | null): void {
    this.menuId = id;
    this.draw(this.render());
  }

  /** Takes the focus back to the button, as the item that has it goes away. */
  private closeMenu(id: string): void {
    document.getElementById(menuButtonId(id))?.focus();
    this.showMenuOf(null);
  }

  /** While a menu is open, a click next to it closes the menu and does nothing else. */
  private handleClick(e: Event): void {
    if (this.menuId === null) {
      this.handleBackdropClick(e);
    } else if (!(e.target as Element).closest(".character-row-actions")) {
      e.stopPropagation();
      this.showMenuOf(null);
    }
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

  private render(): TemplateResult {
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
            ${this.characters.map((character) => this.renderRow(character))}
          </ul>
          ${this.renderFooter()}
        </div>
      </div>
    `;
  }

  private renderFooter(): TemplateResult {
    const { onNew, onImport, onExportAll, onAddExample } = this.config;
    return html`
      <div class="characters-modal-footer">
        <button class="characters-primary" data-testid="new-button" @click=${onNew}>
          ${t("characters.new")}
        </button>
        <button data-testid="import-button" @click=${onImport}>${t("characters.import")}</button>
        <button data-testid="export-all-button" @click=${onExportAll}>
          ${t("characters.exportAll")}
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
          @click=${() => this.showMenuOf(isMenuOpen ? null : id)}
        >
          <span aria-hidden="true">⋮</span>
        </button>
        ${isMenuOpen ? this.renderMenu(character) : nothing}
      </div>
    `;
  }

  private renderMenu(character: ListedCharacter): TemplateResult {
    const choose = (action: (character: ListedCharacter) => void) => (): void => {
      this.closeMenu(character.id);
      action(character);
    };
    return html`
      <div class="character-row-menu">
        <button data-testid="character-export" @click=${choose(this.config.onExport)}>
          ${t("buttons.export")}
        </button>
        <button data-testid="character-delete" @click=${choose(this.config.onDelete)}>
          ${t("characters.delete.confirm")}
        </button>
      </div>
    `;
  }
}

function menuButtonId(id: string): string {
  return `character-menu-${id}`;
}

export function shownName(name: string): string {
  return name.trim() || t("characters.unnamed");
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
  const isUnnamed = !character.name.trim();
  return html`
    <span class="character-row-text">
      <span
        class="character-row-name ${isUnnamed ? "character-row-unnamed" : ""}"
        data-testid="character-row-name"
        >${shownName(character.name)}</span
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
export function summarize({ tier, descriptor, type, focus }: Character): string {
  const whatItIs = [descriptor.trim(), type.trim()].filter(Boolean);
  const intro = [t("character.tier"), tier, ...whatItIs].join(" ");
  if (!focus.trim()) return intro;

  const connector = whatItIs.length > 0 ? t("character.sentence.connector") : "·";
  return `${intro} ${connector} ${focus.trim()}`;
}
