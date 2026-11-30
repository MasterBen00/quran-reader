<script setup lang="ts">
import { ArrowUpRight, Search, X } from "@lucide/vue";
import { foldSearch, getQuranSurah, parseReference, type QuranManifest } from "~/utils/content";

const props = defineProps<{ manifest?: QuranManifest }>();
const panel = ref<HTMLDialogElement>();
const query = ref("");
const busy = ref(false);
const message = ref("");
const hits = ref<{ label: string; path: string; excerpt?: string; language?: "ar" | "bn" | "en" }[]>([]);
let searchRequest = 0;
const route = useRoute();
watch(() => route.fullPath, () => panel.value?.close());

async function search() {
  const manifest = props.manifest;
  if (!manifest) return;
  const term = foldSearch(query.value);
  if (!term) return;
  const request = ++searchRequest;
  hits.value = [];
  message.value = "";
  const reference = parseReference(query.value);
  if (reference) {
    const surah = manifest.surahs.find(({ id }) => id === reference.surah);
    if (!surah || reference.ayah < 1 || reference.ayah > surah.verseCount) {
      message.value = "That Quran reference does not exist.";
      return;
    }
    panel.value?.close();
    await navigateTo("/quran/" + surah.id + "#ayah-" + reference.ayah);
    return;
  }
  if (term.length < 2) { message.value = "Enter at least two characters."; return; }
  busy.value = true;
  let unavailable = false;
  try {
    for (const surah of manifest.surahs) {
      if (foldSearch([surah.name, surah.nameAr, surah.nameBn, surah.english].join(" ")).includes(term)) {
        hits.value.push({ label: surah.id + " · " + surah.name, path: "/quran/" + surah.id });
      }
      if (hits.value.length >= 12) break;
    }
    for (let offset = 0; offset < manifest.surahs.length && hits.value.length < 12; offset += 8) {
      const chunk = manifest.surahs.slice(offset, offset + 8);
      const attempts = await Promise.allSettled(chunk.map((surah) => getQuranSurah(manifest, surah.id)));
      if (request !== searchRequest) return;
      for (const result of attempts) {
        if (result.status === "rejected") { unavailable = true; continue; }
        for (const verse of result.value.verses) {
          const language = (["bn", "en", "ar"] as const).find((key) => foldSearch(verse[key]).includes(term));
          if (!language) continue;
          const reference = result.value.id + ":" + verse.id;
          const excerpt = verse[language];
          hits.value.push({ label: reference, path: "/quran/" + result.value.id + "#ayah-" + verse.id, excerpt: excerpt.length > 170 ? excerpt.slice(0, 167) + "…" : excerpt, language });
          if (hits.value.length >= 12) break;
        }
        if (hits.value.length >= 12) break;
      }
    }
    if (!hits.value.length) message.value = unavailable ? "Download the Quran to search all verse text offline." : "No Quran matches found.";
  } finally {
    if (request === searchRequest) busy.value = false;
  }
}

function closeSearch() { searchRequest++; busy.value = false; }
defineExpose({ open: () => panel.value?.showModal() });
</script>

<template>
  <Teleport to="body">
    <dialog ref="panel" class="app-dialog" aria-labelledby="quran-search-title" @close="closeSearch">
      <header class="dialog-title"><h2 id="quran-search-title">Search the Quran</h2><form method="dialog"><button class="button icon" aria-label="Close search"><X /></button></form></header>
      <form class="search-row" @submit.prevent="search">
        <input v-model="query" class="input" maxlength="120" placeholder="Surah, verse text or 2:255" aria-label="Search the Quran" />
        <button class="button primary" type="submit" :disabled="busy || !manifest"><Search /> Search</button>
      </form>
      <p v-if="busy" class="spinner" role="status">Searching verses…</p>
      <p v-else-if="message" class="spinner" role="status">{{ message }}</p>
      <ul v-if="hits.length" class="search-results">
        <li v-for="hit in hits" :key="hit.path">
          <NuxtLink :to="hit.path" @click="panel?.close()">{{ hit.label }} <ArrowUpRight :size="12" aria-hidden="true" />
            <p v-if="hit.excerpt" :lang="hit.language" :dir="hit.language === 'ar' ? 'rtl' : 'ltr'">{{ hit.excerpt }}</p>
          </NuxtLink>
        </li>
      </ul>
    </dialog>
  </Teleport>
</template>
