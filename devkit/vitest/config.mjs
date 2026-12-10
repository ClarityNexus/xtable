import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vue from '@vitejs/plugin-vue';
import vueJsx from '@vitejs/plugin-vue-jsx';
import { createAliases } from '../build/config.mjs';

const require = createRequire(new URL('../../package.json', import.meta.url));

/**
 * 解析包的 ESM 入口，避免 require.resolve 落到 CJS 门面
 * @param {string} name - 包名
 * @returns {string} 绝对路径
 */
function resolveEsmEntry(name) {
  const manifest = require.resolve(`${name}/package.json`);
  const pkg = require(manifest);
  const entry = pkg.exports?.['.']?.import || pkg.module || pkg.main;
  assert.ok(typeof entry === 'string', `Missing ESM entry for ${name}`);
  return join(dirname(manifest), entry);
}

export const testPackages = {
  'manufacturing-scenes': [],
  shared: ['locales'],
  xtable: ['locales', 'utils'],
  'plugin-pivot': ['locales', 'utils'],
  'plugin-range': ['locales'],
  'plugin-find': ['locales'],
  'plugin-format': ['locales'],
  'plugin-sparkline': [],
  'plugin-export': ['locales', 'utils'],
  'plugin-master-detail': [],
};

/** 各包单测所需的别名范围（裁剪全仓别名） */
export const packageAliasSets = {
  shared: ['shared', 'plugin-pivot'],
  xtable: Object.keys(testPackages),
  'plugin-export': [
    'shared',
    'xtable',
    'plugin-export',
    'plugin-format',
    'plugin-pivot',
  ],
  'plugin-find': ['shared', 'xtable', 'plugin-find'],
  'plugin-format': ['shared', 'xtable', 'plugin-format', 'plugin-pivot'],
  'plugin-master-detail': [
    'shared',
    'xtable',
    'plugin-master-detail',
    'plugin-pivot',
  ],
  'plugin-pivot': [
    'shared',
    'xtable',
    'plugin-pivot',
    'plugin-export',
    'plugin-format',
    'plugin-master-detail',
  ],
  'plugin-range': ['shared', 'xtable', 'plugin-range'],
  'plugin-sparkline': ['shared', 'plugin-sparkline'],
  playground: Object.keys(testPackages),
};

/**
 * 创建带有 Vue 编译、内部源码别名和统一 DOM 初始化的 Vitest 配置
 * @param {Record<string, Array<'locales' | 'utils'>>} packages - 测试涉及的包与公开子路径
 * @param {string[]} include - 测试文件匹配模式
 * @returns {import('vitest/config').UserConfig} Vitest 用户配置
 */
function createConfig(packages, include) {
  return {
    server: {
      fs: { allow: [fileURLToPath(new URL('../..', import.meta.url))] },
    },
    plugins: [vue(), vueJsx()],
    resolve: {
      alias: [
        ...createAliases(packages, true),
        {
          find: '@vue/test-utils',
          replacement: resolveEsmEntry('@vue/test-utils'),
        },
        { find: 'vue-i18n', replacement: resolveEsmEntry('vue-i18n') },
      ],
    },
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: [fileURLToPath(new URL('./setup.js', import.meta.url))],
      include,
      testTimeout: 20000,
      hookTimeout: 20000,
    },
  };
}

/**
 * 按包裁剪别名并统一 unit include 的 Vitest 配置
 * @param {keyof typeof packageAliasSets} name - 包目录名或 playground
 * @returns {import('vitest/config').UserConfig} 供该包 vitest.config 直接导出的配置
 */
export function createVitestConfig(name) {
  const names = packageAliasSets[name];
  assert.ok(names, `Unknown vitest package alias set: ${name}`);
  const packages = Object.fromEntries(
    names.map((entry) => {
      assert.ok(
        Object.hasOwn(testPackages, entry),
        `Missing testPackages entry: ${entry}`,
      );
      return [entry, testPackages[entry]];
    }),
  );
  return createConfig(packages, [
    '__tests__/unit/**/*.test.js',
    '__tests__/e2e/**/*.test.js',
  ]);
}

export default createConfig(testPackages, [
  fileURLToPath(new URL('./workspace/**/*.test.js', import.meta.url)),
  fileURLToPath(
    new URL('../../packages/*/__tests__/unit/**/*.test.js', import.meta.url),
  ),
  fileURLToPath(
    new URL('../../playground/__tests__/unit/**/*.test.js', import.meta.url),
  ),
]);
