import type { AiSignal } from '@/core/stateMachine';
import type { PlatformAdapter, PlatformCallbacks } from './types';

const THROTTLE_MS = 120;

export function getInputText(el: HTMLElement | null): string {
  if (!el) return '';
  if (el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement) {
    return el.value.trim();
  }
  return el.innerText?.trim() ?? '';
}

export function isDisabled(el: HTMLElement): boolean {
  return el.hasAttribute('disabled') || el.getAttribute('aria-disabled') === 'true';
}

export function isVisible(el: HTMLElement): boolean {
  if (!el.isConnected) return false;
  const style = window.getComputedStyle(el);
  if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
    return false;
  }
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

export function queryFirst(selectors: string[], root: ParentNode = document): HTMLElement | null {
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

function parseRgbLuminance(color: string): number | null {
  const match = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
  if (!match) return null;
  const r = Number(match[1]) / 255;
  const g = Number(match[2]) / 255;
  const b = Number(match[3]) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export interface BaseAdapterConfig {
  inputSelector: string;
  sendButtonSelectors: string[];
  attributeFilter: string[];
}

/**
 * Shared DOM event, MutationObserver, SPA navigation, and theme-detection base
 * for chat-platform adapters.
 */
export abstract class BaseDomAdapter implements PlatformAdapter {
  abstract readonly name: string;

  protected callbacks: PlatformCallbacks | null = null;
  protected lastTextSnapshot = '';

  private observer: MutationObserver | null = null;
  private themeObserver: MutationObserver | null = null;
  private lastUrl = '';
  private lastDarkState: boolean | null = null;
  private throttleTimer: ReturnType<typeof setTimeout> | null = null;
  private rafId: number | null = null;
  private isComposing = false;

  protected abstract get config(): BaseAdapterConfig;
  protected abstract evaluateAiState(): void;

  protected isPromptInputTarget(event: Event): HTMLElement | null {
    const path = event.composedPath();
    for (const node of path) {
      if (!(node instanceof HTMLElement)) continue;
      if (node.id === 'remine-companion-root') return null;
      if (node.matches(this.config.inputSelector)) return node;
    }
    return null;
  }

  private readonly handleInput = (event: Event): void => {
    if (this.isPromptInputTarget(event)) {
      this.callbacks?.onUserTyping();
    }
  };

  private readonly handleCompositionStart = (event: Event): void => {
    if (this.isPromptInputTarget(event)) {
      this.isComposing = true;
      this.callbacks?.onUserTyping();
    }
  };

  private readonly handleCompositionUpdate = (event: Event): void => {
    if (this.isPromptInputTarget(event)) {
      this.callbacks?.onUserTyping();
    }
  };

  private readonly handleCompositionEnd = (event: Event): void => {
    if (this.isPromptInputTarget(event)) {
      this.isComposing = false;
      this.callbacks?.onUserTyping();
    }
  };

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    const inputEl = this.isPromptInputTarget(event);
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

    for (const selector of this.config.sendButtonSelectors) {
      try {
        if (target.closest(selector)) {
          const activeInput = document.querySelector<HTMLElement>(this.config.inputSelector);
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
        attributeFilter: this.config.attributeFilter,
      });
    }

    if (document.documentElement) {
      this.themeObserver = new MutationObserver(() => {
        this.notifyThemeIfChanged();
      });
      this.themeObserver.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['class', 'data-theme', 'style'],
      });
    }
  }

  unmount(): void {
    this.observer?.disconnect();
    this.observer = null;
    this.themeObserver?.disconnect();
    this.themeObserver = null;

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

    if (html?.classList.contains('light') || html?.getAttribute('data-theme') === 'light') {
      return false;
    }

    if (body) {
      const bgLum = parseRgbLuminance(window.getComputedStyle(body).backgroundColor);
      if (bgLum !== null) {
        return bgLum < 0.4;
      }
    }

    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  }

  protected emitAiSignal(signal: AiSignal): void {
    this.callbacks?.onAiSignal(signal);
  }

  protected updateStreamingSignal(
    stopButton: HTMLElement | null,
    thinkingEl: HTMLElement | null,
    latestText: string,
  ): void {
    let signal: AiSignal = 'idle';

    if (stopButton) {
      // Streaming is active: distinguish thinking before/between tokens from active text writing.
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

    this.emitAiSignal(signal);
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
}
