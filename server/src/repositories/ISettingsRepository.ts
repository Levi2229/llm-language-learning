import type { Settings } from "@phrasebook/shared";

export interface ISettingsRepository {
  get(): Promise<Settings>;
  save(settings: Settings): Promise<Settings>;
}
