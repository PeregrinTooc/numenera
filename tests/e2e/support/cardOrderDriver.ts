import { expect, type JSHandle, type Locator, type Page } from "@playwright/test";
import { waitForSaveComplete } from "./save.js";
import type { ViewportDriver } from "./viewportDriver.js";

export interface CardRef {
  collection: string;
  name: string;
}

export type DropEdge = "before" | "after";

/** How cards are dragged around and listed on the sheet. */
export interface CardOrderDriver {
  waitForSection(collection: string): Promise<void>;
  dragOnto(source: CardRef, target: CardRef, edge: DropEdge): Promise<void>;
  /** Hold a card over another until the preview shows the given order, then drop it. */
  dropOncePreviewed(source: CardRef, target: CardRef, preview: string[]): Promise<void>;
  dragIntoSectionOf(source: CardRef, collection: string): Promise<void>;
  startDragging(card: CardRef): Promise<void>;
  hoverOver(card: CardRef): Promise<void>;
  expectDragging(card: CardRef): Promise<void>;
  expectOrder(collection: string, names: string[]): Promise<void>;
  expectVisualOrder(collection: string, names: string[]): Promise<void>;
  expectOrderSinceDrop(names: string[]): Promise<void>;
}

interface CollectionLocators {
  itemSelector: string;
  nameSelector: string;
  sectionTestId: string;
}

const COLLECTIONS: Record<string, CollectionLocators> = {
  cyphers: {
    itemSelector: '[data-testid="cypher-item"]',
    nameSelector: '[data-testid^="cypher-name-"]',
    sectionTestId: "cyphers-section",
  },
  abilities: {
    itemSelector: '[data-testid^="ability-item"]',
    nameSelector: '[data-testid^="ability-name-"]',
    sectionTestId: "abilities-section",
  },
  attacks: {
    itemSelector: '[data-testid="attack-item"]',
    nameSelector: '[data-testid^="attack-name-"]',
    sectionTestId: "attacks-section",
  },
  specialAbilities: {
    itemSelector: '[data-testid="special-ability-item"]',
    nameSelector: '[data-testid^="special-ability-name-"]',
    sectionTestId: "special-abilities-section",
  },
  equipment: {
    itemSelector: '[data-testid="equipment-item"]',
    nameSelector: ".equipment-name",
    sectionTestId: "items-section",
  },
  artifacts: {
    itemSelector: '[data-testid="artifact-item"]',
    nameSelector: '[data-testid^="artifact-name-"]',
    sectionTestId: "items-section",
  },
  oddities: {
    itemSelector: '[data-testid="oddity-item"]',
    nameSelector: ".oddity-text",
    sectionTestId: "items-section",
  },
};

/** Longer than any transition of a card. */
const WATCH_AFTER_DROP_MS = 400;
const NEAR_EDGE_PX = 5;
const NEAR_LEFT_PX = 10;

/** How the cards of a collection are laid out: now, and in every frame after the next drop. */
interface CardLayout {
  order: () => string[];
  ordersSinceDrop: Promise<string[][]>;
}

function withoutDecoration(name: string): string {
  return name.replace(/^\W+|\W+$/g, "");
}

/** The whole name, ignoring decoration around it such as an icon. */
function exactly(name: string): RegExp {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`^\\W*${escaped}\\W*$`);
}

function locators(collection: string): CollectionLocators {
  const found = COLLECTIONS[collection];
  if (!found) {
    throw new Error(`Unknown collection: ${collection}`);
  }
  return found;
}

export class PlaywrightCardOrderDriver implements CardOrderDriver {
  private ordersSinceDrop: string[][] = [];

  constructor(
    private page: Page,
    private viewport: ViewportDriver
  ) {}

  private items(collection: string): Locator {
    return this.page.locator(locators(collection).itemSelector);
  }

  private card({ collection, name }: CardRef): Locator {
    const hasName = this.page.locator(locators(collection).nameSelector, {
      hasText: exactly(name),
    });
    return this.items(collection).filter({ has: hasName });
  }

  async waitForSection(collection: string): Promise<void> {
    await this.page.getByTestId(locators(collection).sectionTestId).waitFor();
  }

  async dragOnto(source: CardRef, target: CardRef, edge: DropEdge): Promise<void> {
    const sourceCard = this.card(source);
    const targetCard = this.card(target);
    // Full-height viewport: on phones the stacked cards don't all fit on screen.
    await this.viewport.withFullHeight(async () => {
      await sourceCard.dragTo(targetCard, { targetPosition: await dropPoint(targetCard, edge) });
    });
    await expect(sourceCard).not.toHaveAttribute("data-dragging", "true");
    await waitForSaveComplete(this.page);
  }

  async dropOncePreviewed(source: CardRef, target: CardRef, preview: string[]): Promise<void> {
    await this.viewport.withFullHeight(async () => {
      const layout = await this.watchLayout(source.collection);
      await this.card(source).hover();
      const box = await this.card(target).boundingBox();
      if (!box) throw new Error("Could not find the card to hold over");
      await this.page.mouse.down();
      // A held card reports dragovers all the time; Playwright's mouse only when it moves.
      let nudge = 0;
      const keepHolding = async (): Promise<void> => {
        nudge = 1 - nudge;
        await this.page.mouse.move(box.x + box.width / 2 + nudge, box.y + box.height / 2);
      };
      await expect
        .poll(async () => {
          await keepHolding();
          return (await layout.evaluate((cards) => cards.order())).map(withoutDecoration);
        })
        .toEqual(preview);
      // The preview has put another card under the pointer, which has to accept the drop.
      await keepHolding();
      await this.page.mouse.up();
      this.ordersSinceDrop = await layout.evaluate((cards) => cards.ordersSinceDrop);
    });
    await waitForSaveComplete(this.page);
  }

  async dragIntoSectionOf(source: CardRef, collection: string): Promise<void> {
    const sourceCard = this.card(source);
    await sourceCard.dragTo(this.page.getByTestId(locators(collection).sectionTestId), {
      targetPosition: { x: 50, y: 50 },
    });
    await expect(sourceCard).not.toHaveAttribute("data-dragging", "true");
  }

  // mouse.down() does not trigger HTML5 drag events, so they are dispatched from within the page.
  async startDragging(card: CardRef): Promise<void> {
    await this.card(card).evaluate((el) => {
      el.dispatchEvent(
        new DragEvent("dragstart", {
          bubbles: true,
          cancelable: true,
          // eslint-disable-next-line no-undef
          dataTransfer: new DataTransfer(),
        })
      );
    });
  }

  async hoverOver(card: CardRef): Promise<void> {
    await this.card(card).evaluate((el) => {
      el.dispatchEvent(new DragEvent("dragover", { bubbles: true, cancelable: true }));
    });
  }

  async expectDragging(card: CardRef): Promise<void> {
    await expect(this.card(card)).toHaveAttribute("data-dragging", "true");
  }

  async expectOrder(collection: string, names: string[]): Promise<void> {
    const shownNames = this.items(collection).locator(locators(collection).nameSelector);
    await expect(shownNames).toHaveText(names.map(exactly));
  }

  async expectVisualOrder(collection: string, names: string[]): Promise<void> {
    const { nameSelector } = locators(collection);
    const items = this.items(collection);
    await expect(items).toHaveCount(names.length);
    await expect
      .poll(async () => {
        const shown = await items.evaluateAll(
          (els, selector) =>
            els.map((el) => ({
              name: el.querySelector(selector)?.textContent ?? "",
              order:
                (el as HTMLElement).style.order === ""
                  ? 0
                  : Number((el as HTMLElement).style.order),
            })),
          nameSelector
        );
        return shown.sort((a, b) => a.order - b.order).map(({ name }) => withoutDecoration(name));
      })
      .toEqual(names);
  }

  async expectOrderSinceDrop(names: string[]): Promise<void> {
    const shown = new Set(
      this.ordersSinceDrop.map((order) => order.map(withoutDecoration).join(", "))
    );
    expect([...shown]).toEqual([names.join(", ")]);
  }

  private async watchLayout(collection: string): Promise<JSHandle<CardLayout>> {
    const { itemSelector, nameSelector } = locators(collection);
    return this.page.evaluateHandle(
      ({ itemSelector, nameSelector, duration }) => {
        // Offsets, unlike bounding boxes, leave out the cards' hover and drag transforms.
        const order = (): string[] =>
          [...document.querySelectorAll<HTMLElement>(itemSelector)]
            .sort((a, b) => a.offsetTop - b.offsetTop || a.offsetLeft - b.offsetLeft)
            .map((card) => card.querySelector(nameSelector)?.textContent ?? "");
        const ordersSinceDrop = new Promise<string[][]>((resolve) => {
          const watch = (): void => {
            const orders: string[][] = [];
            const end = window.performance.now() + duration;
            const nextFrame = (): void => {
              orders.push(order());
              if (window.performance.now() < end) window.requestAnimationFrame(nextFrame);
              else resolve(orders);
            };
            window.requestAnimationFrame(nextFrame);
          };
          document.addEventListener("drop", watch, { once: true, capture: true });
        });
        return { order, ordersSinceDrop };
      },
      { itemSelector, nameSelector, duration: WATCH_AFTER_DROP_MS }
    );
  }
}

async function dropPoint(card: Locator, edge: DropEdge): Promise<{ x: number; y: number }> {
  if (edge === "before") {
    return { x: NEAR_LEFT_PX, y: NEAR_EDGE_PX };
  }
  const box = await card.boundingBox();
  if (!box) {
    throw new Error("Could not find the card to drop onto");
  }
  return { x: box.width / 2, y: box.height - NEAR_EDGE_PX };
}
