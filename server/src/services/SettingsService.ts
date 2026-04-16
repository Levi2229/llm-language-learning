import type { Settings } from "@phrasebook/shared";
import type { ISettingsRepository } from "../repositories/ISettingsRepository.js";

export class SettingsService {
  constructor(private readonly settings: ISettingsRepository) {}

  get(): Promise<Settings> {
    return this.settings.get();
  }

  save(next: Settings): Promise<Settings> {
    return this.settings.save(next);
  }
}
