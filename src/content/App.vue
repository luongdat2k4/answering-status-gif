<script setup lang="ts">
import { Icon } from '@iconify/vue';
import { computed, onMounted, onUnmounted, ref, watch, type CSSProperties } from 'vue';
import { createPlatformAdapter } from '@/adapters';
import { useSettings } from '@/composables/useSettings';
import { CompanionStateMachine } from '@/core/stateMachine';
import {
  COMPANION_STATES,
  STATE_META,
  type CompanionSize,
  type CompanionState,
} from '@/types/companion';

const { settings, loaded, updateSettings } = useSettings();

const currentState = ref<CompanionState>('idle');
const isDark = ref(false);
const isHovered = ref(false);
const isMinimized = ref(false);
const isHiddenOnTab = ref(false);
const isDragging = ref(false);
const dragOffset = ref({ x: 0, y: 0 });
const liveCoords = ref<{ x: number; y: number } | null>(null);
const widgetRef = ref<HTMLElement | null>(null);

const stateMachine = new CompanionStateMachine();
const adapter = createPlatformAdapter();
let unsubscribeState: (() => void) | null = null;

const gifUrls = computed<Record<CompanionState, string>>(() => {
  const map = {} as Record<CompanionState, string>;
  for (const state of COMPANION_STATES) {
    map[state] = chrome.runtime.getURL(STATE_META[state].asset);
  }
  return map;
});

const currentMeta = computed(() => STATE_META[currentState.value]);

const sizeClass = computed(() => {
  const sizes: Record<CompanionSize, string> = {
    small: 'w-16 h-16',
    medium: 'w-24 h-24',
    large: 'w-32 h-32',
  };
  return sizes[settings.value.size];
});

const positionStyle = computed<CSSProperties>(() => {
  if (liveCoords.value) {
    return {
      left: `${liveCoords.value.x}px`,
      top: `${liveCoords.value.y}px`,
    };
  }

  const { position, customCoords } = settings.value;
  if (position === 'custom' && customCoords) {
    const maxX = Math.max(8, window.innerWidth - 140);
    const maxY = Math.max(8, window.innerHeight - 140);
    return {
      left: `${clamp(customCoords.x, 8, maxX)}px`,
      top: `${clamp(customCoords.y, 8, maxY)}px`,
    };
  }

  switch (position) {
    case 'bottom-left':
      return { bottom: '20px', left: '20px' };
    case 'top-right':
      return { top: '20px', right: '20px' };
    case 'top-left':
      return { top: '20px', left: '20px' };
    case 'bottom-right':
    default:
      return { bottom: '24px', right: '24px' };
  }
});

const containerOpacity = computed(() => {
  if (isHovered.value || isDragging.value || currentState.value !== 'idle') {
    return 1;
  }
  return settings.value.idleOpacity;
});

function preloadGifs(): void {
  for (const state of COMPANION_STATES) {
    const img = new Image();
    img.src = gifUrls.value[state];
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function startDrag(event: PointerEvent): void {
  if (event.button !== 0 || !widgetRef.value) return;
  event.preventDefault();

  const rect = widgetRef.value.getBoundingClientRect();
  isDragging.value = true;
  dragOffset.value = {
    x: event.clientX - rect.left,
    y: event.clientY - rect.top,
  };

  window.addEventListener('pointermove', onDragMove);
  window.addEventListener('pointerup', onDragEnd);
}

function onDragMove(event: PointerEvent): void {
  if (!isDragging.value || !widgetRef.value) return;
  const width = widgetRef.value.offsetWidth || 112;
  const height = widgetRef.value.offsetHeight || 112;
  const nextX = clamp(event.clientX - dragOffset.value.x, 8, window.innerWidth - width - 8);
  const nextY = clamp(event.clientY - dragOffset.value.y, 8, window.innerHeight - height - 8);

  liveCoords.value = { x: Math.round(nextX), y: Math.round(nextY) };
}

function onDragEnd(): void {
  isDragging.value = false;
  window.removeEventListener('pointermove', onDragMove);
  window.removeEventListener('pointerup', onDragEnd);

  if (liveCoords.value) {
    const coords = liveCoords.value;
    liveCoords.value = null;
    void updateSettings({
      position: 'custom',
      customCoords: coords,
    });
  }
}

function toggleMinimize(): void {
  isMinimized.value = !isMinimized.value;
}

function toggleSpeechBubble(): void {
  void updateSettings({ showSpeechBubble: !settings.value.showSpeechBubble });
}

function hideOnThisTab(): void {
  isHiddenOnTab.value = true;
}

function handleRuntimeMessage(message: unknown): void {
  if (
    typeof message === 'object' &&
    message !== null &&
    'type' in message &&
    (message as { type: string }).type === 'REMINE_SHOW_ON_TAB'
  ) {
    isHiddenOnTab.value = false;
    isMinimized.value = false;
  }
}

watch(
  () => settings.value.enabled,
  (enabled) => {
    if (enabled) {
      isHiddenOnTab.value = false;
    }
  },
);

onMounted(() => {
  preloadGifs();
  unsubscribeState = stateMachine.subscribe((next) => {
    currentState.value = next;
  });

  chrome.runtime.onMessage.addListener(handleRuntimeMessage);

  isDark.value = adapter.isDarkMode();
  adapter.mount({
    onUserTyping: () => stateMachine.onUserTyping(),
    onPromptSubmitted: () => stateMachine.onPromptSubmitted(),
    onAiSignal: (signal) => stateMachine.onAiSignal(signal),
    onThemeChange: (dark) => {
      isDark.value = dark;
    },
  });
});

onUnmounted(() => {
  chrome.runtime.onMessage.removeListener(handleRuntimeMessage);
  unsubscribeState?.();
  adapter.unmount();
  stateMachine.destroy();
  window.removeEventListener('pointermove', onDragMove);
  window.removeEventListener('pointerup', onDragEnd);
});
</script>

<template>
  <div :class="{ dark: isDark }">
    <div
      v-if="loaded && settings.enabled && !isHiddenOnTab"
      ref="widgetRef"
      :style="{ ...positionStyle, opacity: containerOpacity }"
      class="fixed z-[2147483647] flex flex-col items-center pointer-events-auto select-none transition-opacity duration-200"
      aria-label="Remine Companion"
      @mouseenter="isHovered = true"
      @mouseleave="isHovered = false"
    >
      <!-- Speech Bubble -->
      <Transition name="remine-pop">
        <div
          v-if="settings.showSpeechBubble && !isMinimized"
          class="mb-1.5 max-w-[180px] rounded-full px-2.5 py-1 text-[11px] font-medium leading-tight shadow-md border backdrop-blur-md bg-white/95 text-zinc-800 border-zinc-200/80 dark:bg-zinc-800/95 dark:text-zinc-100 dark:border-zinc-700/80"
        >
          {{ currentMeta.speech }}
        </div>
      </Transition>

      <!-- Hover Toolbar -->
      <Transition name="remine-pop">
        <div
          v-if="isHovered"
          class="mb-1.5 flex items-center gap-1 rounded-full px-1.5 py-1 shadow-md border backdrop-blur-md bg-white/95 border-zinc-200/80 text-zinc-600 dark:bg-zinc-900/95 dark:border-zinc-700/80 dark:text-zinc-300"
        >
          <button
            type="button"
            class="p-1 rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-grab active:cursor-grabbing"
            title="Kéo để di chuyển"
            @pointerdown="startDrag"
          >
            <Icon icon="lucide:grip-horizontal" class="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            class="p-1 rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800"
            :title="settings.showSpeechBubble ? 'Ẩn bong bóng thoại' : 'Hiện bong bóng thoại'"
            @click="toggleSpeechBubble"
          >
            <Icon
              :icon="settings.showSpeechBubble ? 'lucide:message-circle' : 'lucide:message-circle-off'"
              class="w-3.5 h-3.5"
            />
          </button>

          <button
            type="button"
            class="p-1 rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800"
            :title="isMinimized ? 'Mở rộng' : 'Thu gọn'"
            @click="toggleMinimize"
          >
            <Icon
              :icon="isMinimized ? 'lucide:maximize-2' : 'lucide:minimize-2'"
              class="w-3.5 h-3.5"
            />
          </button>

          <button
            type="button"
            class="p-1 rounded-full hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950/60 dark:hover:text-red-400"
            title="Ẩn trên tab này (bật lại trong Popup hoặc F5)"
            @click="hideOnThisTab"
          >
            <Icon icon="lucide:eye-off" class="w-3.5 h-3.5" />
          </button>
        </div>
      </Transition>

      <!-- Minimized Pill -->
      <button
        v-if="isMinimized"
        type="button"
        class="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium shadow-lg border backdrop-blur-md bg-white/90 text-zinc-800 border-zinc-200/80 hover:bg-white dark:bg-zinc-900/90 dark:text-zinc-100 dark:border-zinc-700/80"
        title="Mở lại Remine"
        @click="toggleMinimize"
      >
        <Icon icon="lucide:sparkles" class="w-3.5 h-3.5 text-indigo-500" />
        <span>Remine</span>
      </button>

      <!-- Companion Character Card -->
      <div
        v-else
        class="rounded-2xl p-1.5 shadow-lg border backdrop-blur-md transition-transform duration-200 hover:scale-[1.03] bg-white/85 border-zinc-200/70 dark:bg-zinc-900/85 dark:border-zinc-700/70"
        :class="{ 'cursor-grabbing scale-[1.04]': isDragging }"
        @pointerdown="startDrag"
      >
        <Transition name="remine-pop" mode="out-in">
          <img
            :key="currentState"
            :src="gifUrls[currentState]"
            :alt="currentMeta.label"
            :class="sizeClass"
            class="object-contain pointer-events-none rounded-xl"
            draggable="false"
          />
        </Transition>
      </div>
    </div>
  </div>
</template>
