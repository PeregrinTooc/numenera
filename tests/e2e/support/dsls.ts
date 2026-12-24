import type { Page } from "@playwright/test";
import type { DeviceProfile } from "./device.js";
import { TestStorageHelper } from "./testStorageHelper.js";
import { SetupDsl } from "./setup.js";
import { CharacterDsl } from "./character.js";
import { StartingCharacterDsl } from "./startingCharacter.js";
import { PlaywrightSheetDriver } from "./sheetDriver.js";
import { CardEditorDsl } from "./cardEditor.js";
import { PlaywrightCardEditorDriver } from "./cardEditorDriver.js";
import { ValueEditorDsl } from "./valueEditor.js";
import { PlaywrightValueEditorDriver } from "./valueEditorDriver.js";
import { AdditionalFieldsDsl } from "./additionalFields.js";
import { PlaywrightInlineFieldsDriver } from "./inlineFieldsDriver.js";
import { LayoutDsl } from "./layout.js";
import { PlaywrightLayoutEditDriver } from "./layoutEditDriver.js";
import { PlaywrightDropPreviewDriver } from "./dropPreviewDriver.js";
import { PlaywrightSectionSlideDriver } from "./sectionSlideDriver.js";
import { SettingsDsl } from "./settings.js";
import { PlaywrightSettingsDriver } from "./settingsDriver.js";
import { MouseInput, TouchInput } from "./sectionInput.js";
import { ScreenDsl } from "./screen.js";
import { PlaywrightViewportDriver } from "./viewportDriver.js";
import { VersionHistoryDsl } from "./versionHistory.js";
import { HistorySeedDsl } from "./historySeed.js";
import { ComparisonDsl } from "./comparison.js";
import { PlaywrightComparisonDriver } from "./comparisonDriver.js";
import { PlaywrightVersionHistoryDriver } from "./versionHistoryDriver.js";
import { PlaywrightVersionSaveDriver } from "./versionSaveDriver.js";
import { FileExportDsl } from "./fileExport.js";
import { PlaywrightFileExportDriver } from "./exportCapture.js";
import { SectionColumnsDsl } from "./sectionColumns.js";
import { PlaywrightSectionColumnsDriver } from "./sectionColumnsDriver.js";
import { GridDsl } from "./grid.js";
import { PlaywrightGridDriver } from "./gridDriver.js";
import { LayoutImportDsl } from "./layoutImport.js";
import { PlaywrightLayoutImportDriver } from "./layoutImportDriver.js";
import { SaveIndicatorDsl } from "./saveIndicator.js";
import { PlaywrightSaveIndicatorDriver } from "./saveIndicatorDriver.js";
import { LanguageDsl } from "./language.js";
import { PlaywrightLanguageDriver } from "./languageDriver.js";
import { HealthDsl } from "./health.js";
import { PlaywrightHealthDriver } from "./healthDriver.js";
import { CharacterImportDsl } from "./characterImport.js";
import { PlaywrightCharacterImportDriver } from "./characterImportDriver.js";
import { CardOrderDsl } from "./cardOrder.js";
import { PlaywrightCardOrderDriver } from "./cardOrderDriver.js";
import { StorageFailureDsl } from "./storageFailure.js";
import { PlaywrightStorageFailureDriver } from "./storageFailureDriver.js";
import { UnreadableCharacterDsl } from "./unreadableCharacter.js";
import { PlaywrightUnreadableCharacterDriver } from "./unreadableCharacterDriver.js";
import { SheetToolbarDsl } from "./sheetToolbar.js";
import { PlaywrightSheetToolbarDriver } from "./sheetToolbarDriver.js";
import { RequestsDsl } from "./requests.js";
import { PlaywrightRequestsDriver } from "./requestsDriver.js";
import { PwaDsl } from "./pwa.js";
import { PlaywrightPwaDriver } from "./pwaDriver.js";
import { PortraitDsl } from "./portrait.js";
import { PlaywrightPortraitDriver } from "./portraitDriver.js";
import { TabConflictDsl } from "./tabConflict.js";
import { PlaywrightTabConflictDriver } from "./tabConflictDriver.js";
import { ContinuingNoticeDsl } from "./continuingNotice.js";
import { PlaywrightContinuingNoticeDriver } from "./continuingNoticeDriver.js";
import { CharacterSeedDsl } from "./characterSeed.js";
import { PlaywrightStoredCharactersDriver } from "./storedCharactersDriver.js";
import { CharactersDsl } from "./characters.js";
import { PlaywrightCharacterListDriver } from "./characterListDriver.js";
import { CharacterFilesDsl } from "./characterFiles.js";
import { PlaywrightCharacterFilesDriver } from "./characterFilesDriver.js";
import { PlaywrightDiskFilesDriver } from "./diskFilesDriver.js";
import { PlaywrightClockDriver, type ClockDriver } from "./clockDriver.js";

export interface Dsls {
  storageHelper: TestStorageHelper;
  clock: ClockDriver;
  setup: SetupDsl;
  character: CharacterDsl;
  startingCharacter: StartingCharacterDsl;
  valueEditor: ValueEditorDsl;
  additionalFields: AdditionalFieldsDsl;
  cardEditor: CardEditorDsl;
  screen: ScreenDsl;
  layout: LayoutDsl;
  settings: SettingsDsl;
  historySeed: HistorySeedDsl;
  history: VersionHistoryDsl;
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
}

/** The single place where the DSLs and their drivers are wired for one scenario's page. */
export function createDsls(page: Page, device: DeviceProfile): Dsls {
  const storageHelper = new TestStorageHelper(page);
  const clock = new PlaywrightClockDriver(page);
  const setup = new SetupDsl(page, storageHelper);
  const viewport = new PlaywrightViewportDriver(page);
  const valueEditorDriver = new PlaywrightValueEditorDriver(page);
  const characterList = new PlaywrightCharacterListDriver(page);
  const historyDriver = new PlaywrightVersionHistoryDriver(page, storageHelper, characterList);

  const inlineFieldsDriver = new PlaywrightInlineFieldsDriver(page);

  const character = new CharacterDsl(
    new PlaywrightSheetDriver(page, characterList),
    valueEditorDriver,
    inlineFieldsDriver
  );
  const additionalFields = new AdditionalFieldsDsl(inlineFieldsDriver);
  const historySeed = new HistorySeedDsl(historyDriver, setup);
  const history = new VersionHistoryDsl(
    historyDriver,
    new PlaywrightVersionSaveDriver(page, clock),
    historySeed,
    character
  );

  const layout = new LayoutDsl(
    device.sectionInput === "touch"
      ? new TouchInput(page, viewport, clock)
      : new MouseInput(page, viewport),
    new PlaywrightLayoutEditDriver(page),
    setup,
    new PlaywrightDropPreviewDriver(page, viewport, clock),
    new PlaywrightSectionSlideDriver(page)
  );

  const storedCharacters = new PlaywrightStoredCharactersDriver(page);
  const fileExport = new FileExportDsl(
    new PlaywrightFileExportDriver(page),
    new PlaywrightDiskFilesDriver(page)
  );

  const language = new LanguageDsl(new PlaywrightLanguageDriver(page, characterList));

  return {
    storageHelper,
    clock,
    setup,
    character,
    startingCharacter: new StartingCharacterDsl(setup),
    valueEditor: new ValueEditorDsl(valueEditorDriver),
    additionalFields,
    cardEditor: new CardEditorDsl(new PlaywrightCardEditorDriver(page)),
    screen: new ScreenDsl(viewport),
    layout,
    settings: new SettingsDsl(new PlaywrightSettingsDriver(page), language),
    historySeed,
    history,
    comparison: new ComparisonDsl(
      new PlaywrightComparisonDriver(page, storageHelper),
      history,
      historySeed
    ),
    fileExport,
    sectionColumns: new SectionColumnsDsl(new PlaywrightSectionColumnsDriver(page), setup),
    grid: new GridDsl(new PlaywrightGridDriver(page), setup, layout),
    layoutImport: new LayoutImportDsl(new PlaywrightLayoutImportDriver(page, clock)),
    saveIndicator: new SaveIndicatorDsl(new PlaywrightSaveIndicatorDriver(page), character, clock),
    language,
    health: new HealthDsl(new PlaywrightHealthDriver(page)),
    characterImport: new CharacterImportDsl(
      new PlaywrightCharacterImportDriver(page, clock),
      character
    ),
    cardOrder: new CardOrderDsl(new PlaywrightCardOrderDriver(page, viewport), setup),
    storageFailure: new StorageFailureDsl(new PlaywrightStorageFailureDriver(page)),
    unreadableCharacter: new UnreadableCharacterDsl(
      new PlaywrightUnreadableCharacterDriver(page, storageHelper, storedCharacters)
    ),
    toolbar: new SheetToolbarDsl(new PlaywrightSheetToolbarDriver(page)),
    requests: new RequestsDsl(new PlaywrightRequestsDriver(page)),
    pwa: new PwaDsl(new PlaywrightPwaDriver(page), character),
    portrait: new PortraitDsl(new PlaywrightPortraitDriver(page)),
    continuingNotice: new ContinuingNoticeDsl(new PlaywrightContinuingNoticeDriver(page)),
    tabConflict: new TabConflictDsl(new PlaywrightTabConflictDriver(page), (otherPage) =>
      createDsls(otherPage, device)
    ),
    characterSeed: new CharacterSeedDsl(storedCharacters),
    characters: new CharactersDsl(characterList, character, fileExport),
    characterFiles: new CharacterFilesDsl(
      new PlaywrightCharacterFilesDriver(page, device),
      characterList,
      character,
      fileExport,
      (otherPage) => createDsls(otherPage, device)
    ),
  };
}
