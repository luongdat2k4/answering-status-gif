export type CompanionState = 'idle' | 'user_typing' | 'thinking' | 'writing' | 'done';

export type CompanionPosition = 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left' | 'custom';

export type CompanionSize = 'small' | 'medium' | 'large';

export interface CustomCoords {
  x: number;
  y: number;
}

export interface CompanionSettings {
  enabled: boolean;
  position: CompanionPosition;
  customCoords: CustomCoords | null;
  size: CompanionSize;
  idleOpacity: number;
  showSpeechBubble: boolean;
}

export const DEFAULT_SETTINGS: CompanionSettings = {
  enabled: true,
  position: 'bottom-right',
  customCoords: null,
  size: 'medium',
  idleOpacity: 0.85,
  showSpeechBubble: true,
};

export interface StateMeta {
  asset: string;
  label: string;
  speech: string;
}

export const STATE_META: Record<CompanionState, StateMeta> = {
  idle: {
    asset: 'assets/waiting_user_input.gif',
    label: 'Idle',
    speech: 'Đang chờ bạn nè...',
  },
  user_typing: {
    asset: 'assets/user_typing.gif',
    label: 'Typing',
    speech: 'Đang nghe bạn gõ...',
  },
  thinking: {
    asset: 'assets/ai_thingking.gif',
    label: 'Thinking',
    speech: 'Đang suy nghĩ...',
  },
  writing: {
    asset: 'assets/ai_typing.gif',
    label: 'Writing',
    speech: 'Đang viết nè...',
  },
  done: {
    asset: 'assets/ai_complete_answer.gif',
    label: 'Done',
    speech: 'Xong rồi!',
  },
};

export const COMPANION_STATES: CompanionState[] = [
  'idle',
  'user_typing',
  'thinking',
  'writing',
  'done',
];
