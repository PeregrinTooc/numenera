import { html, TemplateResult } from "lit-html";
import { t } from "@/i18n/index";
import { SettingsGear } from "./SettingsGear.js";

/** Window event dispatched when the user asks for the list of characters. */
export const CHARACTERS_REQUESTED_EVENT = "characters-requested";

/** Window event dispatched when the user asks to import a character. */
export const IMPORT_REQUESTED_EVENT = "import-requested";

export class Header {
  private hasRememberedLocation: boolean = false;
  private supportsFileSystemAccess: boolean = false;
  private isViewingOldVersion: boolean = false;
  private settingsGear: SettingsGear;

  constructor(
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

  setIsViewingOldVersion(isViewing: boolean): void {
    this.isViewingOldVersion = isViewing;
  }

  render(): TemplateResult {
    return html`
      <div data-testid="character-header" class="character-header">
        <div class="header-settings-row">
          <div class="header-settings-spacer"></div>
          ${this.settingsGear.render()}
        </div>
        <h1 data-testid="page-title" class="page-title">${t("app.title")}</h1>
        <div class="title-underline"></div>
        <div class="header-buttons flex-wrap justify-center">
          <button
            data-testid="characters-button"
            aria-haspopup="dialog"
            @click=${() => window.dispatchEvent(new CustomEvent(CHARACTERS_REQUESTED_EVENT))}
            class="btn-characters"
          >
            ${t("characters.title")}
          </button>
          <button
            data-testid="import-button"
            @click=${() => window.dispatchEvent(new CustomEvent(IMPORT_REQUESTED_EVENT))}
            class="btn-import"
            ?disabled=${this.isViewingOldVersion}
          >
            ${t("buttons.import")}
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
