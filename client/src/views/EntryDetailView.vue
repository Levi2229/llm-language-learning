<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import type { Entry, Token } from "@phrasebook/shared";
import { LANGUAGE_OPTIONS } from "../constants/languages";
import TokenSheet from "../components/TokenSheet.vue";
import QwenTtsButton from "../components/QwenTtsButton.vue";
import {
  mandarinSpeechLine,
  mandarinTokenChipLabel,
} from "../utils/mandarin";
import { audioBlobToBase64Parts } from "../utils/ttsAudio";
import { useEntriesStore } from "../stores/entriesStore";
import { useSettingsStore } from "../stores/settingsStore";

const route = useRoute();
const router = useRouter();
const entries = useEntriesStore();
const settings = useSettingsStore();

const entry = ref<Entry | null>(null);
const busy = ref(false);
const error = ref("");
const tagsText = ref("");

const sheetOpen = ref(false);
const activeToken = ref<Token | null>(null);

const id = computed(() => String(route.params.id));

function tagsFromEntry(e: Entry) {
  return e.tags.join(", ");
}

async function load() {
  error.value = "";
  busy.value = true;
  try {
    entry.value = await entries.get(id.value);
    tagsText.value = tagsFromEntry(entry.value);
  } catch (e) {
    error.value = "Entry not found.";
    entry.value = null;
  } finally {
    busy.value = false;
  }
}

onMounted(() => {
  load().catch(() => undefined);
});

watch(id, () => {
  load().catch(() => undefined);
});

const showTranslit = computed(() => settings.settings?.showTransliteration ?? true);

const phraseSpeechText = computed(() => {
  if (!entry.value) return "";
  return mandarinSpeechLine(
    entry.value.translatedText,
    entry.value.transliteration,
    entry.value.targetLanguage,
  );
});

function openToken(t: Token) {
  activeToken.value = t;
  sheetOpen.value = true;
}

async function onSaveEntry() {
  if (!entry.value) return;
  error.value = "";
  busy.value = true;
  try {
    const tags = tagsText.value
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    const next: Entry = {
      ...entry.value,
      tags,
    };
    entry.value = await entries.update(next);
    tagsText.value = tagsFromEntry(entry.value);
  } catch (e) {
    error.value = "Save failed.";
  } finally {
    busy.value = false;
  }
}

async function onSaveToken(t: Token) {
  if (!entry.value) return;
  const pos = t.partOfSpeech?.trim() ? t.partOfSpeech.trim() : null;
  const nextTokens = entry.value.tokens.map((x) =>
    x.id === t.id
      ? {
          ...t,
          partOfSpeech: pos,
        }
      : x,
  );
  entry.value = await entries.update({ ...entry.value, tokens: nextTokens });
}

async function onDelete() {
  if (!entry.value) return;
  if (!confirm("Delete this entry?")) return;
  busy.value = true;
  try {
    await entries.remove(entry.value.id);
    router.push("/library");
  } catch (e) {
    error.value = "Delete failed.";
  } finally {
    busy.value = false;
  }
}

async function onPhraseTtsFetched(blob: Blob) {
  if (!entry.value || entry.value.phraseTtsAudioBase64?.trim()) return;
  try {
    const parts = await audioBlobToBase64Parts(blob);
    entry.value = await entries.update({
      ...entry.value,
      phraseTtsAudioBase64: parts.base64,
      phraseTtsAudioMimeType: parts.mimeType,
    });
  } catch {
    /* ignore */
  }
}

async function onPersistTokenTts(payload: { tokenId: string; blob: Blob }) {
  if (!entry.value) return;
  const tok = entry.value.tokens.find((x) => x.id === payload.tokenId);
  if (!tok || tok.ttsAudioBase64?.trim()) return;
  try {
    const parts = await audioBlobToBase64Parts(payload.blob);
    const nextTokens = entry.value.tokens.map((x) =>
      x.id === payload.tokenId
        ? { ...x, ttsAudioBase64: parts.base64, ttsAudioMimeType: parts.mimeType }
        : x,
    );
    entry.value = await entries.update({ ...entry.value, tokens: nextTokens });
    if (activeToken.value?.id === payload.tokenId) {
      activeToken.value = entry.value.tokens.find((t) => t.id === payload.tokenId) ?? null;
    }
  } catch {
    /* ignore */
  }
}
</script>

<template>
  <div v-if="entry">
    <div class="top">
      <button type="button" class="btn btn-ghost" @click="router.back()">Back</button>
      <button type="button" class="btn btn-danger" :disabled="busy" @click="onDelete">Delete</button>
    </div>

    <h1 class="page-title">Entry</h1>
    <p class="muted">Tap a token to inspect or edit glosses and notes.</p>

    <div class="stack">
      <div class="grid-2">
        <div class="field">
          <label>Source language</label>
          <select v-model="entry.sourceLanguage" class="select">
            <option v-for="opt in LANGUAGE_OPTIONS" :key="opt.code" :value="opt.code">{{ opt.label }}</option>
          </select>
        </div>
        <div class="field">
          <label>Target language</label>
          <select v-model="entry.targetLanguage" class="select">
            <option v-for="opt in LANGUAGE_OPTIONS" :key="opt.code" :value="opt.code">{{ opt.label }}</option>
          </select>
        </div>
      </div>

      <div class="field">
        <label>Source text</label>
        <textarea v-model="entry.sourceText" class="textarea" rows="3" />
      </div>
      <div class="field">
        <div class="lab-row">
          <label>Pinyin</label>
          <span class="speech-inline">
            <QwenTtsButton
              :hanzi-text="phraseSpeechText"
              :target-language="entry.targetLanguage"
              :stored-audio-base64="entry.phraseTtsAudioBase64 ?? null"
              :stored-audio-mime-type="entry.phraseTtsAudioMimeType ?? null"
              @fetched-tts="onPhraseTtsFetched"
            />
          </span>
        </div>
        <input
          class="input"
          placeholder="optional"
          :value="entry.transliteration ?? ''"
          @input="entry.transliteration = ($event.target as HTMLInputElement).value || null"
        />
      </div>
      <div class="field">
        <label>Chinese characters (speech)</label>
        <textarea v-model="entry.translatedText" class="textarea" rows="3" />
      </div>

      <div>
        <div class="muted">Tokens</div>
        <div class="chip-row">
          <button
            v-for="t in entry.tokens"
            :key="t.id"
            type="button"
            class="chip chip-btn"
            @click="openToken(t)"
          >
            {{ mandarinTokenChipLabel(t.surface, t.transliteration, entry.targetLanguage) }}
          </button>
        </div>
        <div v-if="showTranslit" class="muted small">Pinyin-first editing: meanings are your personal glosses.</div>
      </div>

      <div class="field">
        <label>Phrase notes</label>
        <textarea v-model="entry.notes" class="textarea" rows="3" />
      </div>

      <div class="field">
        <label>Tags (comma-separated)</label>
        <input v-model="tagsText" class="input" />
      </div>

      <div class="field">
        <label>Status</label>
        <select v-model="entry.status" class="select">
          <option value="new">new</option>
          <option value="learning">learning</option>
          <option value="learned">learned</option>
        </select>
      </div>

      <button type="button" class="btn btn-primary" :disabled="busy" @click="onSaveEntry">Save changes</button>
      <p v-if="error" class="error">{{ error }}</p>
    </div>

    <TokenSheet
      :open="sheetOpen"
      :token="activeToken"
      :target-language="entry.targetLanguage"
      @close="sheetOpen = false"
      @save="onSaveToken"
      @persist-token-tts="onPersistTokenTts"
    />
  </div>
  <div v-else>
    <p class="muted" v-if="busy">Loading…</p>
    <p class="error" v-else>{{ error }}</p>
  </div>
</template>

<style scoped>
.top {
  display: flex;
  justify-content: space-between;
  gap: 0.75rem;
  margin-bottom: 0.75rem;
}

.stack {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.chip-btn {
  cursor: pointer;
}

.small {
  margin-top: 0.35rem;
  font-size: 0.85rem;
}

.lab-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  margin-bottom: 0.35rem;
}

.lab-row label {
  margin: 0;
}

.speech-inline {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  flex-shrink: 0;
}
</style>
