import { registerPlugin, WebPlugin } from '@capacitor/core';
import type { CompanionSettings, CompanionState } from '@shared/core/companion';

export interface PermissionsStatus {
  overlay: boolean;
  accessibility: boolean;
  batteryOptimization: boolean;
}

export interface InstalledAppInfo {
  packageName: string;
  label: string;
  category: 'messaging' | 'ai' | 'other';
  isSuggested: boolean;
}

export interface NativeCompanionConfig {
  enabled: boolean;
  size: CompanionSettings['size'];
  idleOpacity: number;
  showSpeechBubble: boolean;
  whitelistPackages: string[];
  globalTypingMode: boolean;
}

export interface DebugLogEntry {
  timestamp: number;
  packageName: string;
  state: CompanionState;
  event: string;
}

export interface DebugSnapshot {
  currentPackage: string;
  currentState: CompanionState;
  logs: DebugLogEntry[];
}

export interface RemineCompanionPlugin {
  getPermissionsStatus(): Promise<PermissionsStatus>;
  requestOverlayPermission(): Promise<void>;
  openAccessibilitySettings(): Promise<void>;
  requestIgnoreBatteryOptimization(): Promise<void>;
  getInstalledApps(): Promise<{ apps: InstalledAppInfo[] }>;
  updateConfig(config: NativeCompanionConfig): Promise<void>;
  startService(): Promise<void>;
  stopService(): Promise<void>;
  resetPosition(): Promise<void>;
  getDebugLogs(): Promise<DebugSnapshot>;
  clearDebugLogs(): Promise<void>;
}

const MOCK_APPS: InstalledAppInfo[] = [
  { packageName: 'com.zing.zalo', label: 'Zalo', category: 'messaging', isSuggested: true },
  { packageName: 'com.facebook.orca', label: 'Messenger', category: 'messaging', isSuggested: true },
  { packageName: 'org.telegram.messenger', label: 'Telegram', category: 'messaging', isSuggested: true },
  { packageName: 'com.google.android.apps.bard', label: 'Google Gemini', category: 'ai', isSuggested: true },
  { packageName: 'com.openai.chatgpt', label: 'ChatGPT', category: 'ai', isSuggested: true },
  { packageName: 'com.whatsapp', label: 'WhatsApp', category: 'messaging', isSuggested: false },
];

class RemineCompanionWeb extends WebPlugin implements RemineCompanionPlugin {
  private mockPermissions: PermissionsStatus = {
    overlay: true,
    accessibility: false,
    batteryOptimization: true,
  };

  private mockLogs: DebugLogEntry[] = [
    {
      timestamp: Date.now() - 4000,
      packageName: 'com.zing.zalo',
      state: 'user_typing',
      event: 'TYPE_VIEW_TEXT_CHANGED (web preview)',
    },
    {
      timestamp: Date.now() - 1500,
      packageName: 'com.zing.zalo',
      state: 'done',
      event: 'MESSAGE_SENT (web preview)',
    },
  ];

  async getPermissionsStatus(): Promise<PermissionsStatus> {
    return { ...this.mockPermissions };
  }

  async requestOverlayPermission(): Promise<void> {
    this.mockPermissions.overlay = true;
  }

  async openAccessibilitySettings(): Promise<void> {
    this.mockPermissions.accessibility = true;
  }

  async requestIgnoreBatteryOptimization(): Promise<void> {
    this.mockPermissions.batteryOptimization = true;
  }

  async getInstalledApps(): Promise<{ apps: InstalledAppInfo[] }> {
    return { apps: MOCK_APPS };
  }

  async updateConfig(_config: NativeCompanionConfig): Promise<void> {
    // No-op in web preview
  }

  async startService(): Promise<void> {
    // No-op in web preview
  }

  async stopService(): Promise<void> {
    // No-op in web preview
  }

  async resetPosition(): Promise<void> {
    // No-op in web preview
  }

  async getDebugLogs(): Promise<DebugSnapshot> {
    return {
      currentPackage: 'com.zing.zalo',
      currentState: 'idle',
      logs: [...this.mockLogs],
    };
  }

  async clearDebugLogs(): Promise<void> {
    this.mockLogs = [];
  }
}

export const RemineCompanion = registerPlugin<RemineCompanionPlugin>('RemineCompanion', {
  web: () => new RemineCompanionWeb(),
});
