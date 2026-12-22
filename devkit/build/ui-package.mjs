import { isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { build } from 'vite';
import vue from '@vitejs/plugin-vue';
import vueJsx from '@vitejs/plugin-vue-jsx';
import { buildTheme } from './theme.mjs';

/**
 * 构建 UI 适配包的 ESM / CJS 入口与主题产物
 * @param {string | URL} packageUrl - 适配包目录的模块地址
 * @returns {Promise<void>}
 */
export async function buildUiPackage(packageUrl) {
  const root = fileURLToPath(new URL('.', packageUrl));

  const pkg = createRequire(packageUrl)('./package.json');

  const externalIds = new Set([
    ...Object.keys(pkg.dependencies ?? {}),
    ...Object.keys(pkg.peerDependencies ?? {}),
  ]);

  const cssConfig = {
    preprocessorOptions: {
      scss: {
        silenceDeprecations: [
          'global-builtin',
          'import',
          'legacy-js-api',
          'mixed-decls',
          'new-global',
        ],
      },
    },
  };

  for (const format of ['es', 'cjs']) {
    const extension = format === 'es' ? 'mjs' : 'js';

    await build({
      configFile: false,
      root,
      css: cssConfig,
      plugins: [vue(), vueJsx()],
      build: {
        outDir: `${root}${format}`,
        lib: {
          entry: `${root}src/index.js`,
          formats: [format],
        },
        sourcemap: true,
        cssCodeSplit: false,
        rollupOptions: {
          external: (id) =>
            externalIds.has(id) ||
            id.startsWith('@claritynexus/shared/') ||
            (!id.startsWith('.') && !isAbsolute(id) && !id.startsWith('\0')),
          output: {
            format,
            exports: 'named',
            entryFileNames: `index.${extension}`,
            assetFileNames: (asset) =>
              asset.name?.endsWith('.css')
                ? 'index.css'
                : 'assets/[name]-[hash][extname]',
          },
        },
      },
    });
  }

  buildTheme(packageUrl);
}
