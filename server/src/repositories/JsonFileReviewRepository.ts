import type { ReviewEvent } from "@phrasebook/shared";
import path from "node:path";
import { atomicWriteJson, readJsonFile } from "../utils/atomicJson.js";
import { createMutex } from "../utils/mutex.js";
import type { IReviewRepository } from "./IReviewRepository.js";

const FILE = "reviews.json";

export class JsonFileReviewRepository implements IReviewRepository {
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

  async list(): Promise<ReviewEvent[]> {
    return this.withLock(async () => {
      const data = await readJsonFile<ReviewEvent[] | null>(this.filePath, null);
      if (!data) {
        await atomicWriteJson(this.filePath, []);
        return [];
      }
      return data;
    });
  }

  async append(event: ReviewEvent): Promise<ReviewEvent> {
    return this.withLock(async () => {
      const events = await readJsonFile<ReviewEvent[]>(this.filePath, []);
      const next = [...events, event];
      await atomicWriteJson(this.filePath, next);
      return event;
    });
  }

  async replaceAll(events: ReviewEvent[]): Promise<void> {
    return this.withLock(async () => {
      await atomicWriteJson(this.filePath, events);
    });
  }
}
