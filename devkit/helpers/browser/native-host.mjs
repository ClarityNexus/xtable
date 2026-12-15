import { fileURLToPath } from 'node:url';
import { expect } from '@playwright/test';

const packagesUrl = `/@fs${fileURLToPath(new URL('../../../packages/', import.meta.url))}`;

/**
 * 加载没有站点应用的页面，并提供真实表格的原生挂载入口。
 * @param {import('@playwright/test').Page} page - 浏览器页面
 * @returns {Promise<void>} 宿主就绪后结束
 */
export async function openNativeHost(page) {
  await page.route('**/__native-table-host', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body><main id="native-host"></main></body></html>',
    }),
  );
  await page.goto('/__native-table-host');
  await page.evaluate(async (base) => {
    const { createApp, ref, h } = await import(
      '/node_modules/.vite/deps/vue.js'
    );
    const { default: Table } = await import(`${base}xtable/src/index.js`);
    const { UI_ADAPTER_KEY } = await import(`${base}shared/src/index.js`);
    const table = ref(null);
    const root = document.querySelector('#native-host');
    window.nativeHost = {
      base,
      table,
      mount(props, controls = []) {
        const app = createApp({
          setup() {
            return () =>
              h('div', [
                ...controls.map(({ name, run }) =>
                  h('button', { onClick: () => run(table.value) }, name),
                ),
                h(Table, {
                  rowKey: 'id',
                  pager: false,
                  virtualScrollY: false,
                  ...props,
                  ref: table,
                }),
              ]);
          },
        }).provide(UI_ADAPTER_KEY, {});
        app.mount(root);
        window.nativeHost.app = app;
      },
    };
  }, packagesUrl);
}

/**
 * 卸载原生宿主并验证表格节点消失。
 * @param {import('@playwright/test').Page} page - 浏览器页面
 * @returns {Promise<void>} 卸载并断言完成后结束
 */
export async function unmountNativeHost(page) {
  await page.evaluate(() => window.nativeHost.app.unmount());
  await expect(page.locator('#native-host .clarity-xtable')).toHaveCount(0);
}

/**
 * 以确定的五十行数据和原生 API 控件挂载 Find 插件。
 * @param {import('@playwright/test').Page} page - 浏览器页面
 * @returns {Promise<void>} 挂载完成后结束
 */
export async function mountFindHost(page) {
  await openNativeHost(page);
  await page.evaluate(async () => {
    const { FindPlugin } = await import(
      `${window.nativeHost.base}plugin-find/src/index.js`
    );
    window.nativeHost.mount(
      {
        data: Array.from({ length: 50 }, (_, i) => ({
          id: i + 1,
          name: `产品${i + 1}`,
          model: `M-${1000 + i}`,
        })),
        columns: [{ prop: 'name' }, { prop: 'model' }],
        plugins: [FindPlugin],
      },
      [
        { name: '打开查找 (Ctrl/Cmd+F)', run: (api) => api.openFind() },
        {
          name: '打开替换 (Ctrl/Cmd+H)',
          run: (api) => api.openFind('replace'),
        },
      ],
    );
  });
  await expect(page.locator('.clarity-xtable')).toBeVisible();
}
