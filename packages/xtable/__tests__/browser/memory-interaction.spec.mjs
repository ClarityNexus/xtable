import { test, expect } from '@playwright/test';
import {
  skipNarrow,
  installMemoryProbes,
  openDemo,
  selectDemo,
  goHome,
  table,
  cell,
  switchOn,
  readProbe,
  waitProbe,
} from '../../../../playground/__tests__/browser/memory-helpers.mjs';

/**
 * 在编辑面板选择编辑触发模式（单击 / 始终 等）
 * @param {import('@playwright/test').Page} page - 浏览器页面
 * @param {string} option - 选项文案
 * @returns {Promise<void>} 选择完成后结束
 */
async function chooseEditableMode(page, option) {
  const control = page.locator('.control-segmented-block').first();
  const combobox = control.getByRole('combobox');

  if ((await combobox.count()) > 0) {
    await combobox.click({ force: true });
  } else {
    await control.click();
  }
  await page.getByRole('tooltip').getByText(option, { exact: true }).click();
}

/**
 * 拖动列宽手柄一段距离后松开
 * @param {import('@playwright/test').Page} page - 浏览器页面
 * @param {number} [delta=40] - 水平拖动像素
 * @returns {Promise<void>} 拖拽完成后结束
 */
async function dragColumnResize(page, delta = 40) {
  const header = table(page).locator('th[data-v-col-key="name"]');
  const handle = await header
    .locator('.clarity-xtable--column-resize-handle')
    .boundingBox();
  await page.mouse.move(
    handle.x + handle.width / 2,
    handle.y + handle.height / 2,
  );
  await page.mouse.down();
  await page.mouse.move(
    handle.x + handle.width / 2 + delta,
    handle.y + handle.height / 2,
    { steps: 6 },
  );
  await page.mouse.up();
}

/**
 * 拖动首行底边改变行高后松开
 * @param {import('@playwright/test').Page} page - 浏览器页面
 * @param {number} [delta=24] - 垂直拖动像素
 * @returns {Promise<void>} 拖拽完成后结束
 */
async function dragRowResize(page, delta = 24) {
  const row = table(page).locator('tr[data-v-row-key]').first();
  const name = table(page)
    .locator('tr[data-v-row-key] td[data-v-col-key="name"]')
    .first();
  await name.scrollIntoViewIfNeeded();
  const box = await row.boundingBox();
  const edge = await name.boundingBox();
  await page.mouse.move(edge.x + edge.width / 2, box.y + box.height - 3);
  await expect(row).toHaveClass(/clarity-xtable--row-edge/);
  await page.mouse.down();
  await page.mouse.move(edge.x + edge.width / 2, box.y + box.height + delta, {
    steps: 6,
  });
  await page.mouse.up();
}

test.describe('memory interaction', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(skipNarrow(testInfo), 'desktop memory project only');
    test.setTimeout(120_000);
    await installMemoryProbes(page);
  });

  test('column/row resize cycles clear guides and do not stack document listeners', async ({
    page,
  }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await openDemo(page, '编辑与拖拽');
    await switchOn(page, '拖动改变列宽');
    const baseline = await readProbe(page);

    for (let i = 0; i < 10; i += 1) {
      await dragColumnResize(page, 30 + (i % 3) * 10);
    }

    await table(page).locator('td[data-v-col-key="name"]').first().hover();
    await expect(
      table(page).locator('.clarity-xtable--col-resize-guide-active'),
    ).toHaveCount(0);
    await expect(
      table(page).locator('.clarity-xtable--col-resize-guide-hover'),
    ).toHaveCount(0);

    await switchOn(page, '拖动改变行高');
    for (let i = 0; i < 8; i += 1) {
      await dragRowResize(page, 20 + (i % 2) * 10);
    }
    await table(page).locator('td[data-v-col-key="name"]').nth(2).hover();
    await expect(
      table(page).locator('.clarity-xtable--row-resize-guide-active'),
    ).toHaveCount(0);
    await expect(
      table(page).locator('.clarity-xtable--row-resize-guide-hover'),
    ).toHaveCount(0);

    const after = await readProbe(page);
    expect(after.documentListeners).toBeLessThanOrEqual(
      baseline.documentListeners + 24,
    );
    expect(after.windowListeners).toBeLessThanOrEqual(
      baseline.windowListeners + 24,
    );
    expect(after.intervals).toBeLessThanOrEqual(baseline.intervals + 2);

    await goHome(page);
    await waitProbe(page, (snap) => snap.tables === 0 && snap.workers === 0);
    expect(errors).toEqual([]);
  });

  test('range drag selection and KeepAlive leave clear status without interval growth', async ({
    page,
  }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await page
      .context()
      .grantPermissions(['clipboard-read', 'clipboard-write']);
    await openDemo(page, '区域框选');
    await switchOn(page, '启用区域框选');

    const baseline = await readProbe(page);

    for (let i = 0; i < 8; i += 1) {
      await cell(page, 0).click();
      await page.keyboard.press('Shift+ArrowDown');
      await page.keyboard.press('Shift+ArrowDown');
      await page.keyboard.press('Shift+ArrowRight');
      await expect(cell(page, 1)).toHaveAttribute('aria-selected', 'true');
      await expect(
        table(page).locator('.clarity-xtable--range-status'),
      ).toBeVisible();
      await page.keyboard.press('Escape');
    }

    const afterDrag = await readProbe(page);
    expect(afterDrag.intervals).toBeLessThanOrEqual(baseline.intervals + 2);
    expect(afterDrag.documentListeners).toBeLessThanOrEqual(
      baseline.documentListeners + 16,
    );

    // KeepAlive 会保留选区状态；内存关注点是失活/再激活后 interval 与监听不膨胀。
    await selectDemo(page, '基础');
    await selectDemo(page, '区域框选');
    const afterKeepAlive = await readProbe(page);
    expect(afterKeepAlive.intervals).toBeLessThanOrEqual(
      baseline.intervals + 2,
    );
    expect(afterKeepAlive.documentListeners).toBeLessThanOrEqual(
      baseline.documentListeners + 24,
    );
    expect(afterKeepAlive.tables).toBe(1);

    await goHome(page);
    await waitProbe(page, (snap) => snap.tables === 0 && snap.workers === 0);
    expect(errors).toEqual([]);
  });

  test('row/column reorder cycles leave no drag ghosts or runaway listeners', async ({
    page,
  }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await openDemo(page, '编辑与拖拽');
    await switchOn(page, '行拖拽排序');
    const baseline = await readProbe(page);
    const handles = table(page).locator('tbody .clarity-xtable--drag-handle');

    for (let i = 0; i < 8; i += 1) {
      const from = await handles.first().boundingBox();
      const to = await handles.nth(2).boundingBox();
      await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
      await page.mouse.down();
      await page.mouse.move(to.x + to.width / 2, to.y + to.height, {
        steps: 12,
      });
      await page.mouse.up();
    }

    await expect(
      page.locator(
        '.clarity-xtable--row-ghost, .clarity-xtable--row-drag, .clarity-xtable--row-chosen',
      ),
    ).toHaveCount(0);

    await switchOn(page, '列拖拽排序');
    for (let i = 0; i < 6; i += 1) {
      const source = table(page).locator(
        'th[data-v-col-key="name"] .clarity-xtable--cell-content',
      );
      const target = table(page).locator(
        'th[data-v-col-key="model"] .clarity-xtable--cell-content',
      );
      const sourceBox = await source.boundingBox();
      const targetBox = await target.boundingBox();
      await page.mouse.move(
        sourceBox.x + sourceBox.width / 2,
        sourceBox.y + sourceBox.height / 2,
      );
      await page.mouse.down();
      await page.mouse.move(
        targetBox.x + targetBox.width - 2,
        targetBox.y + targetBox.height / 2,
        { steps: 12 },
      );
      await page.mouse.up();
    }

    await expect(
      page.locator(
        '.clarity-xtable--col-ghost, .clarity-xtable--col-drag, .clarity-xtable--col-chosen',
      ),
    ).toHaveCount(0);

    const after = await readProbe(page);
    expect(after.documentListeners).toBeLessThanOrEqual(
      baseline.documentListeners + 24,
    );
    expect(after.windowListeners).toBeLessThanOrEqual(
      baseline.windowListeners + 24,
    );
    expect(after.intervals).toBeLessThanOrEqual(baseline.intervals + 2);

    await selectDemo(page, '基础');
    await selectDemo(page, '编辑与拖拽');
    const afterKeepAlive = await readProbe(page);
    expect(afterKeepAlive.documentListeners).toBeLessThanOrEqual(
      baseline.documentListeners + 32,
    );

    await goHome(page);
    await waitProbe(page, (snap) => snap.tables === 0 && snap.workers === 0);
    expect(errors).toEqual([]);
  });

  test('selection expand cycles clear expand panels without growing listeners', async ({
    page,
  }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await openDemo(page, '选择与展开');
    await switchOn(page, '行展开');
    const expand = table(page)
      .locator('tbody .clarity-xtable--expand-icon')
      .first();
    const panels = table(page).locator('.clarity-xtable--body-cell-expand');
    const baseline = await readProbe(page);

    for (let i = 0; i < 8; i += 1) {
      await expand.click();
      await expect(panels).toContainText('产品名称：');
      await expand.click();
      await expect(panels).toHaveCount(0);
    }

    const after = await readProbe(page);
    expect(after.documentListeners).toBeLessThanOrEqual(
      baseline.documentListeners + 24,
    );
    expect(after.tableNodes).toBeLessThanOrEqual(baseline.tableNodes * 2 + 200);

    await goHome(page);
    await waitProbe(page, (snap) => snap.tables === 0 && snap.workers === 0);
    expect(errors).toEqual([]);
  });

  test('disabling editable tears down active editors without lingering inputs', async ({
    page,
  }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await openDemo(page, '编辑与拖拽');
    const baseline = await readProbe(page);
    const cell = table(page)
      .locator('tr[data-v-row-key] td[data-v-col-key="name"]')
      .first();

    for (let i = 0; i < 8; i += 1) {
      await switchOn(page, '可编辑', true);
      // 默认 CLICK 模式：单击进入编辑。
      await cell.click();
      await expect(cell.locator('input')).toBeVisible();
      await cell.locator('input').fill(`edit-${i}`);
      // 关闭可编辑强制卸载编辑器，覆盖提交失败/键盘路径不稳定的场景。
      await switchOn(page, '可编辑', false);
      await expect(table(page).locator('td input')).toHaveCount(0);
    }

    const after = await readProbe(page);
    expect(after.documentListeners).toBeLessThanOrEqual(
      baseline.documentListeners + 24,
    );

    await goHome(page);
    await waitProbe(page, (snap) => snap.tables === 0 && snap.workers === 0);
    expect(errors).toEqual([]);
  });

  test('ALL + trim blur cycles do not stack listeners or editors after leave', async ({
    page,
  }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await openDemo(page, '编辑与拖拽');
    await switchOn(page, '可编辑', true);
    await chooseEditableMode(page, '始终');
    await switchOn(page, '自动去空格(Trim)', true);
    const baseline = await readProbe(page);
    const inputs = table(page).locator(
      'tr[data-v-row-key] td[data-v-col-key="name"] input',
    );

    await expect.poll(() => inputs.count()).toBeGreaterThan(0);
    const count = Math.min(await inputs.count(), 12);

    for (let pass = 0; pass < 3; pass += 1) {
      for (let i = 0; i < count; i += 1) {
        const input = inputs.nth(i);

        await input.fill('   ');
        await input.blur();
        await input.fill(`name-${pass}-${i}`);
        await input.blur();
      }
    }

    await expect(
      table(page).locator('.clarity-xtable--cell-editor-error'),
    ).toHaveCount(0);

    const after = await readProbe(page);
    expect(after.documentListeners).toBeLessThanOrEqual(
      baseline.documentListeners + 24,
    );
    expect(after.tableNodes).toBeLessThanOrEqual(baseline.tableNodes * 2 + 200);

    await goHome(page);
    await waitProbe(page, (snap) => snap.tables === 0 && snap.workers === 0);
    expect(errors).toEqual([]);
  });

  test('validate/clearValidate cycles release error chrome without probe growth', async ({
    page,
  }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await openDemo(page, '编辑与拖拽');
    await switchOn(page, '可编辑', true);
    await chooseEditableMode(page, '始终');
    const baseline = await readProbe(page);
    const firstName = table(page)
      .locator('tr[data-v-row-key] td[data-v-col-key="name"] input')
      .first();

    await expect(firstName).toBeVisible();

    for (let i = 0; i < 6; i += 1) {
      await firstName.fill('');
      await page.getByRole('button', { name: '校验', exact: true }).click();
      await expect
        .poll(() =>
          table(page).locator('.clarity-xtable--cell-editor-error').count(),
        )
        .toBeGreaterThan(0);
      await page.getByRole('button', { name: '清除校验', exact: true }).click();
      await expect(
        table(page).locator('.clarity-xtable--cell-editor-error'),
      ).toHaveCount(0);
      await firstName.fill(`ok-${i}`);
    }

    const after = await readProbe(page);
    expect(after.documentListeners).toBeLessThanOrEqual(
      baseline.documentListeners + 24,
    );
    expect(after.intervals).toBeLessThanOrEqual(baseline.intervals + 2);

    await goHome(page);
    await waitProbe(page, (snap) => snap.tables === 0 && snap.workers === 0);
    expect(errors).toEqual([]);
  });

  test('validate then remove/setDataSource stress releases probes on leave', async ({
    page,
  }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await openDemo(page, '编辑与拖拽');
    await switchOn(page, '可编辑', true);
    await chooseEditableMode(page, '始终');
    const baseline = await readProbe(page);
    const errorEditors = () =>
      table(page).locator('.clarity-xtable--cell-editor-error');
    const nameInputs = table(page).locator(
      'tr[data-v-row-key] td[data-v-col-key="name"] input',
    );

    await expect.poll(() => nameInputs.count()).toBeGreaterThan(1);

    for (let i = 0; i < 4; i += 1) {
      await nameInputs.nth(0).fill('');
      await nameInputs.nth(1).fill('');
      await page.getByRole('button', { name: '校验', exact: true }).click();
      await expect.poll(() => errorEditors().count()).toBeGreaterThan(0);
      await page.getByRole('button', { name: '清除校验', exact: true }).click();
      await expect(errorEditors()).toHaveCount(0);
      await nameInputs.nth(0).fill(`keep-${i}`);
      await nameInputs.nth(1).fill(`keep-${i}-b`);
    }

    await page.getByRole('button', { name: '校验', exact: true }).click();
    await selectDemo(page, '基础');
    for (let i = 0; i < 5; i += 1) {
      await page.getByRole('button', { name: '删除行', exact: true }).click();
    }
    await page
      .getByRole('button', { name: 'setDataSource(10行)', exact: true })
      .click();
    await expect(table(page).locator('tr[data-v-row-key]')).toHaveCount(10);
    await page
      .getByRole('button', { name: 'resetDataSource', exact: true })
      .click();
    await expect(table(page).locator('tr[data-v-row-key]')).toHaveCount(0);
    await page
      .getByRole('button', { name: 'setDataSource(10行)', exact: true })
      .click();
    await expect(table(page).locator('tr[data-v-row-key]')).toHaveCount(10);

    await selectDemo(page, '编辑与拖拽');
    await page.getByRole('button', { name: '清除校验', exact: true }).click();
    await switchOn(page, '可编辑', false);
    await expect(table(page).locator('td input')).toHaveCount(0);

    const after = await readProbe(page);
    expect(after.documentListeners).toBeLessThanOrEqual(
      baseline.documentListeners + 24,
    );
    expect(after.tableNodes).toBeLessThanOrEqual(baseline.tableNodes * 2 + 400);
    expect(after.intervals).toBeLessThanOrEqual(baseline.intervals + 2);

    await goHome(page);
    await waitProbe(page, (snap) => snap.tables === 0 && snap.workers === 0);
    expect(errors).toEqual([]);
  });

  test('overflow tooltip rapid hover leaves no leftover poppers', async ({
    page,
  }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await openDemo(page, '样式');
    await switchOn(page, '溢出 tooltip (表体)');
    await switchOn(page, '溢出省略 (表头)', false);
    await switchOn(page, 'tooltipOptions');
    const baseline = await readProbe(page);
    const cells = table(page).locator(
      'tr[data-v-row-key] td[data-v-col-key="name"] .clarity-xtable--cell-content',
    );
    const count = Math.min(await cells.count(), 20);

    for (let pass = 0; pass < 3; pass += 1) {
      for (let i = 0; i < count; i += 1) {
        await cells.nth(i).hover({ force: true });
      }
    }

    // 移出表格区域，触发 tooltip hide；不悬停表头以免再开 header tooltip。
    await page.mouse.move(8, 8);
    await expect
      .poll(() => page.locator('.clarity-popper').count(), { timeout: 10_000 })
      .toBe(0);

    const after = await readProbe(page);
    expect(after.documentListeners).toBeLessThanOrEqual(
      baseline.documentListeners + 24,
    );
    expect(after.windowListeners).toBeLessThanOrEqual(
      baseline.windowListeners + 24,
    );
    expect(after.intervals).toBeLessThanOrEqual(baseline.intervals + 2);

    await goHome(page);
    await waitProbe(page, (snap) => snap.tables === 0 && snap.workers === 0);
    expect(errors).toEqual([]);
  });
});
