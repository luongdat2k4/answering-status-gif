import { BaseDomAdapter, queryFirst, type BaseAdapterConfig } from './base';

const CHATGPT_CONFIG: BaseAdapterConfig = {
  inputSelector:
    '#prompt-textarea, div.ProseMirror[contenteditable="true"], [data-testid="composer-text-input"], form textarea:not([aria-hidden="true"])',
  sendButtonSelectors: [
    'button[data-testid="send-button"]',
    'button[aria-label*="Send prompt" i]',
    'button[aria-label*="Send message" i]',
    'button[aria-label*="Gửi" i]',
  ],
  attributeFilter: ['class', 'aria-label', 'disabled', 'data-testid', 'data-is-streaming'],
};

const STOP_BUTTON_SELECTORS = [
  'button[data-testid="stop-button"]',
  'button[aria-label*="Stop generating" i]',
  'button[aria-label*="Stop streaming" i]',
  'button[aria-label*="Stop" i]',
  'button[aria-label*="Dừng" i]',
];

const ACTIVE_THINKING_SELECTORS = [
  '[data-testid="loading-indicator"]',
  '.result-thinking',
  '.animate-pulse',
  '[data-testid*="reasoning" i]',
  '[class*="thinking" i]',
];

export class ChatGptAdapter extends BaseDomAdapter {
  readonly name = 'chatgpt';

  protected get config(): BaseAdapterConfig {
    return CHATGPT_CONFIG;
  }

  protected evaluateAiState(): void {
    const stopButton = queryFirst(STOP_BUTTON_SELECTORS);

    const assistantMessages = document.querySelectorAll<HTMLElement>(
      '[data-message-author-role="assistant"]',
    );
    const lastAssistant =
      assistantMessages.length > 0 ? assistantMessages[assistantMessages.length - 1] : null;

    // Prefer `.markdown` / `.prose` inside the latest assistant turn so reasoning/thinking
    // headers alone aren't mistaken for answer text before the response starts streaming.
    const responseBody =
      lastAssistant?.querySelector<HTMLElement>('.markdown, .prose') ?? lastAssistant;
    const latestText = responseBody?.innerText?.trim() ?? '';

    const thinkingEl = lastAssistant
      ? queryFirst(ACTIVE_THINKING_SELECTORS, lastAssistant)
      : queryFirst(['[data-testid="loading-indicator"]', '.result-thinking']);

    this.updateStreamingSignal(stopButton, thinkingEl, latestText);
  }
}
