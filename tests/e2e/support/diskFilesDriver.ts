import type { Page } from "@playwright/test";

/**
 * Real files behind the save dialog, in the browser's private file system. The app can keep
 * their handles in IndexedDB, which refuses the recorder's stand-in for one.
 */
export interface DiskFilesDriver {
  /** Every save dialog from here on is answered with this file. Saves have to be recorded already. */
  chooseInSaveDialog(filename: string): Promise<void>;
  /** Empty while nothing has been written. */
  contentOf(filename: string): Promise<string>;
}

export class PlaywrightDiskFilesDriver implements DiskFilesDriver {
  constructor(private page: Page) {}

  async chooseInSaveDialog(filename: string): Promise<void> {
    await this.page.evaluate((name) => {
      const recorded = window.__fileSave;
      if (!recorded) throw new Error("Saves are not being recorded");

      window.showSaveFilePicker = async () => {
        recorded.dialogs += 1;
        const folder = await window.navigator.storage.getDirectory();
        return folder.getFileHandle(name, { create: true });
      };

      const handle = FileSystemFileHandle.prototype;
      const createWritable = handle.createWritable;
      handle.createWritable = async function (...options) {
        const file = await createWritable.apply(this, options);
        const close = file.close.bind(file);
        file.close = async () => {
          await close();
          recorded.writes += 1;
        };
        return file;
      };
    }, filename);
  }

  async contentOf(filename: string): Promise<string> {
    return this.page.evaluate(async (name) => {
      const folder = await window.navigator.storage.getDirectory();
      const handle = await folder.getFileHandle(name, { create: true });
      return (await handle.getFile()).text();
    }, filename);
  }
}
