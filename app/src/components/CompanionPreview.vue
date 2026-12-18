<script setup lang="ts">
import { Icon } from '@iconify/vue';
import {
  COMPANION_STATES,
  STATE_META,
  type CompanionSize,
  type CompanionState,
} from '@shared/core/companion';
import { computed, ref } from 'vue';

const props = defineProps<{
  size: CompanionSize;
  idleOpacity: number;
  showSpeechBubble: boolean;
}>();

const activeState = ref<CompanionState>('idle');
const meta = computed(() => STATE_META[activeState.value]);

const sizeClass = computed(() => {
  switch (props.size) {
    case 'small':
      return 'w-14 h-14';
    case 'large':
      return 'w-24 h-24';
    default:
      return 'w-20 h-20';
  }
});

const gifSrc = computed(() => `/${meta.value.asset}`);
</script>

<template>
  <section class="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 shadow-sm">
    <div class="flex items-center justify-between mb-3">
      <span class="text-xs font-semibold text-zinc-700 dark:text-zinc-200 flex items-center gap-1.5">
        <Icon icon="lucide:sparkles" class="w-4 h-4 text-indigo-500" />
        Xem trước nhân vật
      </span>
      <span class="text-[11px] font-medium text-indigo-600 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 px-2.5 py-0.5 rounded-full">
        {{ meta.label }}
      </span>
    </div>

    <div
      class="relative flex flex-col items-center justify-center min-h-[140px] rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-100 dark:border-zinc-800/80 p-4"
    >
      <div
        v-if="showSpeechBubble"
        class="mb-2 rounded-full bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 px-3 py-1 text-xs font-medium text-zinc-700 dark:text-zinc-200 shadow-sm"
      >
        {{ meta.speech }}
      </div>
      <img
        :src="gifSrc"
        :alt="meta.label"
        class="object-contain transition-all duration-200"
        :class="sizeClass"
        :style="{ opacity: activeState === 'idle' ? idleOpacity : 1 }"
      />
    </div>

    <div class="grid grid-cols-5 gap-1.5 mt-3">
      <button
        v-for="state in COMPANION_STATES"
        :key="state"
        type="button"
        class="rounded-xl py-1.5 px-1 text-[11px] font-medium transition text-center truncate"
        :class="
          activeState === state
            ? 'bg-indigo-600 text-white shadow-sm'
            : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700'
        "
        @click="activeState = state"
      >
        {{ STATE_META[state].label }}
      </button>
    </div>
  </section>
</template>
