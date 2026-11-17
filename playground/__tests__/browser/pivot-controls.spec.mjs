import { test, expect } from '@playwright/test';
import {
  openPivot,
  openRemote,
  selectPreset,
  selectOption,
  readDownload,
} from './pivot-helpers.mjs';

test('all local presets produce actual result cells and detail mode returns to pivot', async ({
  page,
}) => {
  await openPivot(page);
  const result = page.getByRole('region', { name: '分析结果', exact: true });
  const presets = [
    '地区 / 季度',
    '多维多指标',
    '列层级与小计',
    '行层级收起',
    '地区排名',
    '季度累计',
    '基准比较',
    '隐藏季度基准',
    '月度同比 / 环比',
    '销售单价',
    '地区 Top 2',
    '高单价品类',
    '销售额区间',
    '地区命名分组',
  ];
  for (const name of presets) {
    await selectPreset(page, name);
    await expect(result.locator('tbody tr').first()).toBeVisible();
    await expect(result.locator('.pivot-drill-trigger').first()).toHaveText(
      /\d/,
    );
    await expect(
      page.getByRole('button', { name: '应用配置', exact: true }),
    ).toBeDisabled();
    await expect(result.getByRole('alert')).toHaveCount(0);
    if (name === '地区 Top 2')
      await expect(
        result.locator('tbody tr:not(.pivot-total-row)'),
      ).toHaveCount(2);
    if (name === '地区命名分组')
      await expect(result.locator('tbody')).toContainText('东南区域');
  }
  await page.getByRole('button', { name: '原始明细', exact: true }).click();
  await expect(result).toContainText('条明细');
  await expect(result.locator('tbody')).toContainText('2025-01-01');
  await page.getByRole('button', { name: '返回透视分析', exact: true }).click();
  await expect(result).toContainText('个分析分组');
});

test('every aggregation and showAs option applies numeric real table output', async ({
  page,
}) => {
  test.setTimeout(120000);
  await openPivot(page);
  const result = page.getByRole('region', { name: '分析结果', exact: true });
  const apply = page.getByRole('button', { name: '应用配置', exact: true });
  for (const aggregate of [
    '求和',
    '平均值',
    '记录数',
    '最小值',
    '最大值',
    '有效数值数',
    '去重计数',
    '中位数',
    '非空计数',
    '加权平均',
    '总体方差',
    '样本方差',
    '总体标准差',
    '样本标准差',
  ]) {
    await selectOption(page, '指标 1 聚合方式', aggregate);
    if (await apply.isEnabled()) await apply.click();
    await expect(apply).toBeDisabled();
    await page.getByLabel('指标 1 聚合方式', { exact: true }).blur();
    await expect(result.locator('.pivot-drill-trigger').first()).toHaveText(
      /\d/,
    );
    await expect(result.getByRole('alert')).toHaveCount(0);
  }
  await selectOption(page, '指标 1 聚合方式', '求和');
  await apply.click();
  for (const showAs of [
    '聚合值',
    '占行合计',
    '占列合计',
    '占全局合计',
    '占父行合计',
    '占父列合计',
    '交叉分布指数',
    '行排名 · 从小到大',
    '行排名 · 从大到小',
    '列排名 · 从小到大',
    '列排名 · 从大到小',
    '行累计值',
    '列累计值',
    '行累计占比',
    '列累计占比',
    '行差值',
    '列差值',
    '行变化率',
    '列变化率',
  ]) {
    await selectOption(page, '指标 1 显示方式', showAs);
    if (await apply.isEnabled()) await apply.click();
    await expect(apply).toBeDisabled();
    await page.getByLabel('指标 1 显示方式', { exact: true }).blur();
    await expect(
      result.locator('.pivot-drill-trigger').filter({ hasText: /\d/ }).first(),
    ).toBeVisible();
    await expect(result.getByRole('alert')).toHaveCount(0);
  }
});

test('local exports and cell drilldown use accepted result rather than draft', async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.showSaveFilePicker = undefined;
  });
  await openPivot(page);
  const result = page.getByRole('region', { name: '分析结果', exact: true });
  const first = result.locator('.pivot-drill-trigger').first();
  await first.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('8 条原始记录');
  await expect(dialog.locator('tbody')).toContainText('1,000.00');
  await dialog.getByRole('button', { name: '关闭明细', exact: true }).click();
  await expect(dialog).not.toBeVisible();
  await expect(first).toBeFocused();
  await selectOption(page, '指标 1 聚合方式', '平均值');
  for (const format of ['csv', 'xlsx']) {
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page
        .getByRole('button', { name: `导出结果 ${format}`, exact: true })
        .click(),
    ]);
    expect(download.suggestedFilename()).toContain(`.${format}`);
    if (format === 'csv')
      expect(await readDownload(download)).toContain('18412');
    else {
      const stream = await download.createReadStream();
      const chunks = [];
      for await (const chunk of stream) chunks.push(chunk);
      expect(Buffer.concat(chunks).subarray(0, 2).toString()).toBe('PK');
    }
  }
  await expect(result.locator('.pivot-drill-trigger').first()).toHaveText(
    '18,412.00',
  );
});

test('remote dimension clicks do not request drilldown and all query options preserve global totals', async ({
  page,
}) => {
  await openRemote(page);
  const result = page.getByRole('region', {
    name: '远程透视结果',
    exact: true,
  });
  const rows = result.locator('.remote-surface').first().locator('tbody');
  await rows.locator('tr').first().locator('td').first().click();
  await expect(result.getByRole('alert')).toHaveCount(0);
  await expect(
    page.getByRole('region', { name: '服务端明细', exact: true }),
  ).toHaveCount(0);
  for (const limit of ['2', '10', '1']) {
    await selectOption(page, '每页行或组', limit);
    await expect(rows).toContainText('450,720.00');
  }
  for (const region of ['华东', '华南', '华北', '全部']) {
    await selectOption(page, '结果地区', region);
    await expect(rows).toContainText(region === '全部' ? '华东' : region);
    await expect(rows).toContainText('450,720.00');
  }
  for (const order of ['地区升序', '地区降序', '默认']) {
    await selectOption(page, '地区结果排序', order);
    await expect(rows).toContainText('450,720.00');
  }
  await page.getByRole('button', { name: '刷新源版本', exact: true }).click();
  await expect(result.getByRole('status')).toContainText('demo-v1');
  await rows.locator('tr').last().locator('td').last().click();
  const details = page.getByRole('region', { name: '服务端明细', exact: true });
  for (const limit of ['25 / 页', '100 / 页', '10 / 页']) {
    await selectOption(page, '明细每页', limit);
    await expect(details).toContainText(
      `显示 1–${limit.startsWith('100') ? '96' : limit.split(' ')[0]}`,
    );
  }
  const pager = page.getByRole('navigation', { name: '明细分页', exact: true });
  await pager.getByRole('button', { name: '下一页', exact: true }).click();
  await expect(details).toContainText('显示 11–20');
  await pager.getByRole('button', { name: '上一页', exact: true }).click();
  await expect(details).toContainText('显示 1–10');
});

test('remote pending cancellation and reactivation recover explicitly', async ({
  page,
}) => {
  await openRemote(page);
  const result = page.getByRole('region', {
    name: '远程透视结果',
    exact: true,
  });
  await page.route('**/pivot-control-pending', async () => {});
  await selectOption(page, '传输模式', 'HTTP 服务');
  await page
    .getByLabel('服务地址', { exact: true })
    .fill('/pivot-control-pending');
  await page.getByRole('button', { name: '连接并查询', exact: true }).click();
  await expect(result.getByRole('status')).toContainText('请求中');
  await expect(
    result.getByRole('button', { name: '导出 CSV', exact: true }),
  ).toBeDisabled();
  await result.getByRole('button', { name: '取消请求', exact: true }).click();
  await expect(result.getByRole('status')).not.toContainText('请求中');
  await selectOption(page, '传输模式', '本地参考服务');
  await page.getByRole('button', { name: '连接并查询', exact: true }).click();
  await expect(result.getByRole('status')).toContainText('demo-v1');
  await page.getByRole('tab', { name: '透视分析', exact: true }).click();
  await page.getByRole('tab', { name: '远程透视', exact: true }).click();
  await expect(result.locator('tbody')).toContainText('450,720.00');
});

test('inventory of currently rendered local and remote interactive controls', async ({
  page,
}) => {
  for (const open of [openPivot, openRemote]) {
    await open(page);
    const inventory = await page
      .getByRole('tabpanel')
      .locator(
        'button,input,textarea,[role="switch"],[role="radio"],[role="combobox"],summary',
      )
      .evaluateAll((els) =>
        els.map((el) => ({
          role: el.getAttribute('role') || el.tagName.toLowerCase(),
          name:
            el.getAttribute('aria-label') ||
            el.textContent?.trim() ||
            el.getAttribute('placeholder'),
          disabled: el.hasAttribute('disabled'),
        })),
      );
    console.log(
      `${open.name}: ${inventory.length} control nodes (including repeated cells and hidden inputs)`,
    );
    await test.info().attach(`${open.name}-controls`, {
      body: JSON.stringify(inventory, null, 2),
      contentType: 'application/json',
    });
    expect(inventory.length).toBeGreaterThan(15);
  }
});
