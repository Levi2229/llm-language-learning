import type { Entry } from "@phrasebook/shared";
import type { IEntryRepository } from "../repositories/IEntryRepository.js";
import { newId } from "../utils/ids.js";

export type NewEntryInput = Omit<Entry, "id" | "createdAt" | "updatedAt" | "reviewCount"> & {
  id?: string;
};

export class EntryService {
  constructor(private readonly entries: IEntryRepository) {}

  list(): Promise<Entry[]> {
    return this.entries.list();
  }

  getById(id: string): Promise<Entry | null> {
    return this.entries.getById(id);
  }

  async create(partial: NewEntryInput): Promise<Entry> {
    const now = new Date().toISOString();
    const entry: Entry = {
      ...partial,
      id: partial.id ?? newId(),
      createdAt: now,
      updatedAt: now,
      reviewCount: 0,
      tokens: partial.tokens.map((t) => ({
        ...t,
        id: t.id || newId(),
        transliteration: t.transliteration ?? null,
        partOfSpeech: t.partOfSpeech ?? null,
        notes: t.notes ?? "",
      })),
    };
    return this.entries.create(entry);
  }

  async update(entry: Entry): Promise<Entry> {
    const now = new Date().toISOString();
    const next: Entry = {
      ...entry,
      updatedAt: now,
      tokens: entry.tokens.map((t) => ({
        ...t,
        id: t.id || newId(),
      })),
    };
    return this.entries.update(next);
  }

  delete(id: string): Promise<boolean> {
    return this.entries.delete(id);
  }

  replaceAll(entries: Entry[]): Promise<void> {
    return this.entries.replaceAll(entries);
  }
}
