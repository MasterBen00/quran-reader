<script setup lang="ts">
import { ArrowDown, ArrowRight, BookOpen, Search, X } from '@lucide/vue';
import {
  getHadithChapter, getHadithManifest, type HadithBook, type HadithRecord,
} from '~/utils/content';
import { createHadithMatcher, hadithPath } from '~/utils/hadith';
import '~/assets/hadith.css';

useHead({ title: 'Hadith library · Quran & Hadith' });

const { data: manifest, error: manifestError, refresh } = useAsyncData('hadith-manifest', getHadithManifest);
const { error: downloadError } = useDownloads();
const { lastHadith, settings } = useReadingState();
const collections = computed(() => manifest.value?.collections ?? []);
const traditionalCollections = computed(() => collections.value.filter((collection) => collection.id !== 'hadeethenc'));
const encyclopedia = computed(() => collections.value.find((collection) => collection.id === 'hadeethenc'));

interface Match { book: HadithBook; hadith: HadithRecord }
interface SearchResults {
  collectionId: string;
  collectionTitle: string;
  query: string;
  matches: Match[];
  total: number;
  unavailable: number;
}

const searchCollection = ref('');
const searchQuery = ref('');
const searching = ref(false);
const searchResults = shallowRef<SearchResults>();
const resultLimit = 32;
let searchRevision = 0;

function clearSearch() {
  searchRevision++;
  searching.value = false;
  searchResults.value = undefined;
}

async function runSearch() {
  const index = manifest.value;
  const collection = collections.value.find(({ id }) => id === searchCollection.value);
  const query = searchQuery.value.trim();
  if (!index || !collection || !query) return;

  const revision = ++searchRevision;
  const matches: Match[] = [];
  const matchesQuery = createHadithMatcher(query);
  let unavailable = 0;
  let total = 0;
  searching.value = true;
  searchResults.value = undefined;

  for (let start = 0; start < collection.books.length; start += 6) {
    const books = collection.books.slice(start, start + 6);
    const chapters = await Promise.allSettled(books.map((book) => getHadithChapter(index, collection.id, book.id)));
    if (revision !== searchRevision) return;

    for (const [position, chapter] of chapters.entries()) {
      if (chapter.status === 'rejected') {
        unavailable++;
        continue;
      }
      const book = books[position]!;
      for (const hadith of chapter.value.hadiths) {
        if (!matchesQuery(hadith)) continue;
        total++;
        if (matches.length < resultLimit) matches.push({ book, hadith });
      }
    }
  }

  searchResults.value = { collectionId: collection.id, collectionTitle: collection.title, query, matches, total, unavailable };
  searching.value = false;
}

function preview(hadith: HadithRecord) {
  if (settings.value.showBengali && hadith.bn) return { lang: 'bn', text: hadith.titleBn || hadith.bn };
  if (settings.value.showEnglish && hadith.en) return { lang: 'en', text: hadith.title || hadith.en };
  return { lang: 'ar', text: hadith.titleAr || hadith.ar };
}

onBeforeUnmount(clearSearch);
</script>

<template>
  <div class="page hadith-library">
    <div class="page-toolbar">
      <nav class="breadcrumb" aria-label="Breadcrumb"><strong>Hadith library</strong></nav>
      <NuxtLink
        v-if="lastHadith"
        :to="hadithPath(lastHadith.collection, lastHadith.book, lastHadith.hadith)"
        class="button"
      >
        <BookOpen aria-hidden="true" /> Resume reading <ArrowRight aria-hidden="true" />
      </NuxtLink>
    </div>

    <header class="hadith-library-hero">
      <div>
        <h1>Hadith library</h1>
        <p>Browse the Six Books in Arabic and read selected narrations with Bengali and English translations.</p>
      </div>
      <span class="hadith-hero-arabic" lang="ar" dir="rtl" aria-hidden="true">الحديث</span>
    </header>

    <div v-if="manifestError" class="notice" role="alert">
      <p>{{ manifestError.message }}</p>
      <button type="button" class="button" @click="refresh()">Retry</button>
    </div>
    <p v-else-if="!manifest" class="spinner" role="status">Loading the Hadith library…</p>

    <template v-else>
      <section class="hadith-library-search" aria-labelledby="hadith-search-title">
        <div class="hadith-section-heading">
          <h2 id="hadith-search-title">Find a narration</h2>
          <a v-if="encyclopedia" class="hadith-section-link" href="#hadith-encyclopedia">
            Translated selections <ArrowDown aria-hidden="true" />
          </a>
        </div>
        <form class="hadith-search-form" @submit.prevent="runSearch">
          <label>
            <span class="sr-only">Collection to search</span>
            <select v-model="searchCollection" class="input" @change="clearSearch">
              <option disabled value="">Choose a collection</option>
              <option v-for="collection in collections" :key="collection.id" :value="collection.id">{{ collection.title }}</option>
            </select>
          </label>
          <label>
            <span class="sr-only">Hadith number or search terms</span>
            <input v-model="searchQuery" class="input" type="search" placeholder="Hadith number or search terms" />
          </label>
          <button type="submit" class="button primary" :disabled="searching || !searchCollection || !searchQuery.trim()">
            <Search aria-hidden="true" /> Search
          </button>
        </form>
        <p v-if="searching" class="spinner" role="status">Searching the collection…</p>
        <div v-if="searchResults" class="hadith-search-results">
          <div class="hadith-search-summary">
            <p role="status">
              {{ searchResults.total.toLocaleString('en') }} {{ searchResults.total === 1 ? 'match' : 'matches' }} for “{{ searchResults.query }}”
              in {{ searchResults.collectionTitle }}.
              <template v-if="searchResults.total > resultLimit"> Showing the first {{ resultLimit }}.</template>
            </p>
            <button class="button icon" type="button" aria-label="Clear search results" @click="clearSearch">
              <X aria-hidden="true" />
            </button>
          </div>
          <p v-if="searchResults.unavailable" class="notice">
            {{ searchResults.unavailable }} {{ searchResults.unavailable === 1 ? 'book was' : 'books were' }} unavailable.
            Reconnect or download this collection to search every book.
          </p>
          <ul v-if="searchResults.matches.length" class="search-results">
            <li v-for="{ book, hadith } in searchResults.matches" :key="`${book.id}-${hadith.id}`">
              <NuxtLink :to="hadithPath(searchResults.collectionId, book.id, hadith.id)">
                <strong>{{ hadith.number ? `Hadith ${hadith.number}` : 'Unnumbered narration' }}</strong>
                <span class="hadith-result-book" :lang="book.title === book.titleAr ? 'ar' : 'en'" dir="auto">{{ book.title }}</span>
                <p class="hadith-result-preview" :lang="preview(hadith).lang" :dir="preview(hadith).lang === 'ar' ? 'rtl' : 'ltr'">
                  {{ preview(hadith).text }}
                </p>
              </NuxtLink>
            </li>
          </ul>
        </div>
      </section>

      <p v-if="downloadError" class="notice" role="alert">{{ downloadError }}</p>

      <section v-if="traditionalCollections.length" aria-labelledby="hadith-collections-title">
        <div class="hadith-section-heading">
          <div>
            <h2 id="hadith-collections-title">The Six Books</h2>
            <p>Classical Arabic editions</p>
          </div>
        </div>
        <div class="hadith-collection-grid">
          <HadithCollectionCard
            v-for="collection in traditionalCollections"
            :key="collection.id"
            :collection="collection"
            :manifest="manifest"
          />
        </div>
      </section>

      <section v-if="encyclopedia" id="hadith-encyclopedia" class="hadith-encyclopedia" aria-labelledby="hadith-encyclopedia-title">
        <div class="hadith-section-heading">
          <div>
            <h2 id="hadith-encyclopedia-title">Hadith encyclopedia</h2>
            <p>Selected narrations, translated and explained by HadeethEnc</p>
          </div>
        </div>
        <HadithCollectionCard :collection="encyclopedia" :manifest="manifest" anthology />
      </section>
    </template>
  </div>
</template>
