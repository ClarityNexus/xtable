import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { packageDirectory } from '../package-directories.mjs';
import {
  isOptionalWorkspacePackage,
  isWorkspacePackagePresent,
  workspaceRoot,
} from '../optional-packages.mjs';

const root = resolve(workspaceRoot(), 'packages');

const subpaths = {
  locales: 'locales',
  utils: 'public',
};

/**
 * 生成包入口、README 资源及指定公开子路径的源码别名，供工作区开发和测试使用
 * @param {Record<string, Array<'locales' | 'utils'>>} packages - 包名与所需子路径
 * @param {boolean} [internal] - 是否同时暴露测试专用的内部源码别名；缺省为 `false`
 * @returns {import('vite').Alias[]} 模块标识符到绝对源码路径的映射
 * @throws {import('node:assert').AssertionError} 子路径未知或目标路径不存在时抛出
 */
export function createAliases(packages, internal = false) {
  const aliases = {};

  for (const [name, paths] of Object.entries(packages)) {
    if (isOptionalWorkspacePackage(name) && !isWorkspacePackagePresent(name)) {
      continue;
    }

    const directory = packageDirectory(name);

    const source = resolve(root, directory, 'src');

    const readme = resolve(root, directory, 'README.md');

    if (existsSync(readme)) {
      aliases[`@claritynexus/${name}/README.md`] = readme;
    }

    if (name === 'shared' && existsSync(resolve(source, 'types.ts'))) {
      aliases['@claritynexus/shared/types.ts'] = resolve(source, 'types.ts');
    }

    if (name === 'xtable') {
      if (existsSync(resolve(source, 'types.ts'))) {
        aliases['@claritynexus/xtable/types.ts'] = resolve(source, 'types.ts');
      }

      if (existsSync(resolve(source, 'interface.js'))) {
        aliases['@claritynexus/xtable/interface'] = resolve(
          source,
          'interface.js',
        );
      }

      if (existsSync(resolve(source, 'emits.js'))) {
        aliases['@claritynexus/xtable/emits'] = resolve(source, 'emits.js');
      }
    }

    if (name === 'shared')
      aliases['@claritynexus/shared/services/row-feature-meta'] = resolve(
        source,
        'services/row-feature-meta.js',
      );

    if (existsSync(resolve(source, 'index.scss'))) {
      aliases[`@claritynexus/${name}/theme/index.css`] = resolve(
        source,
        'index.scss',
      );
      aliases[`@claritynexus/${name}/theme/src`] = source;
    }

    if (internal) {
      aliases[`@claritynexus/${name}/internal`] = source;
      const testing = resolve(root, directory, '__tests__/unit');

      if (existsSync(testing)) {
        aliases[`@claritynexus/${name}/testing`] = testing;
      }
    }

    for (const path of name === 'shared'
      ? new Set([...paths, 'utils'])
      : paths) {
      assert.ok(
        Object.hasOwn(subpaths, path),
        `Unknown alias subpath: ${path}`,
      );

      const target = resolve(
        source,
        name === 'shared' && path === 'utils' ? 'utils' : subpaths[path],
      );

      assert.ok(existsSync(target), `Missing alias target: ${target}`);

      aliases[`@claritynexus/${name}/${path}`] = target;
    }

    const entry = existsSync(resolve(source, 'index.jsx'))
      ? resolve(source, 'index.jsx')
      : resolve(source, 'index.js');

    assert.ok(existsSync(entry), `Missing package entry: ${entry}`);

    aliases[`@claritynexus/${name}`] = entry;
  }

  return Object.entries(aliases).map(([find, replacement]) => ({
    find:
      find.endsWith('/README.md') ||
      find.endsWith('/types.ts') ||
      find.endsWith('/interface') ||
      find.endsWith('/emits')
        ? new RegExp(`^${find.replace(/\./g, '\\.')}(?=\\?|$)`)
        : find,
    replacement,
  }));
}
