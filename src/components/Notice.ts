import { html, TemplateResult } from "lit-html";
import { t } from "@/i18n/index";

/** A message in the corner that stays until it is dismissed or taken down. */
export class Notice {
  constructor(
    private readonly testId: string,
    private readonly message: string,
    private readonly onDismiss: () => void
  ) {}

  render(): TemplateResult {
    return html`
      <div class="notice" role="status" data-testid=${this.testId}>
        <span>${this.message}</span>
        <button
          type="button"
          data-testid="${this.testId}-dismiss"
          aria-label=${t("notice.dismiss")}
          @click=${this.onDismiss}
        >
          ×
        </button>
      </div>
    `;
  }
}
