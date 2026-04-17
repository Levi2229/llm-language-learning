<script setup lang="ts">
import { computed, onUnmounted, ref, useTemplateRef } from "vue";
import { containsHanScript, isMandarinTargetLanguage } from "../utils/mandarin";
import { apiUrl } from "../utils/apiOrigin";
import { audioBlobFromResponse } from "../utils/ttsAudio";

const emit = defineEmits<{
  /** Fired after TTS was fetched from the API and playback started (not prefetched or stored clips). */
  fetchedTts: [blob: Blob];
}>();

const props = withDefaults(
  defineProps<{
    hanziText: string;
    targetLanguage: string;
    compact?: boolean;
    /** Parent-owned blob URL from translate-time prefetch; do not revoke here. */
    prefetchedBlobUrl?: string | null;
    prefetchPending?: boolean;
    /** Saved neural clip (library); plays without refetch. */
    storedAudioBase64?: string | null;
    storedAudioMimeType?: string | null;
  }>(),
  {
    compact: false,
    prefetchedBlobUrl: null,
    prefetchPending: false,
    storedAudioBase64: null,
    storedAudioMimeType: null,
  },
);

const busy = ref(false);
let objectUrl: string | null = null;
const audioRef = useTemplateRef<HTMLAudioElement>("audioRef");

const hasStoredAudio = computed(() => !!props.storedAudioBase64?.trim());

const visible = computed(() => {
  if (!isMandarinTargetLanguage(props.targetLanguage)) return false;
  if (hasStoredAudio.value) return true;
  return containsHanScript(props.hanziText.trim());
});

const loadBlocked = computed(
  () => busy.value || (props.prefetchPending && !props.prefetchedBlobUrl && !hasStoredAudio.value),
);

function revokeUrl() {
  if (objectUrl) {
    URL.revokeObjectURL(objectUrl);
    objectUrl = null;
  }
}

onUnmounted(() => {
  const a = audioRef.value;
  if (a) {
    a.pause();
    a.removeAttribute("src");
    a.load();
  }
  revokeUrl();
});

/**
 * Assign src and call play() in the same synchronous turn as the user click.
 * Awaiting canplay/loadeddata first drops user activation in Chrome, so play() may not run.
 */
function startPlaybackFromSrc(src: string, playbackRate: number): Promise<void> {
  const a = audioRef.value;
  if (!a) return Promise.resolve();

  a.pause();
  a.src = src;
  a.volume = 1;
  a.muted = false;
  a.preload = "auto";
  a.defaultPlaybackRate = playbackRate;
  a.playbackRate = playbackRate;
  a.load();

  const p = a.play();
  if (p === undefined) return Promise.resolve();
  return p;
}

function playWithRate(playbackRate: number) {
  if (!visible.value || busy.value) return;
  if (props.prefetchPending && !props.prefetchedBlobUrl && !hasStoredAudio.value) return;

  const a = audioRef.value;
  if (!a) return;

  busy.value = true;

  const pref = props.prefetchedBlobUrl?.trim();
  if (pref) {
    void startPlaybackFromSrc(pref, playbackRate)
      .catch(() => undefined)
      .finally(() => {
        busy.value = false;
      });
    return;
  }

  const b64 = props.storedAudioBase64?.trim();
  if (b64) {
    const mime = (props.storedAudioMimeType?.trim() || "audio/wav").split(";")[0];
    const dataUrl = `data:${mime};base64,${b64}`;
    void startPlaybackFromSrc(dataUrl, playbackRate)
      .catch(() => undefined)
      .finally(() => {
        busy.value = false;
      });
    return;
  }

  revokeUrl();
  void (async () => {
    try {
      const res = await fetch(apiUrl("/api/tts/qwen"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: props.hanziText.trim() }),
      });
      if (!res.ok) {
        return;
      }
      const blob = await audioBlobFromResponse(res);
      objectUrl = URL.createObjectURL(blob);
      await startPlaybackFromSrc(objectUrl, playbackRate);
      emit("fetchedTts", blob);
    } catch {
      revokeUrl();
    } finally {
      busy.value = false;
    }
  })();
}

function onPlay() {
  playWithRate(1);
}

function onPlayHalf() {
  playWithRate(0.5);
}
</script>

<template>
  <audio ref="audioRef" class="tts-audio" playsinline preload="auto" />
  <div v-if="visible" class="tts-actions" :class="{ compact }">
    <button
      type="button"
      class="btn btn-ghost"
      :class="{ compact }"
      :disabled="loadBlocked"
      :title="
        props.prefetchPending && !props.prefetchedBlobUrl && !hasStoredAudio
          ? 'Loading neural audio'
          : hasStoredAudio
            ? 'Neural TTS (saved)'
            : 'Neural TTS (local Qwen Gradio)'
      "
      @click="onPlay"
    >
      Play
    </button>
    <button
      type="button"
      class="btn btn-ghost"
      :class="{ compact }"
      :disabled="loadBlocked"
      :title="
        props.prefetchPending && !props.prefetchedBlobUrl && !hasStoredAudio
          ? 'Loading neural audio'
          : 'Same clip at half speed'
      "
      @click="onPlayHalf"
    >
      Play 0.5x
    </button>
  </div>
</template>

<style scoped>
.tts-audio {
  position: fixed;
  left: 0;
  bottom: 0;
  width: 2px;
  height: 2px;
  opacity: 0.02;
  pointer-events: none;
}

.tts-actions {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  gap: 0.35rem;
  align-items: center;
  justify-content: flex-end;
}

.compact {
  min-height: 40px;
  padding: 0 0.65rem;
  font-size: 0.85rem;
}
</style>
