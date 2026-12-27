import { readdirSync } from 'node:fs';
import { isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import vueJsx from '@vitejs/plugin-vue-jsx';
import { buildTheme } from '../../devkit/build/theme.mjs';

const root = fileURLToPath(new URL('.', import.meta.url));

const locales = readdirSync(`${root}src/locales`)
  .filter((name) => name.endsWith('.js'))
  .map((name) => [
    `locales/${name.slice(0, -3)}`,
    `${root}src/locales/${name}`,
  ]);

const utils = readdirSync(`${root}src/utils`)
  .filter((name) => name.endsWith('.js'))
  .map((name) => [`utils/${name.slice(0, -3)}`, `${root}src/utils/${name}`]);

const entries = {
  index: `${root}src/index.js`,
  'services/row-feature-meta': `${root}src/services/row-feature-meta.js`,
  ...Object.fromEntries(locales),
  ...Object.fromEntries(utils),
};

for (const format of ['es', 'cjs']) {
  const extension = format === 'es' ? 'mjs' : 'js';

  await build({
    configFile: false,
    root,
    plugins: [vueJsx()],
    build: {
      outDir: `${root}${format}`,
      lib: { entry: entries, formats: [format] },
      sourcemap: true,
      rolldownOptions: {
        // CJS 内联 ESM-only 依赖（lodash-es / @vueuse/*），避免 require() 触发 ERR_REQUIRE_ESM
        external: (id) =>
          (format === 'es' ||
            (id !== 'lodash-es' &&
              id !== '@vueuse/core' &&
              !id.startsWith('@vueuse/'))) &&
          id !== '@vue/shared' &&
          !id.startsWith('.') &&
          !isAbsolute(id) &&
          !id.startsWith('\0'),
        output: {
          format,
          exports: 'named',
          entryFileNames: `[name].${extension}`,
          chunkFileNames: `chunks/[name]-[hash].${extension}`,
        },
      },
    },
  });
}

await build({
  configFile: false,
  root,
  plugins: [vueJsx()],
  build: {
    outDir: `${root}umd`,
    sourcemap: true,
    lib: {
      entry: `${root}src/index.js`,
      name: 'ClarityShared',
      formats: ['umd'],
      fileName: () => 'index.js',
    },
    rolldownOptions: {
      external: ['vue', '@vueuse/core', 'vue-i18n'],
      output: {
        globals: {
          vue: 'Vue',
          '@vueuse/core': 'VueUse',
          'vue-i18n': 'VueI18n',
        },
      },
    },
  },
});

buildTheme(import.meta.url);
