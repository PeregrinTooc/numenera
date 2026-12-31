import { html } from "lit-html";
import { t } from "@/i18n/index";
import { CharacterDialog } from "./CharacterDialog";

interface DeletionAnswers {
  onDelete: () => void;
  onExportThenDelete: () => void;
  onCancel: () => void;
}

/** Asks before the character is deleted. */
export function deletionQuestion(name: string, answers: DeletionAnswers): CharacterDialog {
  const { onDelete, onExportThenDelete, onCancel } = answers;
  return new CharacterDialog({
    testId: "delete-character-modal",
    title: t("characters.delete.title", { name }),
    message: t("characters.delete.message"),
    buttons: html`
      <button class="edit-modal-button cancel" data-testid="delete-confirm" @click=${onDelete}>
        ${t("characters.delete.confirm")}
      </button>
      <button
        class="edit-modal-button confirm"
        data-testid="delete-export"
        @click=${onExportThenDelete}
      >
        ${t("characters.delete.exportFirst")}
      </button>
      <button class="edit-modal-button secondary" data-testid="delete-cancel" @click=${onCancel}>
        ${t("modal.edit.cancel")}
      </button>
    `,
    onDismiss: onCancel,
  });
}

/** Says that the open character was exported and deleted. */
export function deletionReport(name: string, onContinue: () => void): CharacterDialog {
  return new CharacterDialog({
    testId: "character-deleted-modal",
    title: t("characters.delete.exported", { name }),
    message: t("characters.delete.waitForDownload"),
    buttons: html`
      <button class="edit-modal-button confirm" data-testid="deleted-continue" @click=${onContinue}>
        ${t("characters.delete.continue")}
      </button>
    `,
    onDismiss: onContinue,
  });
}
