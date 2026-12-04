import { copyFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, type Plugin, type ResolvedConfig } from 'vite';
import react from '@vitejs/plugin-react';

function normalizeBase(raw?: string): string {
  const trimmed = (raw ?? '/').trim();
  if (!trimmed || trimmed === '/') return '/';
  const cleaned = trimmed.replace(/^\/+|\/+$/g, '');
  return cleaned ? `/${cleaned}/` : '/';
}

/**
 * Copies `index.html` to `404.html` in the build output directory so GitHub Pages
 * boots the React router directly for `/404` and unknown deep links.
 */
function githubPages404Fallback(): Plugin {
  let outDir = 'dist';
  let rootDir = process.cwd();
  return {
    name: 'github-pages-404-fallback',
    configResolved(config: ResolvedConfig) {
      outDir = config.build.outDir;
      rootDir = config.root;
    },
    closeBundle() {
      const targetOutDir = resolve(rootDir, outDir);
      const indexHtml = resolve(targetOutDir, 'index.html');
      const notFoundHtml = resolve(targetOutDir, '404.html');
      if (existsSync(indexHtml)) {
        copyFileSync(indexHtml, notFoundHtml);
      }
    },
  };
}

export default defineConfig({
  base: normalizeBase(process.env.VITE_BASE_PATH),
  plugins: [react(), githubPages404Fallback()],
  server: {
    allowedHosts: ['.trycloudflare.com'],
    watch: {
      ignored: ['**/assets/**'],
    },
  },
  preview: {
    allowedHosts: ['.trycloudflare.com'],
  },
});
