<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { RouterLink } from "vue-router";
import type { Entry, EntryStatus } from "@phrasebook/shared";
import { LANGUAGE_OPTIONS } from "../constants/languages";
import QwenTtsButton from "../components/QwenTtsButton.vue";
import { containsHanScript, isMandarinTargetLanguage, mandarinDisplayLine, mandarinSpeechLine } from "../utils/mandarin";
import { audioBlobToBase64Parts } from "../utils/ttsAudio";
import { useEntriesStore } from "../stores/entriesStore";

const entries = useEntriesStore();

const query = ref("");
const filterLang = ref<string>("all");
const filterStatus = ref<EntryStatus | "all">("all");
const filterTag = ref("");

onMounted(() => {
  entries.load().catch(() => undefined);
});

const filtered = computed(() => {
  const q = query.value.trim().toLowerCase();
  return entries.items.filter((e) => {
    if (filterLang.value !== "all") {
      if (e.sourceLanguage !== filterLang.value && e.targetLanguage !== filterLang.value) {
        return false;
      }
    }
    if (filterStatus.value !== "all" && e.status !== filterStatus.value) {
      return false;
    }
    const tagNeedle = filterTag.value.trim().toLowerCase();
    if (tagNeedle) {
      const hit = e.tags.some((t) => t.toLowerCase().includes(tagNeedle));
      if (!hit) return false;
    }
    if (!q) return true;
    const hay = `${e.sourceText} ${e.translatedText} ${e.transliteration ?? ""}`.toLowerCase();
    return hay.includes(q);
  });
});

function fmtDate(iso: string) {
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

async function persistEntryPhraseTts(entryId: string, blob: Blob) {
  const e = entries.items.find((x) => x.id === entryId);
  if (!e || (e.phraseTtsAudioBase64?.trim())) return;
  try {
    const parts = await audioBlobToBase64Parts(blob);
    await entries.update({
      ...e,
      phraseTtsAudioBase64: parts.base64,
      phraseTtsAudioMimeType: parts.mimeType,
    });
  } catch {
    /* ignore */
  }
}

function entryPhraseSpeech(e: Entry): string {
  return mandarinSpeechLine(e.translatedText, e.transliteration, e.targetLanguage);
}
</script>

<template>
  <div>
    <h1 class="page-title">Library</h1>
    <p class="muted">Search and filter the phrases you saved.</p>

    <div class="stack">
      <input v-model="query" class="input" placeholder="Search text" />

      <div class="grid-2">
        <div class="field">
          <label>Language</label>
          <select v-model="filterLang" class="select">
            <option value="all">All</option>
            <option v-for="opt in LANGUAGE_OPTIONS" :key="opt.code" :value="opt.code">{{ opt.label }}</option>
          </select>
        </div>
        <div class="field">
          <label>Status</label>
          <select v-model="filterStatus" class="select">
            <option value="all">All</option>
            <option value="new">new</option>
            <option value="learning">learning</option>
            <option value="learned">learned</option>
          </select>
        </div>
      </div>

      <div class="field">
        <label>Tag contains</label>
        <input v-model="filterTag" class="input" placeholder="sample" />
      </div>

      <p v-if="entries.error" class="error">{{ entries.error }}</p>
      <p v-if="entries.loading" class="muted">Loading…</p>

      <ul class="list">
        <li v-for="e in filtered" :key="e.id" class="card item">
          <div class="item-row">
            <RouterLink class="item-link grow" :to="`/entry/${e.id}`">
              <div class="row">
                <div class="status">{{ e.status }}</div>
                <div class="muted small">{{ fmtDate(e.createdAt) }}</div>
              </div>
              <div class="src">{{ e.sourceText }}</div>
              <div class="dst">{{ mandarinDisplayLine(e.translatedText, e.transliteration) }}</div>
              <div
                v-if="isMandarinTargetLanguage(e.targetLanguage) && e.transliteration && containsHanScript(e.translatedText)"
                class="muted pin"
              >
                {{ e.translatedText }}
              </div>
            </RouterLink>
            <div
              v-if="isMandarinTargetLanguage(e.targetLanguage) && containsHanScript(entryPhraseSpeech(e).trim())"
              class="item-play"
              @click.stop
            >
              <QwenTtsButton
                compact
                :hanzi-text="entryPhraseSpeech(e)"
                :target-language="e.targetLanguage"
                :stored-audio-base64="e.phraseTtsAudioBase64 ?? null"
                :stored-audio-mime-type="e.phraseTtsAudioMimeType ?? null"
                @fetched-tts="(b) => persistEntryPhraseTts(e.id, b)"
              />
            </div>
          </div>
        </li>
      </ul>

      <p v-if="!entries.loading && filtered.length === 0" class="muted">No entries match.</p>
    </div>
  </div>
</template>

<style scoped>
.stack {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.item {
  padding: 0;
  overflow: hidden;
}

.item-row {
  display: flex;
  align-items: stretch;
  gap: 0.25rem;
}

.item-link.grow {
  flex: 1;
  min-width: 0;
}

.item-link {
  display: block;
  padding: 1rem;
}

.item-play {
  display: flex;
  align-items: flex-start;
  padding: 0.65rem 0.65rem 0.65rem 0;
  flex-shrink: 0;
}

.row {
  display: flex;
  justify-content: space-between;
  gap: 0.75rem;
  margin-bottom: 0.35rem;
}

.status {
  font-size: 0.8rem;
  border: 1px solid var(--border);
  padding: 0.15rem 0.5rem;
  border-radius: 999px;
  color: var(--muted);
}

.small {
  font-size: 0.8rem;
}

.src {
  font-weight: 650;
}

.dst {
  margin-top: 0.25rem;
}

.pin {
  margin-top: 0.35rem;
}
</style>
