<script setup lang="ts">
import { ArrowUpRight, Bookmark, BookOpen, Layers3, LibraryBig, Menu, Search, Settings, X } from "@lucide/vue";
import { foldSearch, getQuranManifest, parseReference } from "~/utils/content";

const route = useRoute();
const { settings, lastQuran } = useReadingState();
const { init } = useDownloads();
const { data: manifest, status } = useAsyncData("quran-index", getQuranManifest, { lazy: true, server: false });
const drawer = ref(false);
const railQuery = ref("");
const indexTab = ref<"surahs" | "juz">("surahs");
const settingsPanel = ref<{ open: () => void }>();
const searchPanel = ref<{ open: () => void }>();
const railClose = ref<HTMLButtonElement>();
const drawerButton = ref<HTMLButtonElement>();
const quranPage = computed(() => route.path.startsWith("/quran") || route.path === "/");
const activeSurah = computed(() => Number(route.params.surah) || 1);
const term = computed(() => foldSearch(railQuery.value));
const surahs = computed(() => manifest.value?.surahs.filter((surah) =>
  String(surah.id) === term.value || foldSearch([surah.name, surah.nameAr, surah.nameBn, surah.english].join(" ")).includes(term.value)) ?? []);
const juz = computed(() => manifest.value?.juz.filter(({ number }) => !term.value || String(number).startsWith(term.value)) ?? []);
const nav = [
  { label: "Quran", path: "/quran/1", start: "/quran", icon: BookOpen },
  { label: "Hadith", path: "/hadith", start: "/hadith", icon: LibraryBig },
  { label: "Saved", path: "/saved", start: "/saved", icon: Bookmark },
  { label: "Sources", path: "/sources", start: "/sources", icon: Layers3 },
];
const resumePath = computed(() => lastQuran.value ? "/quran/" + lastQuran.value.surah + "#ayah-" + lastQuran.value.ayah : undefined);
const colorByTheme = { light: "#faf8f1", sepia: "#f4e8d1", dark: "#1a211c" };

useHead(() => ({
  htmlAttrs: { "data-paper": settings.value.theme, style: "--arabic-size:" + settings.value.arabicSize + "px;--translation-size:" + settings.value.translationSize + "px" },
  meta: [{ name: "theme-color", content: colorByTheme[settings.value.theme] }],
}));

onMounted(() => { void init(); });
watch(() => route.fullPath, () => { drawer.value = false; });

function closeDrawer(restore = false) {
  drawer.value = false;
  if (restore) void nextTick(() => drawerButton.value?.focus());
}
function openDrawer() {
  drawer.value = true;
  void nextTick(() => railClose.value?.focus());
}
function openSettings() { closeDrawer(); settingsPanel.value?.open(); }
function openSearch() { closeDrawer(); searchPanel.value?.open(); }
function skipToReading() { document.getElementById("main")?.focus(); }
provide("open-reading-settings", openSettings);
provide("open-quran-search", openSearch);

async function goFromRail() {
  const reference = parseReference(railQuery.value);
  const target = manifest.value?.surahs.find(({ id }) => id === reference?.surah);
  if (reference && target && reference.ayah > 0 && reference.ayah <= target.verseCount) {
    await navigateTo("/quran/" + target.id + "#ayah-" + reference.ayah);
  } else if (indexTab.value === "surahs" && surahs.value.length === 1) {
    await navigateTo("/quran/" + surahs.value[0]?.id);
  } else {
    openSearch();
  }
}
</script>

<template>
  <a href="#main" class="skip-link" @click.prevent="skipToReading">Skip to reading</a>
  <div class="app-frame">
    <button v-if="drawer" type="button" class="rail-scrim is-open" aria-label="Close navigation" tabindex="-1" @click="closeDrawer(true)" />
    <aside id="navigation" class="site-rail" :class="{ 'is-open': drawer }" @keydown.esc="closeDrawer(true)">
      <div class="rail-top">
        <NuxtLink class="brand" to="/quran/1" @click="closeDrawer()"><img src="/icon.svg" width="39" height="39" alt="" /> Quran &amp; Hadith</NuxtLink>
        <button ref="railClose" type="button" class="button icon close-rail" aria-label="Close navigation" @click="closeDrawer(true)"><X /></button>
      </div>
      <nav class="rail-navigation" aria-label="Main navigation">
        <NuxtLink v-for="item in nav" :key="item.path" :to="item.path" :aria-current="(route.path.startsWith(item.start) || (route.path === '/' && item.start === '/quran')) ? 'page' : undefined" @click="closeDrawer()">
          <component :is="item.icon" aria-hidden="true" /> {{ item.label }}
        </NuxtLink>
      </nav>
      <section v-if="quranPage" class="rail-index" aria-label="Quran index">
        <form class="rail-filter" @submit.prevent="goFromRail">
          <Search aria-hidden="true" />
          <label class="sr-only" for="rail-filter">Find a surah or juz</label>
          <input id="rail-filter" v-model="railQuery" class="input" :placeholder="indexTab === 'surahs' ? 'Find a surah' : 'Find a juz'" maxlength="80" />
        </form>
        <div class="segment" aria-label="Browse the Quran">
          <button type="button" :aria-pressed="indexTab === 'surahs'" @click="indexTab = 'surahs'; railQuery = ''">Surahs</button>
          <button type="button" :aria-pressed="indexTab === 'juz'" @click="indexTab = 'juz'; railQuery = ''">Juz</button>
        </div>
        <NuxtLink v-if="resumePath" :to="resumePath" class="rail-resume" @click="closeDrawer()">Resume at {{ lastQuran?.surah }}:{{ lastQuran?.ayah }} <ArrowUpRight :size="14" /></NuxtLink>
        <p v-if="status === 'error'" class="page-eyebrow">The Quran index is unavailable.</p>
        <ul v-else-if="indexTab === 'surahs'" class="index-list">
          <li v-for="surah in surahs" :key="surah.id">
            <NuxtLink :to="'/quran/' + surah.id" :aria-current="surah.id === activeSurah ? 'page' : undefined" @click="closeDrawer()">
              <span>{{ surah.name }}</span><small>{{ surah.id }}</small>
            </NuxtLink>
          </li>
        </ul>
        <ul v-else class="index-list">
          <li v-for="part in juz" :key="part.number"><NuxtLink :to="'/quran/' + part.surah + '#ayah-' + part.ayah" @click="closeDrawer()">Juz {{ part.number }} <small>{{ part.surah }}:{{ part.ayah }}</small></NuxtLink></li>
        </ul>
      </section>
      <button type="button" class="rail-settings" @click="openSettings"><Settings aria-hidden="true" /> Reading settings</button>
    </aside>
    <div class="app-main">
      <header class="mobile-header">
        <button ref="drawerButton" type="button" class="button icon" aria-label="Open navigation" aria-controls="navigation" :aria-expanded="drawer" @click="openDrawer"><Menu /></button>
        <NuxtLink class="brand" to="/quran/1"><img src="/icon.svg" width="32" height="32" alt="" /> Quran &amp; Hadith</NuxtLink>
      </header>
      <main id="main" tabindex="-1"><NuxtPage /></main>
    </div>
  </div>
  <ReadingSettings ref="settingsPanel" />
  <QuranSearch ref="searchPanel" :manifest="manifest ?? undefined" />
</template>
