import { serializeAllCharactersFile } from "@/storage/characterFile";
import {
  canChooseSaveLocation,
  chooseSaveLocation,
  downloadCharacterFile,
  writeToFile,
} from "@/storage/saveFile";
import type { AppContext } from "./appContext";
import { exportManagerOf } from "./openCharacter";
import { listCharacters, saveEdits } from "./storedCharacters";

/** Save every character that can be read, as it is stored, in one file no Quick Export knows of. */
export async function exportAllCharacters(ctx: AppContext): Promise<void> {
  await saveEdits(ctx);
  const entries = (await listCharacters()).map(({ id, ...character }) =>
    exportManagerOf(ctx, id).fileEntryFor(character)
  );
  const now = ctx.clock.now();
  const filename = `numenera-characters-${localDay(new Date(now))}.numenera`;
  const content = serializeAllCharactersFile(entries, now);

  if (canChooseSaveLocation()) {
    const handle = await chooseSaveLocation(filename);
    if (handle) await writeToFile(handle, content);
  } else {
    downloadCharacterFile(filename, content, ctx.clock);
  }
}

/** The user's day as YYYY-MM-DD; toISOString() would give the day in Greenwich. */
function localDay(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}
