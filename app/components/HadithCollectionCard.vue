<script setup lang="ts">
import { ArrowUpRight, BookOpen, Check, ChevronDown, Download, LibraryBig } from '@lucide/vue';
import { hadithPack, type HadithCollection, type HadithManifest } from '~/utils/content';
import { hadithPath } from '~/utils/hadith';

const props = defineProps<{ collection: HadithCollection; manifest: HadithManifest; anthology?: boolean }>();
const { saved, progress, download, remove } = useDownloads();
const pack = computed(() => hadithPack(props.manifest, props.collection));
const downloadProgress = computed(() => progress.value[pack.value.id]);
const isSaved = computed(() => saved.value.includes(pack.value.id));
const downloadSize = computed(() => {
  const bytes = props.collection.bytes;
  if (!bytes) return '';
  return bytes >= 1_000_000 ? `${(bytes / 1_000_000).toFixed(1)} MB` : `${Math.ceil(bytes / 1_000)} KB`;
});
const languageNames: Record<string, string> = { ar: 'Arabic', bn: 'Bengali', en: 'English' };
</script>

<template>
  <article :id="`collection-${collection.id}`" class="hadith-collection" :class="{ 'is-anthology': anthology }">
    <div class="hadith-collection-header">
      <span class="hadith-collection-icon" aria-hidden="true">
        <LibraryBig v-if="anthology" />
        <BookOpen v-else />
      </span>
      <span v-if="collection.titleAr" class="hadith-collection-ar" lang="ar" dir="rtl">{{ collection.titleAr }}</span>
    </div>
    <h3>{{ collection.title }}</h3>
    <p v-if="collection.description" class="hadith-collection-description">{{ collection.description }}</p>
    <p class="hadith-collection-count">
      {{ collection.count.toLocaleString('en') }} narrations <span aria-hidden="true">·</span> {{ collection.books.length }} {{ collection.books.length === 1 ? 'book' : 'books' }}
    </p>
    <ul class="hadith-language-list" aria-label="Available reading languages">
      <li v-for="language in collection.languages" :key="language">{{ languageNames[language] ?? language }}</li>
    </ul>
    <p class="hadith-source-caption">
      <a :href="collection.source.url" target="_blank" rel="noopener">{{ collection.source.name }}</a>
      <span v-if="collection.source.version"> · {{ collection.source.version }}</span>
    </p>
    <div class="hadith-collection-actions">
      <NuxtLink
        v-if="collection.books[0]"
        :to="hadithPath(collection.id, collection.books[0].id)"
        class="button primary"
      >
        Read <ArrowUpRight aria-hidden="true" />
      </NuxtLink>
      <button
        v-if="collection.downloadable !== false && collection.books.length && !isSaved"
        type="button"
        class="button"
        :disabled="!!downloadProgress"
        @click="download(pack.id, pack.urls)"
      >
        <Download aria-hidden="true" />
        {{ downloadProgress ? `Saving ${downloadProgress.loaded}/${downloadProgress.total}` : 'Download' }}
        <small v-if="!downloadProgress && downloadSize">{{ downloadSize }}</small>
      </button>
      <template v-if="isSaved">
        <span class="hadith-offline-label"><Check aria-hidden="true" /> Available offline</span>
        <button type="button" class="button" @click="remove(pack.id)">Remove download</button>
      </template>
    </div>
    <progress
      v-if="downloadProgress"
      class="hadith-progress"
      :aria-label="`Download progress for ${collection.title}`"
      :value="downloadProgress.loaded"
      :max="downloadProgress.total"
    />
    <details v-if="collection.books.length" class="hadith-collection-books">
      <summary>Browse books <ChevronDown aria-hidden="true" /></summary>
      <HadithBookList :collection-id="collection.id" :books="collection.books" />
    </details>
    <p v-if="collection.externalEditions?.length" class="hadith-edition-links">
      <span>Publisher-hosted editions</span>
      <a
        v-for="edition in collection.externalEditions"
        :key="edition.url"
        :href="edition.url"
        :title="edition.name"
        target="_blank"
        rel="noopener"
      >{{ languageNames[edition.language] ?? edition.language }} <ArrowUpRight aria-hidden="true" /></a>
    </p>
    <p v-else-if="collection.externalUrl" class="hadith-edition-links">
      <a :href="collection.externalUrl" target="_blank" rel="noopener">Publisher’s edition <ArrowUpRight aria-hidden="true" /></a>
    </p>
  </article>
</template>
