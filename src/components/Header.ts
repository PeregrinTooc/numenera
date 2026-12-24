import { html, TemplateResult } from "lit-html";
import { t } from "@/i18n/index";
import type { LayoutStore } from "@/storage/layoutStore";
import { SettingsGear } from "./SettingsGear.js";

export class Header {
  private hasRememberedLocation: boolean = false;
  private supportsFileSystemAccess: boolean = false;
  /** Null until the stored characters have been counted. */
  private characterCount: number | null = null;
  private settingsGear: SettingsGear;

  constructor(
    private onOpenCharacters: () => void,
    private onExport: () => void,
    private onQuickExport?: () => void,
    private onSaveAs?: () => void,
    onLanguageChange?: (lang: string) => void,
    onResetLayout?: () => void,
    onSettingsChange?: () => void
  ) {
    this.settingsGear = new SettingsGear(onLanguageChange || (() => {}));

    if (onSettingsChange) {
      this.settingsGear.setRerenderCallback(onSettingsChange);
    }

    if (onResetLayout) {
      this.settingsGear.setResetLayoutCallback(onResetLayout);
    }

    this.supportsFileSystemAccess = "showSaveFilePicker" in window;
  }

  setHasRememberedLocation(hasLocation: boolean): void {
    this.hasRememberedLocation = hasLocation;
  }

  setCharacterCount(count: number): void {
    this.characterCount = count;
  }

  render(layoutStore: LayoutStore): TemplateResult {
    return html`
      <div data-testid="character-header" class="character-header">
        <div class="header-settings-row">
          <div class="header-settings-spacer"></div>
          ${this.settingsGear.render(layoutStore)}
        </div>
        <h1 data-testid="page-title" class="page-title">${t("app.title")}</h1>
        <div class="title-underline"></div>
        <div class="header-buttons">
          <button
            data-testid="characters-button"
            aria-haspopup="dialog"
            @click=${this.onOpenCharacters}
            class="btn-characters"
          >
            ${t("characters.title")}${this.characterCount === null ? "" : ` (${this.characterCount})`}
          </button>
          ${this.renderExportButtons()}
        </div>
      </div>
    `;
  }

  handleKeyDown(event: KeyboardEvent): void {
    this.settingsGear.handleKeyDown(event);
  }

  closeSettings(): void {
    this.settingsGear.close();
  }

  private renderExportButtons(): TemplateResult {
    if (!this.supportsFileSystemAccess) {
      return html`
        <button data-testid="export-button" @click=${this.onExport} class="btn-export">
          ${t("buttons.export")}
        </button>
      `;
    }

    if (!this.hasRememberedLocation) {
      return html`
        <button data-testid="export-button" @click=${this.onExport} class="btn-export">
          ${t("buttons.export")}
        </button>
      `;
    }

    return html`
      <button
        data-testid="quick-export-button"
        @click=${this.onQuickExport}
        class="btn-quick-export"
      >
        ${t("buttons.quickExport")}
      </button>
      <button data-testid="save-as-button" @click=${this.onSaveAs} class="btn-save-as">
        ${t("buttons.saveAs")}
      </button>
    `;
  }
}
