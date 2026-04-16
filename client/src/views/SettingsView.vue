<script setup lang="ts">
import { onMounted, ref } from "vue";
import type { ExportBundle, Settings, StudyMode } from "@phrasebook/shared";
import { LANGUAGE_OPTIONS } from "../constants/languages";
import { apiJson } from "../composables/useApi";
import { useSettingsStore } from "../stores/settingsStore";

const settings = useSettingsStore();

const importError = ref("");
const busy = ref(false);

onMounted(() => {
  settings.load().catch(() => undefined);
});

function isStudyMode(v: string): v is StudyMode {
  return v === "source-to-target" || v === "target-to-source" || v === "mixed";
}

async function save(partial: Partial<Settings>) {
  if (!settings.settings) return;
  busy.value = true;
  try {
    await settings.save({ ...settings.settings, ...partial });
  } finally {
    busy.value = false;
  }
}

async function onExport() {
  busy.value = true;
  importError.value = "";
  try {
    const bundle = await apiJson<ExportBundle>("/api/export", { method: "POST" });
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `phrasebook-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  } catch (e) {
    importError.value = "Export failed.";
  } finally {
    busy.value = false;
  }
}

async function onImportFile(ev: Event) {
  const input = ev.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = "";
  if (!file) return;
  busy.value = true;
  importError.value = "";
  try {
    const text = await file.text();
    const parsed = JSON.parse(text) as ExportBundle;
    await apiJson("/api/import", {
      method: "POST",
      body: JSON.stringify({
        entries: parsed.entries,
        settings: parsed.settings,
        reviews: parsed.reviews,
      }),
    });
    await settings.load();
    window.location.reload();
  } catch (e) {
    importError.value = "Import failed. File must match export format.";
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div>
    <h1 class="page-title">Settings</h1>
    <p class="muted">
      Defaults stay on disk with your library. Import replaces all local data. Translation always uses the server and
      local Ollama (see repo-root <code>.env.example</code>).
    </p>

    <div v-if="settings.settings" class="stack">
      <section class="card stack">
        <h2 class="h2">Languages</h2>
        <div class="grid-2">
          <div class="field">
            <label>Default source</label>
            <select
              class="select"
              :value="settings.settings.defaultSourceLanguage"
              @change="save({ defaultSourceLanguage: ($event.target as HTMLSelectElement).value })"
            >
              <option v-for="opt in LANGUAGE_OPTIONS" :key="opt.code" :value="opt.code">{{ opt.label }}</option>
            </select>
          </div>
          <div class="field">
            <label>Default target</label>
            <select
              class="select"
              :value="settings.settings.defaultTargetLanguage"
              @change="save({ defaultTargetLanguage: ($event.target as HTMLSelectElement).value })"
            >
              <option v-for="opt in LANGUAGE_OPTIONS" :key="opt.code" :value="opt.code">{{ opt.label }}</option>
            </select>
          </div>
        </div>
      </section>

      <section class="card stack">
        <h2 class="h2">Study and display</h2>
        <label class="row">
          <input
            type="checkbox"
            :checked="settings.settings.showTransliteration"
            @change="save({ showTransliteration: ($event.target as HTMLInputElement).checked })"
          />
          <span>Show transliteration when available</span>
        </label>

        <div class="field">
          <label>Study mode</label>
          <select
            class="select"
            :value="settings.settings.studyMode"
            @change="
              (ev) => {
                const v = (ev.target as HTMLSelectElement).value;
                if (isStudyMode(v)) save({ studyMode: v });
              }
            "
          >
            <option value="source-to-target">Source to target</option>
            <option value="target-to-source">Target to source</option>
            <option value="mixed">Mixed</option>
          </select>
        </div>
      </section>

      <section class="card stack">
        <h2 class="h2">Backup</h2>
        <button type="button" class="btn btn-primary" :disabled="busy" @click="onExport">Export JSON</button>
        <div class="field">
          <label>Import JSON (replaces all data)</label>
          <input class="input" type="file" accept="application/json" @change="onImportFile" />
        </div>
        <p v-if="importError" class="error">{{ importError }}</p>
      </section>

      <section class="card stack">
        <h2 class="h2">PWA</h2>
        <p class="muted">
          Install from your browser menu on mobile or desktop. Offline mode covers the app shell; the API still needs
          the local server unless you deploy the bundled build.
        </p>
      </section>
    </div>

    <p v-else-if="settings.error" class="error">{{ settings.error }}</p>
    <p v-else class="muted">Loading…</p>
  </div>
</template>

<style scoped>
.stack {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.h2 {
  margin: 0;
  font-size: 1rem;
}

.row {
  display: flex;
  gap: 0.65rem;
  align-items: center;
  min-height: 44px;
}

code {
  color: #cbd5e1;
}
</style>
