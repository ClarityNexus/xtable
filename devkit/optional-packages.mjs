import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { packageDirectory } from './package-directories.mjs';

/** 不随公开仓分发、检出后才参与站点与校验的工作区包 */
export const OPTIONAL_WORKSPACE_PACKAGES = [
  'ui-mdesign3',
  'plugin-export',
  'plugin-find',
  'plugin-format',
  'plugin-master-detail',
  'plugin-pivot',
  'plugin-range',
  'plugin-sparkline',
  'manufacturing-scenes',
];

/** 文档站完整装配所需的私有插件 */
export const OPTIONAL_SITE_PLUGINS = [
  'plugin-export',
  'plugin-find',
  'plugin-format',
  'plugin-master-detail',
  'plugin-pivot',
  'plugin-range',
  'plugin-sparkline',
];

/**
 * 定位仓库根目录；Vitest 转换后 `import.meta.url` 可能不是 file 协议
 * @returns {string} 工作区根路径
 */
export function workspaceRoot() {
  try {
    return resolve(dirname(fileURLToPath(import.meta.url)), '..');
  } catch {
    let directory = process.cwd();

    while (directory !== dirname(directory)) {
      if (existsSync(resolve(directory, 'devkit/package-directories.json'))) {
        return directory;
      }

      directory = dirname(directory);
    }

    throw new Error('Cannot locate workspace root');
  }
}

const root = workspaceRoot();

const packagesRoot = resolve(root, 'packages');

const optionalSiteRoot = resolve(root, 'site/src/optional');

/**
 * 判断目录名是否为可选工作区包
 * @param {string} name - 包目录标识
 * @returns {boolean} 是否可选
 */
export function isOptionalWorkspacePackage(name) {
  return OPTIONAL_WORKSPACE_PACKAGES.includes(name);
}

/**
 * 判断可选或公开包是否已检出到 packages/
 * @param {string} name - 包目录标识
 * @returns {boolean} 是否存在 package.json
 */
export function isWorkspacePackagePresent(name) {
  return existsSync(
    resolve(packagesRoot, packageDirectory(name), 'package.json'),
  );
}

/**
 * 去掉尚未检出的可选包，保留公开包与已检出的私有包
 * @param {Record<string, Array<'locales' | 'utils'>>} packages - 包名与子路径
 * @returns {Record<string, Array<'locales' | 'utils'>>} 当前工作区可解析的包
 */
export function filterPresentPackages(packages) {
  return Object.fromEntries(
    Object.entries(packages).filter(
      ([name]) =>
        isWorkspacePackagePresent(name) || !isOptionalWorkspacePackage(name),
    ),
  );
}

/**
 * 文档站是否已检出全部私有插件
 * @returns {boolean} 插件源码是否齐全
 */
export function hasSitePlugins() {
  return OPTIONAL_SITE_PLUGINS.every((name) => isWorkspacePackagePresent(name));
}

/**
 * 文档站是否已检出制造场景及其依赖插件
 * @returns {boolean} 场景示例是否可装配
 */
export function hasSiteScenes() {
  return hasSitePlugins() && isWorkspacePackagePresent('manufacturing-scenes');
}

/**
 * 按当前检出情况选择站点可选模块的完整实现或占位实现
 * @param {string} name - optional 目录下的模块名，不含扩展名
 * @param {boolean} available - 完整实现是否可用
 * @returns {string} 绝对路径
 */
function optionalSiteModule(name, available) {
  return resolve(optionalSiteRoot, `${name}.${available ? 'full' : 'stub'}.js`);
}

/**
 * 站点可选模块别名，供 Vite 与 Vitest 在缺少私有包时仍能解析入口
 * @returns {import('vite').Alias[]} 可选模块别名
 */
export function createSiteOptionalAliases() {
  const plugins = hasSitePlugins();

  const scenes = hasSiteScenes();

  return [
    {
      find: '@clarity-site/optional-plugins',
      replacement: optionalSiteModule('plugins', plugins),
    },
    {
      find: '@clarity-site/optional-docs',
      replacement: optionalSiteModule('docs', plugins && scenes),
    },
    {
      find: '@clarity-site/optional-demos',
      replacement: optionalSiteModule('demos', plugins),
    },
    {
      find: '@clarity-site/optional-scenes',
      replacement: optionalSiteModule('scenes', scenes),
    },
  ];
}

/** 依赖私有插件源码的站点单测 */
export const SITE_PLUGIN_UNIT_TESTS = [
  'pivot-chart-example.test.js',
  'pivot-chart-series-example.test.js',
  'pivot-example.test.js',
  'pivot-grouping-example.test.js',
  'pivot-remote-example.test.js',
  'pivot-views-example.test.js',
  'plugin-examples.test.js',
];

/** 依赖制造场景源码的站点单测 */
export const SITE_SCENE_UNIT_TESTS = [
  'configuration-diff.test.js',
  'doc-line-governance.test.js',
  'doc-line.test.js',
  'exception-board.test.js',
  'exception-import-page.test.js',
  'exception-import.test.js',
  'master-tree.test.js',
  'pivot-ask-governance.test.js',
  'pivot-ask.test.js',
  'scene-action-error.test.js',
  'scene-action-lock.test.js',
  'scene-audit-retry.test.js',
  'scene-authorization.test.js',
  'scene-host.test.js',
  'scene-pack.test.js',
  'scene-preview-cancellation.test.js',
  'scene-registry.test.js',
];

/**
 * 缺少私有包时跳过对应站点单测
 * @param {string} [prefix] - 相对测试根的目录前缀，根配置传入 `site/`
 * @returns {string[]} Vitest exclude 模式
 */
export function createSitePrivateTestExcludes(prefix = '') {
  const files = [
    ...(hasSitePlugins() ? [] : SITE_PLUGIN_UNIT_TESTS),
    ...(hasSiteScenes() ? [] : SITE_SCENE_UNIT_TESTS),
  ];

  return files.map((file) => `${prefix}__tests__/unit/${file}`);
}

/** 依赖私有插件或场景的站点浏览器测试 */
export const SITE_PRIVATE_PLAYWRIGHT_SPECS = [
  '**/doc-line.spec.mjs',
  '**/exception-board.spec.mjs',
  '**/exception-import.spec.mjs',
  '**/format-demo-workflows.spec.mjs',
  '**/master-tree.spec.mjs',
  '**/memory-plugin-workflows.spec.mjs',
  '**/pivot-ask.spec.mjs',
  '**/pivot-controls.spec.mjs',
  '**/pivot-demo-chart-grouping.spec.mjs',
  '**/pivot-demo-presets.spec.mjs',
  '**/pivot-demo-remote-views.spec.mjs',
  '**/plugin-controls.spec.mjs',
  '**/range-demo-workflows.spec.mjs',
  '**/scene-audit-corruption.spec.mjs',
  '**/scene-audit-pagination.spec.mjs',
  '**/scene-audit-retry.spec.mjs',
  '**/scene-navigation.spec.mjs',
];
