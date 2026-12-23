<script setup lang="ts">
import { Eye, EyeOff } from "@lucide/vue";
import { wordEnds } from "~/utils/memorise";

const props = defineProps<{ text: string; reference: string; memorised: boolean }>();
const emit = defineEmits<{ toggleMemorised: [] }>();

const highlightName = "memorise-hidden";
const verse = ref<HTMLElement>();
const ends = computed(() => wordEnds(props.text));
const shown = ref(0);
const complete = computed(() => shown.value >= ends.value.length);
// Word by word needs the CSS Custom Highlight API, which masks part of a text node without splitting it.
const canStep = "highlights" in CSS && typeof Highlight !== "undefined";
const announcement = ref("");
let range: Range | undefined;

function clearMask() {
  if (range) CSS.highlights.get(highlightName)?.delete(range);
  range = undefined;
}

watch([shown, verse], () => {
  if (!canStep) return;
  clearMask();
  const node = verse.value?.firstChild;
  if (!node || !shown.value || complete.value) return;
  range = document.createRange();
  range.setStart(node, ends.value[shown.value - 1] ?? 0);
  range.setEnd(node, props.text.length);
  const mask = CSS.highlights.get(highlightName) ?? new Highlight();
  mask.add(range);
  CSS.highlights.set(highlightName, mask);
}, { flush: "post" });
onBeforeUnmount(() => { if (canStep) clearMask(); });

function nextWord() {
  if (complete.value) return;
  if (!canStep) { toggleVerse(); return; }
  const start = shown.value ? ends.value[shown.value - 1] : 0;
  shown.value++;
  announcement.value = props.text.slice(start, ends.value[shown.value - 1]);
}

function toggleVerse() {
  shown.value = complete.value ? 0 : ends.value.length;
  announcement.value = "";
}
</script>

<template>
  <div class="memorise-verse">
    <div class="memorise-text" :class="{ concealed: !complete }" @click="nextWord">
      <p ref="verse" class="verse-ar" :class="{ 'fully-hidden': !shown }" lang="ar" dir="rtl" :aria-hidden="complete ? undefined : 'true'">{{ text }}</p>
      <p v-if="shown && !complete" class="sr-only" lang="ar" dir="rtl">{{ text.slice(0, ends[shown - 1]) }}</p>
    </div>
    <p v-if="!shown" class="sr-only">Verse {{ reference }} is hidden.</p>
    <p class="sr-only" role="status" lang="ar">{{ announcement }}</p>
    <div class="memorise-actions">
      <button v-if="canStep" type="button" class="button" :aria-disabled="complete" :aria-label="'Next word of verse ' + reference" @click="nextWord">Next word</button>
      <button type="button" class="button" :aria-label="(complete ? 'Hide verse ' : 'Show verse ') + reference" @click="toggleVerse">
        <EyeOff v-if="complete" /><Eye v-else /> {{ complete ? 'Hide' : 'Show' }} verse
      </button>
      <button type="button" class="button memorised-toggle" :aria-label="'Mark verse ' + reference + ' as memorised'" :aria-pressed="memorised" @click="emit('toggleMemorised')">{{ memorised ? '✓ Memorised' : 'Mark memorised' }}</button>
    </div>
  </div>
</template>

<style scoped>
.memorise-verse { min-width: 0; }
.memorise-text { position: relative; border-radius: 9px; }
.memorise-text.concealed { background: var(--rail); cursor: pointer; user-select: none; -webkit-user-select: none; }
.fully-hidden { visibility: hidden; }
.memorise-actions { display: flex; flex-wrap: wrap; gap: 7px; margin-top: 9px; }
.memorise-actions [aria-disabled="true"] { opacity: .5; }
.memorised-toggle[aria-pressed="true"] { color: var(--green); background: var(--selection); }
</style>

<style>
::highlight(memorise-hidden) { color: transparent; }
</style>
