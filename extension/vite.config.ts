import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { crx } from '@crxjs/vite-plugin';
import vue from '@vitejs/plugin-vue';
import { defineConfig, type Plugin } from 'vite';
import manifest from './src/manifest.config';

/**
 * Copies root `assets/*.gif` into `<outDir>/assets/` on build and serves them
 * in Vite dev mode so `chrome.runtime.getURL('assets/...')` works without
 * duplicating GIF binaries into `public/`.
 */
function rootAssetsPlugin(): Plugin {
  const sourceDir = resolve(__dirname, '../shared/assets');
  let outDir = resolve(__dirname, 'dist');

  return {
    name: 'remine-root-assets',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    configureServer(server) {
      server.middlewares.use('/assets', (req, res, next) => {
        const filename = (req.url || '').replace(/^\/+/, '').split('?')[0];
        if (!filename || filename.includes('..')) {
          return next();
        }
        const filePath = resolve(sourceDir, filename);
        if (existsSync(filePath)) {
          res.setHeader('Content-Type', 'image/gif');
          res.end(readFileSync(filePath));
          return;
        }
        next();
      });
    },
    closeBundle() {
      if (!existsSync(sourceDir)) return;
      const targetDir = resolve(outDir, 'assets');
      mkdirSync(targetDir, { recursive: true });
      for (const entry of readdirSync(sourceDir)) {
        if (entry.toLowerCase().endsWith('.gif')) {
          copyFileSync(resolve(sourceDir, entry), resolve(targetDir, entry));
        }
      }
    },
  };
}

export default defineConfig({
  plugins: [vue(), crx({ manifest }), rootAssetsPlugin()],
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
    },
  },
  server: {
    port: 5173,
    strictPort: true,
    hmr: {
      port: 5173,
    },
  },
});
