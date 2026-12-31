/** What happens to a page when the character it shows is deleted or, in another tab, replaced. */

import { render } from "lit-html";
import { renderNotice } from "@/components/ContinuingNotice";
import { NEW_CHARACTER } from "@/data/mockCharacters";
import { t } from "@/i18n/index";
import { ModalContainer } from "@/services/modalContainer";
import { loadDeletionMark, removeRemains } from "@/storage/storageFactory";
import { reportStorageWriteFailure } from "@/storage/storageWriteFailure";
import { shownName } from "./CharactersModal";
import { characterNames, namesOf, openNextTime } from "./characterNames";
import { addCharacter, listCharacters } from "./storedCharacters";

/**
 * Sent on the tab channel of the character, next to the messages about its versions. The text stays
 * as it is, because a tab can still run an older version of the app that knows no other.
 */
const RELOAD_MESSAGE = "character-deleted";

/** In sessionStorage: the name to tell the user once the page has reloaded with another character. */
const DELETED_NAME_KEY = "numenera-deleted-character";

/**
 * Tells the messages of this page, which it hears itself, from those of others. Not a UUID: the
 * browser offers those only on a secure origin, and without them the app has to start as well.
 */
const PAGE_ID = Math.random();

/** Reload every other page that shows the character. */
export function reloadOtherPagesOf(id: string): void {
  const channel = new window.BroadcastChannel(namesOf(id).tabChannel);
  channel.postMessage({ type: RELOAD_MESSAGE, pageId: PAGE_ID });
  channel.close();
}

/** Let the first character in the list open when the page reloads, or a blank one if there is none. */
export async function openAnotherNextTime(): Promise<void> {
  const [first] = await listCharacters();
  openNextTime(first ? first.id : await addCharacter(NEW_CHARACTER));
}

/**
 * Leave the open character if it is deleted, now or while the page lives.
 * Resolves to whether the page is about to reload; then it must not go on with that character.
 */
export function leaveOnceDeleted(): Promise<boolean> {
  // Listening before looking, so that no deletion is missed in between
  const channel = new window.BroadcastChannel(characterNames.tabChannel);
  channel.onmessage = ({ data }: { data: { type: string; pageId: number } }) => {
    // Leaving is up to the page that loads: the reload can still save a waiting edit.
    if (data.type === RELOAD_MESSAGE && data.pageId !== PAGE_ID) window.location.reload();
  };
  window.addEventListener("pageshow", ({ persisted }) => {
    // Out of the back/forward cache, where no message arrived
    if (persisted) void leaveIfDeleted();
  });
  return leaveIfDeleted();
}

async function leaveIfDeleted(): Promise<boolean> {
  const mark = await loadDeletionMark();
  if (!mark) return false;

  await removeRemains(characterNames);
  try {
    await openAnotherNextTime();
    window.sessionStorage.setItem(DELETED_NAME_KEY, mark.name);
  } catch (error) {
    // Going on shows the example character, which is better than an empty page.
    reportStorageWriteFailure(error);
    return false;
  }
  window.location.reload();
  return true;
}

/** Tell the user if the page has just left a character that was deleted in another tab. */
export function tellOfDeletion(): void {
  const name = takeDeletedName();
  if (name === null) return;

  const container = new ModalContainer();
  const notice = renderNotice({
    message: t("characters.delete.inOtherTab", { name: shownName(name) }),
    testId: "character-deleted-notice",
    onDismiss: () => container.remove(),
  });
  render(notice, container.getElement());
}

function takeDeletedName(): string | null {
  try {
    const { sessionStorage } = window;
    const name = sessionStorage.getItem(DELETED_NAME_KEY);
    sessionStorage.removeItem(DELETED_NAME_KEY);
    return name;
  } catch {
    // The browser can block its storage; then no name was kept there.
    return null;
  }
}
