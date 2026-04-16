import type { Entry } from "@phrasebook/shared";

export interface IEntryRepository {
  list(): Promise<Entry[]>;
  getById(id: string): Promise<Entry | null>;
  create(entry: Entry): Promise<Entry>;
  update(entry: Entry): Promise<Entry>;
  delete(id: string): Promise<boolean>;
  replaceAll(entries: Entry[]): Promise<void>;
}
