import type { CompanionState } from '@/types/companion';

export type AiSignal = 'idle' | 'thinking' | 'writing';
export type StateListener = (state: CompanionState) => void;

export interface StateMachineOptions {
  userTypingTimeoutMs?: number;
  doneTimeoutMs?: number;
}

const DEFAULT_USER_TYPING_TIMEOUT_MS = 1500;
const DEFAULT_DONE_TIMEOUT_MS = 2500;

/**
 * Manages the 5-state companion lifecycle with priority:
 * thinking > writing > done > user_typing > idle.
 */
export class CompanionStateMachine {
  private state: CompanionState = 'idle';
  private listeners = new Set<StateListener>();
  private userTypingTimer: ReturnType<typeof setTimeout> | null = null;
  private doneTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly userTypingTimeoutMs: number;
  private readonly doneTimeoutMs: number;

  constructor(options: StateMachineOptions = {}) {
    this.userTypingTimeoutMs = options.userTypingTimeoutMs ?? DEFAULT_USER_TYPING_TIMEOUT_MS;
    this.doneTimeoutMs = options.doneTimeoutMs ?? DEFAULT_DONE_TIMEOUT_MS;
  }

  getState(): CompanionState {
    return this.state;
  }

  subscribe(listener: StateListener): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
    };
  }

  onUserTyping(): void {
    // AI states take higher priority than user typing.
    if (this.state === 'thinking' || this.state === 'writing') {
      return;
    }

    this.clearDoneTimer();
    this.setState('user_typing');

    this.clearUserTypingTimer();
    this.userTypingTimer = setTimeout(() => {
      this.userTypingTimer = null;
      if (this.state === 'user_typing') {
        this.setState('idle');
      }
    }, this.userTypingTimeoutMs);
  }

  onPromptSubmitted(): void {
    this.clearUserTypingTimer();
    this.clearDoneTimer();
    if (this.state !== 'writing') {
      this.setState('thinking');
    }
  }

  onAiSignal(signal: AiSignal): void {
    if (signal === 'thinking' || signal === 'writing') {
      this.clearUserTypingTimer();
      this.clearDoneTimer();
      this.setState(signal);
      return;
    }

    // Only transition to `done` when finishing an active AI phase.
    if (this.state === 'thinking' || this.state === 'writing') {
      this.clearUserTypingTimer();
      this.clearDoneTimer();
      this.setState('done');
      this.doneTimer = setTimeout(() => {
        this.doneTimer = null;
        if (this.state === 'done') {
          this.setState('idle');
        }
      }, this.doneTimeoutMs);
    }
  }

  reset(): void {
    this.clearUserTypingTimer();
    this.clearDoneTimer();
    this.setState('idle');
  }

  destroy(): void {
    this.clearUserTypingTimer();
    this.clearDoneTimer();
    this.listeners.clear();
  }

  private setState(next: CompanionState): void {
    if (this.state === next) return;
    this.state = next;
    for (const listener of this.listeners) {
      listener(next);
    }
  }

  private clearUserTypingTimer(): void {
    if (this.userTypingTimer !== null) {
      clearTimeout(this.userTypingTimer);
      this.userTypingTimer = null;
    }
  }

  private clearDoneTimer(): void {
    if (this.doneTimer !== null) {
      clearTimeout(this.doneTimer);
      this.doneTimer = null;
    }
  }
}
