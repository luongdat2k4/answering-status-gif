import { defineManifest } from '@crxjs/vite-plugin';

const SUPPORTED_MATCHES = [
  'https://gemini.google.com/*',
  'https://chatgpt.com/*',
  'https://chat.openai.com/*',
];

export default defineManifest({
  manifest_version: 3,
  name: 'Remine — AI Status Companion',
  description:
    'Animated companion widget that reacts to your typing and AI responses in real time on Gemini and ChatGPT.',
  version: '0.1.0',
  permissions: ['storage'],
  host_permissions: SUPPORTED_MATCHES,
  action: {
    default_popup: 'src/popup/index.html',
    default_title: 'Remine Settings',
  },
  content_scripts: [
    {
      matches: SUPPORTED_MATCHES,
      js: ['src/content/index.ts'],
      run_at: 'document_idle',
    },
  ],
  web_accessible_resources: [
    {
      resources: ['assets/*.gif'],
      matches: SUPPORTED_MATCHES,
    },
  ],
});
