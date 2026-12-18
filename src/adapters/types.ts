import type { AiSignal } from '@/core/stateMachine';

export interface PlatformCallbacks {
  onUserTyping: () => void;
  onPromptSubmitted: () => void;
  onAiSignal: (signal: AiSignal) => void;
  onThemeChange?: (isDark: boolean) => void;
}

export interface PlatformAdapter {
  readonly name: string;
  mount(callbacks: PlatformCallbacks): void;
  unmount(): void;
  isDarkMode(): boolean;
}
