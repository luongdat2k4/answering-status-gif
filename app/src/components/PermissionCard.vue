<script setup lang="ts">
import { Icon } from '@iconify/vue';

defineProps<{
  title: string;
  description: string;
  icon: string;
  granted: boolean;
  optional?: boolean;
}>();

const emit = defineEmits<{
  action: [];
}>();
</script>

<template>
  <div
    class="flex items-center justify-between gap-3 rounded-2xl border p-3.5 transition-colors"
    :class="
      granted
        ? 'border-emerald-200 bg-emerald-50/50 dark:border-emerald-900/60 dark:bg-emerald-950/20'
        : 'border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900'
    "
  >
    <div class="flex items-start gap-3 min-w-0">
      <div
        class="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5"
        :class="
          granted
            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300'
            : 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400'
        "
      >
        <Icon :icon="icon" class="w-4.5 h-4.5" />
      </div>
      <div class="min-w-0">
        <div class="flex items-center gap-1.5">
          <h3 class="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
            {{ title }}
          </h3>
          <span
            v-if="optional"
            class="text-[10px] px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400"
          >
            Khuyên dùng
          </span>
        </div>
        <p class="text-xs text-zinc-500 dark:text-zinc-400 leading-snug mt-0.5">
          {{ description }}
        </p>
      </div>
    </div>

    <button
      v-if="!granted"
      type="button"
      class="shrink-0 rounded-xl bg-indigo-600 hover:bg-indigo-500 active:scale-95 px-3 py-1.5 text-xs font-medium text-white transition"
      @click="emit('action')"
    >
      Cấp quyền
    </button>
    <span
      v-else
      class="shrink-0 inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400"
    >
      <Icon icon="lucide:check-circle-2" class="w-4 h-4" />
      Đã bật
    </span>
  </div>
</template>
