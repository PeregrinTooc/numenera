import type { AutoSaveService } from "./autoSaveService";
import { reportStorageWriteFailure } from "@/storage/storageWriteFailure";

/** Raise a failed auto-save as the app-level `storage-write-failed` event, so the user is told. */
export function forwardAutoSaveFailures(service: AutoSaveService): void {
  service.on("save-error", ({ error }) => reportStorageWriteFailure(error));
}
