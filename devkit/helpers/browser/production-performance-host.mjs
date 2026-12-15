import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { expect } from '@playwright/test';

const output = new URL(
  process.env.CLARITY_PERFORMANCE_SELECTION === 'eager'
    ? '../../../site/dist/performance-eager/'
    : '../../../site/dist/performance/',
  import.meta.url,
);

/**
 * 从独立 Vite 构建产物挂载宿主，拦截静态资源以复用现有测试服务。
 * @param {import('@playwright/test').Page} page - 浏览器页面
 * @param {string} [engine] - 对比引擎标识；缺省 `xtable`
 * @returns {Promise<void>} 宿主就绪后结束
 */
export async function openProductionPerformanceHost(page, engine = 'xtable') {
  // 构建缺失时直接报文件错误，避免导航超时掩盖前置条件。
  await readFile(new URL('index.html', output));
  const unexpected = [];
  page.on('request', (request) => {
    const pathname = new URL(request.url()).pathname;
    if (pathname.startsWith('/@fs') || pathname.startsWith('/node_modules')) {
      unexpected.push(pathname);
    }
  });
  await page.route('**/__performance-production/**', async (route) => {
    const pathname = new URL(route.request().url()).pathname;
    const relative =
      pathname.slice('/__performance-production/'.length) || 'index.html';
    const asset = new URL(relative, output);
    if (!asset.href.startsWith(output.href)) {
      await route.abort();
      return;
    }
    const contentType = relative.endsWith('.html')
      ? 'text/html'
      : relative.endsWith('.css')
        ? 'text/css'
        : 'text/javascript';
    await route.fulfill({
      contentType,
      body: await readFile(fileURLToPath(asset)),
    });
  });
  await page.goto(
    `/__performance-production/?engine=${encodeURIComponent(engine)}`,
  );
  await expect
    .poll(() => page.evaluate(() => window.nativeHost?.entry))
    .toBe('production-bundle');
  expect(unexpected).toEqual([]);
}
