<script setup lang="ts">
import { Icon } from '@iconify/vue';
import { onMounted, onUnmounted, ref } from 'vue';
import { RemineCompanion, type DebugSnapshot } from '@/plugins/remineCompanion';

const snapshot = ref<DebugSnapshot>({
  currentPackage: '-',
  currentState: 'idle',
  logs: [],
});

let pollTimer: ReturnType<typeof setInterval> | null = null;

async function fetchLogs(): Promise<void> {
  try {
    snapshot.value = await RemineCompanion.getDebugLogs();
  } catch {
    // Ignore when bridge unavailable
  }
}

async function clearLogs(): Promise<void> {
  try {
    await RemineCompanion.clearDebugLogs();
    await fetchLogs();
  } catch {
    // Ignore
  }
}

function formatTime(ts: number): string {
  const d = new Date(ts);
  return d.toLocaleTimeString('vi-VN', { hour12: false });
}

onMounted(() => {
  void fetchLogs();
  pollTimer = setInterval(fetchLogs, 1500);
});

onUnmounted(() => {
  if (pollTimer !== null) {
    clearInterval(pollTimer);
  }
});
</script>

<template>
  <div class="space-y-4">
    <!-- Current snapshot -->
    <section class="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 shadow-sm space-y-2">
      <div class="flex items-center justify-between">
        <h2 class="text-sm font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
          <Icon icon="lucide:terminal" class="w-4 h-4 text-indigo-500" />
          Trạng thái hiện tại
        </h2>
        <button
          type="button"
          class="text-xs font-medium text-indigo-600 dark:text-indigo-400 flex items-center gap-1"
          @click="fetchLogs"
        >
          <Icon icon="lucide:refresh-cw" class="w-3.5 h-3.5" />
          Làm mới
        </button>
      </div>

      <div class="grid grid-cols-2 gap-2 text-xs">
        <div class="rounded-xl bg-zinc-50 dark:bg-zinc-950 p-2.5 border border-zinc-100 dark:border-zinc-800">
          <div class="text-zinc-400 text-[10px] uppercase">Package đang mở</div>
          <div class="font-mono font-medium text-zinc-800 dark:text-zinc-200 truncate mt-0.5">
            {{ snapshot.currentPackage || '-' }}
          </div>
        </div>
        <div class="rounded-xl bg-zinc-50 dark:bg-zinc-950 p-2.5 border border-zinc-100 dark:border-zinc-800">
          <div class="text-zinc-400 text-[10px] uppercase">Companion State</div>
          <div class="font-mono font-semibold text-indigo-600 dark:text-indigo-400 mt-0.5">
            {{ snapshot.currentState }}
          </div>
        </div>
      </div>
    </section>

    <!-- Event logs -->
    <section class="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 shadow-sm space-y-3">
      <div class="flex items-center justify-between">
        <h2 class="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
          Nhật ký sự kiện Accessibility
        </h2>
        <button
          type="button"
          class="text-xs text-rose-500 hover:text-rose-600 font-medium"
          @click="clearLogs"
        >
          Xóa log
        </button>
      </div>

      <div
        v-if="snapshot.logs.length === 0"
        class="text-center py-6 text-xs text-zinc-400"
      >
        Chưa có sự kiện nào được ghi nhận.
      </div>

      <div v-else class="space-y-1.5 max-h-[360px] overflow-y-auto pr-1">
        <div
          v-for="(entry, idx) in snapshot.logs"
          :key="`${entry.timestamp}-${idx}`"
          class="rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-100 dark:border-zinc-800 p-2.5 text-xs"
        >
          <div class="flex items-center justify-between gap-2">
            <span class="font-mono text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
              {{ entry.state }}
            </span>
            <span class="font-mono text-[10px] text-zinc-400">
              {{ formatTime(entry.timestamp) }}
            </span>
          </div>
          <div class="font-mono text-[11px] text-zinc-700 dark:text-zinc-300 truncate mt-0.5">
            {{ entry.packageName }}
          </div>
          <div class="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
            {{ entry.event }}
          </div>
        </div>
      </div>
    </section>
  </div>
</template>
