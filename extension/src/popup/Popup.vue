<script setup lang="ts">
import { Icon } from '@iconify/vue';
import { computed, ref } from 'vue';
import { useSettings } from '@/composables/useSettings';
import {
  COMPANION_STATES,
  STATE_META,
  type CompanionPosition,
  type CompanionSize,
  type CompanionState,
} from '@/types/companion';

const { settings, loaded, updateSettings, resetSettings } = useSettings();

const previewState = ref<CompanionState>('idle');

const previewMeta = computed(() => STATE_META[previewState.value]);
const previewGifUrl = computed(() => chrome.runtime.getURL(previewMeta.value.asset));

const cornerOptions: { value: Exclude<CompanionPosition, 'custom'>; label: string; icon: string }[] = [
  { value: 'top-left', label: 'Trên trái', icon: 'lucide:arrow-up-left' },
  { value: 'top-right', label: 'Trên phải', icon: 'lucide:arrow-up-right' },
  { value: 'bottom-left', label: 'Dưới trái', icon: 'lucide:arrow-down-left' },
  { value: 'bottom-right', label: 'Dưới phải', icon: 'lucide:arrow-down-right' },
];

const sizeOptions: { value: CompanionSize; label: string }[] = [
  { value: 'small', label: 'Nhỏ' },
  { value: 'medium', label: 'Vừa' },
  { value: 'large', label: 'Lớn' },
];

function selectCorner(pos: Exclude<CompanionPosition, 'custom'>): void {
  void updateSettings({ position: pos, customCoords: null });
}

function onOpacityInput(event: Event): void {
  const target = event.target as HTMLInputElement;
  void updateSettings({ idleOpacity: Number(target.value) });
}

async function showOnCurrentTab(): Promise<void> {
  if (!settings.value.enabled) {
    await updateSettings({ enabled: true });
  }
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab?.id !== undefined) {
      await chrome.tabs.sendMessage(tab.id, { type: 'REMINE_SHOW_ON_TAB' });
    }
  } catch {
    // Ignore if active tab is not a supported AI page
  }
}
</script>

<template>
  <div class="p-4 space-y-4">
    <!-- Header -->
    <header class="flex items-center justify-between">
      <div class="flex items-center gap-2">
        <div class="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm">
          <Icon icon="lucide:sparkles" class="w-4 h-4" />
        </div>
        <div>
          <h1 class="text-sm font-semibold text-zinc-900 leading-tight">Remine</h1>
          <p class="text-[11px] text-zinc-500">Gemini &amp; ChatGPT Companion</p>
        </div>
      </div>

      <button
        v-if="loaded"
        type="button"
        role="switch"
        :aria-checked="settings.enabled"
        class="relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none"
        :class="settings.enabled ? 'bg-indigo-600' : 'bg-zinc-300'"
        @click="updateSettings({ enabled: !settings.enabled })"
      >
        <span
          class="pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200"
          :class="settings.enabled ? 'translate-x-5' : 'translate-x-0'"
        />
      </button>
    </header>

    <!-- State Preview -->
    <section class="rounded-2xl bg-white border border-zinc-200/80 p-3 shadow-sm">
      <div class="flex items-center justify-between mb-2">
        <span class="text-xs font-medium text-zinc-700 flex items-center gap-1.5">
          <Icon icon="lucide:play-circle" class="w-3.5 h-3.5 text-indigo-500" />
          Xem trước trạng thái
        </span>
        <span class="text-[11px] font-medium text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full">
          {{ previewMeta.speech }}
        </span>
      </div>

      <div class="flex items-center justify-center py-2 bg-zinc-50 rounded-xl border border-zinc-100">
        <img
          :src="previewGifUrl"
          :alt="previewMeta.label"
          class="w-20 h-20 object-contain"
          draggable="false"
        />
      </div>

      <div class="mt-2.5 grid grid-cols-5 gap-1">
        <button
          v-for="state in COMPANION_STATES"
          :key="state"
          type="button"
          class="px-1.5 py-1 rounded-lg text-[10px] font-medium transition-colors truncate"
          :class="
            previewState === state
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200/70'
          "
          @click="previewState = state"
        >
          {{ STATE_META[state].label }}
        </button>
      </div>
    </section>

    <!-- Settings Controls -->
    <section v-if="loaded" class="space-y-3 rounded-2xl bg-white border border-zinc-200/80 p-3 shadow-sm">
      <!-- Position -->
      <div>
        <div class="flex items-center justify-between mb-1.5">
          <label class="text-xs font-medium text-zinc-700 flex items-center gap-1.5">
            <Icon icon="lucide:move" class="w-3.5 h-3.5 text-zinc-500" />
            Vị trí hiển thị
          </label>
          <span
            v-if="settings.position === 'custom'"
            class="text-[10px] text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded"
          >
            Đã kéo tự do
          </span>
        </div>
        <div class="grid grid-cols-2 gap-1.5">
          <button
            v-for="corner in cornerOptions"
            :key="corner.value"
            type="button"
            class="flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors"
            :class="
              settings.position === corner.value
                ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50'
            "
            @click="selectCorner(corner.value)"
          >
            <Icon :icon="corner.icon" class="w-3.5 h-3.5" />
            <span>{{ corner.label }}</span>
          </button>
        </div>
      </div>

      <!-- Size -->
      <div>
        <label class="text-xs font-medium text-zinc-700 flex items-center gap-1.5 mb-1.5">
          <Icon icon="lucide:scaling" class="w-3.5 h-3.5 text-zinc-500" />
          Kích thước nhân vật
        </label>
        <div class="grid grid-cols-3 gap-1.5">
          <button
            v-for="opt in sizeOptions"
            :key="opt.value"
            type="button"
            class="py-1.5 rounded-lg text-xs font-medium border transition-colors"
            :class="
              settings.size === opt.value
                ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50'
            "
            @click="updateSettings({ size: opt.value })"
          >
            {{ opt.label }}
          </button>
        </div>
      </div>

      <!-- Idle Opacity -->
      <div>
        <div class="flex items-center justify-between mb-1">
          <label class="text-xs font-medium text-zinc-700 flex items-center gap-1.5">
            <Icon icon="lucide:sun-dim" class="w-3.5 h-3.5 text-zinc-500" />
            Độ mờ khi nghỉ
          </label>
          <span class="text-xs font-mono text-zinc-500">
            {{ Math.round(settings.idleOpacity * 100) }}%
          </span>
        </div>
        <input
          type="range"
          min="0.2"
          max="1"
          step="0.05"
          :value="settings.idleOpacity"
          class="w-full accent-indigo-600 cursor-pointer"
          @input="onOpacityInput"
        />
      </div>

      <!-- Speech Bubble Toggle -->
      <div class="flex items-center justify-between pt-1 border-t border-zinc-100">
        <span class="text-xs font-medium text-zinc-700 flex items-center gap-1.5">
          <Icon icon="lucide:message-circle" class="w-3.5 h-3.5 text-zinc-500" />
          Hiện bong bóng thoại
        </span>
        <button
          type="button"
          role="switch"
          :aria-checked="settings.showSpeechBubble"
          class="relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200"
          :class="settings.showSpeechBubble ? 'bg-indigo-600' : 'bg-zinc-300'"
          @click="updateSettings({ showSpeechBubble: !settings.showSpeechBubble })"
        >
          <span
            class="pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition duration-200"
            :class="settings.showSpeechBubble ? 'translate-x-4' : 'translate-x-0'"
          />
        </button>
      </div>
    </section>

    <!-- Footer -->
    <footer class="flex items-center justify-between text-[11px] text-zinc-400 px-1">
      <button
        type="button"
        class="inline-flex items-center gap-1 text-indigo-600 hover:text-indigo-700 font-medium"
        @click="showOnCurrentTab"
      >
        <Icon icon="lucide:eye" class="w-3.5 h-3.5" />
        <span>Hiện lại trên tab</span>
      </button>
      <button
        type="button"
        class="text-zinc-500 hover:text-zinc-800 underline underline-offset-2"
        @click="resetSettings"
      >
        Khôi phục mặc định
      </button>
    </footer>
  </div>
</template>
