import { BaseDomAdapter, queryFirst, type BaseAdapterConfig } from './base';

const GEMINI_CONFIG: BaseAdapterConfig = {
  inputSelector:
    'rich-textarea .ql-editor, rich-textarea [contenteditable], [role="textbox"][contenteditable], div.ql-editor[contenteditable], textarea',
  sendButtonSelectors: [
    'button[aria-label*="Send" i]',
    'button[aria-label*="Gửi" i]',
    'button.send-button',
    'button:has(mat-icon[fonticon="send"])',
  ],
  attributeFilter: ['class', 'aria-label', 'disabled', 'data-thinking'],
};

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

const ACTIVE_THINKING_SELECTORS = [
  'model-thoughts[data-thinking="true"]',
  '[data-test-id="thinking-indicator"]',
  'mat-progress-spinner',
  '.avatar_spinner_animation',
];

export class GeminiAdapter extends BaseDomAdapter {
  readonly name = 'gemini';

  protected get config(): BaseAdapterConfig {
    return GEMINI_CONFIG;
  }

  protected evaluateAiState(): void {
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

    this.updateStreamingSignal(stopButton, thinkingEl, latestText);
  }
}
