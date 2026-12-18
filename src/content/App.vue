<script setup lang="ts">
const previewGifUrl = chrome.runtime.getURL('assets/waiting_user_input.gif');
</script>

<template>
  <div
    class="fixed bottom-4 right-4 z-[2147483647] flex flex-col items-center pointer-events-auto select-none"
    aria-label="Remine Companion"
  >
    <div
      class="rounded-2xl bg-white/90 dark:bg-zinc-900/90 backdrop-blur-md shadow-lg border border-zinc-200/70 dark:border-zinc-700/70 p-2"
    >
      <img
        :src="previewGifUrl"
        alt="Remine companion"
        class="w-24 h-24 object-contain pointer-events-none"
        draggable="false"
      />
    </div>
  </div>
</template>
