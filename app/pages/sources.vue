<script setup lang="ts">
import { ArrowUpRight } from "@lucide/vue";
import { getHadithManifest, type QuranManifest } from "~/utils/content";

const { data: quran } = useNuxtData<QuranManifest>("quran-index");
const { data: hadith } = useAsyncData("hadith-index", getHadithManifest, { lazy: true, server: false });
useHead({ title: "Sources · Quran & Hadith" });
</script>

<template>
  <section class="page source-page">
    <header class="page-toolbar"><div class="breadcrumb"><NuxtLink to="/quran/1">Quran &amp; Hadith</NuxtLink><span aria-hidden="true">/</span><strong>Sources</strong></div></header>
    <header class="page-heading"><h1>Sources</h1><p>Editions, translations, and recitations used in the app.</p></header>
    <section class="works" aria-labelledby="quran-sources">
      <h2 id="quran-sources">Quran editions</h2>
      <ul>
        <li v-for="source in quran?.sources ?? []" :key="source.name">
          <a :href="source.url" target="_blank" rel="noreferrer">{{ source.name }} <ArrowUpRight :size="14" /></a>
          <p v-if="source.version || source.license">{{ [source.version, source.license].filter(Boolean).join(' · ') }}</p>
        </li>
      </ul>
      <p class="fine-print">Tanzil Quran Text © 2007–2026 Tanzil Project. The Uthmani text is displayed verbatim. <a href="https://tanzil.net/updates/" target="_blank" rel="noreferrer">Tanzil text updates</a></p>
    </section>
    <section class="works" aria-labelledby="hadith-sources">
      <h2 id="hadith-sources">Hadith editions</h2>
      <ul>
        <li v-for="entry in hadith?.collections ?? []" :key="entry.id">
          <a :href="entry.source.url" target="_blank" rel="noreferrer">{{ entry.title }} · {{ entry.source.name }} <ArrowUpRight :size="14" /></a>
          <p v-if="entry.source.version || entry.source.license">{{ [entry.source.version, entry.source.license].filter(Boolean).join(' · ') }}</p>
        </li>
      </ul>
    </section>
    <section class="works" aria-labelledby="audio-sources">
      <h2 id="audio-sources">Recitation</h2>
      <p>Ahmad bin Ali Al-Ajmi · Hafs ʿan ʿAsim</p>
      <a href="https://www.mp3quran.net/eng/api" target="_blank" rel="noreferrer">MP3 Quran audio and verse timings <ArrowUpRight :size="14" /></a>
    </section>
  </section>
</template>

<style scoped>
.source-page { max-width: 1000px; }
.works { border-top: 1px solid var(--line); padding: 18px 0 22px; }
.works h2 { font: 400 36px/1.1 var(--serif); margin-bottom: 7px; }
.works ul { list-style: none; margin: 0; padding:0; }
.works li { padding-block: 8px; }
.works a { display:inline-flex; align-items:center; gap: 4px; }
.works li p, .fine-print { color:var(--muted); font-size:13px; overflow-wrap:anywhere; }
.fine-print { margin-top:8px; }
</style>
