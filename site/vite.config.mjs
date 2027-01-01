import { readFileSync } from 'fs';
import { resolve } from 'path';
import { fileURLToPath } from 'url';
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import vueJsx from '@vitejs/plugin-vue-jsx';
import mkcert from 'vite-plugin-mkcert';
import { createAliases } from '@claritynexus/devkit/config';
import {
  createSiteOptionalAliases,
  filterPresentPackages,
} from '@claritynexus/devkit/optional-packages';

const __dirname = fileURLToPath(new URL('.', import.meta.url));

const STACKBLITZ_INDEX = resolve(__dirname, 'public/stackblitz/index.html');

/**
 * Vite 开发/预览会把目录地址交给 SPA，导致 /stackblitz 落到首页。
 * GitHub Pages 会把该路径解析到 public/stackblitz/index.html。
 */
function serveStackblitzIndex(req, res, next) {
  const path = req.url?.split('?')[0] || '';

  if (path !== '/stackblitz' && path !== '/stackblitz/') {
    next();
    return;
  }

  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.end(readFileSync(STACKBLITZ_INDEX));
}

function stackblitzIndexPlugin() {
  return {
    name: 'stackblitz-index',
    configureServer(server) {
      server.middlewares.use(serveStackblitzIndex);
    },
    configurePreviewServer(server) {
      server.middlewares.use(serveStackblitzIndex);
    },
  };
}

export default defineConfig({
  root: __dirname,
  resolve: {
    alias: [
      ...createSiteOptionalAliases(),
      ...createAliases(
        filterPresentPackages({
          'manufacturing-scenes': [],
          xtable: ['locales', 'utils'],
          shared: ['locales'],
          'ui-element-plus': [],
          'ui-antdv-next': [],
          'ui-naive-ui': [],
          'plugin-pivot': ['locales', 'utils'],
          'plugin-range': ['locales'],
          'plugin-find': ['locales'],
          'plugin-format': ['locales'],
          'plugin-sparkline': [],
          'plugin-master-detail': [],
          'plugin-export': ['locales', 'utils'],
        }),
      ),
      { find: '@', replacement: resolve(__dirname, 'src') },
    ],
  },
  plugins: [vue(), vueJsx(), mkcert(), stackblitzIndexPlugin()],
  worker: { plugins: () => [vueJsx()] },
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  server: {
    https: true,
    host: '0.0.0.0',
    port: 3100,
    open: true,
    hmr: process.env.CLARITY_BROWSER_TEST ? false : undefined,
    watch: { ignored: ['**/__tests__/**', '**/test-results/**'] },
    fs: { allow: [resolve(__dirname, '..')] },
    proxy: {
      '/web': {
        target: 'https://ibs-sit.midea.com/',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: resolve(__dirname, 'dist'),
  },
});
