export class ModalContainer {
  private container: HTMLElement;

  constructor() {
    this.container = document.createElement("div");
    document.body.appendChild(this.container);
    this.remove = this.remove.bind(this);
  }

  /** For a modal about the open character: it must not outlast it, nor change the next one. */
  removeWithCharacter(): void {
    window.addEventListener("character-opened", this.remove);
  }

  getElement(): HTMLElement {
    return this.container;
  }

  /** False while another dialog, opened later, covers this one. */
  isOnTop(): boolean {
    const dialogs = [...document.querySelectorAll('[role="dialog"]')];
    return this.container.contains(dialogs[dialogs.length - 1]);
  }

  remove(): void {
    window.removeEventListener("character-opened", this.remove);
    if (this.container.parentNode) {
      document.body.removeChild(this.container);
    }
  }

  focusElement(selector: string, select = false): void {
    const element = this.container.querySelector<HTMLElement>(selector);
    if (element) {
      element.focus();
      if (select && element instanceof HTMLInputElement) {
        element.select();
      }
    }
  }
}
