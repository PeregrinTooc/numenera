import { html, type TemplateResult } from "lit-html";
import { t } from "@/i18n/index";
import type { Character } from "@/types/character";
import { CharacterDialog } from "./CharacterDialog";
import { summarize, type ListedCharacter } from "./CharactersModal";

/** Which of the questions about a file this is. */
export interface ImportProgress {
  current: number;
  total: number;
}

interface ImportAnswers {
  onReplace: (id: string) => void;
  onAddCopy: () => void;
  onCancel: () => void;
}

function renderReplace(
  character: ListedCharacter,
  onReplace: ImportAnswers["onReplace"]
): TemplateResult {
  return html`
    <button
      class="edit-modal-button secondary import-choice-replace"
      data-testid="import-replace"
      @click=${() => onReplace(character.id)}
    >
      <span>${t("importChoice.replace", { name: character.name.trim() })}</span>
      <span class="import-choice-summary">${summarize(character)}</span>
    </button>
  `;
}

/** Asks what to do with a character from a file when `existing` ones have its name. */
export function importQuestion(
  imported: Character,
  existing: ListedCharacter[],
  progress: ImportProgress,
  { onReplace, onAddCopy, onCancel }: ImportAnswers
): CharacterDialog {
  return new CharacterDialog({
    testId: "import-choice-modal",
    progress: progress.total > 1 ? t("importChoice.progress", { ...progress }) : undefined,
    title: t("importChoice.title", { name: imported.name.trim() }),
    message: t("importChoice.message", { summary: summarize(imported) }),
    buttons: html`
      ${existing.map((character) => renderReplace(character, onReplace))}
      <button class="edit-modal-button confirm" data-testid="import-add-copy" @click=${onAddCopy}>
        ${t("importChoice.addCopy")}
      </button>
      <button class="edit-modal-button secondary" data-testid="import-cancel" @click=${onCancel}>
        ${t("importChoice.cancel")}
      </button>
    `,
    onDismiss: onCancel,
  });
}
