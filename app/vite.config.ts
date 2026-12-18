import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import vue from '@vitejs/plugin-vue';
import { defineConfig, type Plugin } from 'vite';

/**
 * Serves `../shared/assets/*.gif` at `/assets/...` in dev and copies them to
 * `<outDir>/assets/` on build so WebView previews share the single GIF source.
 */
function sharedAssetsPlugin(): Plugin {
  const sourceDir = resolve(__dirname, '../shared/assets');
  let outDir = resolve(__dirname, 'dist');

  return {
    name: 'remine-shared-assets',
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
  plugins: [vue(), sharedAssetsPlugin()],
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
      '@shared': resolve(__dirname, '../shared'),
    },
  },
  server: {
    port: 5174,
    strictPort: true,
  },
});
