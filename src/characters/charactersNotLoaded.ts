import { html, render } from "lit-html";
import { t } from "@/i18n/index";
import { CharacterDialog, openContainer } from "./CharacterDialog";

function reloadPage(): void {
  window.location.reload();
}

/** Tell the user that the characters cannot be loaded. Reloading is the only way on. */
export function tellNotLoaded(): void {
  const { container } = openContainer();
  const dialog = new CharacterDialog({
    testId: "characters-not-loaded",
    title: t("characters.notLoaded.title"),
    message: t("characters.notLoaded.message"),
    buttons: html`
      <button
        class="edit-modal-button confirm"
        data-testid="characters-not-loaded-reload"
        @click=${reloadPage}
      >
        ${t("characters.notLoaded.reload")}
      </button>
    `,
    onDismiss: reloadPage,
  });
  render(dialog.render(), container.getElement());
  container.focusElement('[data-testid="characters-not-loaded-reload"]');
}
