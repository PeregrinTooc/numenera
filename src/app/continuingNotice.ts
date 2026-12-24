import { t } from "@/i18n/index";
import { hideNotice, showNotice } from "./notice";

const TEST_ID = "continuing-notice";

export function showContinuingNotice(version: number): void {
  showNotice(TEST_ID, t("versionHistory.continuing.message", { version }));
}

export function hideContinuingNotice(): void {
  hideNotice(TEST_ID);
}
