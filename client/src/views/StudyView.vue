<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import type { Entry, ReviewRating } from "@phrasebook/shared";
import QwenTtsButton from "../components/QwenTtsButton.vue";
import {
  containsHanScript,
  isMandarinTargetLanguage,
  mandarinDisplayLine,
  mandarinSpeechLine,
} from "../utils/mandarin";
import { audioBlobToBase64Parts } from "../utils/ttsAudio";
import { useEntriesStore } from "../stores/entriesStore";
import { useSettingsStore } from "../stores/settingsStore";

const entries = useEntriesStore();
const settings = useSettingsStore();

const now = () => new Date().toISOString();

const queue = computed(() => {
  const t = now();
  return entries.items
    .filter((e) => e.nextReviewAt === null || e.nextReviewAt <= t)
    .slice()
    .sort((a, b) => String(a.nextReviewAt).localeCompare(String(b.nextReviewAt)));
});

const index = ref(0);
const revealed = ref(false);

const current = computed<Entry | null>(() => queue.value[index.value] ?? null);

const prompt = computed(() => {
  const e = current.value;
  const mode = settings.settings?.studyMode ?? "source-to-target";
  if (!e) return { text: "", hint: "" };
  if (mode === "target-to-source") {
    return { text: mandarinDisplayLine(e.translatedText, e.transliteration), hint: "Recall the source phrase" };
  }
  if (mode === "mixed") {
    const useTarget = e.reviewCount % 2 === 1;
    return useTarget
      ? { text: mandarinDisplayLine(e.translatedText, e.transliteration), hint: "Recall the source phrase" }
      : { text: e.sourceText, hint: "Recall the translation" };
  }
  return { text: e.sourceText, hint: "Recall the translation" };
});

const answer = computed(() => {
  const e = current.value;
  if (!e) return { source: "", target: "", translit: "" as string | null };
  const mode = settings.settings?.studyMode ?? "source-to-target";
  if (mode === "target-to-source") {
    return {
      source: e.sourceText,
      target: mandarinDisplayLine(e.translatedText, e.transliteration),
      translit: e.transliteration,
    };
  }
  if (mode === "mixed") {
    const useTarget = e.reviewCount % 2 === 1;
    return useTarget
      ? {
          source: e.sourceText,
          target: mandarinDisplayLine(e.translatedText, e.transliteration),
          translit: e.transliteration,
        }
      : {
          source: mandarinDisplayLine(e.translatedText, e.transliteration),
          target: e.sourceText,
          translit: e.transliteration,
        };
  }
  return {
    source: e.sourceText,
    target: mandarinDisplayLine(e.translatedText, e.transliteration),
    translit: e.transliteration,
  };
});

onMounted(async () => {
  await settings.load();
  await entries.load();
});

watch(queue, () => {
  if (index.value >= queue.value.length) {
    index.value = Math.max(0, queue.value.length - 1);
  }
  revealed.value = false;
});

function nextCard() {
  revealed.value = false;
  if (queue.value.length === 0) return;
  index.value = (index.value + 1) % queue.value.length;
}

function studyHanziExtraLine(e: Entry): boolean {
  return (
    isMandarinTargetLanguage(e.targetLanguage) &&
    !!e.transliteration?.trim() &&
    containsHanScript(e.translatedText)
  );
}

async function grade(rating: ReviewRating) {
  const e = current.value;
  if (!e) return;
  await entries.review(e.id, rating);
  nextCard();
}

async function onStudyPhraseTtsFetched(blob: Blob) {
  const e = current.value;
  if (!e || e.phraseTtsAudioBase64?.trim()) return;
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
</script>

<template>
  <div>
    <h1 class="page-title">Study</h1>
    <p class="muted">One-thumb review for entries that are due.</p>

    <p v-if="entries.error" class="error">{{ entries.error }}</p>
    <p v-if="entries.loading" class="muted">Loading…</p>

    <div v-if="!entries.loading && queue.length === 0" class="card">
      <div class="muted">Nothing due right now. Save phrases or review with easier grades to grow the queue.</div>
    </div>

    <div v-else-if="current" class="stack">
      <div class="card card-tall">
        <div class="muted">{{ current.status }} - due {{ current.nextReviewAt ?? "now" }}</div>
        <div class="hint">{{ prompt.hint }}</div>
        <div class="prompt">{{ prompt.text }}</div>

        <button type="button" class="btn btn-primary reveal" :disabled="revealed" @click="revealed = true">
          Reveal answer
        </button>

        <div v-if="revealed" class="answer">
          <div class="row">
            <div class="muted">Source</div>
            <div>{{ answer.source }}</div>
          </div>
          <div class="row">
            <div class="muted">Target</div>
            <div class="big">{{ answer.target }}</div>
          </div>
          <div v-if="settings.settings?.showTransliteration && current && studyHanziExtraLine(current)" class="row">
            <div class="muted">Characters</div>
            <div>{{ current.translatedText }}</div>
          </div>
          <div v-if="isMandarinTargetLanguage(current.targetLanguage)" class="speech-row">
            <QwenTtsButton
              :hanzi-text="mandarinSpeechLine(current.translatedText, current.transliteration, current.targetLanguage)"
              :target-language="current.targetLanguage"
              :stored-audio-base64="current.phraseTtsAudioBase64 ?? null"
              :stored-audio-mime-type="current.phraseTtsAudioMimeType ?? null"
              @fetched-tts="onStudyPhraseTtsFetched"
            />
          </div>
        </div>
      </div>

      <div class="grades" :class="{ dim: !revealed }">
        <button type="button" class="btn grade" :disabled="!revealed" @click="grade('again')">Again</button>
        <button type="button" class="btn grade" :disabled="!revealed" @click="grade('hard')">Hard</button>
        <button type="button" class="btn grade good" :disabled="!revealed" @click="grade('good')">Good</button>
        <button type="button" class="btn grade easy" :disabled="!revealed" @click="grade('easy')">Easy</button>
      </div>

      <div class="muted small">Queue size: {{ queue.length }}</div>
    </div>
  </div>
</template>

<style scoped>
.stack {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.card-tall {
  min-height: 220px;
}

.hint {
  margin-top: 0.35rem;
  color: var(--muted);
  font-size: 0.9rem;
}

.prompt {
  margin-top: 0.75rem;
  font-size: 1.25rem;
  font-weight: 750;
  line-height: 1.25;
}

.reveal {
  margin-top: 1rem;
  width: 100%;
}

.answer {
  margin-top: 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.row .big {
  font-size: 1.05rem;
  font-weight: 700;
}

.grades {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.5rem;
}

.grades.dim {
  opacity: 0.35;
}

.grade {
  min-height: 52px;
  font-weight: 650;
}

.good {
  border-color: #14532d;
  background: #052e16;
}

.easy {
  border-color: #1e3a8a;
  background: #172554;
}

.small {
  font-size: 0.85rem;
}

.speech-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.35rem;
  justify-content: flex-start;
  margin-top: 0.25rem;
}
</style>
