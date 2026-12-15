import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { writeFileSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

/**
 * @typedef {object} ConsumerBundleSize
 * @property {number} jsBytes 所有 JavaScript 产物的总字节数
 * @property {number} gzipBytes 各 JavaScript 文件分别 gzip 压缩后的总字节数
 * @property {number} cssBytes 所有 CSS 产物的总字节数
 * @property {string[]} pluginSources 源码映射中保留的可选插件源文件路径
 */

/**
 * 构建三种导入夹具，检查核心未保留插件源码并写入体积报告
 * @param {Pick<import('./package-prepare.mjs').PackageVerificationContext, 'consumer' | 'imports' | 'pluginNames'>} context - 已安装全部发布包的消费端及六个可选插件导入信息
 * @returns {Record<'minimal' | 'core' | 'all', ConsumerBundleSize>} 三种消费端的体积和插件源码记录
 */
export function verifySize({ consumer, imports, pluginNames }) {
  const sizes = {};
  for (const [name, main] of Object.entries({
    minimal: `import {pluginApiVersion} from '@claritynexus/xtable'; window.clarity=pluginApiVersion;`,
    core: `import {XTable} from '@claritynexus/xtable'; window.clarity=XTable;`,
    all: `import {XTable} from '@claritynexus/xtable'; ${imports} window.clarity=[XTable,${pluginNames.map((pluginName) => `${pluginName}Plugin`).join(',')}];`,
  })) {
    writeFileSync(resolve(consumer, 'main.js'), main);
    writeFileSync(
      resolve(consumer, 'index.html'),
      '<!doctype html><html><body><script type="module" src="/main.js"></script></body></html>',
    );
    writeFileSync(
      resolve(consumer, 'vite.config.mjs'),
      `export default {build:{sourcemap:true}};`,
    );
    execFileSync(
      'pnpm',
      ['exec', 'vite', 'build', '--outDir', `size-${name}`],
      {
        cwd: consumer,
        stdio: 'pipe',
      },
    );
    const assets = readdirSync(resolve(consumer, `size-${name}`, 'assets'));
    const js = assets
      .filter((file) => file.endsWith('.js'))
      .map((file) =>
        readFileSync(resolve(consumer, `size-${name}`, 'assets', file)),
      );
    const sources = assets
      .filter((file) => file.endsWith('.js.map'))
      .flatMap(
        (file) =>
          JSON.parse(
            readFileSync(
              resolve(consumer, `size-${name}`, 'assets', file),
              'utf8',
            ),
          ).sources,
      );
    sizes[name] = {
      jsBytes: js.reduce((sum, data) => sum + data.length, 0),
      gzipBytes: js.reduce((sum, data) => sum + gzipSync(data).length, 0),
      cssBytes: assets
        .filter((file) => file.endsWith('.css'))
        .reduce(
          (sum, file) =>
            sum +
            readFileSync(resolve(consumer, `size-${name}`, 'assets', file))
              .length,
          0,
        ),
      pluginSources: sources.filter((source) =>
        /plugin-(?:pivot|range|find|format|sparkline|export|master-detail)\//.test(
          source,
        ),
      ),
    };
  }
  assert.ok(
    sizes.minimal.jsBytes < sizes.core.jsBytes,
    'Minimal named import must be smaller than full core component',
  );
  assert.ok(
    sizes.core.jsBytes < sizes.all.jsBytes,
    'Optional plugins must increase all-plugin build',
  );
  assert.equal(
    sizes.core.pluginSources.length,
    0,
    'Core consumer retained optional plugin sources',
  );
  writeFileSync(
    resolve(consumer, 'size-report.json'),
    JSON.stringify(sizes, null, 2),
  );
  console.log('[consumer] Packed tree-shaking sizes', JSON.stringify(sizes));
  return sizes;
}
