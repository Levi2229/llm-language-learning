import { defineStore } from "pinia";
import type { Settings } from "@phrasebook/shared";
import { apiJson } from "../composables/useApi";

export const useSettingsStore = defineStore("settings", {
  state: () => ({
    settings: null as Settings | null,
    loading: false,
    error: "" as string,
  }),
  actions: {
    async load() {
      this.loading = true;
      this.error = "";
      try {
        this.settings = await apiJson<Settings>("/api/settings");
      } catch (e) {
        this.error = "Could not load settings.";
        this.settings = null;
      } finally {
        this.loading = false;
      }
    },
    async save(next: Settings) {
      const saved = await apiJson<Settings>("/api/settings", {
        method: "PUT",
        body: JSON.stringify(next),
      });
      this.settings = saved;
      return saved;
    },
  },
});
