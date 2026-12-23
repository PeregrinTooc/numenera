import { html, TemplateResult } from "lit-html";
import { t } from "@/i18n/index";

/** Says that the user's edit continues from an old version of the character. */
export class ContinuingNotice {
  constructor(
    private readonly version: number,
    private readonly onDismiss: () => void
  ) {}

  render(): TemplateResult {
    return html`
      <div class="continuing-notice" role="status" data-testid="continuing-notice">
        <span>${t("versionHistory.continuing.message", { version: this.version })}</span>
        <button
          type="button"
          data-testid="continuing-notice-dismiss"
          aria-label=${t("versionHistory.continuing.dismiss")}
          @click=${this.onDismiss}
        >
          ×
        </button>
      </div>
    `;
  }
}
