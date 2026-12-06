<script setup lang="ts">
import { Pause, Play, Repeat2, SkipForward } from "@lucide/vue";
import { loopBoundary, maxLoopVerses, verseLoop, type Cue, type VerseLoop } from "../utils/audio-loop";

const props = defineProps<{ surah: number; verseCount: number }>();
const emit = defineEmits<{ active: [ayah: number | undefined] }>();
const player = ref<HTMLAudioElement>();
const playing = ref(false);
const loading = ref(false);
const error = ref("");
const active = ref<number>();
const cues = shallowRef<Cue[]>([]);
const loop = shallowRef<VerseLoop>();
const loopOptions = ref(false);
const firstVerse = ref(1);
const lastVerse = ref(1);
const endChoices = computed(() => Array.from(
  { length: Math.min(maxLoopVerses, props.verseCount - firstVerse.value + 1) },
  (_, index) => firstVerse.value + index,
));
const file = computed(() => "https://server10.mp3quran.net/ajm/" + String(props.surah).padStart(3, "0") + ".mp3");
let timing: Promise<Cue[]> | undefined;
let action = 0;
let loopTimeout: ReturnType<typeof setTimeout> | undefined;
let pendingSeek: number | undefined;

watch(() => props.surah, () => {
  action++;
  clearLoop();
  pendingSeek = undefined;
  player.value?.pause();
  active.value = undefined;
  emit("active", undefined);
  cues.value = [];
  timing = undefined;
  playing.value = false;
  loading.value = false;
  error.value = "";
  loopOptions.value = false;
  firstVerse.value = lastVerse.value = 1;
});
onBeforeUnmount(() => {
  action++;
  clearTimeout(loopTimeout);
});

function loadCues() {
  if (timing) return timing;
  const surah = props.surah;
  timing = fetch("https://mp3quran.net/api/v3/ayat_timing?read=5&surah=" + surah)
    .then(async (response) => {
      if (!response.ok) throw new Error("Verse timing is currently unavailable.");
      const data: unknown = await response.json();
      if (!Array.isArray(data)) throw new Error("Verse timing is currently unavailable.");
      return data.filter((cue): cue is Cue =>
        cue && Number.isInteger(cue.ayah) && cue.ayah >= 1 && cue.ayah <= props.verseCount &&
        Number.isFinite(cue.start_time) && cue.start_time >= 0 && Number.isFinite(cue.end_time) && cue.end_time > cue.start_time);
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
  const audio = player.value;
  if (!audio || audio.paused || audio.seeking || pendingSeek !== undefined) return;
  clearTimeout(loopTimeout);
  if (loop.value) {
    const end = loopBoundary(loop.value, audio.duration);
    if (end === undefined) {
      clearLoop();
      error.value = "The recitation file does not include this repeat range.";
    } else {
      if (audio.currentTime >= end) {
        audio.currentTime = loop.value.start;
        return;
      }
      loopTimeout = setTimeout(updateCue, Math.max(20, (end - audio.currentTime) * 1000 / audio.playbackRate));
    }
  }
  const milliseconds = audio.currentTime * 1000;
  const ayah = cues.value.find(({ start_time, end_time }) => milliseconds >= start_time && milliseconds < end_time)?.ayah;
  if (ayah !== active.value) { active.value = ayah; emit("active", ayah); }
}

function seekTo(seconds: number) {
  // Loading a source with preload="none" can reset a seek set before its metadata arrives.
  pendingSeek = seconds;
  applyPendingSeek();
}

function applyPendingSeek() {
  const audio = player.value;
  if (!audio || audio.readyState < HTMLMediaElement.HAVE_METADATA || pendingSeek === undefined) return;
  const target = pendingSeek;
  pendingSeek = undefined;
  audio.currentTime = target;
}

async function playVerse(ayah?: number, repeat?: { first: number; last: number }) {
  const audio = player.value;
  if (!audio) return;
  const request = ++action;
  if (!repeat && ayah && playing.value && active.value === ayah) { audio.pause(); loading.value = false; return; }
  error.value = "";
  loading.value = true;
  try {
    if (ayah || repeat) {
      const data = await loadCues();
      if (request !== action) return;
      if (repeat) {
        const selection = verseLoop(data, repeat.first, repeat.last, props.verseCount);
        if (!selection || loopBoundary(selection, audio.duration) === undefined) {
          throw new Error("Timing is unavailable for this repeat range.");
        }
        loop.value = selection;
        seekTo(selection.start);
      } else {
        const cue = data.find((value) => value.ayah === ayah);
        if (!cue) throw new Error("Verse audio timing is unavailable. You can still play the full surah when online.");
        if (loop.value && (cue.ayah < loop.value.first || cue.ayah > loop.value.last)) clearLoop();
        seekTo(cue.start_time / 1000);
      }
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

function clearLoop() {
  clearTimeout(loopTimeout);
  loop.value = undefined;
}
function showLoopOptions() {
  loopOptions.value = !loopOptions.value;
  if (loopOptions.value) {
    firstVerse.value = loop.value?.first ?? active.value ?? 1;
    lastVerse.value = loop.value?.last ?? firstVerse.value;
  }
}
function startLoop() {
  void playVerse(undefined, { first: firstVerse.value, last: lastVerse.value });
}
function toggle() {
  if (playing.value) player.value?.pause();
  else void playVerse();
}
function paused() {
  playing.value = false;
  clearTimeout(loopTimeout);
}
function seeked() {
  const audio = player.value;
  const selection = loop.value;
  if (audio && selection && (audio.currentTime < selection.start - 0.01 || audio.currentTime >= selection.end)) clearLoop();
  updateCue();
}
function ended() {
  paused();
  const audio = player.value;
  if (audio && loop.value && loopBoundary(loop.value, audio.duration) !== undefined) {
    audio.currentTime = loop.value.start;
    void playVerse();
    return;
  }
  active.value = undefined;
  emit("active", undefined);
}

defineExpose({ playVerse });
</script>

<template>
  <div class="audio-panel">
    <audio ref="player" :src="file" preload="none" @loadedmetadata="applyPendingSeek" @timeupdate="updateCue" @seeked="seeked" @ratechange="updateCue"
      @playing="playing = true; updateCue()" @pause="paused" @ended="ended" />
    <button type="button" class="button primary icon" :aria-label="playing ? 'Pause recitation' : 'Play surah recitation'" :disabled="loading" @click="toggle">
      <Pause v-if="playing" /><Play v-else />
    </button>
    <p><strong>Ahmad Al-Ajmi</strong><span v-if="active"> · Ayah {{ active }}</span></p>
    <button v-if="active && active < verseCount" type="button" class="button icon" aria-label="Play next verse" :disabled="loading" @click="playVerse(active + 1)"><SkipForward /></button>
    <button type="button" class="button icon" :aria-expanded="loopOptions" aria-controls="recitation-repeat" aria-label="Repeat settings" @click="showLoopOptions"><Repeat2 /></button>
    <span v-if="loop" role="status">{{ loop.first === loop.last ? 'Repeating ayah ' + loop.first : 'Repeating ayahs ' + loop.first + '–' + loop.last }}</span>
    <button v-if="loop" type="button" class="button" :disabled="loading" @click="clearLoop">Stop repeat</button>
    <form v-if="loopOptions" id="recitation-repeat" class="audio-loop" @submit.prevent="startLoop">
      <label>From ayah
        <select v-model="firstVerse" @change="lastVerse = firstVerse">
          <option v-for="verse in verseCount" :key="verse" :value="verse">{{ verse }}</option>
        </select>
      </label>
      <label>Through ayah
        <select v-model="lastVerse">
          <option v-for="verse in endChoices" :key="verse" :value="verse">{{ verse }}</option>
        </select>
      </label>
      <button type="submit" class="button" :disabled="loading">Repeat {{ firstVerse === lastVerse ? 'ayah' : 'range' }}</button>
    </form>
    <span v-if="loading" role="status">Loading audio…</span>
    <p v-if="error" class="warning audio-error" role="alert">{{ error }}</p>
  </div>
</template>

<style scoped>
.audio-loop { display: flex; flex-wrap: wrap; flex-basis: 100%; align-items: end; justify-content: center; gap: 0.5rem; }
.audio-loop label { display: grid; gap: 0.25rem; }
.audio-loop select { min-height: 32px; border: 1px solid var(--line); border-radius: 6px; background: var(--surface); color: var(--text); }
</style>
