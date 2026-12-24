import { setWorldConstructor, World, IWorldOptions, setDefaultTimeout } from "@cucumber/cucumber";
import { BrowserContext, Page } from "@playwright/test";
import { resolveDevice } from "./device.js";
import { createDsls } from "./dsls.js";
import { TestStorageHelper } from "./testStorageHelper.js";
import { SetupDsl } from "./setup.js";
import type { ClockDriver } from "./clockDriver.js";
import type { CharacterDsl } from "./character.js";
import type { StartingCharacterDsl } from "./startingCharacter.js";
import type { CardEditorDsl } from "./cardEditor.js";
import type { ValueEditorDsl } from "./valueEditor.js";
import type { AdditionalFieldsDsl } from "./additionalFields.js";
import type { LayoutDsl } from "./layout.js";
import type { SettingsDsl } from "./settings.js";
import type { ScreenDsl } from "./screen.js";
import type { VersionHistoryDsl } from "./versionHistory.js";
import type { HistorySeedDsl } from "./historySeed.js";
import type { ComparisonDsl } from "./comparison.js";
import type { FileExportDsl } from "./fileExport.js";
import type { SectionColumnsDsl } from "./sectionColumns.js";
import type { GridDsl } from "./grid.js";
import type { LayoutImportDsl } from "./layoutImport.js";
import type { SaveIndicatorDsl } from "./saveIndicator.js";
import type { LanguageDsl } from "./language.js";
import type { HealthDsl } from "./health.js";
import type { CharacterImportDsl } from "./characterImport.js";
import type { CardOrderDsl } from "./cardOrder.js";
import type { StorageFailureDsl } from "./storageFailure.js";
import type { UnreadableCharacterDsl } from "./unreadableCharacter.js";
import type { SheetToolbarDsl } from "./sheetToolbar.js";
import type { RequestsDsl } from "./requests.js";
import type { PwaDsl } from "./pwa.js";
import type { PortraitDsl } from "./portrait.js";
import type { TabConflictDsl } from "./tabConflict.js";
import type { ContinuingNoticeDsl } from "./continuingNotice.js";
import type { CharacterSeedDsl } from "./characterSeed.js";
import type { CharactersDsl } from "./characters.js";
import type { CharacterFilesDsl } from "./characterFiles.js";

setDefaultTimeout(30000);

/** The device profile this run emulates. */
export const DEVICE = resolveDevice(process.env.DEVICE);

export interface CustomWorld extends World {
  context?: BrowserContext;
  page: Page;
  storageHelper: TestStorageHelper;
  clock: ClockDriver;
  setup: SetupDsl;
  character: CharacterDsl;
  startingCharacter: StartingCharacterDsl;
  cardEditor: CardEditorDsl;
  layout: LayoutDsl;
  settings: SettingsDsl;
  screen: ScreenDsl;
  valueEditor: ValueEditorDsl;
  additionalFields: AdditionalFieldsDsl;
  history: VersionHistoryDsl;
  historySeed: HistorySeedDsl;
  comparison: ComparisonDsl;
  fileExport: FileExportDsl;
  sectionColumns: SectionColumnsDsl;
  grid: GridDsl;
  layoutImport: LayoutImportDsl;
  saveIndicator: SaveIndicatorDsl;
  language: LanguageDsl;
  health: HealthDsl;
  characterImport: CharacterImportDsl;
  cardOrder: CardOrderDsl;
  storageFailure: StorageFailureDsl;
  unreadableCharacter: UnreadableCharacterDsl;
  toolbar: SheetToolbarDsl;
  requests: RequestsDsl;
  pwa: PwaDsl;
  portrait: PortraitDsl;
  tabConflict: TabConflictDsl;
  continuingNotice: ContinuingNoticeDsl;
  characterSeed: CharacterSeedDsl;
  characters: CharactersDsl;
  characterFiles: CharacterFilesDsl;
  /** Points the scenario at `page`: every DSL starts afresh on it. */
  useTab(page: Page): void;
}

export class CustomWorldConstructor extends World implements CustomWorld {
  context?: BrowserContext;
  page!: Page;
  storageHelper!: TestStorageHelper;
  clock!: ClockDriver;
  setup!: SetupDsl;
  character!: CharacterDsl;
  startingCharacter!: StartingCharacterDsl;
  cardEditor!: CardEditorDsl;
  layout!: LayoutDsl;
  settings!: SettingsDsl;
  screen!: ScreenDsl;
  valueEditor!: ValueEditorDsl;
  additionalFields!: AdditionalFieldsDsl;
  history!: VersionHistoryDsl;
  historySeed!: HistorySeedDsl;
  comparison!: ComparisonDsl;
  fileExport!: FileExportDsl;
  sectionColumns!: SectionColumnsDsl;
  grid!: GridDsl;
  layoutImport!: LayoutImportDsl;
  saveIndicator!: SaveIndicatorDsl;
  language!: LanguageDsl;
  health!: HealthDsl;
  characterImport!: CharacterImportDsl;
  cardOrder!: CardOrderDsl;
  storageFailure!: StorageFailureDsl;
  unreadableCharacter!: UnreadableCharacterDsl;
  toolbar!: SheetToolbarDsl;
  requests!: RequestsDsl;
  pwa!: PwaDsl;
  portrait!: PortraitDsl;
  tabConflict!: TabConflictDsl;
  continuingNotice!: ContinuingNoticeDsl;
  characterSeed!: CharacterSeedDsl;
  characters!: CharactersDsl;
  characterFiles!: CharacterFilesDsl;

  constructor(options: IWorldOptions) {
    super(options);
  }

  useTab(page: Page): void {
    this.page = page;
    Object.assign(this, createDsls(page, DEVICE));
  }
}

setWorldConstructor(CustomWorldConstructor);
