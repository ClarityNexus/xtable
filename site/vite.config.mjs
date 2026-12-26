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
  plugins: [vue(), vueJsx(), mkcert()],
  worker: { plugins: () => [vueJsx()] },
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  css: {
    preprocessorOptions: {
      scss: {
        javascriptEnabled: true,
      },
    },
  },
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
