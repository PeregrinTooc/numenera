import { describe, it, expect, vi } from "vitest";
import { render } from "lit-html";
import { Header } from "@/components/Header";
import { setupTestContainer } from "./helpers/testSetup.js";

describe("Header", () => {
  const getContainer = setupTestContainer();

  it("ignores export-handle-updated on window; the remembered location comes only from the sheet", () => {
    // State must flow in through setHasRememberedLocation, not through a window
    // listener that nothing would ever remove.
    const container = getContainer();
    const header = new Header(
      vi.fn(),
      vi.fn(),
      vi.fn(),
      vi.fn(),
      vi.fn(),
      vi.fn(),
      vi.fn(),
      vi.fn()
    );
    render(header.render(), container);
    const before = container.innerHTML;

    window.dispatchEvent(new CustomEvent("export-handle-updated"));
    render(header.render(), container);

    expect(container.innerHTML).toBe(before);
  });
});
