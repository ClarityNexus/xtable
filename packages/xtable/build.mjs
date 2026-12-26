import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { readdirSync } from 'node:fs';
import { build } from 'vite';
import vue from '@vitejs/plugin-vue';
import vueJsx from '@vitejs/plugin-vue-jsx';
import { buildTheme } from '../../devkit/build/theme.mjs';
import {
  importMetaUrlPolyfillIntro,
  importMetaUrlPolyfillVariableName,
} from '../../devkit/build/build.mjs';

// ─── 常量 ──────────────────────────────────────────────────────────────────────

const __dirname = fileURLToPath(new URL('.', import.meta.url));

const pkg = createRequire(import.meta.url)('./package.json');

const { name, dependencies = {}, peerDependencies = {} } = pkg;

const externalDependencies = [
  ...Object.keys(dependencies),
  ...Object.keys(peerDependencies),
];

/**
 * 判断模块是否应作为依赖保留在构建产物之外
 * @param {string} id - 待解析的模块标识符
 * @returns {boolean} 是否为声明的依赖或共享包子路径
 */
const external = (id) =>
  externalDependencies.includes(id) || id.startsWith('@claritynexus/shared/');

const banner = `/**
 * ${name} v${pkg.version}
 * (c) ${new Date().getFullYear()} ${pkg.author}
 * @license ${pkg.license}
 */`;

const globals = {
  vue: 'Vue',
  '@vueuse/core': 'VueUse',
  'lodash-es': '_',
  'async-validator': 'AsyncValidator',
  sortablejs: 'Sortable',
  'vue-i18n': 'VueI18n',
  '@claritynexus/shared': 'ClarityShared',
};

const devConfig = {
  sourcemap: { css: true },
};

const localesDir = resolve(__dirname, 'src/locales');

// { 'zh-cn': '/abs/path/src/locales/zh-cn.js', ... }
const localeMap = Object.fromEntries(
  readdirSync(localesDir)
    .filter((f) => f.endsWith('.js'))
    .map((f) => [f.replace(/\.js$/, ''), resolve(localesDir, f)]),
);

const moduleEntries = {
  index: resolve(__dirname, 'src/index.js'),
  'utils/tree': resolve(__dirname, 'src/public/tree.js'),
  'utils/group': resolve(__dirname, 'src/public/group.js'),
  ...Object.fromEntries(
    Object.entries(localeMap).map(([locale, path]) => [
      `locales/${locale}`,
      path,
    ]),
  ),
};

/**
 * 为样式资源提供固定入口名，其他资源保留内容哈希
 * @param {import('rollup').PreRenderedAsset} asset - 待输出的资源元信息
 * @returns {string} 资源文件名或 Rollup 文件名模板
 */
const assetFileNames = (asset) =>
  asset.name?.endsWith('.css') ? 'index.css' : 'assets/[name]-[hash][extname]';

// ─── 工具函数 ──────────────────────────────────────────────────────────────────

/**
 * 将连字符分隔的语言标识转换为 UMD 全局名称所需的帕斯卡命名
 * @param {string} str - 连字符分隔的标识符
 * @returns {string} 各段首字母大写后拼接的标识符
 */
function toPascalCase(str) {
  return str
    .split('-')
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join('');
}

// ─── 构建任务 ──────────────────────────────────────────────────────────────────

/**
 * 构建指定模块格式的主入口、公开工具和语言包，并输出样式及源码映射
 * @param {'es' | 'cjs'} format - 目标模块格式
 * @returns {Promise<void>} 所有模块产物写入完成后兑现
 */
async function buildModules(format) {
  const extension = format === 'es' ? 'mjs' : 'js';

  console.log(`\n[build] ${format.toUpperCase()}...`);

  await build({
    configFile: false,
    root: __dirname,
    base: './',
    dev: devConfig,
    plugins: [vue(), vueJsx()],
    build: {
      outDir: resolve(__dirname, format),
      lib: { entry: moduleEntries, formats: [format] },
      rolldownOptions: {
        ...(format === 'es'
          ? {}
          : {
              transform: {
                define: {
                  'import.meta.url': importMetaUrlPolyfillVariableName,
                },
              },
            }),
        // CJS 内联 ESM-only 依赖（lodash-es / @vueuse/*），避免 require() 触发 ERR_REQUIRE_ESM
        external: (id) =>
          (format === 'es' ||
            (id !== 'lodash-es' &&
              id !== '@vueuse/core' &&
              !id.startsWith('@vueuse/'))) &&
          external(id),
        output: {
          format,
          ...(format === 'es' ? {} : { intro: importMetaUrlPolyfillIntro }),
          entryFileNames: `[name].${extension}`,
          chunkFileNames: `chunks/[name]-[hash].${extension}`,
          exports: 'named',
          assetFileNames,
          banner,
        },
      },
      sourcemap: true,
      cssCodeSplit: false,
    },
  });

  console.log(`[build] ${format.toUpperCase()} 完成`);
}

/**
 * 构建可通过浏览器全局变量加载的核心 UMD 主包
 * @returns {Promise<void>} 主包及其样式和源码映射写入完成后兑现
 */
async function buildUmdCore() {
  console.log('\n[build] UMD 主包...');

  await build({
    configFile: false,
    root: __dirname,
    base: './',
    dev: devConfig,
    plugins: [vue(), vueJsx()],
    build: {
      outDir: resolve(__dirname, 'umd'),
      lib: {
        entry: resolve(__dirname, 'src/index.js'),
        name: 'ClarityXTable',
        formats: ['umd'],
        fileName: () => 'index.umd.js',
      },
      rolldownOptions: {
        transform: {
          define: {
            'import.meta.url': importMetaUrlPolyfillVariableName,
          },
        },
        external: (id) => id !== 'lodash-es' && external(id),
        output: {
          intro: importMetaUrlPolyfillIntro,
          banner,
          exports: 'named',
          globals,
          assetFileNames,
        },
      },
      sourcemap: true,
      cssCodeSplit: false,
    },
  });

  console.log('[build] UMD 主包完成');
}

/**
 * 并行构建各语言的独立 UMD 入口，保留已生成的其他语言产物
 * @returns {Promise<void>} 全部语言包及源码映射写入完成后兑现
 */
async function buildUmdLocales() {
  console.log('\n[build] UMD locale...');

  await Promise.all(
    Object.keys(localeMap).map(async (locale) => {
      await build({
        configFile: false,
        root: __dirname,
        build: {
          outDir: resolve(__dirname, 'umd/locales'),
          emptyOutDir: false,
          lib: {
            entry: localeMap[locale],
            name: `ClarityXTableLocale${toPascalCase(locale)}`,
            formats: ['umd'],
            fileName: () => `${locale}.js`,
          },
          rolldownOptions: {
            output: { banner, exports: 'default' },
          },
          sourcemap: true,
        },
      });

      console.log(`[build] UMD locale: ${locale}.js`);
    }),
  );

  console.log('[build] UMD locale 完成');
}

// ─── 执行 ──────────────────────────────────────────────────────────────────────

await buildModules('es');
await buildModules('cjs');
await buildUmdCore();
await buildUmdLocales();

buildTheme(import.meta.url);

// Node ESM requires the explicit extension for this build-only verifier.
await import('./verify-worker-build.mjs');
await import('./verify-build-boundaries.mjs');
