import { expect } from "@playwright/test";
import type { StorageFailureDriver } from "./storageFailureDriver.js";

export class StorageFailureDsl {
  constructor(private storage: StorageFailureDriver) {}

  async storageIsFull(): Promise<void> {
    await this.storage.failWrites("QuotaExceededError");
  }

  async writesFail(): Promise<void> {
    await this.storage.failWrites("UnknownError");
  }

  async deletionsFail(): Promise<void> {
    await this.storage.failDeletions();
  }

  async recordingVersionsFails(): Promise<void> {
    await this.storage.failVersions();
  }

  async expectToldNotRestored(): Promise<void> {
    await this.expectTold("The version could not be restored");
  }

  async expectToldNotDeleted(): Promise<void> {
    await this.expectTold("The character was not deleted");
  }

  private async expectTold(message: string): Promise<void> {
    await expect.poll(() => this.storage.alerts()).toEqual([expect.stringContaining(message)]);
  }

  async storageWorksAgain(): Promise<void> {
    await this.storage.restoreWrites();
  }
}
