import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { writeFileSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { runInNewContext } from 'node:vm';

/**
 * 构建共享、独立插件及完整消费端，并在虚拟上下文执行两种输出中的 Worker
 * @param {Pick<import('./package-prepare.mjs').InstalledVerificationContext, 'consumer' | 'sharedConsumer' | 'pluginConsumer' | 'pluginImports' | 'pluginValues' | 'imports' | 'domains' | 'pluginNames'>} context - 完整模式的消费端路径与插件夹具信息
 * @returns {Record<'dist' | 'dist-self', {sorting: boolean, pivot: boolean}>} 默认及禁止内联构建的排序、透视 Worker 执行结果
 */
export function verifyBuild({
  consumer,
  sharedConsumer,
  pluginConsumer,
  pluginImports,
  pluginValues,
  imports,
  domains,
  pluginNames,
}) {
  writeFileSync(
    resolve(sharedConsumer, 'main.js'),
    `import {Scrollbar,useVirtualScroll,useInfiniteScroll,FenwickTree} from '@claritynexus/shared';\nimport '@claritynexus/shared/theme/index.css';\nwindow.clarity=[Scrollbar,useVirtualScroll,useInfiniteScroll,FenwickTree];`,
  );
  writeFileSync(
    resolve(sharedConsumer, 'index.html'),
    '<!doctype html><html><body><script type="module" src="/main.js"></script></body></html>',
  );
  writeFileSync(
    resolve(sharedConsumer, 'vite.config.mjs'),
    'export default {build:{sourcemap:true}};',
  );
  execFileSync('pnpm', ['exec', 'vite', 'build'], {
    cwd: sharedConsumer,
    stdio: 'inherit',
  });
  const assets = readdirSync(resolve(sharedConsumer, 'dist/assets'));
  const css = assets
    .filter((file) => file.endsWith('.css'))
    .map((file) =>
      readFileSync(resolve(sharedConsumer, 'dist/assets', file), 'utf8'),
    )
    .join('\n');
  for (const axis of ['v', 'h']) {
    for (const part of ['track', 'thumb']) {
      const selector = `.clarity-xtable--scrollbar-${axis}-${part}`;
      assert.ok(css.includes(selector), `Shared style missing ${selector}`);
    }
  }
  for (const file of assets.filter((asset) => asset.endsWith('.map'))) {
    const map = JSON.parse(
      readFileSync(resolve(sharedConsumer, 'dist/assets', file), 'utf8'),
    );
    assert.ok(
      !map.sources.some((source) =>
        /(?:packages\/|@claritynexus\/)xtable\/|claritynexus\+xtable@/.test(
          source,
        ),
      ),
      'Shared-only scrolling bundle retained core sources',
    );
  }
  writeFileSync(
    resolve(pluginConsumer, 'main.js'),
    `${pluginImports}\nimport {flattenLeafColumns,Empty,Typography,ContextMenu} from '@claritynexus/shared';\nimport '@claritynexus/shared/theme/index.css';\nwindow.clarity=[flattenLeafColumns,Empty,Typography,ContextMenu,${pluginValues}];`,
  );
  writeFileSync(
    resolve(pluginConsumer, 'index.html'),
    '<!doctype html><html><body><script type="module" src="/main.js"></script></body></html>',
  );
  writeFileSync(
    resolve(pluginConsumer, 'vite.config.mjs'),
    'export default {build:{sourcemap:true}};',
  );
  execFileSync('pnpm', ['exec', 'vite', 'build'], {
    cwd: pluginConsumer,
    stdio: 'inherit',
  });
  const sharedCss = readdirSync(resolve(pluginConsumer, 'dist/assets'))
    .filter((file) => file.endsWith('.css'))
    .map((file) =>
      readFileSync(resolve(pluginConsumer, 'dist/assets', file), 'utf8'),
    )
    .join('\n');
  for (const selector of [
    '.clarity-typography',
    '.clarity-xtable--empty-content',
    '.clarity-xtable--context-menu',
    '.clarity-xtable--selection-frame',
    '.clarity-xtable--scrollbar-v-track',
    '.clarity-xtable--scrollbar-v-thumb',
    '.clarity-xtable--scrollbar-h-track',
    '.clarity-xtable--scrollbar-h-thumb',
  ]) {
    assert.ok(sharedCss.includes(selector), `Shared style missing ${selector}`);
  }
  for (const file of readdirSync(resolve(pluginConsumer, 'dist/assets')).filter(
    (asset) => asset.endsWith('.map'),
  )) {
    const map = JSON.parse(
      readFileSync(resolve(pluginConsumer, 'dist/assets', file), 'utf8'),
    );
    assert.ok(
      !map.sources.some((source) =>
        /(?:packages\/|@claritynexus\/)xtable\/|claritynexus\+xtable@/.test(
          source,
        ),
      ),
      'Plugin-only bundle retained core sources',
    );
  }

  const app = `import { createApp, h, ref } from 'vue';
import { UI_ADAPTER_KEY } from '@claritynexus/shared';
import { createUiAdapterFixture } from './ui-adapter.mjs';
import { XTable } from '@claritynexus/xtable';
import '@claritynexus/shared/theme/index.css';
import '@claritynexus/xtable/theme/index.css';
${imports}
${domains
  .filter((domain) => domain !== 'export')
  .map((domain) => `import '@claritynexus/plugin-${domain}/theme/index.css';`)
  .join('\n')}
const all = [${pluginNames.map((name) => `${name}Plugin`).join(',')}];
const modes = { core: [], all, reverse: [...all].reverse(), ${domains.map((domain, index) => `'${domain}': [${pluginNames[index]}Plugin]`).join(',')} };
const mode = new URLSearchParams(location.search).get('mode') || 'core';
const table = ref();
const data = Array.from({length: 6000}, (_, id) => ({id, region: id % 2 ? 'A' : 'B', amount: id, trend: [1,3,2]}));
createApp({setup: () => () => h(XTable, {ref: table, data, rowKey: 'id', plugins: modes[mode],
columns: [{prop:'region'}, {prop:'amount',sortable:true}, {prop:'trend',sparkline:'bar'}],
pivot: mode === 'pivot' || mode === 'all' || mode === 'reverse' ? {rows:['region'],values:[{field:'amount'}],worker:true,workerThreshold:0} : false,
cellRange:true, find:true})}).provide(UI_ADAPTER_KEY,createUiAdapterFixture()).mount('#app');
window.consumer = {table, mode};`;

  writeFileSync(resolve(consumer, 'main.js'), app);
  writeFileSync(
    resolve(consumer, 'index.html'),
    '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="app"></div><script type="module" src="/main.js"></script></body></html>',
  );
  writeFileSync(
    resolve(consumer, 'vite.config.mjs'),
    `import { defineConfig } from 'vite';
export default defineConfig({base:'/nested/clarity/',build:{sourcemap:true}});`,
  );
  const builds = {};
  for (const output of ['dist', 'dist-self']) {
    execFileSync(
      'pnpm',
      [
        'exec',
        'vite',
        'build',
        '--outDir',
        output,
        ...(output === 'dist-self' ? ['--assetsInlineLimit', '0'] : []),
      ],
      { cwd: consumer, stdio: 'inherit' },
    );
    const assets = readdirSync(resolve(consumer, output, 'assets'));
    const chunks = assets.filter(
      (file) => file.endsWith('.js') && !file.includes('.worker-'),
    );
    const bundled = chunks
      .map((file) =>
        readFileSync(resolve(consumer, output, 'assets', file), 'utf8'),
      )
      .join('\n');
    assert.ok(
      !bundled.includes('/Users/'),
      'Consumer bundle leaked workspace paths',
    );
    assert.ok(
      bundled.includes('/nested/clarity/'),
      'Nested deployment base absent',
    );
    const workerScripts = assets
      .filter((file) => /^(?:filter-sort|pivot)\.worker-/.test(file))
      .map((file) =>
        readFileSync(resolve(consumer, output, 'assets', file), 'utf8'),
      );
    if (output === 'dist-self') {
      assert.ok(assets.some((file) => file.startsWith('filter-sort.worker-')));
      assert.ok(assets.some((file) => file.startsWith('pivot.worker-')));
    }
    for (const match of bundled.matchAll(
      /data:(?:text|application)\/javascript;base64,([A-Za-z\d+/=]+)/g,
    )) {
      const script = Buffer.from(match[1], 'base64').toString('utf8');
      // 消费端可内联小型完整 Worker；注入分支保留的源文件 URL 不属于默认路径
      if (!/\bimport\s/.test(script)) {
        assert.notEqual(
          output,
          'dist-self',
          'Strict-self build inlined a Worker',
        );
        workerScripts.push(script);
      }
    }
    let sorting = false;
    let pivot = false;
    for (const script of workerScripts) {
      const replies = [];
      const self = { postMessage: (reply) => replies.push(reply) };
      runInNewContext(script, { self, console }, { timeout: 5000 });
      assert.equal(typeof self.onmessage, 'function');
      self.onmessage({
        data: {
          id: 7,
          length: 2,
          columns: { amount: [2, 5] },
          sorts: [{ prop: 'amount', order: 'descending' }],
        },
      });
      if (replies[0]?.id === 7) {
        assert.deepEqual(JSON.parse(JSON.stringify(replies[0].result)), [1, 0]);
        sorting = true;
      } else {
        self.onmessage({
          data: {
            version: 1,
            requestId: 8,
            payload: {
              pivot: { rows: ['region'], values: [{ field: 'amount' }] },
              data: [{ region: 'A', amount: 2 }],
              columns: [{ prop: 'region' }, { prop: 'amount' }],
            },
          },
        });
        assert.ok(replies[1]?.result?.rows?.length);
        pivot = true;
      }
    }
    assert.ok(
      sorting && pivot,
      'Both default packaged Worker implementations must execute',
    );
    builds[output] = { sorting, pivot };
  }
  return builds;
}
