import { t } from "@/i18n/index";
import { describeError } from "@/utils/describeError";

/** Log a failure and tell the user with the translated `errorKey`, which can name the {{reason}}. */
export function alertFailure(error: unknown, logMessage: string, errorKey: string): void {
  console.error(logMessage, error);
  alert(t(errorKey, { reason: describeError(error) }));
}
