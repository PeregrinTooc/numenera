import type { StorageFailureDriver } from "./storageFailureDriver.js";

export class StorageFailureDsl {
  constructor(private storage: StorageFailureDriver) {}

  async storageIsFull(): Promise<void> {
    await this.storage.failWrites("QuotaExceededError");
  }

  async writesFail(): Promise<void> {
    await this.storage.failWrites("UnknownError");
  }

  async startsWithoutReading(): Promise<void> {
    await this.storage.restartWithFailingRead();
  }

  async startsWithoutDatabase(): Promise<void> {
    await this.storage.restartRefusingDatabases();
  }

  async reloadsAsAdvised(): Promise<void> {
    await this.storage.reloadFromMessage();
  }

  async expectToldNotLoaded(): Promise<void> {
    await this.storage.expectNotLoadedMessage();
  }

  async expectNoCharacterShown(): Promise<void> {
    await this.storage.expectNoSheet();
  }

  async storageWorksAgain(): Promise<void> {
    await this.storage.restoreWrites();
  }
}
