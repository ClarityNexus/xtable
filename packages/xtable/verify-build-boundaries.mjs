import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { checkSources } from '../../devkit/verify/source-boundaries.mjs';

const root = fileURLToPath(new URL('.', import.meta.url));

let maps = 0;

for (const directory of ['es', 'cjs', 'umd'])
  checkSources(resolve(root, `../shared/${directory}`), true);
const metadata = JSON.parse(
  readFileSync(resolve(root, 'package.json'), 'utf8'),
);

assert.ok(!Object.hasOwn(metadata.exports, './plugin-support'));

const publicUtils = {
  tree: ['collectTreeKeys'],
  group: ['collectGroupKeys', 'resolveGroupedTree'],
};
const require = createRequire(import.meta.url);

assert.deepEqual(
  Object.keys(metadata.exports)
    .filter((name) => /^\.\/(utils|hooks)(\/|$)/.test(name))
    .sort(),
  ['./utils/*'],
);
assert.deepEqual(metadata.exports['./utils/*'], {
  import: './es/utils/*.mjs',
  require: './cjs/utils/*.js',
});

for (const [directory, extensions] of [
  ['es/utils', ['.mjs', '.mjs.map']],
  ['cjs/utils', ['.js', '.js.map']],
])
  assert.deepEqual(
    readdirSync(resolve(root, directory)).sort(),
    Object.keys(publicUtils)
      .flatMap((name) => extensions.map((extension) => `${name}${extension}`))
      .sort(),
    `${directory}: unexpected public utility files`,
  );
for (const [name, exports] of Object.entries(publicUtils)) {
  const esm = await import(`@claritynexus/xtable/utils/${name}`);
  const cjs = require(`@claritynexus/xtable/utils/${name}`);

  for (const module of [esm, cjs]) {
    assert.deepEqual(Object.keys(module).sort(), exports);
    for (const key of exports) assert.equal(typeof module[key], 'function');
  }
}
for (const path of ['utils/row', 'utils/tree.js'])
  assert.throws(() => require.resolve(`@claritynexus/xtable/${path}`), {
    code: 'MODULE_NOT_FOUND',
  });
for (const path of ['hooks/use-table-state'])
  assert.throws(() => require.resolve(`@claritynexus/xtable/${path}`), {
    code: 'ERR_PACKAGE_PATH_NOT_EXPORTED',
  });
for (const file of [
  'src/plugin-support.js',
  'es/plugin-support.mjs',
  'cjs/plugin-support.js',
])
  assert.ok(
    !existsSync(resolve(root, file)),
    `Obsolete bridge remains: ${file}`,
  );

/**
 * 递归检查核心产物的源码映射并累计数量，拒绝商业插件及残留商业实现来源
 * @param {string} directory - 待检查的构建产物目录
 * @throws {import('node:assert').AssertionError} 源码映射包含禁止的来源时抛出
 */
function inspect(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const file = resolve(directory, entry.name);

    if (entry.isDirectory()) inspect(file);
    else if (entry.name.endsWith('.map')) {
      const map = JSON.parse(readFileSync(file, 'utf8'));

      maps += 1;
      for (const source of map.sources) {
        assert.ok(
          !/plugin-[^/]+\/src/.test(source),
          `${file}: commercial source ${source}`,
        );
        assert.ok(
          !/\/src\/(?:utils|hooks|components|workers)\/(?:pivot[^/]*|use-pivot[^/]*|use-cell-range|use-table-find|conditional-format|sparkline|range-stats|range-chart|range-status|find-bar|use-sheet-export|csv|xlsx[^/]*|sheet|print|download)\.jsx?$/.test(
            source,
          ),
          `${file}: residual commercial source ${source}`,
        );
      }
    }
  }
}

for (const format of ['es', 'cjs', 'umd']) inspect(resolve(root, format));
assert.ok(maps > 0, 'Core sourcemaps required for boundary verification');
console.log(
  `[verify-build-boundaries] ${maps} core sourcemaps exclude all commercial implementations`,
);
