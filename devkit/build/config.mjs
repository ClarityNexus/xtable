import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { packageDirectory } from '../package-directories.mjs';

const root = new URL('../../packages/', import.meta.url);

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
    const directory = packageDirectory(name);

    const source = new URL(`${directory}/src/`, root);

    const readme = new URL(`${directory}/README.md`, root);

    if (existsSync(readme)) {
      aliases[`@claritynexus/${name}/README.md`] = fileURLToPath(readme);
    }

    if (name === 'shared')
      aliases['@claritynexus/shared/services/row-feature-meta'] = fileURLToPath(
        new URL('services/row-feature-meta.js', source),
      );

    if (existsSync(new URL('index.scss', source))) {
      aliases[`@claritynexus/${name}/theme/index.css`] = fileURLToPath(
        new URL('index.scss', source),
      );
      aliases[`@claritynexus/${name}/theme/src`] = fileURLToPath(
        source,
      ).replace(/\/$/, '');
    }

    if (internal) {
      aliases[`@claritynexus/${name}/internal`] = fileURLToPath(source).replace(
        /\/$/,
        '',
      );
      const testing = new URL(`${directory}/__tests__/unit/`, root);

      if (existsSync(testing)) {
        aliases[`@claritynexus/${name}/testing`] = fileURLToPath(
          testing,
        ).replace(/\/$/, '');
      }
    }

    for (const path of name === 'shared'
      ? new Set([...paths, 'utils'])
      : paths) {
      assert.ok(
        Object.hasOwn(subpaths, path),
        `Unknown alias subpath: ${path}`,
      );

      const target = fileURLToPath(
        new URL(
          name === 'shared' && path === 'utils' ? 'utils' : subpaths[path],
          source,
        ),
      ).replace(/\/$/, '');

      assert.ok(existsSync(target), `Missing alias target: ${target}`);

      aliases[`@claritynexus/${name}/${path}`] = target;
    }

    const entry = new URL('index.jsx', source);

    const target = fileURLToPath(
      existsSync(entry) ? entry : new URL('index.js', source),
    );

    assert.ok(existsSync(target), `Missing package entry: ${target}`);

    aliases[`@claritynexus/${name}`] = target;
  }

  return Object.entries(aliases).map(([find, replacement]) => ({
    find: find.endsWith('/README.md')
      ? new RegExp(`^${find.replace(/\./g, '\\.')}(?=\\?|$)`)
      : find,
    replacement,
  }));
}
