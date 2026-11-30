<script setup lang="ts">
import { ArrowLeft, ArrowRight, BookOpen, List, Search, X } from '@lucide/vue';
import { foldSearch, getHadithChapter, getHadithManifest, type HadithChapter, type HadithRecord } from '~/utils/content';
import { createHadithMatcher, hadithPath } from '~/utils/hadith';
import '~/assets/hadith.css';

const route = useRoute();
const { settings, isBookmarked, toggleBookmark, setHadithPosition } = useReadingState();
const { data: manifest, error: manifestError, refresh } = useAsyncData('hadith-manifest', getHadithManifest);

const collectionId = computed(() => String(route.params.collection));
const bookId = computed(() => String(route.params.book));
const collection = computed(() => manifest.value?.collections.find(({ id }) => id === collectionId.value));
const anthology = computed(() => collectionId.value === 'hadeethenc');
const bookIndex = computed(() => collection.value?.books.findIndex(({ id }) => id === bookId.value) ?? -1);
const book = computed(() => collection.value?.books[bookIndex.value]);
const previousBook = computed(() => collection.value?.books[bookIndex.value - 1]);
const nextBook = computed(() => collection.value?.books[bookIndex.value + 1]);
const bookTitleArabic = computed(() => !!book.value?.titleAr && book.value.title === book.value.titleAr);
const libraryLink = computed(() => collection.value ? `/hadith#collection-${collection.value.id}` : '/hadith');

useHead(() => ({ title: collection.value ? `${collection.value.title} · Hadith library` : 'Hadith reader · Quran & Hadith' }));

const chapter = shallowRef<HadithChapter>();
const chapterError = ref('');
const retry = ref(0);
const filter = ref('');
const page = ref(1);
const missingReference = ref(false);
const pageSize = 20;
const bookFilter = ref('');
const navigationDialog = useTemplateRef<HTMLDialogElement>('navigationDialog');
const recordsRoot = useTemplateRef<HTMLElement>('recordsRoot');
let frame = 0;

const records = computed(() => chapter.value?.hadiths ?? []);
const matches = computed(() => {
  const query = filter.value.trim();
  return query ? records.value.filter(createHadithMatcher(query)) : records.value;
});
const pages = computed(() => Math.max(1, Math.ceil(matches.value.length / pageSize)));
const currentPage = computed(() => matches.value.slice((page.value - 1) * pageSize, page.value * pageSize));
const filteredBooks = computed(() => {
  const query = foldSearch(bookFilter.value);
  const books = collection.value?.books ?? [];
  return query ? books.filter((book) => foldSearch(`${book.id} ${book.title} ${book.titleAr ?? ''} ${book.titleBn ?? ''}`).includes(query)) : books;
});

watch([manifest, collection, book, retry], async ([index, currentCollection, currentBook], _, onCleanup) => {
  chapter.value = undefined;
  chapterError.value = '';
  filter.value = '';
  page.value = 1;
  missingReference.value = false;
  if (!index || !currentCollection || !currentBook) return;

  let current = true;
  onCleanup(() => { current = false; });
  try {
    const result = await getHadithChapter(index, currentCollection.id, currentBook.id);
    if (current) chapter.value = result;
  } catch (cause) {
    if (current) chapterError.value = cause instanceof Error ? cause.message : 'This book could not be opened.';
  }
}, { immediate: true });

function recordLabel(record: HadithRecord) {
  if (!record.number) return 'Unnumbered narration';
  return `${anthology.value ? 'Entry' : 'Hadith'} ${record.number}`;
}

function bookmarkId(record: HadithRecord) {
  return hadithPath(collectionId.value, bookId.value, record.id);
}

function saveBookmark(record: HadithRecord) {
  const path = bookmarkId(record);
  toggleBookmark({
    kind: 'hadith',
    id: path,
    label: `${collection.value?.title} · ${recordLabel(record)}`,
    path,
    detail: record.reference || book.value?.title,
  });
}

function remember(record: HadithRecord) {
  const title = collection.value?.title;
  if (!title) return;
  setHadithPosition({
    collection: collectionId.value,
    book: bookId.value,
    hadith: record.id,
    label: `${title} · ${recordLabel(record)}`,
  });
}

watch([chapter, () => route.hash], async ([currentChapter, hash], _, onCleanup) => {
  if (!currentChapter || currentChapter.collection !== collectionId.value || currentChapter.book !== bookId.value) return;

  let current = true;
  onCleanup(() => { current = false; });
  missingReference.value = false;
  if (!hash.startsWith('#hadith-')) {
    if (currentChapter.hadiths[0]) remember(currentChapter.hadiths[0]);
    return;
  }

  const id = hash.slice('#hadith-'.length);
  const index = currentChapter.hadiths.findIndex((record) => record.id === id);
  if (index === -1) {
    missingReference.value = true;
    return;
  }

  filter.value = '';
  page.value = Math.floor(index / pageSize) + 1;
  await nextTick();
  if (!current) return;
  const target = document.getElementById(`hadith-${id}`);
  if (target) {
    target.scrollIntoView({ block: 'start' });
    target.focus({ preventScroll: true });
    remember(currentChapter.hadiths[index]!);
  }
}, { flush: 'post' });

watch(collectionId, () => { bookFilter.value = ''; });

function trackReadingPosition() {
  if (frame || filter.value.trim() || !currentPage.value.length) return;
  frame = requestAnimationFrame(() => {
    frame = 0;
    if (filter.value.trim()) return;

    const readingLine = window.innerHeight * 0.25;
    let active: HadithRecord | undefined;
    for (const record of currentPage.value) {
      const element = document.getElementById(`hadith-${record.id}`);
      if (!element || element.getBoundingClientRect().top > readingLine) break;
      active = record;
    }
    if (active) remember(active);
  });
}

async function changePage(next: number) {
  page.value = next;
  await nextTick();
  recordsRoot.value?.scrollIntoView({ block: 'start' });
  recordsRoot.value?.focus({ preventScroll: true });
  if (!filter.value.trim() && currentPage.value[0]) remember(currentPage.value[0]);
}

function openBooks() { navigationDialog.value?.showModal(); }
function closeBooks() { navigationDialog.value?.close(); }

onMounted(() => window.addEventListener('scroll', trackReadingPosition, { passive: true }));
onBeforeUnmount(() => {
  window.removeEventListener('scroll', trackReadingPosition);
  cancelAnimationFrame(frame);
});
</script>

<template>
  <div class="page hadith-reader-page">
    <div class="page-toolbar">
      <nav class="breadcrumb hadith-reader-crumb" aria-label="Breadcrumb">
        <NuxtLink to="/hadith">Hadith library</NuxtLink>
        <template v-if="collection">
          <span aria-hidden="true">/</span>
          <NuxtLink :to="libraryLink">{{ collection.title }}</NuxtLink>
        </template>
      </nav>
      <div class="toolbar-actions">
        <button v-if="collection" class="button hadith-books-toggle" type="button" @click="openBooks">
          <List aria-hidden="true" /> Books
        </button>
      </div>
    </div>

    <div v-if="manifestError" class="notice hadith-reader-notice" role="alert">
      <p>{{ manifestError.message }}</p>
      <button type="button" class="button" @click="refresh()">Retry</button>
    </div>
    <p v-else-if="!manifest" class="spinner" role="status">Loading the Hadith library…</p>
    <div v-else-if="!collection || !book" class="notice hadith-reader-notice" role="alert">
      <p>This Hadith book could not be found.</p>
      <NuxtLink :to="libraryLink" class="button"><ArrowLeft aria-hidden="true" /> Browse the library</NuxtLink>
    </div>

    <template v-else>
      <header class="hadith-reader-heading">
        <p class="page-eyebrow">{{ anthology ? 'HadeethEnc · Translated selections' : `${collection.title} · Arabic print edition` }}</p>
        <h1 :lang="bookTitleArabic ? 'ar' : 'en'" :dir="bookTitleArabic ? 'rtl' : 'ltr'">{{ book.title }}</h1>
        <div class="hadith-reader-edition">
          <span>{{ book.count.toLocaleString('en') }} narrations</span>
          <a
            v-if="collection.source.edition && collection.source.editionUrl"
            :href="collection.source.editionUrl"
            target="_blank"
            rel="noopener"
            lang="ar"
            dir="rtl"
          >{{ collection.source.edition }}</a>
          <a v-else :href="collection.source.url" target="_blank" rel="noopener">{{ collection.source.name }}</a>
        </div>
      </header>

      <div class="hadith-reader-layout">
        <div class="hadith-reading-column">
          <div v-if="chapterError" class="notice" role="alert">
            <p>{{ chapterError }}</p>
            <button type="button" class="button" @click="retry++">Retry</button>
            <NuxtLink :to="libraryLink" class="button">Go to collection</NuxtLink>
          </div>
          <p v-else-if="!chapter" class="spinner" role="status">Loading this book…</p>
          <template v-else>
            <div v-if="missingReference" class="notice" role="alert">This narration could not be found in the book.</div>
            <div class="hadith-reader-tools">
              <label class="hadith-input-icon">
                <Search aria-hidden="true" />
                <span class="sr-only">Search this book</span>
                <input v-model="filter" type="search" class="input" placeholder="Search this book" @input="page = 1" />
              </label>
              <p v-if="filter.trim()" class="hadith-match-total" role="status">
                {{ matches.length }} {{ matches.length === 1 ? 'match' : 'matches' }}
              </p>
            </div>

            <section ref="recordsRoot" class="reader-paper hadith-record-list" tabindex="-1" aria-label="Narrations">
              <p v-if="!matches.length" class="notice">{{ filter.trim() ? 'No matching narrations in this book.' : 'No narrations in this book.' }}</p>
              <HadithRecordCard
                v-for="record in currentPage"
                :key="record.id"
                :collection="collection"
                :book-id="book.id"
                :record="record"
                :saved="isBookmarked('hadith', bookmarkId(record))"
                :show-bengali="settings.showBengali"
                :show-english="settings.showEnglish"
                @bookmark="saveBookmark(record)"
              />
            </section>

            <nav v-if="pages > 1" class="hadith-pagination" aria-label="Narration pages">
              <button type="button" class="button" :disabled="page <= 1" @click="changePage(page - 1)">
                <ArrowLeft aria-hidden="true" /> Previous page
              </button>
              <span>Page {{ page }} of {{ pages }}</span>
              <button type="button" class="button" :disabled="page >= pages" @click="changePage(page + 1)">
                Next page <ArrowRight aria-hidden="true" />
              </button>
            </nav>
          </template>

          <nav v-if="previousBook || nextBook" class="hadith-book-pagination" aria-label="Previous and next books">
            <NuxtLink v-if="previousBook" :to="hadithPath(collection.id, previousBook.id)" class="button">
              <ArrowLeft aria-hidden="true" /> Previous book
            </NuxtLink>
            <NuxtLink v-if="nextBook" :to="hadithPath(collection.id, nextBook.id)" class="button">
              Next book <ArrowRight aria-hidden="true" />
            </NuxtLink>
          </nav>
        </div>

        <aside class="hadith-book-sidebar" aria-labelledby="hadith-desktop-books">
          <h2 id="hadith-desktop-books"><BookOpen aria-hidden="true" /> Books</h2>
          <label class="hadith-input-icon">
            <Search aria-hidden="true" />
            <span class="sr-only">Filter books</span>
            <input v-model="bookFilter" class="input" type="search" placeholder="Filter books" />
          </label>
          <HadithBookList v-if="filteredBooks.length" :collection-id="collection.id" :books="filteredBooks" :current-book="book.id" />
          <p v-else class="hadith-no-books">No matching books.</p>
        </aside>
      </div>

      <dialog ref="navigationDialog" class="app-dialog hadith-books-dialog" aria-labelledby="hadith-mobile-books" @click.self="closeBooks">
        <div class="hadith-books-dialog-body">
          <div class="dialog-title">
            <h2 id="hadith-mobile-books">Books</h2>
            <button class="button icon" type="button" aria-label="Close book navigator" @click="closeBooks"><X aria-hidden="true" /></button>
          </div>
          <label class="hadith-input-icon">
            <Search aria-hidden="true" />
            <span class="sr-only">Filter books</span>
            <input v-model="bookFilter" class="input" type="search" placeholder="Filter books" />
          </label>
          <HadithBookList v-if="filteredBooks.length" :collection-id="collection.id" :books="filteredBooks" :current-book="book.id" @select="closeBooks" />
          <p v-else class="hadith-no-books">No matching books.</p>
        </div>
      </dialog>
    </template>
  </div>
</template>
