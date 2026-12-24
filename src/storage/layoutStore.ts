import type { Layout } from "@/types/layout";
import type { SectionColumns } from "@/types/sectionColumns";

/** Where the open character's arrangement of the sheet is kept. */
export interface LayoutStore {
  /** The stored layout, or the default one if there is none or it is invalid. */
  loadLayout(): Layout;
  saveLayout(layout: Layout): void;
  /** Forget the stored layout and column choices; returns the default layout. */
  resetLayout(): Layout;
  hasCustomLayout(): boolean;
  /** The stored choices this version knows; none means every section at its default. */
  loadSectionColumns(): SectionColumns;
  saveSectionColumns(columns: SectionColumns): void;
}
