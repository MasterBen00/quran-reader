<script setup lang="ts">
const { lastQuran } = useReadingState();
const previous = lastQuran.value;
await navigateTo(previous ? "/quran/" + previous.surah + "#ayah-" + previous.ayah : "/quran/1", { replace: true });
</script>

<template><p class="sr-only">Opening the Quran</p></template>
