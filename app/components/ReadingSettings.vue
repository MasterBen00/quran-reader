<script setup lang="ts">
import { X } from "@lucide/vue";
import type { Paper } from "~/composables/useReadingState";

const { settings, changeSettings } = useReadingState();
const panel = ref<HTMLDialogElement>();
const papers: Paper[] = ["light", "sepia", "dark"];
defineExpose({ open: () => panel.value?.showModal() });
</script>

<template>
  <Teleport to="body">
    <dialog ref="panel" class="app-dialog" aria-labelledby="reading-settings-title">
      <header class="dialog-title">
        <h2 id="reading-settings-title">Reading settings</h2>
        <form method="dialog"><button class="button icon" aria-label="Close settings"><X /></button></form>
      </header>
      <fieldset class="dialog-fieldset">
        <legend>Paper color</legend>
        <div class="segment">
          <button v-for="paper in papers" :key="paper" type="button" :aria-pressed="settings.theme === paper" @click="changeSettings({ theme: paper })">{{ paper[0]?.toUpperCase() + paper.slice(1) }}</button>
        </div>
      </fieldset>
      <fieldset class="dialog-fieldset">
        <legend>Text size</legend>
        <label class="dialog-range">Arabic <input aria-label="Arabic text size" type="range" :value="settings.arabicSize" min="28" max="62" @input="changeSettings({ arabicSize: Number(($event.target as HTMLInputElement).value) })" /><output>{{ settings.arabicSize }}</output></label>
        <label class="dialog-range">Translation <input aria-label="Translation text size" type="range" :value="settings.translationSize" min="14" max="27" @input="changeSettings({ translationSize: Number(($event.target as HTMLInputElement).value) })" /><output>{{ settings.translationSize }}</output></label>
      </fieldset>
      <label class="dialog-check"><input type="checkbox" :checked="settings.followAudio" @change="changeSettings({ followAudio: ($event.target as HTMLInputElement).checked })" /> Follow the current verse during recitation</label>
    </dialog>
  </Teleport>
</template>
