import { render } from "lit-html";
import { t } from "@/i18n/index";
import { ModalService } from "@/services/modalService";
import { importCharacterFromFile, type ImportResult } from "@/storage/fileStorage";
import { adoptLayout } from "@/storage/layoutStorage";
import type { Character } from "@/types/character";
import { openContainer } from "./CharacterDialog";
import type { ListedCharacter } from "./CharactersModal";
import { openCharacterId } from "./characterNames";
import { reloadOtherPagesOf } from "./deletedOpenCharacter";
import { importQuestion, type ImportProgress } from "./ImportCharacterModal";
import { listCharacters, storeCharacters, type CharacterToStore } from "./storedCharacters";

/** Stores what was imported and resolves to the id of the character to open. */
type StoreImport = () => Promise<string>;

/**
 * Let the user pick a file, and ask and tell them everything about it. Nothing is stored until
 * the function this resolves to is called; it is null if the user cancels.
 */
export async function prepareImport(): Promise<StoreImport | null> {
  const imported = await importCharacterFromFile();
  if (!imported) return null;

  const toStore = await askHowToStore([imported.character, ...imported.otherCharacters]);
  if (!toStore) return null;

  showImportNotes(imported);
  const usesLayout = imported.hasLayoutDifference && (await askForLayout());

  return async () => {
    const ids = await storeCharacters(toStore);
    // Another tab that shows a replaced character would store its own state over the imported one;
    // nobody shows a new one yet.
    ids.forEach(reloadOtherPagesOf);
    if (usesLayout) adoptLayout(imported.layout, imported.sectionColumns);
    return imported.isList ? openCharacterId : ids[0];
  };
}

/** False without a name: such characters have nothing in common. */
function haveSameName({ name: a }: Character, { name: b }: Character): boolean {
  const name = a.trim().toLowerCase();
  return name !== "" && name === b.trim().toLowerCase();
}

/** Asks about each character whose name one of mine has. Resolves to null if the user cancels. */
async function askHowToStore(characters: Character[]): Promise<CharacterToStore[] | null> {
  const mine = await listCharacters();
  const mineNamedAs = (character: Character): ListedCharacter[] =>
    mine.filter((listed) => haveSameName(listed, character));
  const total = characters.filter((character) => mineNamedAs(character).length > 0).length;

  let current = 0;
  const toStore: CharacterToStore[] = [];
  for (const character of characters) {
    const existing = mineNamedAs(character);
    if (existing.length === 0) {
      toStore.push({ character });
      continue;
    }
    const replaceable = existing.filter(
      ({ id }) => !toStore.some(({ replaces }) => replaces === id)
    );
    const answer = await ask(character, replaceable, { current: ++current, total });
    if (!answer) return null;
    toStore.push(answer);
  }
  return toStore;
}

function ask(
  character: Character,
  existing: ListedCharacter[],
  progress: ImportProgress
): Promise<CharacterToStore | null> {
  const { container, close } = openContainer();
  return new Promise((resolve) => {
    const answer = (toStore: CharacterToStore | null): void => {
      close();
      resolve(toStore);
    };
    const question = importQuestion(character, existing, progress, {
      onReplace: (id) => answer({ character, replaces: id }),
      onAddCopy: () => answer({ character }),
      onCancel: () => answer(null),
    });
    render(question.render(), container.getElement());
    container.focusElement('[data-testid="import-add-copy"]');
  });
}

function showImportNotes({ leftOutCount, warnings }: ImportResult): void {
  const notes: string[] = [];
  if (leftOutCount > 0) {
    notes.push(t("fileOperations.importEntriesLeftOut", { count: leftOutCount }));
  }
  if (warnings.length > 0) {
    console.warn("Character import warnings:", warnings);
    notes.push(
      warnings.length === 1
        ? t("fileOperations.importNote", { warning: warnings[0] })
        : t("fileOperations.importAdjustments", { count: warnings.length })
    );
  }
  if (notes.length > 0) alert(notes.join("\n\n"));
}

function askForLayout(): Promise<boolean> {
  return new Promise((resolve) => {
    ModalService.openLayoutChoiceModal({
      onKeep: () => resolve(false),
      onUseImported: () => resolve(true),
    });
  });
}
