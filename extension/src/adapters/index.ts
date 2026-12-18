import { ChatGptAdapter } from './chatgpt';
import { GeminiAdapter } from './gemini';
import type { PlatformAdapter } from './types';

export function createPlatformAdapter(hostname: string = window.location.hostname): PlatformAdapter {
  const host = hostname.toLowerCase();
  if (host === 'chatgpt.com' || host.endsWith('.chatgpt.com') || host === 'chat.openai.com') {
    return new ChatGptAdapter();
  }
  return new GeminiAdapter();
}

export type { PlatformAdapter, PlatformCallbacks } from './types';
