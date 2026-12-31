import { html, TemplateResult } from "lit-html";
import { t } from "@/i18n/index";

interface NoticeConfig {
  message: string;
  testId: string;
  onDismiss: () => void;
}

/** A message in the corner that stays until it is dismissed. */
export function renderNotice({ message, testId, onDismiss }: NoticeConfig): TemplateResult {
  return html`
    <div class="continuing-notice" role="status" data-testid=${testId}>
      <span>${message}</span>
      <button
        type="button"
        data-testid="${testId}-dismiss"
        aria-label=${t("versionHistory.continuing.dismiss")}
        @click=${onDismiss}
      >
        ×
      </button>
    </div>
  `;
}

/** Says that the user's edit continues from an old version of the character. */
export class ContinuingNotice {
  constructor(
    private readonly version: number,
    private readonly onDismiss: () => void
  ) {}

  render(): TemplateResult {
    return renderNotice({
      message: t("versionHistory.continuing.message", { version: this.version }),
      testId: "continuing-notice",
      onDismiss: this.onDismiss,
    });
  }
}
