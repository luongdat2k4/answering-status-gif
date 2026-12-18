import { computed, onMounted, onUnmounted, ref } from 'vue';
import { RemineCompanion, type PermissionsStatus } from '@/plugins/remineCompanion';

const permissions = ref<PermissionsStatus>({
  overlay: false,
  accessibility: false,
  batteryOptimization: false,
});
const loading = ref(false);

export function usePermissions() {
  const allReady = computed(
    () => permissions.value.overlay && permissions.value.accessibility
  );

  async function refresh(): Promise<void> {
    loading.value = true;
    try {
      permissions.value = await RemineCompanion.getPermissionsStatus();
    } catch {
      // Keep previous status if bridge fails
    } finally {
      loading.value = false;
    }
  }

  async function requestOverlay(): Promise<void> {
    await RemineCompanion.requestOverlayPermission();
    await refresh();
  }

  async function openAccessibility(): Promise<void> {
    await RemineCompanion.openAccessibilitySettings();
    await refresh();
  }

  async function requestBattery(): Promise<void> {
    await RemineCompanion.requestIgnoreBatteryOptimization();
    await refresh();
  }

  function handleVisibilityChange(): void {
    if (document.visibilityState === 'visible') {
      void refresh();
    }
  }

  onMounted(() => {
    void refresh();
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', refresh);
  });

  onUnmounted(() => {
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    window.removeEventListener('focus', refresh);
  });

  return {
    permissions,
    loading,
    allReady,
    refresh,
    requestOverlay,
    openAccessibility,
    requestBattery,
  };
}
