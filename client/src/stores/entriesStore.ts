import { defineStore } from "pinia";
import type { Entry, ReviewRating } from "@phrasebook/shared";
import { apiJson } from "../composables/useApi";

export const useEntriesStore = defineStore("entries", {
  state: () => ({
    items: [] as Entry[],
    loading: false,
    error: "" as string,
  }),
  actions: {
    async load() {
      this.loading = true;
      this.error = "";
      try {
        this.items = await apiJson<Entry[]>("/api/entries");
      } catch (e) {
        this.error = "Could not load entries. Is the server running?";
        this.items = [];
      } finally {
        this.loading = false;
      }
    },
    async get(id: string) {
      return apiJson<Entry>(`/api/entries/${encodeURIComponent(id)}`);
    },
    async create(entry: Omit<Entry, "id" | "createdAt" | "updatedAt" | "reviewCount">) {
      const created = await apiJson<Entry>("/api/entries", {
        method: "POST",
        body: JSON.stringify(entry),
      });
      await this.load();
      return created;
    },
    async update(entry: Entry) {
      const saved = await apiJson<Entry>(`/api/entries/${encodeURIComponent(entry.id)}`, {
        method: "PUT",
        body: JSON.stringify(entry),
      });
      await this.load();
      return saved;
    },
    async remove(id: string) {
      await apiJson<unknown>(`/api/entries/${encodeURIComponent(id)}`, { method: "DELETE" });
      await this.load();
    },
    async review(id: string, rating: ReviewRating) {
      await apiJson<unknown>(`/api/entries/${encodeURIComponent(id)}/review`, {
        method: "POST",
        body: JSON.stringify({ rating }),
      });
      await this.load();
    },
  },
});
