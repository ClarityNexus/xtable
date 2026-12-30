import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vue from '@vitejs/plugin-vue';
import vueJsx from '@vitejs/plugin-vue-jsx';
import { playwright } from '@vitest/browser-playwright';
import { mergeConfig } from 'vitest/config';
import { createAliases } from '../build/config.mjs';
import { packageDirectory } from '../package-directories.mjs';
import {
  createSiteOptionalAliases,
  createSitePrivateTestExcludes,
  filterPresentPackages,
} from '../optional-packages.mjs';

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
  'ui-element-plus': [],
  'ui-antdv-next': [],
  'ui-naive-ui': [],
  'ui-mdesign3': [],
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
  shared: ['shared'],
  xtable: ['shared', 'xtable', 'ui-antdv-next'],
  'ui-element-plus': ['shared', 'ui-element-plus'],
  'ui-antdv-next': ['shared', 'ui-antdv-next'],
  'ui-naive-ui': ['shared', 'ui-naive-ui'],
  'ui-mdesign3': ['shared', 'ui-mdesign3'],
  'plugin-export': [
    'shared',
    'xtable',
    'ui-antdv-next',
    'plugin-export',
    'plugin-format',
    'plugin-pivot',
  ],
  'plugin-find': [
    'shared',
    'xtable',
    'ui-antdv-next',
    'plugin-find',
    'plugin-export',
  ],
  'plugin-format': [
    'shared',
    'xtable',
    'ui-antdv-next',
    'plugin-format',
    'plugin-pivot',
    'plugin-sparkline',
  ],
  'plugin-master-detail': [
    'shared',
    'xtable',
    'ui-antdv-next',
    'plugin-master-detail',
    'plugin-pivot',
  ],
  'plugin-pivot': [
    'shared',
    'xtable',
    'ui-antdv-next',
    'plugin-pivot',
    'plugin-range',
    'plugin-find',
    'plugin-export',
    'plugin-format',
    'plugin-sparkline',
    'plugin-master-detail',
  ],
  'plugin-range': [
    'shared',
    'xtable',
    'ui-antdv-next',
    'plugin-range',
    'plugin-find',
    'plugin-format',
  ],
  'plugin-sparkline': ['shared', 'xtable', 'plugin-sparkline'],
  site: Object.keys(testPackages),
};

/**
 * 创建带有 Vue 编译、内部源码别名和统一 DOM 初始化的 Vitest 配置
 * @param {Record<string, Array<'locales' | 'utils'>>} packages - 测试涉及的包与公开子路径
 * @param {import('vitest/config').UserConfig['test']} [testOptions] - Vitest 测试选项
 * @returns {import('vitest/config').UserConfig} Vitest 用户配置
 */
function createConfig(packages, testOptions) {
  return {
    server: {
      fs: { allow: [fileURLToPath(new URL('../..', import.meta.url))] },
    },
    plugins: [vue(), vueJsx()],
    resolve: {
      alias: [
        ...createSiteOptionalAliases(),
        ...createAliases(packages, true),
        {
          find: '@vue/test-utils',
          replacement: resolveEsmEntry('@vue/test-utils'),
        },
        { find: 'vue-i18n', replacement: resolveEsmEntry('vue-i18n') },
      ],
    },
    test: mergeConfig(
      {
        globals: true,
        testTimeout: 20000,
        hookTimeout: 20000,
        browser: { detailsPanelPosition: 'bottom' },
      },
      testOptions,
    ),
  };
}

/**
 * 创建隔离的 Vitest unit 与 browser projects
 * @param {string[]} unitInclude - 单测文件匹配范围
 * @param {string[]} browserInclude - 浏览器测试文件匹配范围
 * @returns {import('vitest/config').UserConfig['test']['projects']} Vitest projects
 */
function createTestProjects(unitInclude, browserInclude) {
  return [
    {
      test: {
        name: 'unit',
        include: unitInclude,
        environment: 'jsdom',
        setupFiles: [fileURLToPath(new URL('./setup.js', import.meta.url))],
      },
    },
    {
      test: {
        name: 'browser',
        include: browserInclude,
        browser: {
          enabled: true,
          headless: true,
          detailsPanelPosition: 'bottom',
          viewport: { width: 900, height: 500 },
          provider: playwright({
            launchOptions: { channel: 'chrome' },
          }),
          instances: [{ browser: 'chromium' }],
        },
      },
    },
  ];
}

function getExistingTestPackages() {
  return Object.fromEntries(
    Object.entries(testPackages).filter(([name]) =>
      existsSync(
        new URL(
          `../../packages/${packageDirectory(name)}/package.json`,
          import.meta.url,
        ),
      ),
    ),
  );
}

/**
 * 按包裁剪别名并统一单测 include 的 Vitest 配置
 * @param {keyof typeof packageAliasSets} name - 包目录名或 site
 * @returns {import('vitest/config').UserConfig} 供该包 vitest.config 直接导出的配置
 */
export function createVitestConfig(name) {
  const names = packageAliasSets[name];
  assert.ok(names, `Unknown vitest package alias set: ${name}`);
  const packages = filterPresentPackages(
    Object.fromEntries(
      names.map((entry) => {
        assert.ok(
          Object.hasOwn(testPackages, entry),
          `Missing testPackages entry: ${entry}`,
        );
        return [entry, testPackages[entry]];
      }),
    ),
  );
  return createConfig(packages, {
    projects: createTestProjects(
      ['__tests__/unit/**/*.test.js'],
      ['__tests__/browser/**/*.test.js'],
    ).map((project) =>
      name === 'site'
        ? {
            ...project,
            test: {
              ...project.test,
              exclude: [
                '**/node_modules/**',
                '**/dist/**',
                ...createSitePrivateTestExcludes(),
              ],
            },
          }
        : project,
    ),
  });
}

const rootTestProjects = createTestProjects(
  [
    'devkit/vitest/workspace/**/*.test.js',
    'packages/*/__tests__/unit/**/*.test.js',
    'packages/ui/*/__tests__/unit/**/*.test.js',
    'site/__tests__/unit/**/*.test.js',
  ],
  [
    'packages/*/__tests__/browser/**/*.test.js',
    'packages/ui/*/__tests__/browser/**/*.test.js',
    'site/__tests__/browser/**/*.test.js',
  ],
).map((project) => ({
  ...project,
  test: {
    ...project.test,
    exclude: [
      '**/node_modules/**',
      '**/dist/**',
      ...createSitePrivateTestExcludes('site/'),
    ],
  },
}));

export default {
  ...createConfig(getExistingTestPackages(), {
    projects: rootTestProjects,
    coverage: {
      provider: 'v8',
      include: ['packages/xtable/src/**/*.{js,jsx,vue}'],
      reporter: ['text', 'html', 'lcov'],
      reportsDirectory: './coverage',
    },
  }),
  root: fileURLToPath(new URL('../..', import.meta.url)),
};
