import { beforeEach, vi } from "vitest";

export interface CapturedDownloads {
  filenames(): string[];
  contents(): Promise<string[]>;
}

/** Collects what the app hands to the browser as downloads, which jsdom cannot carry out. */
export function captureDownloads(): CapturedDownloads {
  let blobs: Blob[] = [];
  let filenames: string[] = [];

  beforeEach(() => {
    blobs = [];
    filenames = [];
    URL.createObjectURL = (blob: Blob) => `blob:${blobs.push(blob)}`;
    URL.revokeObjectURL = () => {};
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement
    ) {
      filenames.push(this.download);
    });
  });

  return {
    filenames: () => filenames,
    contents: () => Promise.all(blobs.map((blob) => readText(blob))),
  };
}

function readText(blob: Blob): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.readAsText(blob);
  });
}
