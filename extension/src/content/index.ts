import { createApp } from 'vue';
import App from './App.vue';
import tailwindStyles from './style.css?inline';

const HOST_ID = 'remine-companion-root';

function mountCompanion(): void {
  if (document.getElementById(HOST_ID)) {
    return;
  }

  const host = document.createElement('div');
  host.id = HOST_ID;
  host.style.position = 'fixed';
  host.style.inset = '0';
  host.style.pointerEvents = 'none';
  host.style.zIndex = '2147483647';

  const shadowRoot = host.attachShadow({ mode: 'open' });

  const styleEl = document.createElement('style');
  styleEl.textContent = tailwindStyles;
  shadowRoot.appendChild(styleEl);

  const mountPoint = document.createElement('div');
  shadowRoot.appendChild(mountPoint);

  (document.body || document.documentElement).appendChild(host);

  createApp(App).mount(mountPoint);
}

mountCompanion();
