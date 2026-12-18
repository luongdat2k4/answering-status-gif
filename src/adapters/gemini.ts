import type { AiSignal } from '@/core/stateMachine';
import type { PlatformAdapter, PlatformCallbacks } from './types';

const THROTTLE_MS = 120;

const INPUT_SELECTOR =
  'rich-textarea .ql-editor, rich-textarea [contenteditable], [role="textbox"][contenteditable], div.ql-editor[contenteditable], textarea';

function isPromptInputTarget(event: Event): HTMLElement | null {
  const path = event.composedPath();
  for (const node of path) {
    if (!(node instanceof HTMLElement)) continue;
    if (node.id === 'remine-companion-root') return null;
    if (node.matches(INPUT_SELECTOR)) return node;
  }
  return null;
}

function getInputText(el: HTMLElement | null): string {
  if (!el) return '';
  if (el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement) {
    return el.value.trim();
  }
  return el.innerText?.trim() ?? '';
}

const STOP_BUTTON_SELECTORS = [
  'button[aria-label*="Stop generating" i]',
  'button[aria-label*="Stop response" i]',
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

const ACTIVE_THINKING_SELECTORS = [
  'model-thoughts[data-thinking="true"]',
  '[data-test-id="thinking-indicator"]',
  'mat-progress-spinner',
  '.avatar_spinner_animation',
];

function queryFirst(selectors: string[], root: ParentNode = document): HTMLElement | null {
  for (const selector of selectors) {
    try {
      const el = root.querySelector<HTMLElement>(selector);
      if (el && isVisible(el) && !isDisabled(el)) return el;
    } catch {
      // Ignore unsupported CSS selector errors (e.g., :has in older contexts)
    }
  }
  return null;
}

function isDisabled(el: HTMLElement): boolean {
  return el.hasAttribute('disabled') || el.getAttribute('aria-disabled') === 'true';
}

function isVisible(el: HTMLElement): boolean {
  if (!el.isConnected) return false;
  const style = window.getComputedStyle(el);
  if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
    return false;
  }
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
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
  private lastUrl = '';
  private lastTextSnapshot = '';
  private lastDarkState: boolean | null = null;
  private throttleTimer: ReturnType<typeof setTimeout> | null = null;
  private rafId: number | null = null;
  private isComposing = false;

  private readonly handleInput = (event: Event): void => {
    if (isPromptInputTarget(event)) {
      this.callbacks?.onUserTyping();
    }
  };

  private readonly handleCompositionStart = (event: Event): void => {
    if (isPromptInputTarget(event)) {
      this.isComposing = true;
      this.callbacks?.onUserTyping();
    }
  };

  private readonly handleCompositionUpdate = (event: Event): void => {
    if (isPromptInputTarget(event)) {
      this.callbacks?.onUserTyping();
    }
  };

  private readonly handleCompositionEnd = (event: Event): void => {
    if (isPromptInputTarget(event)) {
      this.isComposing = false;
      this.callbacks?.onUserTyping();
    }
  };

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    const inputEl = isPromptInputTarget(event);
    if (!inputEl) return;

    if (event.key === 'Enter' && !event.shiftKey && !this.isComposing && !event.isComposing) {
      if (getInputText(inputEl).length > 0) {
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
          const activeInput = document.querySelector<HTMLElement>(INPUT_SELECTOR);
          if (getInputText(activeInput).length > 0) {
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

    this.notifyThemeIfChanged();
    this.evaluateAiState();

    document.addEventListener('beforeinput', this.handleInput, true);
    document.addEventListener('input', this.handleInput, true);
    document.addEventListener('compositionstart', this.handleCompositionStart, true);
    document.addEventListener('compositionupdate', this.handleCompositionUpdate, true);
    document.addEventListener('compositionend', this.handleCompositionEnd, true);
    document.addEventListener('keydown', this.handleKeyDown, true);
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

    document.removeEventListener('beforeinput', this.handleInput, true);
    document.removeEventListener('input', this.handleInput, true);
    document.removeEventListener('compositionstart', this.handleCompositionStart, true);
    document.removeEventListener('compositionupdate', this.handleCompositionUpdate, true);
    document.removeEventListener('compositionend', this.handleCompositionEnd, true);
    document.removeEventListener('keydown', this.handleKeyDown, true);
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
      this.callbacks?.onAiSignal('idle');
    }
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

    const responseContainers = document.querySelectorAll<HTMLElement>('model-response');
    const lastContainer =
      responseContainers.length > 0 ? responseContainers[responseContainers.length - 1] : null;
    const thinkingEl = lastContainer
      ? queryFirst(ACTIVE_THINKING_SELECTORS, lastContainer)
      : queryFirst(['model-thoughts[data-thinking="true"]', '[data-test-id="thinking-indicator"]']);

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
