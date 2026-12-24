import { html, nothing, render, TemplateResult } from "lit-html";
import { Character, EditCharacter } from "@/types/character";
import { Header } from "./Header.js";
import { SheetSections } from "@/components/helpers/SheetSections";
import { changeLanguage } from "@/i18n/index";
import { Layout, LayoutItem, SectionId } from "@/types/layout";
import type { LayoutStore } from "@/storage/layoutStore";
import {
  CardSectionId,
  SectionColumns,
  columnsFor,
  isCardSection,
  withColumnChoices,
  withColumns,
} from "@/types/sectionColumns";
import type { Clock } from "@/services/clock";
import { SectionDragController } from "@/components/helpers/SectionDragController";
import { renderEditLayoutButton } from "@/components/helpers/layoutEditButton";
import { renderSectionColumnsButton } from "@/components/helpers/sectionColumnsButton";
import {
  cancelSectionSlides,
  keepSectionStill,
  measureSections,
  slideSections,
} from "@/components/helpers/sectionSlide";

export class CharacterSheet {
  private header: Header;
  private sections: SheetSections;
  private layout: Layout;
  private sectionColumns: SectionColumns;
  private isLayoutEditMode: boolean = false;
  private container: HTMLElement | null = null;

  private readonly drag: SectionDragController;

  constructor(
    private character: Character,
    clock: Clock,
    private layoutStore: LayoutStore,
    private onLoad: () => void,
    private onNew: () => void,
    private onImport: () => void,
    private onExport: () => void,
    private edit: EditCharacter,
    private onQuickExport?: () => void,
    private onSaveAs?: () => void
  ) {
    this.drag = new SectionDragController(
      {
        isEditMode: () => this.isLayoutEditMode,
        requestRender: () => this.rerender(),
        renderWithSlide: (keepStill) => this.rerenderWithSlide(keepStill),
        getLayout: () => this.layout,
        commitLayout: (layout) => this.applyLayout(layout),
      },
      clock
    );
    // Create stateful components once to preserve their state across re-renders
    this.header = new Header(
      this.onLoad,
      this.onNew,
      this.onImport,
      this.onExport,
      this.onQuickExport,
      this.onSaveAs,
      (lang: string) => changeLanguage(lang),
      () => this.resetLayoutToDefault(),
      () => this.rerender()
    );
    this.sections = new SheetSections(this.character, this.edit);

    this.layout = layoutStore.loadLayout();
    this.sectionColumns = layoutStore.loadSectionColumns();
  }

  private renderLayoutItem(item: LayoutItem, rowIndex: number): TemplateResult {
    if (item.type === "single") {
      return this.renderDraggableSection(item.id, rowIndex);
    }

    const wrapperClass = this.isLayoutEditMode ? "layout-grid" : "";
    const preview = this.drag.rowPreview(rowIndex);

    return html`
      <div
        class="grid grid-cols-1 lg:grid-cols-2 gap-6 ${wrapperClass} ${preview.classes}"
        data-drop-bump-label=${preview.bumpLabel}
        data-testid="layout-grid-${item.items[0]}-${item.items[1]}"
      >
        ${this.renderDraggableSection(item.items[0])} ${this.renderDraggableSection(item.items[1])}
      </div>
    `;
  }

  private renderDraggableSection(sectionId: SectionId, rowIndex?: number): TemplateResult {
    return this.drag.renderSection(sectionId, this.renderSectionContent(sectionId), rowIndex);
  }

  /**
   * A section's template; a card section's sits in a column container whose
   * own width decides whether its cards may use two columns.
   */
  private renderSectionContent(sectionId: SectionId): TemplateResult {
    const template = this.sections.getSectionTemplate(sectionId);
    if (!isCardSection(sectionId)) return template;

    const columns = columnsFor(this.sectionColumns, sectionId);
    return html`
      <div
        class="section-columns ${columns === 2 ? "section-columns-2" : ""}"
        data-columns=${columns}
        data-testid="section-columns-${sectionId}"
      >
        ${
          this.isLayoutEditMode
            ? renderSectionColumnsButton(columns, () => this.toggleSectionColumns(sectionId))
            : nothing
        }
        ${template}
      </div>
    `;
  }

  private toggleSectionColumns(sectionId: CardSectionId): void {
    const next = columnsFor(this.sectionColumns, sectionId) === 2 ? 1 : 2;
    this.sectionColumns = withColumns(this.sectionColumns, sectionId, next);
    this.layoutStore.saveSectionColumns(this.sectionColumns);
    this.rerender();
  }

  /**
   * Adopt, persist and render the result of a layout operation (null: no-op)
   */
  private applyLayout(newLayout: Layout | null): void {
    if (!newLayout) return;
    this.layout = newLayout;
    this.layoutStore.saveLayout(this.layout);
    this.rerender();
  }

  toggleLayoutEditMode(): void {
    this.drag.cancelDrag();
    this.isLayoutEditMode = !this.isLayoutEditMode;
    if (this.isLayoutEditMode) {
      // Re-sync with storage on entry so a long-lived instance (or one whose
      // layout changed elsewhere, e.g. import or another tab) starts the
      // session from the real persisted state rather than a stale snapshot.
      this.layout = this.layoutStore.loadLayout();
    }
    // Leaving saves nothing: drops already persist as they mutate this.layout,
    // and a save here would overwrite storage with a possibly stale copy.
    this.rerender();
    // The sheet snaps to its layout: no section may go on sliding to a place
    // from the live preview
    cancelSectionSlides(this.mountedContainer());
  }

  resetLayoutToDefault(): void {
    this.layout = this.layoutStore.resetLayout();
    this.sectionColumns = {};
    this.rerender();
  }

  /**
   * Use an imported file's arrangement and column choices, each where the
   * file has one: a file without column choices keeps the current ones.
   */
  useLayout(layout: Layout | undefined, columns: SectionColumns | undefined): void {
    if (layout) {
      this.layout = layout;
      this.layoutStore.saveLayout(this.layout);
    }
    if (columns) {
      this.sectionColumns = withColumnChoices(this.sectionColumns, columns);
      this.layoutStore.saveSectionColumns(this.sectionColumns);
    }
    this.rerender();
  }

  getLayout(): Layout {
    return this.layout;
  }

  /** Arrange the sheet as `layoutStore` has it now, from the next render on. */
  useLayoutStore(layoutStore: LayoutStore): void {
    this.layoutStore = layoutStore;
    this.layout = layoutStore.loadLayout();
    this.sectionColumns = layoutStore.loadSectionColumns();
  }

  /** Show `character` from the next render on; layout and edit mode stay as they are. */
  showCharacter(character: Character): void {
    if (character === this.character) return;
    this.character = character;
    this.sections = new SheetSections(character, this.edit);
  }

  /**
   * Forward the export handle state to the Header, without exposing it directly.
   */
  setHeaderHasRememberedLocation(hasLocation: boolean): void {
    this.header.setHasRememberedLocation(hasLocation);
  }

  /**
   * Render the sheet into `container`. The container is remembered so later
   * re-renders target the same element.
   */
  mount(container: HTMLElement): void {
    this.container = container;
    render(this.render(), container);
  }

  rerender(): void {
    this.mount(this.mountedContainer());
  }

  private mountedContainer(): HTMLElement {
    if (!this.container) {
      throw new Error("CharacterSheet is not mounted");
    }
    return this.container;
  }

  /**
   * Re-render the whole sheet in place; sections that moved slide from their
   * old places, except `keepStill` (see `keepSectionStill`). Resolves when the
   * slide has finished; null when nothing slides.
   */
  private rerenderWithSlide(keepStill?: SectionId): Promise<void> | null {
    const container = this.mountedContainer();
    const first = measureSections(container);
    this.mount(container);
    if (keepStill) keepSectionStill(container, first, keepStill);
    return slideSections(container, first);
  }

  /**
   * Set whether the user is viewing an old version
   * Triggers a re-render to update the header buttons
   */
  setIsViewingOldVersion(isViewing: boolean): void {
    this.header.setIsViewingOldVersion(isViewing);
    this.rerender();
  }

  render(): TemplateResult {
    // While a dragged section is held still, show the layout its drop produces
    const shownLayout = this.drag.liveLayout() ?? this.layout;
    const layoutSections = shownLayout.map((item, rowIndex) =>
      this.renderLayoutItem(item, rowIndex)
    );

    return html`
      <div class="min-h-screen p-4">
        <div class="sheet-toolbar" data-testid="sheet-toolbar">
          <div id="version-navigator-container"></div>
          ${renderEditLayoutButton(this.isLayoutEditMode, () => this.toggleLayoutEditMode())}
        </div>
        <div
          class="max-w-6xl mx-auto shadow rounded-lg p-6 parchment-container ${
            this.isLayoutEditMode ? "layout-edit-mode" : ""
          }"
          @dragover=${(e: DragEvent) => this.drag.handleDragOver(e)}
          @drop=${(e: DragEvent) => this.drag.handleDrop(e)}
        >
          ${this.header.render(this.layoutStore)} ${layoutSections}
        </div>
      </div>
    `;
  }
}
