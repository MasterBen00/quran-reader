<script setup lang="ts">
import { ArrowUpRight, Bookmark, BookOpen, Download, Trash2 } from "@lucide/vue";
import { getHadithManifest, type QuranManifest } from "~/utils/content";

import { parseReadingBackup, type ReadingBackup } from "~/utils/reading-backup";

const { bookmarks, lastQuran, lastHadith, toggleBookmark, settings, restoreBackup, memorised } = useReadingState();
const { saved, progress, error, remove } = useDownloads();
const { data: quran } = useNuxtData<QuranManifest>("quran-index");
const { data: hadith } = useAsyncData("hadith-index", getHadithManifest, { lazy: true, server: false });
const tab = ref<"bookmarks" | "downloads">("bookmarks");
const removing = ref<string>();
const route = useRoute();
watch(() => route.query.view, (view) => { tab.value = view === "downloads" ? "downloads" : "bookmarks"; }, { immediate: true });
const backup = ref<ReadingBackup>();
const backupMessage = ref('');
let selection = 0;

function downloadBackup() {
  const data: ReadingBackup = { version: 1, bookmarks: bookmarks.value, quran: lastQuran.value, hadith: lastHadith.value, settings: settings.value, memorised: memorised.value };
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'quran-hadith-reading-backup.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function readBackup(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  const request = ++selection;
  backup.value = undefined;
  backupMessage.value = '';
  try {
    if (file.size > 2_000_000) throw new Error('File too large');
    const parsed = parseReadingBackup(await file.text());
    if (request === selection) backup.value = parsed;
  } catch {
    if (request === selection) backupMessage.value = 'Choose a valid Quran & Hadith reading backup under 2 MB.';
  }
}

function applyBackup() {
  if (!backup.value) return;
  const before = memorised.value.length;
  const added = restoreBackup(backup.value);
  const verses = memorised.value.length - before;
  backupMessage.value = `Backup imported. ${added} new bookmark${added === 1 ? '' : 's'} added.`;
  if (verses) backupMessage.value += ` ${verses} memorised verse${verses === 1 ? '' : 's'} added.`;
  backup.value = undefined;
}

const downloads = computed(() => saved.value.map((id) => {
  const collection = hadith.value?.collections.find((item) => "hadith-" + item.id === id);
  const title = id === "quran" ? "The Quran" : collection?.title ?? "Hadith collection";
  const detail = id === "quran" ? (quran.value?.surahs.length ?? 114) + " surahs · Arabic, Bengali, English" :
    collection ? collection.count.toLocaleString() + " narrations" : "Saved on this device";
  return { id, title, detail, path: id === "quran" ? "/quran/1" : collection?.books[0] ? "/hadith/" + collection.id + "/" + collection.books[0].id : "/hadith" };
}));

useHead({ title: "Saved · Quran & Hadith" });

async function removeDownload(id: string) {
  await remove(id);
  removing.value = undefined;
}
</script>

<template>
  <section class="page saved-page">
    <header class="page-toolbar"><div class="breadcrumb"><NuxtLink to="/quran/1">Quran &amp; Hadith</NuxtLink><span aria-hidden="true">/</span><strong>Saved</strong></div></header>
    <header class="page-heading"><h1>Saved</h1><p>Your bookmarks, reading position, and offline downloads.</p></header>

    <details class="reading-backup">
      <summary>Reading backup</summary>
      <p>Transfer bookmarks, memorised verses, reading positions, and settings to another device.</p>
      <button type="button" class="button" @click="downloadBackup">Download backup</button>
      <label>Import backup <input type="file" accept=".json,application/json" @change="readBackup"></label>
      <div v-if="backup" class="notice">
        <p>{{ backup.bookmarks.length }} bookmarks · {{ backup.settings.theme }} theme</p>
        <p v-if="backup.quran">Quran position · {{ backup.quran.label }} {{ backup.quran.surah }}:{{ backup.quran.ayah }}</p>
        <p v-if="backup.hadith">Hadith position · {{ backup.hadith.label }}</p>
        <p v-if="backup.memorised?.length">{{ backup.memorised.length }} memorised verses</p>
        <p>Import merges bookmarks and memorised verses and applies the settings and reading positions in the file.</p>
        <button type="button" class="button primary" @click="applyBackup">Import reading backup</button>
        <button type="button" class="button" @click="backup = undefined">Cancel</button>
      </div>
      <p v-if="backupMessage" role="status">{{ backupMessage }}</p>
    </details>

    <section v-if="lastQuran || lastHadith" class="resume-choices" aria-label="Continue reading">
      <NuxtLink v-if="lastQuran" class="resume-card" :to="'/quran/' + lastQuran.surah + '#ayah-' + lastQuran.ayah">
        <BookOpen aria-hidden="true" /><span><small>Continue Quran</small><strong>{{ lastQuran.label }} · {{ lastQuran.surah }}:{{ lastQuran.ayah }}</strong></span><ArrowUpRight aria-hidden="true" />
      </NuxtLink>
      <NuxtLink v-if="lastHadith" class="resume-card" :to="'/hadith/' + lastHadith.collection + '/' + lastHadith.book + '#hadith-' + lastHadith.hadith">
        <BookOpen aria-hidden="true" /><span><small>Continue Hadith</small><strong>{{ lastHadith.label }}</strong></span><ArrowUpRight aria-hidden="true" />
      </NuxtLink>
    </section>

    <div class="segment saved-tabs" aria-label="Saved content">
      <button type="button" :aria-pressed="tab === 'bookmarks'" @click="tab = 'bookmarks'"><Bookmark :size="15" /> Bookmarks</button>
      <button type="button" :aria-pressed="tab === 'downloads'" @click="tab = 'downloads'"><Download :size="15" /> Downloads</button>
    </div>

    <section v-if="tab === 'bookmarks'" aria-label="Bookmarks">
      <p v-if="!bookmarks.length" class="notice">Bookmark a verse or Hadith to find it here.</p>
      <ul v-else class="saved-list">
        <li v-for="mark in bookmarks" :key="mark.kind + mark.id">
          <NuxtLink :to="mark.path"><strong>{{ mark.label }}</strong><span v-if="mark.detail">{{ mark.detail }}</span></NuxtLink>
          <button type="button" class="button icon" :aria-label="'Remove bookmark ' + mark.label" @click="toggleBookmark(mark)"><Trash2 /></button>
        </li>
      </ul>
    </section>

    <section v-else aria-label="Downloads">
      <p v-if="error" class="notice warning" role="alert">{{ error }}</p>
      <p v-if="!downloads.length" class="notice">Download the Quran or a Hadith collection to start reading offline.</p>
      <ul v-else class="saved-list">
        <li v-for="item in downloads" :key="item.id">
          <NuxtLink :to="item.path"><strong>{{ item.title }}</strong><span>{{ item.detail }}</span></NuxtLink>
          <div v-if="removing === item.id" class="remove-actions">
            <button type="button" class="button" @click="removing = undefined">Cancel</button>
            <button type="button" class="button primary" @click="removeDownload(item.id)">Remove download</button>
          </div>
          <button v-else type="button" class="button icon" :disabled="!!progress[item.id]" :aria-label="'Remove offline copy of ' + item.title" @click="removing = item.id"><Trash2 /></button>
        </li>
      </ul>
    </section>
  </section>
</template>

<style scoped>
.reading-backup { margin-bottom: 21px; }
.reading-backup summary { cursor: pointer; font-weight: 600; }
.reading-backup label { display: block; margin-block: 10px; }
.reading-backup label input { display: block; max-width: 100%; }
.saved-page { max-width: 1120px; }
.resume-choices { display: grid; grid-template-columns: repeat(auto-fit,minmax(min(100%, 250px),1fr)); gap: 12px; margin-bottom: 21px; }
.resume-card { display: grid; grid-template-columns: 20px minmax(0,1fr) 16px; gap: 10px; align-items:center; min-height: 69px; padding: 12px; border: 1px solid var(--line); border-radius: 9px; color: var(--ink); background: var(--selection); text-decoration: none; }
.resume-card svg { width: 17px; height: 17px; }
.resume-card small, .resume-card strong { display: block; }
.resume-card small { color: var(--muted); }
.saved-tabs { margin-bottom: 13px; }
.saved-tabs button { display: inline-flex; gap: 7px; align-items: center; }
.saved-list { list-style:none; padding:0; margin:0; }
.saved-list li { display:flex; align-items:center; justify-content:space-between; gap: 12px; min-height: 65px; padding: 10px 0; border-bottom:1px solid var(--line); }
.saved-list a { text-decoration:none; }
.saved-list a span { display:block; color:var(--muted); font-size:13px; }
.remove-actions { display:flex; gap: 5px; flex-wrap:wrap; justify-content:flex-end; }
</style>
