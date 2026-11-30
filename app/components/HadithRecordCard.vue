<script setup lang="ts">
import { ArrowUpRight, Bookmark, ChevronDown } from '@lucide/vue';
import type { HadithCollection, HadithRecord } from '~/utils/content';
import { hadithPath } from '~/utils/hadith';

const props = defineProps<{
  collection: HadithCollection;
  bookId: string;
  record: HadithRecord;
  saved: boolean;
  showEnglish: boolean;
  showBengali: boolean;
}>();
defineEmits<{ bookmark: [] }>();

const anthology = computed(() => props.collection.id === 'hadeethenc');
const heading = computed(() => {
  const { record } = props;
  if (props.showEnglish && record.title && record.title !== record.titleAr) return { lang: 'en', text: record.title };
  if (props.showBengali && record.titleBn) return { lang: 'bn', text: record.titleBn };
  const arabicTitle = record.titleAr || record.chapter?.title;
  return arabicTitle ? { lang: 'ar', text: arabicTitle } : undefined;
});
const label = computed(() => {
  if (!props.record.number) return 'Unnumbered narration';
  return `${anthology.value ? 'Entry' : 'Hadith'} ${props.record.number}`;
});
const alternateNumber = computed(() => {
  const alternate = props.record.sourceNumbers?.abd_al_baqi;
  return alternate && alternate !== props.record.number ? alternate : undefined;
});
const citations = computed(() => {
  const { record } = props;
  if (!anthology.value) return [{ lang: 'en', text: record.reference, url: record.sourceUrl, grade: record.grade }];
  return [
    { lang: 'ar', text: record.referenceAr, url: record.sourceUrlAr, grade: record.gradeAr },
    props.showBengali && { lang: 'bn', text: record.referenceBn, url: record.sourceUrlBn, grade: record.gradeBn },
    props.showEnglish && { lang: 'en', text: record.reference, url: record.sourceUrl, grade: record.grade },
  ].filter((citation) => citation !== false);
});
const notes = computed(() => {
  const { record } = props;
  return [
    { lang: 'ar', label: 'العربية', explanation: record.notesAr, benefits: record.benefitsAr, meanings: record.wordMeaningsAr },
    props.showBengali && { lang: 'bn', label: 'বাংলা', explanation: record.notesBn, benefits: record.benefitsBn, meanings: undefined },
    props.showEnglish && { lang: 'en', label: 'English', explanation: record.notesEn, benefits: record.benefitsEn, meanings: undefined },
  ].filter((note) => note !== false).filter((note) => !!(note.explanation || note.benefits || note.meanings));
});
</script>

<template>
  <article :id="`hadith-${record.id}`" class="hadith-record" tabindex="-1" :aria-label="label">
    <header class="hadith-record-header">
      <NuxtLink class="hadith-number" :to="hadithPath(collection.id, bookId, record.id)" dir="ltr" :title="`Link to ${label.toLowerCase()}`">
        {{ label }}
      </NuxtLink>
      <button
        class="button icon hadith-bookmark"
        type="button"
        :aria-label="`Bookmark ${label.toLowerCase()}`"
        :aria-pressed="saved"
        @click="$emit('bookmark')"
      >
        <Bookmark :fill="saved ? 'currentColor' : 'none'" aria-hidden="true" />
      </button>
    </header>

    <h2
      v-if="heading"
      class="hadith-record-title"
      :lang="heading.lang"
      :dir="heading.lang === 'ar' ? 'rtl' : 'ltr'"
    >{{ heading.text }}</h2>
    <p v-if="record.ar" class="verse-ar hadith-text" lang="ar" dir="rtl">{{ record.ar }}</p>

    <section v-if="showBengali && record.bn" class="hadith-translation" lang="bn" dir="ltr" aria-label="Bengali translation">
      <h3>বাংলা অনুবাদ</h3>
      <p class="translation">{{ record.bn }}</p>
    </section>
    <section v-if="showEnglish && record.en" class="hadith-translation" lang="en" dir="ltr" aria-label="English translation">
      <h3>English translation</h3>
      <p class="translation">{{ record.en }}</p>
    </section>

    <details v-if="notes.length" class="hadith-notes">
      <summary>Explanations and notes <ChevronDown aria-hidden="true" /></summary>
      <section v-for="note in notes" :key="note.lang" :lang="note.lang" :dir="note.lang === 'ar' ? 'rtl' : 'ltr'">
        <h3>{{ note.label }}</h3>
        <p v-if="note.explanation" class="translation">{{ note.explanation }}</p>
        <template v-if="note.meanings">
          <h4>معاني الكلمات</h4>
          <p class="translation">{{ note.meanings }}</p>
        </template>
        <template v-if="note.benefits">
          <h4>{{ note.lang === 'ar' ? 'فوائد الحديث' : note.lang === 'bn' ? 'হাদীসের শিক্ষা' : 'Benefits' }}</h4>
          <p class="translation">{{ note.benefits }}</p>
        </template>
      </section>
    </details>

    <footer v-if="citations.some((citation) => citation.text || citation.url || citation.grade) || alternateNumber" class="hadith-citations">
      <p v-for="citation in citations" :key="citation.lang" :lang="citation.lang" :dir="citation.lang === 'ar' ? 'rtl' : 'ltr'">
        <a v-if="citation.url" :href="citation.url" target="_blank" rel="noopener">
          {{ citation.text || 'Source' }} <ArrowUpRight aria-hidden="true" />
        </a>
        <span v-else-if="citation.text">{{ citation.text }}</span>
        <span v-if="citation.grade" class="hadith-grade">
          {{ citation.grade }} <bdi lang="en">· {{ collection.source.name }}</bdi>
        </span>
      </p>
      <p v-if="alternateNumber">ʿAbd al-Bāqī numbering {{ alternateNumber }}</p>
    </footer>
  </article>
</template>
