import { describe, it, expect, vi } from "vitest";
import { render } from "lit-html";
import { ContinuingNotice } from "@/components/ContinuingNotice";

describe("ContinuingNotice", () => {
  function renderNotice(onDismiss: () => void = () => {}): HTMLElement {
    const container = document.createElement("div");
    render(new ContinuingNotice(2, onDismiss).render(), container);
    return container;
  }

  it("names the version and says the newer one is kept, announced to screen readers", () => {
    const notice = renderNotice().querySelector('[role="status"]');

    expect(notice?.textContent).toContain(
      "Continuing from version 2. Your newer version is still in the history."
    );
  });

  it("can be dismissed", () => {
    const onDismiss = vi.fn();
    renderNotice(onDismiss).querySelector("button")?.click();

    expect(onDismiss).toHaveBeenCalledOnce();
  });
});
