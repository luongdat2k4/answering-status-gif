import { DEFAULT_SETTINGS, type CompanionSettings } from '@shared/core/companion';
import { ref } from 'vue';
import { RemineCompanion } from '@/plugins/remineCompanion';

export interface AndroidCompanionSettings extends CompanionSettings {
  whitelistPackages: string[];
  globalTypingMode: boolean;
}

export const DEFAULT_WHITELIST_PACKAGES = [
  'com.zing.zalo',
  'com.facebook.orca',
  'org.telegram.messenger',
  'com.google.android.apps.bard',
  'com.openai.chatgpt',
];

const STORAGE_KEY = 'remine_android_settings_v1';

const DEFAULT_ANDROID_SETTINGS: AndroidCompanionSettings = {
  ...DEFAULT_SETTINGS,
  enabled: false,
  whitelistPackages: [...DEFAULT_WHITELIST_PACKAGES],
  globalTypingMode: false,
};

function loadInitialSettings(): AndroidCompanionSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_ANDROID_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<AndroidCompanionSettings>;
    return {
      ...DEFAULT_ANDROID_SETTINGS,
      ...parsed,
      whitelistPackages: Array.isArray(parsed.whitelistPackages)
        ? parsed.whitelistPackages
        : [...DEFAULT_WHITELIST_PACKAGES],
    };
  } catch {
    return { ...DEFAULT_ANDROID_SETTINGS };
  }
}

const settings = ref<AndroidCompanionSettings>(loadInitialSettings());

async function syncNative(next: AndroidCompanionSettings): Promise<void> {
  try {
    await RemineCompanion.updateConfig({
      enabled: next.enabled,
      size: next.size,
      idleOpacity: next.idleOpacity,
      showSpeechBubble: next.showSpeechBubble,
      whitelistPackages: next.whitelistPackages,
      globalTypingMode: next.globalTypingMode,
    });
    if (next.enabled) {
      await RemineCompanion.startService();
    } else {
      await RemineCompanion.stopService();
    }
  } catch {
    // Native bridge may be unavailable before Android plugin is attached
  }
}

export function useCompanionSettings() {
  async function updateSettings(patch: Partial<AndroidCompanionSettings>): Promise<void> {
    const next: AndroidCompanionSettings = {
      ...settings.value,
      ...patch,
    };
    settings.value = next;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
    await syncNative(next);
  }

  async function togglePackage(packageName: string): Promise<void> {
    const current = new Set(settings.value.whitelistPackages);
    if (current.has(packageName)) {
      current.delete(packageName);
    } else {
      current.add(packageName);
    }
    await updateSettings({ whitelistPackages: [...current] });
  }

  async function resetPosition(): Promise<void> {
    await updateSettings({ position: 'bottom-right', customCoords: null });
    try {
      await RemineCompanion.resetPosition();
    } catch {
      // Ignore if native unavailable
    }
  }

  return {
    settings,
    updateSettings,
    togglePackage,
    resetPosition,
    syncCurrent: () => syncNative(settings.value),
  };
}
