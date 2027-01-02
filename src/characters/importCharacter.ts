import { render } from "lit-html";
import { CHARACTERS_REQUESTED_EVENT } from "@/components/Header";
import { t } from "@/i18n/index";
import { ModalService } from "@/services/modalService";
import { importCharacterFromFile, type ImportResult } from "@/storage/fileStorage";
import { adoptLayout } from "@/storage/layoutStorage";
import type { Character } from "@/types/character";
import type { SanitizeResult } from "@/utils/characterSanitizer";
import { openContainer } from "./CharacterDialog";
import { shownName, type ListedCharacter } from "./CharactersModal";
import { openCharacterId } from "./characterNames";
import { reloadOtherPagesOf } from "./deletedOpenCharacter";
import { importQuestion, type ImportProgress } from "./ImportCharacterModal";
import { listCharacters, storeCharacters, type CharacterToStore } from "./storedCharacters";

/** In sessionStorage: the page reloads after importing several characters. */
const SEVERAL_IMPORTED_KEY = "numenera-several-imported";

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
  const usesLayout = imported.hasLayoutDifference && (await askForLayout(imported));

  return async () => {
    const ids = await storeCharacters(toStore);
    // Another tab that shows a replaced character would store its own state over the imported one;
    // nobody shows a new one yet.
    ids.forEach(reloadOtherPagesOf);
    if (usesLayout) adoptLayout(imported.layout, imported.sectionColumns);
    if (!imported.isList) return ids[0];
    window.sessionStorage.setItem(SEVERAL_IMPORTED_KEY, "true");
    return openCharacterId;
  };
}

/** Ask for the list if the page has just reloaded after importing several characters. */
export function showListAfterImport(): void {
  if (!takeSeveralImported()) return;
  window.dispatchEvent(new CustomEvent(CHARACTERS_REQUESTED_EVENT));
}

function takeSeveralImported(): boolean {
  try {
    const { sessionStorage } = window;
    const wasSet = sessionStorage.getItem(SEVERAL_IMPORTED_KEY) !== null;
    sessionStorage.removeItem(SEVERAL_IMPORTED_KEY);
    return wasSet;
  } catch {
    // The browser can block its storage; then nothing was noted there.
    return false;
  }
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
  const aboutFile = warnings.filter((warning) => typeof warning === "string");
  if (aboutFile.length > 0) {
    console.warn("Import warnings about the file:", aboutFile);
    notes.push(
      aboutFile.length === 1
        ? t("fileOperations.importNote", { warning: aboutFile[0] })
        : t("fileOperations.importAdjustments", { count: aboutFile.length })
    );
  }
  const repaired = warnings.filter((warning) => typeof warning !== "string");
  notes.push(...repaired.map(noteAboutRepairs));
  if (notes.length > 0) alert(notes.join("\n\n"));
}

function noteAboutRepairs({ character, warnings }: SanitizeResult): string {
  const name = shownName(character.name);
  console.warn(`Import warnings about “${name}”:`, warnings);
  return t("fileOperations.importRepairs", {
    count: warnings.length,
    name,
    warning: warnings[0],
  });
}

function askForLayout({ otherCharacters }: ImportResult): Promise<boolean> {
  return new Promise((resolve) => {
    ModalService.openLayoutChoiceModal({
      severalCharacters: otherCharacters.length > 0,
      onKeep: () => resolve(false),
      onUseImported: () => resolve(true),
    });
  });
}
