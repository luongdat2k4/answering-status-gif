import type { AiSignal } from '@/core/stateMachine';
import type { PlatformAdapter, PlatformCallbacks } from './types';

const THROTTLE_MS = 120;

const INPUT_SELECTORS = [
  'rich-textarea .ql-editor[contenteditable="true"]',
  'rich-textarea [contenteditable="true"]',
  '[role="textbox"][contenteditable="true"]',
  'div.ql-editor[contenteditable="true"]',
];

const STOP_BUTTON_SELECTORS = [
  'button[aria-label*="Stop" i]',
  'button[aria-label*="Dừng" i]',
  'button[mattooltip*="Stop" i]',
  'button.stop-button',
  'button:has(mat-icon[fonticon="stop"])',
  'button:has(mat-icon[data-mat-icon-name="stop_circle"])',
];

const SEND_BUTTON_SELECTORS = [
  'button[aria-label*="Send" i]',
  'button[aria-label*="Gửi" i]',
  'button.send-button',
  'button:has(mat-icon[fonticon="send"])',
];

const THINKING_SELECTORS = [
  'model-thoughts[data-thinking="true"]',
  '.thinking-process-container',
  '[aria-label*="Show thinking" i]',
  '[data-test-id="thinking-indicator"]',
  'mat-progress-spinner',
  '.avatar_spinner_animation',
];

function queryFirst(selectors: string[]): HTMLElement | null {
  for (const selector of selectors) {
    try {
      const el = document.querySelector<HTMLElement>(selector);
      if (el && isVisible(el)) return el;
    } catch {
      // Ignore unsupported CSS selector errors (e.g., :has in older contexts)
    }
  }
  return null;
}

function isVisible(el: HTMLElement): boolean {
  if (!el.isConnected) return false;
  const style = window.getComputedStyle(el);
  return style.display !== 'none' && style.visibility !== 'hidden' && style.opacity !== '0';
}

function parseRgbLuminance(color: string): number | null {
  const match = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
  if (!match) return null;
  const r = Number(match[1]) / 255;
  const g = Number(match[2]) / 255;
  const b = Number(match[3]) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export class GeminiAdapter implements PlatformAdapter {
  readonly name = 'gemini';

  private callbacks: PlatformCallbacks | null = null;
  private observer: MutationObserver | null = null;
  private attachedInput: HTMLElement | null = null;
  private lastUrl = '';
  private lastTextSnapshot = '';
  private lastDarkState: boolean | null = null;
  private throttleTimer: ReturnType<typeof setTimeout> | null = null;
  private rafId: number | null = null;
  private isComposing = false;

  private readonly handleInput = (): void => {
    this.callbacks?.onUserTyping();
  };

  private readonly handleCompositionStart = (): void => {
    this.isComposing = true;
    this.callbacks?.onUserTyping();
  };

  private readonly handleCompositionUpdate = (): void => {
    this.callbacks?.onUserTyping();
  };

  private readonly handleCompositionEnd = (): void => {
    this.isComposing = false;
    this.callbacks?.onUserTyping();
  };

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Enter' && !event.shiftKey && !this.isComposing && !event.isComposing) {
      const text = this.attachedInput?.innerText?.trim() ?? '';
      if (text.length > 0) {
        this.callbacks?.onPromptSubmitted();
      }
    }
  };

  private readonly handleDocumentClick = (event: MouseEvent): void => {
    const target = event.target as HTMLElement | null;
    if (!target) return;

    for (const selector of SEND_BUTTON_SELECTORS) {
      try {
        if (target.closest(selector)) {
          const text = this.attachedInput?.innerText?.trim() ?? '';
          if (text.length > 0) {
            this.callbacks?.onPromptSubmitted();
          }
          return;
        }
      } catch {
        // Ignore invalid selector
      }
    }
  };

  private readonly handlePopState = (): void => {
    this.checkNavigationAndRebind();
  };

  mount(callbacks: PlatformCallbacks): void {
    this.callbacks = callbacks;
    this.lastUrl = window.location.href;

    this.attachInputListeners();
    this.notifyThemeIfChanged();
    this.evaluateAiState();

    document.addEventListener('click', this.handleDocumentClick, true);
    window.addEventListener('popstate', this.handlePopState);

    this.observer = new MutationObserver(() => {
      this.scheduleEvaluation();
    });

    if (document.body) {
      this.observer.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['class', 'aria-label', 'disabled', 'data-thinking'],
      });
    }
  }

  unmount(): void {
    this.observer?.disconnect();
    this.observer = null;

    if (this.throttleTimer !== null) {
      clearTimeout(this.throttleTimer);
      this.throttleTimer = null;
    }
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    this.detachInputListeners();
    document.removeEventListener('click', this.handleDocumentClick, true);
    window.removeEventListener('popstate', this.handlePopState);
    this.callbacks = null;
  }

  isDarkMode(): boolean {
    const body = document.body;
    const html = document.documentElement;
    if (
      body?.classList.contains('dark-theme') ||
      body?.classList.contains('dark') ||
      html?.classList.contains('dark-theme') ||
      html?.classList.contains('dark') ||
      html?.getAttribute('data-theme') === 'dark'
    ) {
      return true;
    }

    if (body) {
      const bgLum = parseRgbLuminance(window.getComputedStyle(body).backgroundColor);
      if (bgLum !== null) {
        return bgLum < 0.4;
      }
    }

    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  }

  private scheduleEvaluation(): void {
    if (this.throttleTimer !== null) return;

    this.throttleTimer = setTimeout(() => {
      this.throttleTimer = null;
      this.rafId = requestAnimationFrame(() => {
        this.rafId = null;
        this.checkNavigationAndRebind();
        this.notifyThemeIfChanged();
        this.evaluateAiState();
      });
    }, THROTTLE_MS);
  }

  private checkNavigationAndRebind(): void {
    if (window.location.href !== this.lastUrl) {
      this.lastUrl = window.location.href;
      this.lastTextSnapshot = '';
      this.detachInputListeners();
      this.attachInputListeners();
      this.callbacks?.onAiSignal('idle');
      return;
    }

    if (!this.attachedInput || !this.attachedInput.isConnected) {
      this.detachInputListeners();
      this.attachInputListeners();
    }
  }

  private attachInputListeners(): void {
    const inputEl = queryFirst(INPUT_SELECTORS);
    if (!inputEl || inputEl === this.attachedInput) return;

    this.attachedInput = inputEl;
    inputEl.addEventListener('input', this.handleInput);
    inputEl.addEventListener('compositionstart', this.handleCompositionStart);
    inputEl.addEventListener('compositionupdate', this.handleCompositionUpdate);
    inputEl.addEventListener('compositionend', this.handleCompositionEnd);
    inputEl.addEventListener('keydown', this.handleKeyDown, true);
  }

  private detachInputListeners(): void {
    if (!this.attachedInput) return;
    this.attachedInput.removeEventListener('input', this.handleInput);
    this.attachedInput.removeEventListener('compositionstart', this.handleCompositionStart);
    this.attachedInput.removeEventListener('compositionupdate', this.handleCompositionUpdate);
    this.attachedInput.removeEventListener('compositionend', this.handleCompositionEnd);
    this.attachedInput.removeEventListener('keydown', this.handleKeyDown, true);
    this.attachedInput = null;
  }

  private notifyThemeIfChanged(): void {
    const isDark = this.isDarkMode();
    if (isDark !== this.lastDarkState) {
      this.lastDarkState = isDark;
      this.callbacks?.onThemeChange?.(isDark);
    }
  }

  private evaluateAiState(): void {
    const stopButton = queryFirst(STOP_BUTTON_SELECTORS);
    const thinkingEl = queryFirst(THINKING_SELECTORS);

    const latestResponses = document.querySelectorAll<HTMLElement>(
      'model-response message-content, .model-response-text, message-content',
    );
    const lastResponse =
      latestResponses.length > 0 ? latestResponses[latestResponses.length - 1] : null;
    const latestText = lastResponse?.innerText?.trim() ?? '';

    let signal: AiSignal = 'idle';

    if (stopButton) {
      // Streaming is active: determine whether Gemini is still thinking or actively writing text.
      const isTextGrowing = latestText.length > 0 && latestText !== this.lastTextSnapshot;
      if (isTextGrowing) {
        signal = 'writing';
      } else if (thinkingEl || latestText.length === 0) {
        signal = 'thinking';
      } else {
        signal = 'writing';
      }
      this.lastTextSnapshot = latestText;
    } else if (thinkingEl) {
      signal = 'thinking';
    } else {
      this.lastTextSnapshot = latestText;
      signal = 'idle';
    }

    this.callbacks?.onAiSignal(signal);
  }
}
