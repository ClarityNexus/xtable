import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { isAbsolute, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build as viteBuild } from 'vite';
import vueJsx from '@vitejs/plugin-vue-jsx';
import ts from 'typescript';
import { buildTheme } from './theme.mjs';

// Vite 8/Rolldown 不为 CJS/UMD 自动填充 import.meta.url，Worker 入口需要保留这个运行时地址
// @see https://cn.vitejs.dev/guide/migration#import-meta-url-in-umd-iife
export const importMetaUrlPolyfillVariableName = '__import_meta_url__';
export const importMetaUrlPolyfillIntro =
  "var _documentCurrentScript = typeof document !== 'undefined' ? document.currentScript : null;" +
  `var ${importMetaUrlPolyfillVariableName} = (typeof document === 'undefined' && typeof location === 'undefined' ? require('u' + 'rl').pathToFileURL(__filename).href : typeof document === 'undefined' ? location.href : (_documentCurrentScript && _documentCurrentScript.tagName.toUpperCase() === 'SCRIPT' && _documentCurrentScript.src || new URL('main.js', document.baseURI).href))`;

/**
 * @typedef {object} PublicEntryExport
 * @property {string} ["import"] ESM 运行时入口模式
 * @property {string} require CJS 运行时入口模式
 */

/**
 * 校验工具与 Hook 的公开子路径模式和显式构建目录完全对应
 * @param {{name: string, exports: Record<string, PublicEntryExport | string>}} metadata - 包名称及公开导出配置，样式等直接入口可使用路径字符串
 * @param {string[]} publicDirectories - 已排序并去重的公开入口目录名称
 */
function verifyPublicPatterns(metadata, publicDirectories) {
  assert.deepEqual(
    Object.keys(metadata.exports)
      .filter((name) => /^\.\/(utils|hooks)(\/|$)/.test(name))
      .sort(),
    publicDirectories.map((directory) => `./${directory}/*`),
    `${metadata.name}: public patterns must match explicit build entry directories`,
  );
  for (const directory of publicDirectories)
    assert.deepEqual(metadata.exports[`./${directory}/*`], {
      import: `./es/${directory}/*.mjs`,
      require: `./cjs/${directory}/*.js`,
    });
}

/**
 * 为包主入口、显式公开入口、样式及语言包生成指定格式的 Vite 构建配置
 * @param {string | URL} url - 包构建脚本的模块地址，用于解析包根目录
 * @param {Record<string, string>} publicEntries - 公开产物入口名到包内相对源码路径的映射
 * @param {'es' | 'cjs'} format - 目标模块格式
 * @returns {import('vite').InlineConfig} 禁用外部配置文件并包含源码映射的构建配置
 */
export function createBuildConfig(url, publicEntries, format) {
  const root = fileURLToPath(new URL('.', url));
  const publicEntryList = Object.entries(publicEntries);

  const entry = existsSync(`${root}src/index.jsx`) ? 'index.jsx' : 'index.js';

  const styles = existsSync(`${root}src/index.scss`);

  const locales = existsSync(`${root}src/locales`)
    ? Object.fromEntries(
        readdirSync(`${root}src/locales`)
          .filter((name) => name.endsWith('.js'))
          .map((name) => [
            `locales/${name.slice(0, -3)}`,
            `${root}src/locales/${name}`,
          ]),
      )
    : {};

  const entries = {
    index: `${root}src/${entry}`,
    ...Object.fromEntries(
      publicEntryList.map(([name, path]) => [name, `${root}${path}`]),
    ),
    ...(styles ? { style: `${root}src/index.scss` } : {}),
    ...locales,
  };

  const extension = format === 'es' ? 'mjs' : 'js';

  return {
    configFile: false,
    root,
    base: './',
    define: { 'process.env.NODE_ENV': JSON.stringify('production') },
    plugins: [vueJsx()],
    build: {
      outDir: `${root}${format}`,
      cssCodeSplit: true,
      lib: { entry: entries, formats: [format] },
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
          !id.startsWith('.') &&
          !isAbsolute(id) &&
          !id.startsWith('\0'),
        output: {
          format,
          ...(format === 'es' ? {} : { intro: importMetaUrlPolyfillIntro }),
          exports: 'named',
          entryFileNames: `[name].${extension}`,
          chunkFileNames: `chunks/[name]-[hash].${extension}`,
          assetFileNames: (asset) =>
            asset.name?.endsWith('.css')
              ? 'index.css'
              : 'assets/[name]-[hash][extname]',
        },
      },
      sourcemap: true,
    },
  };
}

/**
 * 核验公开产物文件、具名再导出及包子路径的运行时解析边界
 * @param {string | URL} url - 包构建脚本的模块地址
 * @param {Record<string, string>} publicEntries - 公开产物入口名到包内相对源码路径的映射
 * @param {Record<'es' | 'cjs', import('rollup').OutputChunk[]>} artifacts - 两种模块格式构建生成的代码块
 * @returns {Promise<void>} 完成 ESM 导入和导出契约核验，失败时拒绝
 */
async function verifyPackageArtifacts(url, publicEntries, artifacts) {
  const root = fileURLToPath(new URL('.', url));
  const require = createRequire(url);
  const metadata = require('./package.json');
  const publicEntryList = Object.entries(publicEntries);
  const publicDirectories = [
    ...new Set(publicEntryList.map(([name]) => name.split('/')[0])),
  ].sort();
  for (const directory of publicDirectories) {
    const names = publicEntryList
      .filter(([name]) => name.startsWith(`${directory}/`))
      .map(([name]) => name.slice(directory.length + 1));

    for (const [format, extension] of [
      ['es', '.mjs'],
      ['cjs', '.js'],
    ]) {
      const expected = names.map((name) => `${name}${extension}`).sort();
      const entries = readdirSync(`${root}${format}/${directory}`);
      const actual = entries.filter((file) => !file.endsWith('.map')).sort();

      assert.deepEqual(
        actual,
        expected,
        `${metadata.name}: unexpected public files in ${format}/${directory}`,
      );
      assert.deepEqual(
        entries.filter(
          (file) =>
            file.endsWith('.map') && !expected.includes(file.slice(0, -4)),
        ),
        [],
        `${metadata.name}: unexpected sourcemap files in ${format}/${directory}`,
      );
    }
  }

  for (const [name, source] of publicEntryList) {
    const [directory, suffix] = name.split('/');
    const pattern = metadata.exports[`./${directory}/*`];
    const entry = {
      import: pattern.import.replace('*', suffix),
      require: pattern.require.replace('*', suffix),
    };
    const facade = ts.createSourceFile(
      source,
      readFileSync(`${root}${source}`, 'utf8'),
      ts.ScriptTarget.Latest,
      true,
    );
    const expected = facade.statements
      .flatMap((statement) => {
        assert.ok(
          ts.isExportDeclaration(statement) &&
            statement.moduleSpecifier &&
            statement.exportClause &&
            ts.isNamedExports(statement.exportClause) &&
            !statement.isTypeOnly,
          `${metadata.name}/${name}: facade must contain explicit named re-exports`,
        );
        return statement.exportClause.elements.map((item) => {
          assert.ok(
            !item.isTypeOnly,
            `${metadata.name}/${name}: runtime facade cannot export types`,
          );
          return item.name.text;
        });
      })
      .sort();
    assert.ok(expected.length, `${metadata.name}/${name}: empty public facade`);

    assert.equal(entry.import, `./es/${name}.mjs`);
    assert.equal(entry.require, `./cjs/${name}.js`);

    // CJS 产物的导出契约不依赖当前 Node 能否加载 ESM-only 外部依赖
    for (const [format, path] of [
      ['es', entry.import],
      ['cjs', entry.require],
    ]) {
      const artifact = artifacts[format].find(
        (item) => `./${format}/${item.fileName}` === path,
      );

      assert.ok(artifact?.isEntry, `${metadata.name}: missing entry ${path}`);
      assert.deepEqual(
        artifact.exports.slice().sort(),
        expected,
        `${metadata.name}/${name}: unexpected ${format} exports`,
      );
    }

    assert.equal(
      resolve(require.resolve(`${metadata.name}/${name}`)),
      resolve(root, entry.require),
    );

    const esm = await import(new URL(entry.import, url).href);

    assert.deepEqual(Object.keys(esm).sort(), expected);

    // 公开入口可导出函数或运行时常量（如 PIVOT_INTERNAL_PROP）
    for (const key of expected)
      assert.notEqual(
        typeof esm[key],
        'undefined',
        `${metadata.name}/${name}: missing runtime export ${key}`,
      );

    assert.throws(() => require.resolve(`${metadata.name}/${name}.js`), {
      code: 'MODULE_NOT_FOUND',
    });
  }

  for (const directory of publicDirectories)
    assert.throws(
      () => require.resolve(`${metadata.name}/${directory}/__private__`),
      { code: 'MODULE_NOT_FOUND' },
    );

  assert.throws(() => require.resolve(`${metadata.name}/src/index.js`), {
    code: 'ERR_PACKAGE_PATH_NOT_EXPORTED',
  });

  console.log(
    `[verify-public-api] ${metadata.name}: ${Object.keys(publicEntries).length} explicit entries passed (ESM runtime, ESM/CJS build exports)`,
  );
}

/**
 * 校验包的公开子路径配置，构建 ESM/CJS 产物并检查公开入口契约
 * @param {string | URL} url - 包构建脚本的模块地址
 * @param {Record<string, string>} [publicEntries] - 显式公开入口与包内相对源码路径的映射；缺省为空对象
 * @returns {Promise<void>} 构建及产物核验完成后兑现，任一步骤失败时拒绝
 */
export async function build(url, publicEntries = {}) {
  const metadata = createRequire(url)('./package.json');
  const publicDirectories = [
    ...new Set(Object.keys(publicEntries).map((name) => name.split('/')[0])),
  ].sort();

  verifyPublicPatterns(metadata, publicDirectories);

  const artifacts = {};

  for (const format of ['es', 'cjs']) {
    const result = await viteBuild(
      createBuildConfig(url, publicEntries, format),
    );
    artifacts[format] = (Array.isArray(result) ? result : [result]).flatMap(
      (output) => output.output.filter((item) => item.type === 'chunk'),
    );
  }

  if (existsSync(new URL('src/index.scss', url))) buildTheme(url);

  await verifyPackageArtifacts(url, publicEntries, artifacts);
}
