import { onMounted, onUnmounted, ref } from 'vue';
import {
  DEFAULT_SETTINGS,
  type CompanionSettings,
} from '@/types/companion';

const STORAGE_KEY = 'remine_settings';

function normalizeSettings(raw: Partial<CompanionSettings> | undefined): CompanionSettings {
  if (!raw) return { ...DEFAULT_SETTINGS };
  return {
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : DEFAULT_SETTINGS.enabled,
    position: raw.position ?? DEFAULT_SETTINGS.position,
    customCoords: raw.customCoords ?? DEFAULT_SETTINGS.customCoords,
    size: raw.size ?? DEFAULT_SETTINGS.size,
    idleOpacity:
      typeof raw.idleOpacity === 'number'
        ? Math.min(1, Math.max(0.2, raw.idleOpacity))
        : DEFAULT_SETTINGS.idleOpacity,
    showSpeechBubble:
      typeof raw.showSpeechBubble === 'boolean'
        ? raw.showSpeechBubble
        : DEFAULT_SETTINGS.showSpeechBubble,
  };
}

export function useSettings() {
  const settings = ref<CompanionSettings>({ ...DEFAULT_SETTINGS });
  const loaded = ref(false);

  const loadSettings = async (): Promise<void> => {
    try {
      const result = await chrome.storage.sync.get(STORAGE_KEY);
      settings.value = normalizeSettings(result[STORAGE_KEY] as Partial<CompanionSettings> | undefined);
    } catch {
      settings.value = { ...DEFAULT_SETTINGS };
    } finally {
      loaded.value = true;
    }
  };

  const updateSettings = async (patch: Partial<CompanionSettings>): Promise<void> => {
    const next = normalizeSettings({ ...settings.value, ...patch });
    settings.value = next;
    try {
      await chrome.storage.sync.set({ [STORAGE_KEY]: next });
    } catch {
      // Ignore storage quota / context invalidated errors
    }
  };

  const resetSettings = async (): Promise<void> => {
    await updateSettings({ ...DEFAULT_SETTINGS });
  };

  const handleStorageChange = (
    changes: Record<string, chrome.storage.StorageChange>,
    areaName: string,
  ): void => {
    if (areaName !== 'sync' || !changes[STORAGE_KEY]) return;
    settings.value = normalizeSettings(
      changes[STORAGE_KEY].newValue as Partial<CompanionSettings> | undefined,
    );
  };

  onMounted(() => {
    void loadSettings();
    chrome.storage.onChanged.addListener(handleStorageChange);
  });

  onUnmounted(() => {
    chrome.storage.onChanged.removeListener(handleStorageChange);
  });

  return {
    settings,
    loaded,
    updateSettings,
    resetSettings,
  };
}
