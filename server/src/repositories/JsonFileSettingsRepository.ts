import type { Settings } from "@phrasebook/shared";
import path from "node:path";
import { atomicWriteJson, readJsonFile } from "../utils/atomicJson.js";
import { createMutex } from "../utils/mutex.js";
import type { ISettingsRepository } from "./ISettingsRepository.js";
import { coerceSettings, defaultSettings } from "./seed.js";

const FILE = "settings.json";

export class JsonFileSettingsRepository implements ISettingsRepository {
  private readonly filePath: string;
  private readonly acquire = createMutex();

  constructor(dataDir: string) {
    this.filePath = path.join(dataDir, FILE);
  }

  private async withLock<T>(fn: () => Promise<T>): Promise<T> {
    const release = await this.acquire();
    try {
      return await fn();
    } finally {
      release();
    }
  }

  async get(): Promise<Settings> {
    return this.withLock(async () => {
      const data = await readJsonFile<Partial<Settings> | null>(this.filePath, null);
      if (!data) {
        const initial = defaultSettings();
        await atomicWriteJson(this.filePath, initial);
        return initial;
      }
      return coerceSettings({ ...defaultSettings(), ...data });
    });
  }

  async save(settings: Settings): Promise<Settings> {
    return this.withLock(async () => {
      await atomicWriteJson(this.filePath, settings);
      return settings;
    });
  }
}
