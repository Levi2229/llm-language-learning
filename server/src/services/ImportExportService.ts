import type { Entry, ExportBundle, ReviewEvent, Settings } from "@phrasebook/shared";
import { EXPORT_BUNDLE_VERSION } from "@phrasebook/shared";
import type { IEntryRepository } from "../repositories/IEntryRepository.js";
import type { IReviewRepository } from "../repositories/IReviewRepository.js";
import type { ISettingsRepository } from "../repositories/ISettingsRepository.js";
import { coerceSettings, defaultSettings } from "../repositories/seed.js";

export class ImportExportService {
  constructor(
    private readonly entries: IEntryRepository,
    private readonly settings: ISettingsRepository,
    private readonly reviews: IReviewRepository,
  ) {}

  async exportAll(): Promise<ExportBundle> {
    const [entries, settings, reviews] = await Promise.all([
      this.entries.list(),
      this.settings.get(),
      this.reviews.list(),
    ]);
    return {
      version: EXPORT_BUNDLE_VERSION,
      exportedAt: new Date().toISOString(),
      entries,
      settings,
      reviews,
    };
  }

  async importReplace(bundle: {
    entries?: Entry[];
    settings?: Settings;
    reviews?: ReviewEvent[];
  }): Promise<void> {
    const entries = bundle.entries ?? [];
    const settings: Settings = bundle.settings
      ? coerceSettings({ ...defaultSettings(), ...bundle.settings })
      : await this.settings.get();
    const reviews = bundle.reviews ?? [];
    await Promise.all([
      this.entries.replaceAll(entries),
      this.settings.save(settings),
      this.reviews.replaceAll(reviews),
    ]);
  }
}
