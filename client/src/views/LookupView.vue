<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from "vue";
import type { Entry, EntryStatus, Token, TranslateResult } from "@phrasebook/shared";
import { LANGUAGE_OPTIONS } from "../constants/languages";
import { ApiError } from "../composables/useApi";
import { translatePhrase } from "../composables/useTranslate";
import QwenTtsButton from "../components/QwenTtsButton.vue";
import {
  containsHanScript,
  isMandarinTargetLanguage,
  mandarinDisplayLine,
  mandarinSpeechLine,
  mandarinTokenChipLabel,
  mandarinTokenSpeechLine,
} from "../utils/mandarin";
import { apiUrl } from "../utils/apiOrigin";
import { randomTokenId } from "../utils/randomId";
import { audioBlobFromResponse, audioBlobToBase64Parts, audioBlobUrlToBase64Parts } from "../utils/ttsAudio";
import { useEntriesStore } from "../stores/entriesStore";
import { useSettingsStore } from "../stores/settingsStore";

const settings = useSettingsStore();
const entries = useEntriesStore();

const sourceText = ref("");
const sourceLanguage = ref("en");
const targetLanguage = ref("zh");
const busy = ref(false);
const error = ref("");

const result = ref<TranslateResult | null>(null);

const phraseTtsBlobUrl = ref<string | null>(null);
/** Same audio as phraseTtsBlobUrl; used for save without fetch(blob:) on mobile. */
const phraseTtsBlob = ref<Blob | null>(null);
const phraseTtsPending = ref(false);
const tokenTtsBlobUrls = ref<(string | null)[]>([]);
const tokenTtsBlobs = ref<(Blob | null)[]>([]);
let phrasePrefetchGen = 0;

function revokePhraseTtsUrl() {
  if (phraseTtsBlobUrl.value) {
    URL.revokeObjectURL(phraseTtsBlobUrl.value);
    phraseTtsBlobUrl.value = null;
  }
  phraseTtsBlob.value = null;
}

function revokeTokenTtsUrls() {
  const seen = new Set<string>();
  for (const u of tokenTtsBlobUrls.value) {
    if (u && !seen.has(u)) {
      seen.add(u);
      URL.revokeObjectURL(u);
    }
  }
  tokenTtsBlobUrls.value = [];
  tokenTtsBlobs.value = [];
}

function invalidateTtsPrefetch() {
  phrasePrefetchGen++;
  phraseTtsPending.value = false;
  revokePhraseTtsUrl();
  revokeTokenTtsUrls();
}

function scheduleTtsPrefetchAfterTranslate(tr: TranslateResult, targetLang: string) {
  const gen = phrasePrefetchGen;
  tokenTtsBlobUrls.value = tr.tokens.map(() => null);
  tokenTtsBlobs.value = tr.tokens.map(() => null);

  const phraseSpeech = mandarinSpeechLine(tr.translatedText, tr.transliteration, targetLang).trim();
  if (isMandarinTargetLanguage(targetLang) && containsHanScript(phraseSpeech)) {
    phraseTtsPending.value = true;
    void fetch(apiUrl("/api/tts/qwen"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: phraseSpeech }),
    })
      .then(async (res) => {
        if (gen !== phrasePrefetchGen) return;
        if (!res.ok) return;
        const blob = await audioBlobFromResponse(res);
        if (gen !== phrasePrefetchGen) return;
        revokePhraseTtsUrl();
        phraseTtsBlob.value = blob;
        phraseTtsBlobUrl.value = URL.createObjectURL(blob);
      })
      .catch(() => undefined)
      .finally(() => {
        if (gen === phrasePrefetchGen) phraseTtsPending.value = false;
      });
  } else {
    phraseTtsPending.value = false;
  }

  tr.tokens.forEach((t, idx) => {
    const ttext = mandarinTokenSpeechLine(t.surface, t.transliteration, targetLang).trim();
    if (!containsHanScript(ttext)) return;
    if (ttext === phraseSpeech) return;
    void fetch(apiUrl("/api/tts/qwen"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: ttext }),
    })
      .then(async (res) => {
        if (gen !== phrasePrefetchGen) return;
        if (!res.ok) return;
        const blob = await audioBlobFromResponse(res);
        if (gen !== phrasePrefetchGen) return;
        const url = URL.createObjectURL(blob);
        const next = tokenTtsBlobUrls.value.slice();
        if (idx >= next.length) return;
        const prev = next[idx];
        if (prev) URL.revokeObjectURL(prev);
        next[idx] = url;
        tokenTtsBlobUrls.value = next;
        const nextBlobs = tokenTtsBlobs.value.slice();
        if (idx < nextBlobs.length) nextBlobs[idx] = blob;
        tokenTtsBlobs.value = nextBlobs;
      })
      .catch(() => undefined);
  });
}

const notes = ref("");
const tagsText = ref("");
const status = ref<EntryStatus>("new");

const tags = computed(() =>
  tagsText.value
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean),
);

onMounted(async () => {
  await settings.load();
  if (settings.settings) {
    sourceLanguage.value = settings.settings.defaultSourceLanguage;
    targetLanguage.value = settings.settings.defaultTargetLanguage;
  }
});

onUnmounted(() => {
  invalidateTtsPrefetch();
});

async function onTranslate() {
  error.value = "";
  invalidateTtsPrefetch();
  result.value = null;
  busy.value = true;
  try {
    result.value = await translatePhrase({
      sourceText: sourceText.value,
      sourceLanguage: sourceLanguage.value,
      targetLanguage: targetLanguage.value,
    });
    scheduleTtsPrefetchAfterTranslate(result.value, targetLanguage.value);
  } catch (e) {
    if (e instanceof ApiError) {
      const body = e.body as { error?: string } | null;
      if (body?.error === "TRANSLATE_PROVIDER_FAILED") {
        error.value =
          "Translation failed (often Ollama is not running, the model is missing, or OLLAMA_BASE_URL is wrong).";
        return;
      }
    }
    error.value = "Translation failed. Check the server connection.";
  } finally {
    busy.value = false;
  }
}

function buildTokensFromResult(tr: TranslateResult): Token[] {
  return tr.tokens.map((t) => ({
    id: randomTokenId(),
    surface: t.surface,
    transliteration: t.transliteration,
    meaning: t.meaning,
    partOfSpeech: t.partOfSpeech,
    notes: "",
  }));
}

const canSave = computed(() => !!result.value && sourceText.value.trim().length > 0);

const phraseSpeechText = computed(() => {
  if (!result.value) return "";
  return mandarinSpeechLine(
    result.value.translatedText,
    result.value.transliteration,
    targetLanguage.value,
  );
});

function tokenTtsPrefetchedUrlForIdx(idx: number): string | null {
  const own = tokenTtsBlobUrls.value[idx];
  if (own) return own;
  const tr = result.value;
  if (!tr) return null;
  const phrase = mandarinSpeechLine(tr.translatedText, tr.transliteration, targetLanguage.value).trim();
  const t = tr.tokens[idx];
  if (!t) return null;
  const ttext = mandarinTokenSpeechLine(t.surface, t.transliteration, targetLanguage.value).trim();
  if (ttext === phrase && phraseTtsBlobUrl.value) return phraseTtsBlobUrl.value;
  return null;
}

function tokenTtsSharesPhrasePrefetch(idx: number): boolean {
  if (!phraseTtsPending.value) return false;
  const tr = result.value;
  if (!tr) return false;
  const phrase = mandarinSpeechLine(tr.translatedText, tr.transliteration, targetLanguage.value).trim();
  const t = tr.tokens[idx];
  if (!t) return false;
  const ttext = mandarinTokenSpeechLine(t.surface, t.transliteration, targetLanguage.value).trim();
  return ttext === phrase;
}

async function ttsPartsForSave(
  blob: Blob | null,
  url: string | null,
): Promise<{ base64: string; mimeType: string } | null> {
  try {
    if (blob) return await audioBlobToBase64Parts(blob);
    if (url) return await audioBlobUrlToBase64Parts(url);
    return null;
  } catch {
    return null;
  }
}

function tokenBlobForSave(idx: number): Blob | null {
  const own = tokenTtsBlobs.value[idx];
  if (own) return own;
  const tr = result.value;
  if (!tr) return null;
  const phrase = mandarinSpeechLine(tr.translatedText, tr.transliteration, targetLanguage.value).trim();
  const t = tr.tokens[idx];
  if (!t) return null;
  const ttext = mandarinTokenSpeechLine(t.surface, t.transliteration, targetLanguage.value).trim();
  if (ttext === phrase && phraseTtsBlob.value) return phraseTtsBlob.value;
  return null;
}

async function onSave() {
  if (!result.value) return;
  error.value = "";
  busy.value = true;
  try {
    const now = new Date().toISOString();
    const built = buildTokensFromResult(result.value);
    const phraseParts = await ttsPartsForSave(phraseTtsBlob.value, phraseTtsBlobUrl.value);
    const tokensWithTts = await Promise.all(
      built.map(async (tok, idx) => {
        const blob = tokenBlobForSave(idx);
        const url = blob ? null : tokenTtsPrefetchedUrlForIdx(idx);
        const p = await ttsPartsForSave(blob, url);
        if (!p) return tok;
        return { ...tok, ttsAudioBase64: p.base64, ttsAudioMimeType: p.mimeType };
      }),
    );

    const payload: Omit<Entry, "id" | "createdAt" | "updatedAt" | "reviewCount"> = {
      sourceLanguage: sourceLanguage.value,
      targetLanguage: targetLanguage.value,
      sourceText: sourceText.value.trim(),
      translatedText: result.value.translatedText,
      transliteration: result.value.transliteration,
      tokens: tokensWithTts,
      notes: notes.value.trim(),
      tags: tags.value,
      status: status.value,
      nextReviewAt: now,
      lastReviewedAt: null,
      ...(phraseParts
        ? { phraseTtsAudioBase64: phraseParts.base64, phraseTtsAudioMimeType: phraseParts.mimeType }
        : {}),
    };
    await entries.create(payload);
    invalidateTtsPrefetch();
    result.value = null;
    sourceText.value = "";
    notes.value = "";
    tagsText.value = "";
    status.value = "new";
  } catch (e) {
    error.value = "Save failed.";
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div>
    <h1 class="page-title">Lookup</h1>
    <p class="muted">
      Type a phrase, translate, then save it. Translation uses local Ollama (deepseek-r1:8b). For Mandarin targets the
      app shows pinyin derived from the Hanzi for study while keeping Hanzi for speech.
    </p>

    <div class="stack">
      <div class="grid-2">
        <div class="field">
          <label>Source language</label>
          <select v-model="sourceLanguage" class="select">
            <option v-for="opt in LANGUAGE_OPTIONS" :key="opt.code" :value="opt.code">{{ opt.label }}</option>
          </select>
        </div>
        <div class="field">
          <label>Target language</label>
          <select v-model="targetLanguage" class="select">
            <option v-for="opt in LANGUAGE_OPTIONS" :key="opt.code" :value="opt.code">{{ opt.label }}</option>
          </select>
        </div>
      </div>

      <div class="field">
        <label>Phrase</label>
        <textarea v-model="sourceText" class="textarea" placeholder="Example: What is your recommendation?" />
      </div>

      <button type="button" class="btn btn-primary" :disabled="busy || !sourceText.trim()" @click="onTranslate">
        Translate
      </button>

      <p v-if="error" class="error">{{ error }}</p>

      <section v-if="result" class="card stack">
        <div>
          <div class="muted">Original</div>
          <div>{{ sourceText.trim() }}</div>
        </div>
        <div class="phrase-row">
          <div class="grow">
            <div class="muted">Learning text</div>
            <div class="big">{{ mandarinDisplayLine(result.translatedText, result.transliteration) }}</div>
            <div
              v-if="isMandarinTargetLanguage(targetLanguage) && result.transliteration && containsHanScript(result.translatedText)"
              class="hanzi-sub muted"
            >
              <div class="muted">Characters (used for speech)</div>
              <div>{{ result.translatedText }}</div>
            </div>
          </div>
          <div class="speech-btns">
            <QwenTtsButton
              :hanzi-text="phraseSpeechText"
              :target-language="targetLanguage"
              :prefetched-blob-url="phraseTtsBlobUrl"
              :prefetch-pending="phraseTtsPending"
            />
          </div>
        </div>
        <div>
          <div class="muted">Tokens</div>
          <div class="chip-row">
            <span v-for="(t, idx) in result.tokens" :key="idx" class="chip">{{
              mandarinTokenChipLabel(t.surface, t.transliteration, targetLanguage)
            }}</span>
          </div>
          <ul class="token-list">
            <li v-for="(t, idx) in result.tokens" :key="idx" class="token-li">
              <div>
                <strong>{{ mandarinDisplayLine(t.surface, t.transliteration) }}</strong>
                <span class="muted"> - {{ t.meaning }}</span>
              </div>
              <div class="token-speech">
                <QwenTtsButton
                  compact
                  :hanzi-text="mandarinTokenSpeechLine(t.surface, t.transliteration, targetLanguage)"
                  :target-language="targetLanguage"
                  :prefetched-blob-url="tokenTtsPrefetchedUrlForIdx(idx)"
                  :prefetch-pending="tokenTtsSharesPhrasePrefetch(idx)"
                />
              </div>
            </li>
          </ul>
        </div>

        <div class="field">
          <label>Notes (optional)</label>
          <textarea v-model="notes" class="textarea" rows="3" />
        </div>
        <div class="field">
          <label>Tags (comma-separated)</label>
          <input v-model="tagsText" class="input" placeholder="travel, work" />
        </div>
        <div class="field">
          <label>Status</label>
          <select v-model="status" class="select">
            <option value="new">new</option>
            <option value="learning">learning</option>
            <option value="learned">learned</option>
          </select>
        </div>

        <p v-if="error" class="error">{{ error }}</p>
        <button type="button" class="btn btn-primary" :disabled="busy || !canSave" @click="onSave">Save entry</button>
      </section>
    </div>
  </div>
</template>

<style scoped>
.stack {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.big {
  font-size: 1.15rem;
  font-weight: 650;
}

.token-list {
  margin: 0.5rem 0 0;
  padding-left: 1.1rem;
}

.hanzi-sub {
  margin-top: 0.35rem;
  line-height: 1.35;
}

.speech-btns {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.35rem;
  flex-shrink: 0;
}

.token-speech {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  flex-shrink: 0;
}

.phrase-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
}

.grow {
  flex: 1;
  min-width: 0;
}

.token-li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  margin: 0.35rem 0;
}
</style>
