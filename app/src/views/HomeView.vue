<script setup lang="ts">
import { Icon } from '@iconify/vue';
import CompanionPreview from '@/components/CompanionPreview.vue';
import PermissionCard from '@/components/PermissionCard.vue';
import { useCompanionSettings } from '@/composables/useCompanionSettings';
import { usePermissions } from '@/composables/usePermissions';

const { settings, updateSettings } = useCompanionSettings();
const {
  permissions,
  allReady,
  refresh,
  requestOverlay,
  openAccessibility,
  requestBattery,
} = usePermissions();

async function toggleCompanion(): Promise<void> {
  await updateSettings({ enabled: !settings.value.enabled });
}
</script>

<template>
  <div class="space-y-4">
    <!-- Master Switch Card -->
    <section
      class="rounded-2xl border p-4 shadow-sm transition-colors"
      :class="
        settings.enabled
          ? 'border-indigo-200 bg-indigo-50/60 dark:border-indigo-900/60 dark:bg-indigo-950/30'
          : 'border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900'
      "
    >
      <div class="flex items-center justify-between gap-3">
        <div class="flex items-center gap-3">
          <div
            class="w-11 h-11 rounded-2xl flex items-center justify-center shadow-sm"
            :class="
              settings.enabled
                ? 'bg-indigo-600 text-white'
                : 'bg-zinc-200 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400'
            "
          >
            <Icon icon="lucide:bot" class="w-6 h-6" />
          </div>
          <div>
            <h2 class="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Remine Companion
            </h2>
            <p class="text-xs text-zinc-500 dark:text-zinc-400">
              {{
                settings.enabled
                  ? 'Đang bật nhân vật nổi trên màn hình'
                  : 'Đang tắt — bật để hiển thị nhân vật'
              }}
            </p>
          </div>
        </div>

        <button
          type="button"
          role="switch"
          :aria-checked="settings.enabled"
          class="relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200"
          :class="settings.enabled ? 'bg-indigo-600' : 'bg-zinc-300 dark:bg-zinc-700'"
          @click="toggleCompanion"
        >
          <span
            class="pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow transition duration-200"
            :class="settings.enabled ? 'translate-x-5' : 'translate-x-0'"
          />
        </button>
      </div>

      <div
        v-if="settings.enabled && !allReady"
        class="mt-3 flex items-center gap-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 px-3 py-2 text-xs text-amber-800 dark:text-amber-200"
      >
        <Icon icon="lucide:alert-triangle" class="w-4 h-4 shrink-0" />
        <span>Vui lòng cấp đủ quyền Overlay và Trợ năng bên dưới để nhân vật hoạt động.</span>
      </div>
    </section>

    <!-- Live Preview -->
    <CompanionPreview
      :size="settings.size"
      :idle-opacity="settings.idleOpacity"
      :show-speech-bubble="settings.showSpeechBubble"
    />

    <!-- Permissions Checklist -->
    <section class="space-y-2.5">
      <div class="flex items-center justify-between px-1">
        <h2 class="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          Quyền hệ thống
        </h2>
        <button
          type="button"
          class="text-xs font-medium text-indigo-600 dark:text-indigo-400 flex items-center gap-1"
          @click="refresh"
        >
          <Icon icon="lucide:refresh-cw" class="w-3.5 h-3.5" />
          Kiểm tra lại
        </button>
      </div>

      <PermissionCard
        title="Hiển thị trên ứng dụng khác"
        description="Cho phép vẽ nhân vật nổi đè lên Zalo, Messenger, Gemini..."
        icon="lucide:layers"
        :granted="permissions.overlay"
        @action="requestOverlay"
      />

      <PermissionCard
        title="Dịch vụ Trợ năng (Accessibility)"
        description="Nhận biết app đang mở và trạng thái gõ tin nhắn / AI trả lời."
        icon="lucide:accessibility"
        :granted="permissions.accessibility"
        @action="openAccessibility"
      />

      <PermissionCard
        title="Bỏ qua tối ưu pin"
        description="Giữ nhân vật chạy ổn định ở nền mà không bị hệ thống tắt."
        icon="lucide:battery-charging"
        :granted="permissions.batteryOptimization"
        optional
        @action="requestBattery"
      />
    </section>
  </div>
</template>
