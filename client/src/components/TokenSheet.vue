<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import type { Token } from "@phrasebook/shared";
import QwenTtsButton from "./QwenTtsButton.vue";
import { containsHanScript, isMandarinTargetLanguage, mandarinTokenSpeechLine } from "../utils/mandarin";

const props = defineProps<{
  open: boolean;
  token: Token | null;
  targetLanguage: string;
}>();

const emit = defineEmits<{
  (e: "close"): void;
  (e: "save", token: Token): void;
  (e: "persist-token-tts", payload: { tokenId: string; blob: Blob }): void;
}>();

const draft = ref<Token | null>(null);

watch(
  () => props.token,
  (t) => {
    draft.value = t ? { ...t } : null;
  },
  { immediate: true },
);

const canSave = computed(() => !!draft.value);

const speakText = computed(() => {
  if (!draft.value) return "";
  return mandarinTokenSpeechLine(draft.value.surface, draft.value.transliteration, props.targetLanguage);
});

const titleLine = computed(() => {
  if (!draft.value) return "";
  if (isMandarinTargetLanguage(props.targetLanguage) && draft.value.transliteration?.trim()) {
    return draft.value.transliteration.trim();
  }
  return draft.value.surface;
});

const subtitleLine = computed(() => {
  if (!draft.value) return "";
  if (
    isMandarinTargetLanguage(props.targetLanguage) &&
    draft.value.transliteration?.trim() &&
    containsHanScript(draft.value.surface)
  ) {
    return draft.value.surface;
  }
  return "";
});

function onKeydown(ev: KeyboardEvent) {
  if (ev.key === "Escape") {
    emit("close");
  }
}

onMounted(() => window.addEventListener("keydown", onKeydown));
onUnmounted(() => window.removeEventListener("keydown", onKeydown));

function save() {
  if (!draft.value) return;
  emit("save", draft.value);
  emit("close");
}

function onTokenTtsFetched(blob: Blob) {
  if (!draft.value?.id) return;
  if (draft.value.ttsAudioBase64?.trim()) return;
  emit("persist-token-tts", { tokenId: draft.value.id, blob });
}
</script>

<template>
  <div v-if="open && draft" class="sheet-root" @keydown.stop>
    <button type="button" class="sheet-backdrop" aria-label="Close" @click="emit('close')" />
    <section class="sheet" role="dialog" aria-modal="true">
      <header class="hdr">
        <div>
          <div class="title">{{ titleLine }}</div>
          <div class="muted" v-if="subtitleLine">{{ subtitleLine }}</div>
        </div>
        <div class="hdr-actions">
          <QwenTtsButton
            compact
            :hanzi-text="speakText"
            :target-language="targetLanguage"
            :stored-audio-base64="draft.ttsAudioBase64 ?? null"
            :stored-audio-mime-type="draft.ttsAudioMimeType ?? null"
            @fetched-tts="onTokenTtsFetched"
          />
          <button type="button" class="btn btn-ghost" @click="emit('close')">Close</button>
        </div>
      </header>

      <div class="field">
        <label>Meaning</label>
        <input v-model="draft.meaning" class="input" autocomplete="off" />
      </div>

      <div class="field">
        <label>Part of speech</label>
        <input
          class="input"
          placeholder="optional"
          autocomplete="off"
          :value="draft.partOfSpeech ?? ''"
          @input="draft.partOfSpeech = ($event.target as HTMLInputElement).value || null"
        />
      </div>

      <div class="field">
        <label>Notes</label>
        <textarea v-model="draft.notes" class="textarea" rows="3" />
      </div>

      <div class="actions">
        <button type="button" class="btn btn-primary" :disabled="!canSave" @click="save">Apply</button>
      </div>
    </section>
  </div>
</template>

<style scoped>
.sheet-root {
  position: fixed;
  inset: 0;
  z-index: 50;
}

.sheet-backdrop {
  position: absolute;
  inset: 0;
  border: 0;
  padding: 0;
  margin: 0;
  background: rgba(0, 0, 0, 0.55);
  cursor: pointer;
}

.sheet {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 1rem;
  padding-bottom: calc(1rem + var(--safe-bottom));
  border-top-left-radius: 16px;
  border-top-right-radius: 16px;
  background: var(--surface);
  border: 1px solid var(--border);
  max-height: 78vh;
  overflow: auto;
}

.hdr {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 0.75rem;
}

.hdr-actions {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  flex-shrink: 0;
}

.title {
  font-size: 1.15rem;
  font-weight: 700;
}

.actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 0.75rem;
}
</style>
