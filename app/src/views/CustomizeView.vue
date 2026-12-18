<script setup lang="ts">
import { Icon } from '@iconify/vue';
import type { CompanionSize } from '@shared/core/companion';
import { ref } from 'vue';
import { useCompanionSettings } from '@/composables/useCompanionSettings';

const { settings, updateSettings, resetPosition } = useCompanionSettings();
const resetNotice = ref(false);

const sizeOptions: { value: CompanionSize; label: string; hint: string }[] = [
  { value: 'small', label: 'Nhỏ', hint: '64dp' },
  { value: 'medium', label: 'Vừa', hint: '88dp' },
  { value: 'large', label: 'Lớn', hint: '112dp' },
];

function onOpacityInput(event: Event): void {
  const target = event.target as HTMLInputElement;
  void updateSettings({ idleOpacity: Number(target.value) });
}

async function handleResetPosition(): Promise<void> {
  await resetPosition();
  resetNotice.value = true;
  setTimeout(() => {
    resetNotice.value = false;
  }, 2000);
}
</script>

<template>
  <div class="space-y-4">
    <!-- Size -->
    <section class="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 shadow-sm space-y-3">
      <h2 class="text-sm font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
        <Icon icon="lucide:maximize-2" class="w-4 h-4 text-indigo-500" />
        Kích thước nhân vật
      </h2>

      <div class="grid grid-cols-3 gap-2">
        <button
          v-for="opt in sizeOptions"
          :key="opt.value"
          type="button"
          class="rounded-xl border py-2.5 px-2 text-center transition"
          :class="
            settings.size === opt.value
              ? 'border-indigo-600 bg-indigo-600 text-white shadow-sm'
              : 'border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200'
          "
          @click="updateSettings({ size: opt.value })"
        >
          <div class="text-xs font-semibold">{{ opt.label }}</div>
          <div
            class="text-[10px] mt-0.5"
            :class="settings.size === opt.value ? 'text-indigo-100' : 'text-zinc-400'"
          >
            {{ opt.hint }}
          </div>
        </button>
      </div>
    </section>

    <!-- Idle Opacity -->
    <section class="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 shadow-sm space-y-3">
      <div class="flex items-center justify-between">
        <h2 class="text-sm font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
          <Icon icon="lucide:eye" class="w-4 h-4 text-indigo-500" />
          Độ mờ khi nghỉ (Idle)
        </h2>
        <span class="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
          {{ Math.round(settings.idleOpacity * 100) }}%
        </span>
      </div>

      <input
        type="range"
        min="0.25"
        max="1"
        step="0.05"
        :value="settings.idleOpacity"
        class="w-full accent-indigo-600"
        @input="onOpacityInput"
      />
      <p class="text-[11px] text-zinc-400">
        Giảm độ mờ khi không gõ giúp nhân vật ít che nội dung tin nhắn hơn.
      </p>
    </section>

    <!-- Speech Bubble -->
    <section class="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 shadow-sm">
      <div class="flex items-center justify-between gap-3">
        <div>
          <h2 class="text-sm font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
            <Icon icon="lucide:message-circle" class="w-4 h-4 text-indigo-500" />
            Hiện bong bóng thoại
          </h2>
          <p class="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            Hiển thị câu thoại ngắn phía trên nhân vật theo từng trạng thái.
          </p>
        </div>

        <button
          type="button"
          role="switch"
          :aria-checked="settings.showSpeechBubble"
          class="relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200"
          :class="settings.showSpeechBubble ? 'bg-indigo-600' : 'bg-zinc-300 dark:bg-zinc-700'"
          @click="updateSettings({ showSpeechBubble: !settings.showSpeechBubble })"
        >
          <span
            class="pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200"
            :class="settings.showSpeechBubble ? 'translate-x-5' : 'translate-x-0'"
          />
        </button>
      </div>
    </section>

    <!-- Reset Position -->
    <section class="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 shadow-sm space-y-2.5">
      <h2 class="text-sm font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
        <Icon icon="lucide:locate-fixed" class="w-4 h-4 text-indigo-500" />
        Vị trí hiển thị
      </h2>
      <p class="text-xs text-zinc-500 dark:text-zinc-400">
        Bạn có thể kéo thả trực tiếp nhân vật trên màn hình. Nếu lỡ kéo sát mép, hãy đặt lại vị trí mặc định.
      </p>
      <button
        type="button"
        class="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-700 py-2.5 text-xs font-semibold text-zinc-800 dark:text-zinc-100 transition flex items-center justify-center gap-1.5"
        @click="handleResetPosition"
      >
        <Icon icon="lucide:rotate-ccw" class="w-3.5 h-3.5" />
        {{ resetNotice ? 'Đã đặt lại vị trí mặc định!' : 'Đặt lại vị trí mặc định' }}
      </button>
    </section>
  </div>
</template>
