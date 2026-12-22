import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../packages/', import.meta.url));
const core = resolve(root, 'xtable');

/**
 * 是否为允许的跨插件公开入口（utils / locales）
 * @param {string} id - 模块标识
 * @param {string} packagesRoot - 包目录根路径
 * @returns {boolean} 是否允许
 */
export function isPublicPluginImport(id, packagesRoot = root) {
  const match = /^@claritynexus\/(plugin-[^/]+)\/(utils|locales)\/(.+)$/.exec(
    id,
  );
  if (!match) return false;
  const [, name, domain, subpath] = match;
  const directory = resolve(packagesRoot, name);
  const manifest = resolve(directory, 'package.json');
  if (!existsSync(manifest)) return false;
  const metadata = JSON.parse(readFileSync(manifest, 'utf8'));
  const key = `./${domain}/${subpath}`;
  const entry = Object.hasOwn(metadata.exports || {}, key)
    ? metadata.exports[key]
    : metadata.exports?.[`./${domain}/*`];
  if (!entry || typeof entry !== 'object') return false;
  let publicSource;
  if (domain === 'utils') {
    const build = readFileSync(resolve(directory, 'build.mjs'), 'utf8');
    const entries = [
      ...build.matchAll(/['"](utils\/[^'"]+)['"]\s*:\s*['"]([^'"]+)['"]/g),
    ];
    const publicEntry = entries.find(
      ([, name]) => name === `${domain}/${subpath}`,
    );
    if (!publicEntry || !existsSync(resolve(directory, publicEntry[2])))
      return false;
    publicSource = publicEntry[2];
  }
  return ['import', 'require'].every((format) => {
    const target = entry[format];
    if (typeof target !== 'string') return false;
    if (publicSource)
      return (
        target.replace('*', subpath) ===
        `./${format === 'import' ? 'es' : 'cjs'}/${domain}/${subpath}.${format === 'import' ? 'mjs' : 'js'}`
      );
    const path = target.replace('*', subpath);
    const source = path.replace(/^\.\/(?:es|cjs)\//, 'src/');
    return (
      /\.(?:mjs|js)$/.test(source) &&
      ['js', 'jsx', 'ts', 'tsx'].some((extension) =>
        existsSync(
          resolve(directory, source.replace(/\.(?:mjs|js)$/, `.${extension}`)),
        ),
      )
    );
  });
}

/**
 * 检查生产源码中的依赖方向，不要求预先构建产物
 * @param {string} directory - 待检查目录
 * @param {boolean} independent - 是否禁止依赖核心表格
 */
export function checkSources(directory, independent) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.name === '__tests__') continue;

    const file = resolve(directory, entry.name);

    if (entry.isDirectory()) {
      checkSources(file, independent);
      continue;
    }

    if (!/\.(?:[cm]?js|jsx|[cm]?ts|tsx)$/.test(entry.name)) continue;

    const code = readFileSync(file, 'utf8');

    for (const match of code.matchAll(
      /(?:from\s*|(?:import|require)\s*(?:\(\s*)?)['"]([^'"]+)['"]/g,
    )) {
      const id = match[1];

      assert.ok(
        isPublicPluginImport(id) ||
          !/@claritynexus\/plugin-|(?:^|\/)plugin-[^/]+\//.test(id),
        `${file}: forbidden plugin import ${id}`,
      );
      assert.ok(
        !id.includes('plugin-support') &&
          !id.includes('@claritynexus/table-shared'),
        `${file}: obsolete shared bridge ${id}`,
      );

      const target = id.startsWith('.') ? resolve(dirname(file), id) : id;

      if (independent) {
        assert.ok(
          !/^@claritynexus\/xtable(?:\/|$)/.test(id) &&
            target !== core &&
            !target.startsWith(`${core}/`) &&
            !/(?:^|\/)xtable\//.test(id),
          `${file}: independent package imported core ${id}`,
        );
      }
    }
  }
}

/**
 * 校验插件包声明：禁止硬依赖其他插件；允许 optional peer / 测试用 workspace
 * @param {string} packageName - 包目录名
 * @param {object} metadata - package.json
 */
export function checkPackageDependencies(packageName, metadata) {
  const hard = {
    ...(metadata.dependencies || {}),
    ...(metadata.optionalDependencies || {}),
  };

  for (const name of Object.keys(hard)) {
    assert.ok(
      name !== '@claritynexus/xtable' &&
        name !== '@claritynexus/table-shared' &&
        !name.startsWith('@claritynexus/plugin-'),
      `${packageName}: forbidden hard dependency ${name}`,
    );
  }

  for (const dependencies of [
    metadata.peerDependencies,
    metadata.devDependencies,
  ]) {
    for (const name of Object.keys(dependencies || {})) {
      assert.ok(
        name !== '@claritynexus/xtable' &&
          name !== '@claritynexus/table-shared',
        `${packageName}: forbidden package dependency ${name}`,
      );
    }
  }
  for (const name of Object.keys(metadata.peerDependencies || {})) {
    if (name.startsWith('@claritynexus/plugin-')) {
      assert.equal(
        metadata.peerDependenciesMeta?.[name]?.optional,
        true,
        `${packageName}: cross-plugin peer must be optional ${name}`,
      );
    }
  }
}

checkSources(resolve(core, 'src'), false);

/**
 * 校验一个独立包的依赖声明与源码引用
 * @param {string} packageName - 包目录标识
 * @param {string} directory - 包根目录
 */
function checkIndependentPackage(packageName, directory) {
  const metadata = JSON.parse(
    readFileSync(resolve(directory, 'package.json'), 'utf8'),
  );

  checkPackageDependencies(packageName, metadata);
  checkSources(resolve(directory, 'src'), true);
}

for (const entry of readdirSync(root, { withFileTypes: true })) {
  if (!entry.isDirectory()) continue;

  if (entry.name === 'ui') {
    const uiRoot = resolve(root, 'ui');

    for (const adapter of readdirSync(uiRoot, { withFileTypes: true })) {
      if (!adapter.isDirectory()) continue;

      checkIndependentPackage(adapter.name, resolve(uiRoot, adapter.name));
    }

    continue;
  }

  if (!/^(?:shared$|plugin-|ui-)/.test(entry.name)) continue;

  checkIndependentPackage(entry.name, resolve(root, entry.name));
}

console.log(
  '[verify-source-boundaries] Workspace source and dependency boundaries passed',
);
