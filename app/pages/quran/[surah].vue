<script setup lang="ts">
import { ArrowLeft, ArrowRight, Bookmark, Check, Download, Play, Search, Type } from "@lucide/vue";
import { getQuranManifest, getQuranSurah, plainNotes, quranPack, type QuranSurah, type Verse } from "~/utils/content";

const route = useRoute();
const { data: manifest, status: indexStatus, refresh: refreshIndex } = useAsyncData("quran-index", getQuranManifest, { lazy: true, server: false });
const { settings, changeSettings, toggleBookmark, isBookmarked, setQuranPosition, memorised, toggleMemorised } = useReadingState();
const { saved, progress, error: downloadError, download } = useDownloads();
const openSettings = inject<() => void>("open-reading-settings");
const openSearch = inject<() => void>("open-quran-search");
const id = computed(() => Number(route.params.surah));
const surah = computed(() => manifest.value?.surahs.find((group) => group.id === id.value));
const pack = computed(() => manifest.value ? quranPack(manifest.value) : undefined);
const chapter = shallowRef<QuranSurah>();
const mode = ref<"verses" | "arabic" | "memorise">("verses");
const memorisedVerses = computed(() => new Set(memorised.value));
const memorisedCount = computed(() => chapter.value?.verses.filter((verse) => memorisedVerses.value.has(id.value + ":" + verse.id)).length ?? 0);
// Changing the key hides every verse again.
const memoriseRound = ref(0);
const status = ref<"loading" | "ready" | "missing" | "error">("loading");
const audio = ref<{ playVerse: (ayah: number) => Promise<void> }>();
const activeVerse = ref<number>();
let request = 0;
let readingFrame = 0;
let referencePinned = false;
let readingEvents: AbortController | undefined;

useHead(() => ({ title: surah.value ? surah.value.name + " · Quran & Hadith" : "Quran & Hadith" }));

function remember(ayah: number) {
  if (surah.value) setQuranPosition({ surah: surah.value.id, ayah, label: surah.value.name });
}

function moveToReference() {
  const target = /^#ayah-(\d+)$/.exec(route.hash)?.[1];
  if (!target || !chapter.value) return;
  const element = document.getElementById("ayah-" + target);
  if (element) {
    // Keep the linked ayah until the reader interacts, including during font-driven reflow.
    referencePinned = true;
    element.scrollIntoView({ block: "start", behavior: "instant" });
    remember(Number(target));
  }
}

function onScroll() {
  if (readingFrame || !chapter.value || chapter.value.id !== id.value) return;
  readingFrame = requestAnimationFrame(() => {
    readingFrame = 0;
    if (referencePinned) return;
    const elements = document.querySelectorAll<HTMLElement>("[data-quran-ayah]");
    let low = 0;
    let high = elements.length - 1;
    const line = Math.min(window.innerHeight * .32, 260);
    while (low < high) {
      const center = Math.ceil((low + high) / 2);
      if ((elements[center]?.getBoundingClientRect().top ?? Infinity) <= line) low = center;
      else high = center - 1;
    }
    const ayah = Number(elements[low]?.dataset.quranAyah);
    if (ayah > 0) remember(ayah);
  });
}

async function loadChapter() {
  const current = ++request;
  referencePinned = false;
  chapter.value = undefined;
  activeVerse.value = undefined;
  if (!manifest.value) {
    status.value = indexStatus.value === "error" ? "error" : "loading";
    return;
  }
  if (!surah.value) { status.value = "missing"; return; }
  status.value = "loading";
  try {
    const content = await getQuranSurah(manifest.value, surah.value.id);
    if (current !== request) return;
    chapter.value = content;
    status.value = "ready";
    await nextTick();
    if (route.hash) moveToReference();
    else {
      window.scrollTo({ top: 0 });
      remember(1);
    }
  } catch {
    if (current === request) status.value = "error";
  }
}

watch([id, manifest, indexStatus], loadChapter, { immediate: true });
watch(() => route.hash, () => { void nextTick(moveToReference); });
watch(mode, async () => {
  const anchor = document.querySelector<HTMLElement>("[data-quran-ayah]:target");
  const current = anchor?.dataset.quranAyah;
  await nextTick();
  if (current) document.getElementById("ayah-" + current)?.scrollIntoView({ block: "start" });
});
function releaseReference() { referencePinned = false; }

onMounted(() => {
  readingEvents = new AbortController();
  const signal = readingEvents.signal;
  window.addEventListener("scroll", onScroll, { passive: true, signal });
  for (const name of ["wheel", "touchmove", "pointerdown"] as const) {
    window.addEventListener(name, releaseReference, { passive: true, signal });
  }
  window.addEventListener("keydown", (event) => {
    if (["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "].includes(event.key)) releaseReference();
  }, { signal });
});
onBeforeUnmount(() => {
  request++;
  readingEvents?.abort();
  cancelAnimationFrame(readingFrame);
});

function mark(verse: Verse) {
  const number = id.value + ":" + verse.id;
  toggleBookmark({ kind: "quran", id: number, label: (surah.value?.name ?? "Quran") + " · " + number,
    path: "/quran/" + id.value + "#ayah-" + verse.id, detail: verse.en.slice(0, 100) });
}

function follow(ayah: number | undefined) {
  activeVerse.value = ayah;
  if (ayah && settings.value.followAudio) {
    document.getElementById("ayah-" + ayah)?.scrollIntoView({ block: "center" });
  }
}

function retry() {
  if (manifest.value) void loadChapter();
  else void refreshIndex();
}
</script>

<template>
  <article class="page quran-reader">
    <header class="page-toolbar">
      <div class="breadcrumb"><NuxtLink to="/quran/1">Quran</NuxtLink><span aria-hidden="true">/</span><strong>{{ surah?.name ?? 'Reader' }}</strong></div>
      <div class="toolbar-actions">
        <button type="button" class="button icon" aria-label="Search the Quran" @click="openSearch?.()"><Search /></button>
        <NuxtLink v-if="saved.includes('quran')" class="button quran-download" to="/saved?view=downloads"><Check /><span>Downloaded</span></NuxtLink>
        <button v-else class="button quran-download" type="button" title="Save the full Quran for offline reading (about 16 MB)" :aria-label="progress.quran ? 'Downloading Quran' : 'Download Quran'" :disabled="!pack || !!progress.quran" @click="pack && download(pack.id, pack.urls)">
          <Download /><span v-if="progress.quran">{{ progress.quran.loaded }}/{{ progress.quran.total }}</span><span v-else>Download<span class="download-what"> Quran</span></span>
        </button>
        <button type="button" class="button icon" aria-label="Reading settings" @click="openSettings?.()"><Type /></button>
      </div>
    </header>
    <p v-if="downloadError" class="notice warning quran-status" role="alert">{{ downloadError }}</p>
    <p v-if="progress.quran" class="sr-only" role="status">Downloaded {{ progress.quran.loaded }} of {{ progress.quran.total }} surahs</p>
    <div v-if="status === 'loading'" class="spinner" role="status">Opening Quran…</div>
    <div v-else-if="status === 'missing'" class="notice quran-status">
      <p>This surah number is unavailable.</p><NuxtLink class="button" to="/quran/1">Open Al-Fatihah</NuxtLink>
    </div>
    <div v-else-if="status === 'error'" class="notice quran-status" role="alert">
      <p>This surah isn’t available on this device. Reconnect to open it or download the Quran to read offline.</p>
      <button type="button" class="button" @click="retry">Try again</button>
    </div>
    <template v-else-if="surah && chapter">
      <div class="reader-paper">
        <header class="surah-heading">
          <span class="surah-number">{{ surah.id }}</span>
          <h1>{{ surah.name }}</h1>
          <p>{{ surah.english }} <span aria-hidden="true">·</span> {{ surah.verseCount }} verses</p>
          <div class="reader-controls">
            <div class="segment" aria-label="Reading layout">
              <button type="button" :aria-pressed="mode === 'verses'" @click="mode = 'verses'">Verses</button>
              <button type="button" :aria-pressed="mode === 'arabic'" @click="mode = 'arabic'">Arabic</button>
              <button type="button" :aria-pressed="mode === 'memorise'" @click="mode = 'memorise'">Memorise</button>
            </div>
            <div v-if="mode !== 'arabic'" class="reading-languages" aria-label="Show translations">
              <button class="chip" type="button" lang="bn" :aria-pressed="settings.showBengali" @click="changeSettings({ showBengali: !settings.showBengali })">বাংলা</button>
              <button class="chip" type="button" :aria-pressed="settings.showEnglish" @click="changeSettings({ showEnglish: !settings.showEnglish })">English</button>
            </div>
            <div v-if="mode === 'memorise'" class="memorise-summary">
              <p>{{ memorisedCount }} of {{ surah.verseCount }} verses memorised. Tap hidden text to reveal it.</p>
              <button type="button" class="button" @click="memoriseRound++">Hide all verses</button>
            </div>
          </div>
        </header>
        <QuranAudio ref="audio" :surah="id" :verse-count="surah.verseCount" @active="follow" />
        <p v-if="chapter.bismillah" class="verse-ar bismillah" lang="ar" dir="rtl">{{ chapter.bismillah }}</p>
        <div v-if="mode !== 'arabic'" class="verse-list">
          <section v-for="verse in chapter.verses" :id="'ayah-' + verse.id" :key="verse.id" :data-quran-ayah="verse.id" class="verse-entry" :class="{ 'active-verse': activeVerse === verse.id }" :aria-label="'Ayah ' + verse.id">
            <div class="verse-line">
              <div class="verse-actions">
                <NuxtLink class="ayah-number" :to="'/quran/' + id + '#ayah-' + verse.id" :aria-label="'Link to verse ' + id + ':' + verse.id">{{ verse.id }}</NuxtLink>
                <button type="button" class="button icon verse-icon" :aria-label="'Bookmark verse ' + id + ':' + verse.id" :aria-pressed="isBookmarked('quran', id + ':' + verse.id)" @click="mark(verse)"><Bookmark :fill="isBookmarked('quran', id + ':' + verse.id) ? 'currentColor' : 'none'" /></button>
                <button type="button" class="button icon verse-icon play-verse" :aria-label="'Play verse ' + id + ':' + verse.id" @click="audio?.playVerse(verse.id)"><Play /></button>
              </div>
              <MemoriseVerse v-if="mode === 'memorise'" :key="memoriseRound" :text="verse.ar" :reference="id + ':' + verse.id" :memorised="memorisedVerses.has(id + ':' + verse.id)" @toggle-memorised="toggleMemorised(id + ':' + verse.id)" />
              <p v-else class="verse-ar" lang="ar" dir="rtl">{{ verse.ar }}</p>
            </div>
            <div v-if="settings.showBengali" class="translation-row">
              <span class="language-name" lang="bn">বাংলা</span><div><p class="translation" lang="bn" dir="ltr">{{ plainNotes(verse.bn) }}</p><details v-if="verse.bnNotes" class="verse-note"><summary lang="bn">টীকা</summary><p lang="bn">{{ plainNotes(verse.bnNotes) }}</p></details></div>
            </div>
            <div v-if="settings.showEnglish" class="translation-row">
              <span class="language-name">English</span><div><p class="translation" lang="en" dir="ltr">{{ plainNotes(verse.en) }}</p><details v-if="verse.enNotes" class="verse-note"><summary>Translation notes</summary><p>{{ plainNotes(verse.enNotes) }}</p></details></div>
            </div>
          </section>
        </div>
        <p v-else class="verse-ar continuous-reading" lang="ar" dir="rtl">
          <span v-for="verse in chapter.verses" :id="'ayah-' + verse.id" :key="verse.id" :data-quran-ayah="verse.id" :class="{ 'active-verse': activeVerse === verse.id }">{{ verse.ar }} <b class="continuous-verse-number">{{ verse.id }}</b>{{ ' ' }}</span>
        </p>
        <footer class="chapter-nav">
          <NuxtLink v-if="id > 1" class="button" :to="'/quran/' + (id - 1)"><ArrowLeft /> Previous surah</NuxtLink>
          <NuxtLink v-if="id < 114" class="button" :to="'/quran/' + (id + 1)">Next surah <ArrowRight /></NuxtLink>
          <NuxtLink to="/sources" class="edition-link">Text and translation sources</NuxtLink>
        </footer>
      </div>
    </template>
  </article>
</template>

<style scoped>
.quran-status { margin-top: 15px; }
.surah-heading { padding-block: 33px 24px; text-align: center; }
.surah-number { display: inline-flex; justify-content:center; align-items:center; min-width: 48px; min-height: 29px; padding: 2px 11px; color: var(--amber-ink); background: var(--badge); border: 1px solid var(--amber); border-radius: 999px; font-weight: 550; }
.surah-heading h1 { margin-top: 11px; overflow-wrap: anywhere; font: 400 clamp(53px, 6.35vw, 98px)/.98 var(--serif); letter-spacing: -.022em; }
.surah-heading p { margin-top: 9px; color: var(--muted); font-size: clamp(15px, 1.55vw, 21px); }
.reader-controls { display: grid; justify-items: center; gap: 11px; margin-top: 21px; }
.reader-controls .segment { min-width: 210px; border-radius: 999px; }
.reader-controls .segment button { flex: 1; min-width: 96px; border-radius: 999px; }
.reading-languages { display: flex; gap: 7px; }
.memorise-summary { display: grid; justify-items: center; gap: 9px; }
.surah-heading .memorise-summary p { margin-top: 0; font-size: 14px; }
.audio-panel { display: flex; align-items:center; justify-content:center; flex-wrap:wrap; gap: 8px; margin: 0 0 18px; color: var(--muted); font-size: 12px; }
:deep(.audio-panel p) { margin:0; }
:deep(.audio-panel .audio-error) { flex-basis: 100%; text-align:center; }
:deep(.audio-panel .button) { min-height: 32px; min-width: 32px; border-radius: 999px; }
.bismillah { text-align: center; margin-bottom: 12px; font-size: calc(var(--arabic-size) * .88); }
.verse-entry { padding: 20px 0 22px; border-top: 1px solid var(--line); scroll-margin-top: 24px; }
.verse-entry.active-verse, .verse-entry:target { border-top-color: var(--amber); }
.verse-line { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items:start; gap: 18px; }
.verse-actions { display: flex; align-items:center; gap: 3px; padding-top: 12px; }
.ayah-number { color: var(--amber-ink); border: 1px solid var(--amber); border-radius: 50%; min-width: 35px; min-height: 35px; display: inline-flex; align-items:center; justify-content:center; text-decoration:none; font-variant-numeric: tabular-nums; font-size: 12px; }
.verse-icon { min-width: 34px; min-height: 34px; border-color: transparent; }
.verse-icon[aria-pressed="true"] { color: var(--green); background: var(--selection); }
.play-verse { border-radius: 50%; }
.translation-row { display: grid; grid-template-columns: 70px minmax(0,1fr); gap: 11px; align-items:start; margin-top: 9px; }
.language-name { justify-self: start; padding: 3px 7px; border-radius: 4px; color: var(--green); background: var(--selection); font-size: 11px; font-weight: 580; }
.language-name[lang="bn"] { font-size: 14px; padding-block: 1px; }
.verse-note { font-size: 13px; color: var(--muted); margin-top: 5px; }
.verse-note p { white-space: pre-wrap; padding: 6px 0; overflow-wrap:anywhere; }
.continuous-reading { padding-block: 19px 25px; border-top: 1px solid var(--line); text-align: justify; text-align-last: right; }
.continuous-reading span { scroll-margin-top: 55px; }
.continuous-reading .active-verse, .continuous-reading span:target { background: var(--selection); }
.continuous-verse-number { display: inline-block; vertical-align: middle; border: 1px solid var(--amber); color: var(--amber-ink); min-width: 23px; padding: 2px 4px; border-radius: 999px; text-align: center; font: 400 12px/1.3 var(--sans); }
.chapter-nav { display: flex; align-items: center; flex-wrap: wrap; gap: 9px; border-top: 1px solid var(--line); padding-top: 18px; }
.edition-link { font-size: 12px; margin-left: auto; }
@media (max-width: 600px) {
  .surah-heading { padding-top: 26px; }
  .verse-line { display: flex; flex-direction: column-reverse; align-items:stretch; gap: 4px; }
  .verse-actions { padding: 1px 0 5px; }
  .quran-reader :deep(.verse-ar) { font-size: calc(var(--arabic-size) * .82); }
  .quran-download { white-space: nowrap; }
  .download-what { display: none; }
  .translation-row { grid-template-columns: 1fr; gap: 5px; margin-top: 11px; }
}
</style>
