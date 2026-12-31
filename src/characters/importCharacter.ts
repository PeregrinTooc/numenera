import { render } from "lit-html";
import { t } from "@/i18n/index";
import { ModalService } from "@/services/modalService";
import { importCharacterFromFile } from "@/storage/fileStorage";
import { adoptLayout } from "@/storage/layoutStorage";
import type { Character } from "@/types/character";
import { openContainer } from "./CharacterDialog";
import { reloadOtherPagesOf } from "./deletedOpenCharacter";
import { importQuestion } from "./ImportCharacterModal";
import { addCharacter, listCharacters, replaceCharacter } from "./storedCharacters";

/** Stores the imported character and resolves to its id. */
type StoreImport = () => Promise<string>;

/**
 * Let the user pick a file, and ask and tell them everything about it. Nothing is stored until
 * the function this resolves to is called; it is null if the user cancels.
 */
export async function prepareImport(): Promise<StoreImport | null> {
  const imported = await importCharacterFromFile();
  if (!imported) return null;

  const storeCharacter = await askHowToStore(imported.character);
  if (!storeCharacter) return null;

  showImportWarnings(imported.warnings);
  const usesLayout = imported.hasLayoutDifference && (await askForLayout());

  return async () => {
    const id = await storeCharacter();
    if (usesLayout) adoptLayout(imported.layout, imported.sectionColumns);
    return id;
  };
}

/** False without a name: such characters have nothing in common. */
function haveSameName({ name: a }: Character, { name: b }: Character): boolean {
  const name = a.trim().toLowerCase();
  return name !== "" && name === b.trim().toLowerCase();
}

async function askHowToStore(character: Character): Promise<StoreImport | null> {
  const add: StoreImport = () => addCharacter(character);
  const existing = (await listCharacters()).filter((listed) => haveSameName(listed, character));
  if (existing.length === 0) return add;

  const { container, close } = openContainer();
  return new Promise((resolve) => {
    const answer = (store: StoreImport | null): void => {
      close();
      resolve(store);
    };
    const question = importQuestion(character, existing, {
      onReplace: (id) => answer(() => replaceEverywhere(id, character)),
      onAddCopy: () => answer(add),
      onCancel: () => answer(null),
    });
    render(question.render(), container.getElement());
    container.focusElement('[data-testid="import-add-copy"]');
  });
}

async function replaceEverywhere(id: string, character: Character): Promise<string> {
  const storedId = await replaceCharacter(id, character);
  // Another tab that shows the character would store its own state over the imported one
  reloadOtherPagesOf(storedId);
  return storedId;
}

export function showImportWarnings(warnings: string[]): void {
  if (warnings.length === 0) return;
  console.warn("Character import warnings:", warnings);
  alert(
    warnings.length === 1
      ? t("fileOperations.importNote", { warning: warnings[0] })
      : t("fileOperations.importAdjustments", { count: warnings.length })
  );
}

function askForLayout(): Promise<boolean> {
  return new Promise((resolve) => {
    ModalService.openLayoutChoiceModal({
      onKeep: () => resolve(false),
      onUseImported: () => resolve(true),
    });
  });
}
