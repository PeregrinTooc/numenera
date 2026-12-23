import type { TemplateResult } from "lit-html";
import type { Character, EditCharacter } from "@/types/character";
import { readCollection, withCollection } from "./characterCollections";
import { reorderArray } from "./DragDropBehavior.js";

export type CharacterCollectionKey =
  "cyphers" | "artifacts" | "oddities" | "equipment" | "abilities" | "attacks" | "specialAbilities";

type ItemComponentConstructor<T, ItemComponent> = new (
  item: T,
  index: number,
  onUpdate?: (updated: T) => void,
  onDelete?: () => void
) => ItemComponent;

/**
 * Configuration naming a collection once: its key, item component and the empty item
 * a new card starts from.
 */
export interface CollectionSectionConfig<T, ItemComponent> {
  collectionKey: CharacterCollectionKey;
  ItemComponentClass: ItemComponentConstructor<T, ItemComponent>;
  emptyItem: T;
}

/** One collection of a container component: its cards and every change the user can make to them. */
export class CollectionSection<
  T,
  ItemComponent extends { handleEdit: () => void; render: () => TemplateResult },
> {
  constructor(
    private character: Character,
    private edit: EditCharacter,
    private config: CollectionSectionConfig<T, ItemComponent>
  ) {}

  readonly handleAdd = (): void => {
    const { ItemComponentClass, emptyItem } = this.config;
    new ItemComponentClass(emptyItem, -1, (added) =>
      this.change((items) => [...items, added])
    ).handleEdit();
  };

  readonly reorder = (from: number, to: number): void => {
    this.change((items) => reorderArray(items, from, to));
  };

  items(): ItemComponent[] {
    const { collectionKey, ItemComponentClass } = this.config;
    return readCollection<T>(this.character, collectionKey).map(
      (item, index) =>
        new ItemComponentClass(
          item,
          index,
          (updated) => this.change((items) => items.map((it, i) => (i === index ? updated : it))),
          () => this.change((items) => items.filter((_, i) => i !== index))
        )
    );
  }

  private change(changeItems: (items: T[]) => T[]): void {
    const { collectionKey } = this.config;
    this.edit((character) =>
      withCollection(
        character,
        collectionKey,
        changeItems(readCollection(character, collectionKey))
      )
    );
  }
}
