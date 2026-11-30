<script setup lang="ts">
import { Pause, Play, SkipForward } from "@lucide/vue";

interface Cue { ayah: number; start_time: number; end_time: number }
const props = defineProps<{ surah: number; verseCount: number }>();
const emit = defineEmits<{ active: [ayah: number | undefined] }>();
const player = ref<HTMLAudioElement>();
const playing = ref(false);
const loading = ref(false);
const error = ref("");
const active = ref<number>();
const cues = shallowRef<Cue[]>([]);
const file = computed(() => "https://server10.mp3quran.net/ajm/" + String(props.surah).padStart(3, "0") + ".mp3");
let timing: Promise<Cue[]> | undefined;
let action = 0;

watch(() => props.surah, () => {
  action++;
  player.value?.pause();
  active.value = undefined;
  emit("active", undefined);
  cues.value = [];
  timing = undefined;
  playing.value = false;
  loading.value = false;
  error.value = "";
});

function loadCues() {
  if (timing) return timing;
  const surah = props.surah;
  timing = fetch("https://mp3quran.net/api/v3/ayat_timing?read=5&surah=" + surah)
    .then(async (response) => {
      if (!response.ok) throw new Error("Verse timing is currently unavailable.");
      const data: Cue[] = await response.json();
      if (!Array.isArray(data)) throw new Error("Verse timing is currently unavailable.");
      return data.filter(({ ayah, start_time, end_time }) =>
        Number.isInteger(ayah) && ayah >= 1 && ayah <= props.verseCount && Number.isFinite(start_time) && end_time > start_time);
    }).then((data) => {
      if (surah === props.surah) cues.value = data;
      return data;
    }).catch(() => {
      if (surah === props.surah) timing = undefined;
      return [];
    });
  return timing;
}

function updateCue() {
  if (!player.value || player.value.paused) return;
  const milliseconds = player.value.currentTime * 1000;
  const ayah = cues.value.find(({ start_time, end_time }) => milliseconds >= start_time && milliseconds < end_time)?.ayah;
  if (ayah !== active.value) { active.value = ayah; emit("active", ayah); }
}

async function playVerse(ayah?: number) {
  const audio = player.value;
  if (!audio) return;
  const request = ++action;
  if (ayah && playing.value && active.value === ayah) { audio.pause(); return; }
  error.value = "";
  loading.value = true;
  try {
    if (ayah) {
      const cue = (await loadCues()).find((value) => value.ayah === ayah);
      if (request !== action) return;
      if (!cue) throw new Error("Verse audio timing is unavailable. You can still play the full surah when online.");
      audio.currentTime = cue.start_time / 1000;
    } else {
      void loadCues();
    }
    await audio.play();
  } catch (reason) {
    if (request === action) {
      error.value = !navigator.onLine ? "Connect to the internet to play recitation." :
        reason instanceof Error && !(reason instanceof DOMException) ? reason.message : "The recitation could not play. Try again.";
    }
  } finally {
    if (request === action) loading.value = false;
  }
}

function toggle() {
  if (playing.value) player.value?.pause();
  else void playVerse();
}
function ended() {
  playing.value = false;
  active.value = undefined;
  emit("active", undefined);
}

defineExpose({ playVerse });
</script>

<template>
  <div class="audio-panel">
    <audio ref="player" :src="file" preload="none" @timeupdate="updateCue" @playing="playing = true; updateCue()" @pause="playing = false" @ended="ended" />
    <button type="button" class="button primary icon" :aria-label="playing ? 'Pause recitation' : 'Play surah recitation'" :disabled="loading" @click="toggle">
      <Pause v-if="playing" /><Play v-else />
    </button>
    <p><strong>Ahmad Al-Ajmi</strong><span v-if="active"> · Ayah {{ active }}</span></p>
    <button v-if="active && active < verseCount" type="button" class="button icon" aria-label="Play next verse" :disabled="loading" @click="playVerse(active + 1)"><SkipForward /></button>
    <span v-if="loading" role="status">Loading audio…</span>
    <p v-if="error" class="warning audio-error" role="alert">{{ error }}</p>
  </div>
</template>
