import { defineManifest } from '@crxjs/vite-plugin';

export default defineManifest({
  manifest_version: 3,
  name: 'Remine — Gemini Status Companion',
  description: 'Animated companion widget that reacts to your typing and Gemini responses in real time.',
  version: '0.1.0',
  permissions: ['storage'],
  host_permissions: ['https://gemini.google.com/*'],
  action: {
    default_popup: 'src/popup/index.html',
    default_title: 'Remine Settings',
  },
  content_scripts: [
    {
      matches: ['https://gemini.google.com/*'],
      js: ['src/content/index.ts'],
      run_at: 'document_idle',
    },
  ],
  web_accessible_resources: [
    {
      resources: ['assets/*.gif'],
      matches: ['https://gemini.google.com/*'],
    },
  ],
});
