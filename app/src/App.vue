<script setup lang="ts">
import { Icon } from '@iconify/vue';
import { onMounted, ref } from 'vue';
import { useCompanionSettings } from '@/composables/useCompanionSettings';
import AppsWhitelistView from '@/views/AppsWhitelistView.vue';
import CustomizeView from '@/views/CustomizeView.vue';
import DebugView from '@/views/DebugView.vue';
import HomeView from '@/views/HomeView.vue';

type TabId = 'home' | 'apps' | 'customize' | 'debug';

const activeTab = ref<TabId>('home');
const { syncCurrent } = useCompanionSettings();

const tabs: { id: TabId; label: string; icon: string }[] = [
  { id: 'home', label: 'Trang chủ', icon: 'lucide:home' },
  { id: 'apps', label: 'Ứng dụng', icon: 'lucide:app-window' },
  { id: 'customize', label: 'Tùy biến', icon: 'lucide:sliders-horizontal' },
  { id: 'debug', label: 'Debug', icon: 'lucide:bug' },
];

onMounted(() => {
  void syncCurrent();
});
</script>

<template>
  <div class="min-h-screen flex flex-col max-w-md mx-auto">
    <!-- Top Header -->
    <header class="sticky top-0 z-10 backdrop-blur-md bg-zinc-50/85 dark:bg-zinc-950/85 border-b border-zinc-200/70 dark:border-zinc-800/70 px-4 py-3 flex items-center justify-between">
      <div class="flex items-center gap-2.5">
        <div class="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm">
          <Icon icon="lucide:sparkles" class="w-4 h-4" />
        </div>
        <div>
          <h1 class="text-sm font-bold text-zinc-900 dark:text-zinc-100 leading-tight">
            Remine
          </h1>
          <p class="text-[11px] text-zinc-500 dark:text-zinc-400">
            Android Floating Companion
          </p>
        </div>
      </div>
    </header>

    <!-- Content -->
    <main class="flex-1 px-4 pt-4 pb-24">
      <HomeView v-if="activeTab === 'home'" />
      <AppsWhitelistView v-else-if="activeTab === 'apps'" />
      <CustomizeView v-else-if="activeTab === 'customize'" />
      <DebugView v-else />
    </main>

    <!-- Bottom Navigation -->
    <nav class="fixed bottom-0 left-0 right-0 z-20 border-t border-zinc-200 dark:border-zinc-800 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md">
      <div class="max-w-md mx-auto grid grid-cols-4">
        <button
          v-for="tab in tabs"
          :key="tab.id"
          type="button"
          class="flex flex-col items-center justify-center py-2.5 gap-1 transition"
          :class="
            activeTab === tab.id
              ? 'text-indigo-600 dark:text-indigo-400'
              : 'text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300'
          "
          @click="activeTab = tab.id"
        >
          <Icon :icon="tab.icon" class="w-5 h-5" />
          <span class="text-[11px] font-medium">{{ tab.label }}</span>
        </button>
      </div>
    </nav>
  </div>
</template>
