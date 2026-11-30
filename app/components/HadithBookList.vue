<script setup lang="ts">
import { ArrowUpRight } from '@lucide/vue';
import type { HadithBook } from '~/utils/content';
import { hadithPath } from '~/utils/hadith';

defineProps<{ collectionId: string; books: HadithBook[]; currentBook?: string }>();
defineEmits<{ select: [] }>();
</script>

<template>
  <ul class="hadith-book-list">
    <li v-for="item in books" :key="item.id">
      <NuxtLink
        :to="hadithPath(collectionId, item.id)"
        :aria-current="currentBook === item.id ? 'page' : undefined"
        @click="$emit('select')"
      >
        <span>
          <bdi :lang="item.title === item.titleAr ? 'ar' : 'en'">{{ item.title }}</bdi>
          <small>{{ item.count.toLocaleString('en') }} narrations</small>
        </span>
        <ArrowUpRight aria-hidden="true" />
      </NuxtLink>
    </li>
  </ul>
</template>
