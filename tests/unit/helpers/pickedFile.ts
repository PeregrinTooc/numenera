import { vi } from "vitest";

/** The next file the user picks to open holds `content`. */
export function pickFileContaining(content: unknown): void {
  const file = { text: () => Promise.resolve(JSON.stringify(content)) };
  window.showOpenFilePicker = vi.fn().mockResolvedValue([{ getFile: () => Promise.resolve(file) }]);
}
