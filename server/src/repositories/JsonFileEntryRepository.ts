import type { Entry } from "@phrasebook/shared";
import path from "node:path";
import { atomicWriteJson, readJsonFile } from "../utils/atomicJson.js";
import { createMutex } from "../utils/mutex.js";
import type { IEntryRepository } from "./IEntryRepository.js";
import { seedEntries } from "./seed.js";

const FILE = "entries.json";

export class JsonFileEntryRepository implements IEntryRepository {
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

  async list(): Promise<Entry[]> {
    return this.withLock(async () => {
      const data = await readJsonFile<Entry[] | null>(this.filePath, null);
      if (!data || data.length === 0) {
        const now = new Date().toISOString();
        const seeded = seedEntries(now);
        await atomicWriteJson(this.filePath, seeded);
        return seeded;
      }
      return data;
    });
  }

  async getById(id: string): Promise<Entry | null> {
    const entries = await this.list();
    return entries.find((e) => e.id === id) ?? null;
  }

  async create(entry: Entry): Promise<Entry> {
    return this.withLock(async () => {
      const entries = await readJsonFile<Entry[]>(this.filePath, []);
      const next = [...entries, entry];
      await atomicWriteJson(this.filePath, next);
      return entry;
    });
  }

  async update(entry: Entry): Promise<Entry> {
    return this.withLock(async () => {
      const entries = await readJsonFile<Entry[]>(this.filePath, []);
      const idx = entries.findIndex((e) => e.id === entry.id);
      if (idx === -1) {
        throw new Error("ENTRY_NOT_FOUND");
      }
      const next = [...entries];
      next[idx] = entry;
      await atomicWriteJson(this.filePath, next);
      return entry;
    });
  }

  async delete(id: string): Promise<boolean> {
    return this.withLock(async () => {
      const entries = await readJsonFile<Entry[]>(this.filePath, []);
      const next = entries.filter((e) => e.id !== id);
      if (next.length === entries.length) {
        return false;
      }
      await atomicWriteJson(this.filePath, next);
      return true;
    });
  }

  async replaceAll(entries: Entry[]): Promise<void> {
    return this.withLock(async () => {
      await atomicWriteJson(this.filePath, entries);
    });
  }
}
