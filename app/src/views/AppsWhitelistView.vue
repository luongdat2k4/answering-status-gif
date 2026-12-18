<script setup lang="ts">
import { Icon } from '@iconify/vue';
import { computed, onMounted, ref } from 'vue';
import { useCompanionSettings } from '@/composables/useCompanionSettings';
import { RemineCompanion, type InstalledAppInfo } from '@/plugins/remineCompanion';

const { settings, updateSettings, togglePackage } = useCompanionSettings();

const apps = ref<InstalledAppInfo[]>([]);
const loading = ref(true);
const search = ref('');

onMounted(async () => {
  try {
    const res = await RemineCompanion.getInstalledApps();
    apps.value = res.apps;
  } catch {
    apps.value = [];
  } finally {
    loading.value = false;
  }
});

const filteredApps = computed(() => {
  const q = search.value.trim().toLowerCase();
  const list = q
    ? apps.value.filter(
        (app) =>
          app.label.toLowerCase().includes(q) ||
          app.packageName.toLowerCase().includes(q)
      )
    : apps.value;

  return [...list].sort((a, b) => {
    const aSelected = settings.value.whitelistPackages.includes(a.packageName) ? 1 : 0;
    const bSelected = settings.value.whitelistPackages.includes(b.packageName) ? 1 : 0;
    if (aSelected !== bSelected) return bSelected - aSelected;
    if (a.isSuggested !== b.isSuggested) return a.isSuggested ? -1 : 1;
    return a.label.localeCompare(b.label);
  });
});

function isSelected(pkg: string): boolean {
  return settings.value.whitelistPackages.includes(pkg);
}

function categoryBadge(cat: InstalledAppInfo['category']): string {
  if (cat === 'ai') return 'AI';
  if (cat === 'messaging') return 'Nhắn tin';
  return 'Khác';
}
</script>

<template>
  <div class="space-y-4">
    <!-- Global Typing Mode -->
    <section class="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 shadow-sm">
      <div class="flex items-center justify-between gap-3">
        <div>
          <h2 class="text-sm font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
            <Icon icon="lucide:globe" class="w-4 h-4 text-indigo-500" />
            Global Typing Mode
          </h2>
          <p class="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            Hiện nhân vật ở mọi ô gõ chữ trên toàn hệ thống (bỏ qua danh sách chọn).
          </p>
        </div>

        <button
          type="button"
          role="switch"
          :aria-checked="settings.globalTypingMode"
          class="relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200"
          :class="settings.globalTypingMode ? 'bg-indigo-600' : 'bg-zinc-300 dark:bg-zinc-700'"
          @click="updateSettings({ globalTypingMode: !settings.globalTypingMode })"
        >
          <span
            class="pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200"
            :class="settings.globalTypingMode ? 'translate-x-5' : 'translate-x-0'"
          />
        </button>
      </div>
    </section>

    <!-- Search -->
    <div class="relative">
      <Icon
        icon="lucide:search"
        class="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
      />
      <input
        v-model="search"
        type="text"
        placeholder="Tìm ứng dụng theo tên hoặc package..."
        class="w-full rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 pl-10 pr-4 py-2.5 text-sm text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
      />
    </div>

    <!-- Apps list -->
    <section class="space-y-2">
      <div class="flex items-center justify-between px-1">
        <span class="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          Ứng dụng áp dụng ({{ settings.whitelistPackages.length }})
        </span>
      </div>

      <div v-if="loading" class="text-center py-8 text-xs text-zinc-500">
        Đang tải danh sách ứng dụng...
      </div>

      <div
        v-else-if="filteredApps.length === 0"
        class="rounded-2xl border border-dashed border-zinc-300 dark:border-zinc-700 p-6 text-center text-xs text-zinc-500"
      >
        Không tìm thấy ứng dụng phù hợp.
      </div>

      <div v-else class="space-y-2">
        <button
          v-for="app in filteredApps"
          :key="app.packageName"
          type="button"
          class="w-full flex items-center justify-between gap-3 rounded-2xl border p-3 text-left transition"
          :class="
            isSelected(app.packageName)
              ? 'border-indigo-300 bg-indigo-50/50 dark:border-indigo-800 dark:bg-indigo-950/30'
              : 'border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900'
          "
          @click="togglePackage(app.packageName)"
        >
          <div class="min-w-0">
            <div class="flex items-center gap-2">
              <span class="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                {{ app.label }}
              </span>
              <span
                class="text-[10px] font-medium px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
              >
                {{ categoryBadge(app.category) }}
              </span>
            </div>
            <p class="text-[11px] text-zinc-400 truncate mt-0.5">
              {{ app.packageName }}
            </p>
          </div>

          <div
            class="w-5 h-5 rounded-md flex items-center justify-center shrink-0 border transition"
            :class="
              isSelected(app.packageName)
                ? 'bg-indigo-600 border-indigo-600 text-white'
                : 'border-zinc-300 dark:border-zinc-600'
            "
          >
            <Icon v-if="isSelected(app.packageName)" icon="lucide:check" class="w-3.5 h-3.5" />
          </div>
        </button>
      </div>
    </section>
  </div>
</template>
