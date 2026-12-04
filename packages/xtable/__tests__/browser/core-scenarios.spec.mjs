import { test, expect } from '@playwright/test';

/**
 * 打开指定示例并等待表格可见
 * @param {import('@playwright/test').Page} page - 浏览器页面
 * @param {string} name - 示例页签名称
 * @returns {Promise<void>} 示例就绪后完成
 */
async function openDemo(page, name) {
  await page.goto('/');
  await page.getByRole('button', { name: '查看示例', exact: true }).click();
  await page.getByRole('tab', { name, exact: true }).click();
  await expect(
    page.locator('.playground-table-wrapper .clarity-xtable'),
  ).toBeVisible();
}

/**
 * 等待行拖拽 Sortable 完成异步挂载（开关打开后动态 import）
 * @param {import('@playwright/test').Page} page - 浏览器页面
 * @returns {Promise<void>} Sortable 就绪后完成
 */
async function waitRowDragReady(page) {
  await expect
    .poll(() =>
      page.evaluate(() => {
        const tbody = document.querySelector(
          '.playground-table-wrapper .clarity-xtable tbody',
        );

        return Boolean(
          tbody && Object.keys(tbody).some((key) => key.startsWith('Sortable')),
        );
      }),
    )
    .toBe(true);
}

/**
 * 定位当前示例的核心表格
 * @param {import('@playwright/test').Page} page - 浏览器页面
 * @returns {import('@playwright/test').Locator} 表格定位器
 */
function table(page) {
  return page.locator('.playground-table-wrapper .clarity-xtable');
}

/**
 * 定位指定列的真实数据单元格
 * @param {import('@playwright/test').Page} page - 浏览器页面
 * @param {string} key - 列字段键
 * @returns {import('@playwright/test').Locator} 数据单元格定位器
 */
function cells(page, key) {
  return table(page).locator(`tr[data-v-row-key] td[data-v-col-key="${key}"]`);
}

/**
 * 将示例开关切换至目标状态并验证状态生效
 * @param {import('@playwright/test').Page} page - 浏览器页面
 * @param {string} name - 开关名称
 * @param {boolean} [checked=true] - 目标选中状态
 * @returns {Promise<void>} 状态验证完成后结束
 */
async function switchOn(page, name, checked = true) {
  const input = page.getByRole('switch', { name, exact: true });
  if ((await input.getAttribute('aria-checked')) !== String(checked)) {
    await input.locator('..').click();
  }
  await expect(input).toHaveAttribute('aria-checked', String(checked));
}

/**
 * 在指定配置字段中选择下拉选项
 * @param {import('@playwright/test').Page} page - 浏览器页面
 * @param {string} label - 配置字段标签
 * @param {string} option - 目标选项名称
 * @returns {Promise<void>} 选项点击完成后结束
 */
async function choose(page, label, option) {
  await page
    .locator('.control-field-block')
    .filter({ hasText: label })
    .locator('.md-select__wrapper')
    .click();
  await page.getByRole('option', { name: option, exact: true }).click();
}

test('pagination and data APIs replace visible rows and reset the page', async ({
  page,
}) => {
  await openDemo(page, '基础');
  await switchOn(page, '分页');
  await expect(cells(page, 'name')).toHaveCount(10);
  await expect(cells(page, 'name').first()).toContainText('产品1');
  await page.getByRole('button', { name: '跳到第2页', exact: true }).click();
  await expect(cells(page, 'name').first()).toContainText('产品11');
  await page.getByRole('button', { name: 'resetPageNo', exact: true }).click();
  await expect(cells(page, 'name').first()).toContainText('产品1');
  await page
    .getByRole('button', { name: 'setDataSource(10行)', exact: true })
    .click();
  await expect(cells(page, 'name')).toHaveCount(10);
  await page
    .getByRole('button', { name: 'insertRow(追加1行)', exact: true })
    .click();
  await switchOn(page, '分页', false);
  await expect(cells(page, 'name')).toHaveCount(11);
  await page
    .getByRole('button', { name: 'resetDataSource', exact: true })
    .click();
  await expect(cells(page, 'name')).toHaveCount(0);
  await page
    .getByRole('button', { name: 'setDataSource(10行)', exact: true })
    .click();
  await expect(cells(page, 'name')).toHaveCount(10);
});

test('cached demo transitions keep public actions bound to the active table', async ({
  page,
}) => {
  await openDemo(page, '基础');
  for (const name of ['虚拟滚动', '编辑与拖拽', '基础', '虚拟滚动']) {
    await page.getByRole('tab', { name, exact: true }).click();
    await expect
      .poll(() =>
        table(page).evaluate((el) => {
          let instance = el.__vueParentComponent;
          while (instance && !instance.props.columns)
            instance = instance.parent;
          let parent = instance.parent;
          while (parent && !parent.setupState.pg) parent = parent.parent;
          return (
            parent?.setupState.pg?.tableRef?.updateRow ===
            instance.exposed.updateRow
          );
        }),
      )
      .toBe(true);
    await page.getByRole('tab', { name: '基础', exact: true }).click();
    await page
      .getByRole('button', { name: 'setDataSource(10行)', exact: true })
      .click();
    await expect(cells(page, 'name')).toHaveCount(10);
    await expect(cells(page, 'name').first()).toContainText('【替换】产品1');
  }
});

test('header sorting, API sorting and controlled filters change actual cells', async ({
  page,
}) => {
  await openDemo(page, '排序与筛选');
  const header = table(page).locator('th[data-v-col-key="salesQty"]');
  await header.locator('.clarity-xtable--sort-icon').click();
  await expect(header).toHaveAttribute('aria-sort', 'ascending');
  await expect
    .poll(async () => {
      const values = (await cells(page, 'salesQty').allTextContents()).map(
        Number,
      );
      return (
        values.length > 1 &&
        values.every((value, i) => !i || values[i - 1] <= value)
      );
    })
    .toBe(true);
  await page
    .getByRole('button', { name: '编程排序(salesQty desc)', exact: true })
    .click();
  await expect
    .poll(async () => {
      const values = (await cells(page, 'salesQty').allTextContents()).map(
        Number,
      );
      return (
        values.length > 1 &&
        values.every((value, i) => !i || values[i - 1] >= value)
      );
    })
    .toBe(true);
  await page
    .getByRole('button', { name: '编程筛选(category=数码)', exact: true })
    .click();
  await expect(cells(page, 'category')).toHaveCount(13);
  for (const cell of await cells(page, 'category').all())
    await expect(cell).toContainText('数码');
  await page.getByRole('button', { name: '清除筛选', exact: true }).click();
  await expect(cells(page, 'category')).toHaveCount(50);
  await table(page)
    .locator('th[data-v-col-key="category"] .clarity-xtable--filter-icon')
    .click();
  const filter = page.locator('.clarity-xtable--filter-popover-group:visible');
  await expect(filter).toBeVisible();
  await filter
    .getByRole('checkbox', { name: '家具', exact: true })
    .locator('..')
    .click();
  await filter.getByRole('button', { name: '确认', exact: true }).click();
  await expect(cells(page, 'category')).toHaveCount(12);
  for (const cell of await cells(page, 'category').all())
    await expect(cell).toContainText('家具');
  await page.getByRole('button', { name: '清除筛选', exact: true }).click();
  await switchOn(page, '受控 filterOptionValues (model)');
  await expect(cells(page, 'model')).toHaveText(['M-1000']);
});

test('checkbox, radio, keyboard selection and expanded row details are usable', async ({
  page,
}) => {
  await openDemo(page, '选择与展开');
  await switchOn(page, '多选 (selection)');
  const firstRow = table(page).locator('tr[data-v-row-key]').first();
  await firstRow.getByRole('checkbox').locator('..').click();
  await expect(firstRow.getByRole('checkbox')).toBeChecked();
  await page.getByRole('button', { name: '全选', exact: true }).click();
  await expect(
    table(page).locator('tbody input[type="checkbox"]:checked'),
  ).toHaveCount(50);
  await page.getByRole('button', { name: '清除选中', exact: true }).click();
  await expect(
    table(page).locator('tbody input[type="checkbox"]:checked'),
  ).toHaveCount(0);
  await switchOn(page, '保留选中 (reserveSelection)');
  await page.getByRole('tab', { name: '基础', exact: true }).click();
  await switchOn(page, '分页');
  await firstRow.getByRole('checkbox').locator('..').click();
  const reservedKey = await firstRow.getAttribute('data-v-row-key');
  await page
    .locator('.playground-table-wrapper')
    .getByRole('button', { name: '下一页', exact: true })
    .click();
  await expect(cells(page, 'name').first()).toContainText('产品11');
  await firstRow.getByRole('checkbox').locator('..').click();
  await page
    .locator('.playground-table-wrapper')
    .getByRole('button', { name: '第一页', exact: true })
    .click();
  await expect(
    table(page)
      .locator(`tr[data-v-row-key="${reservedKey}"]`)
      .getByRole('checkbox'),
  ).toBeChecked();
  await switchOn(page, '分页', false);
  await expect(
    table(page).locator('tbody input[type="checkbox"]:checked'),
  ).toHaveCount(2);
  await page.getByRole('tab', { name: '选择与展开', exact: true }).click();
  await page.getByRole('button', { name: '清除选中', exact: true }).click();
  await switchOn(page, '单选框 (radio)');
  await switchOn(page, '点击行选中 (rowSelection)');
  await cells(page, 'name').first().click();
  await expect(firstRow).toHaveAttribute('aria-selected', 'true');
  await expect(firstRow.getByRole('radio')).toBeChecked();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Space');
  await expect(firstRow).toHaveAttribute('aria-selected', 'false');
  await expect(table(page).getByRole('radio').nth(1)).toBeChecked();
  await switchOn(page, '单选框 (radio)');
  await table(page).getByRole('radio').nth(1).locator('..').click();
  await table(page).getByRole('radio').nth(2).locator('..').click();
  await expect(table(page).locator('input[type="radio"]:checked')).toHaveCount(
    1,
  );
  await switchOn(page, '行展开');
  const expand = table(page)
    .locator('tbody .clarity-xtable--expand-icon')
    .first();
  await expand.click();
  await expect(
    table(page).locator('.clarity-xtable--body-cell-expand'),
  ).toContainText('产品名称：');
  await expand.click();
  await expect(
    table(page).locator('.clarity-xtable--body-cell-expand'),
  ).toHaveCount(0);
});

test('tree and lazy children reveal real descendants and collapse them', async ({
  page,
}) => {
  await openDemo(page, '树形');
  await switchOn(page, '树形数据');
  const rows = table(page).locator('tr[data-v-row-key]');
  const initial = await rows.count();
  await rows.first().locator('.clarity-xtable--expand-icon').click();
  await expect(rows.first()).toHaveAttribute('aria-expanded', 'true');
  await expect.poll(() => rows.count()).toBeGreaterThan(initial);
  await expect(table(page).locator('tr[aria-level="2"]').first()).toBeVisible();
  await page.getByRole('button', { name: '收起全部', exact: true }).click();
  await expect(rows).toHaveCount(initial);
  await switchOn(page, '懒加载子节点');
  const lazyCount = await rows.count();
  await rows.first().locator('.clarity-xtable--expand-icon').click();
  await expect.poll(() => rows.count()).toBeGreaterThan(lazyCount);
  await expect(table(page).locator('tr[aria-level="2"]').first()).toBeVisible();
});

test('group headers hide and restore actual grouped product rows', async ({
  page,
}) => {
  await openDemo(page, '分组');
  await switchOn(page, '按字段分组');
  const groups = table(page).locator('.clarity-xtable--row-group');
  await expect(groups).toHaveCount(4);
  await page.getByRole('button', { name: '收起全部', exact: true }).click();
  await expect(cells(page, 'name')).toHaveCount(0);
  await groups.first().locator('.clarity-xtable--expand-icon').click();
  await expect(cells(page, 'name').first()).toBeVisible();
  for (const cell of await cells(page, 'category').all())
    await expect(cell).toContainText('家电');
  await page.getByRole('button', { name: '展开全部', exact: true }).click();
  await expect(cells(page, 'name')).toHaveCount(50);
});

test('cell edit commits, keyboard navigation moves focus and undo redo restore data', async ({
  page,
}) => {
  await openDemo(page, '编辑与拖拽');
  await switchOn(page, '可编辑');
  const name = cells(page, 'name').first();
  const original = await name.innerText();
  await name.dblclick();
  const input = name.locator('input');
  await expect(input).toBeVisible();
  await input.fill('Browser edited product');
  await input.press('Enter');
  await switchOn(page, '可编辑', false);
  await expect(name).toHaveText('Browser edited product');
  await name.click();
  await page.keyboard.press('Control+z');
  await expect(name).toHaveText(original);
  await page.keyboard.press('Control+Shift+z');
  await expect(name).toHaveText('Browser edited product');
  await page.keyboard.press('ArrowRight');
  await expect(cells(page, 'model').first()).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(cells(page, 'model').nth(1)).toBeFocused();
});

test('invalid edit validation returns the failing row to editing', async ({
  page,
}) => {
  await openDemo(page, '编辑与拖拽');
  await switchOn(page, '可编辑');
  const cell = cells(page, 'name').first();
  await cell.click();
  await cell.locator('input').fill('');
  await cells(page, 'model').first().click();
  await page.getByRole('button', { name: '校验', exact: true }).click();
  await expect(cell.locator('input')).toBeVisible();
  await expect(cell.locator('input')).toHaveValue('');
  await page.getByRole('button', { name: '清除校验', exact: true }).click();
  await cell.locator('input').fill('Validated browser product');
  await page.getByRole('button', { name: '校验', exact: true }).click();
  await expect(cell.locator('input')).toHaveValue('Validated browser product');
});

test('context menu hides and restores a real column', async ({ page }) => {
  await openDemo(page, '基础');
  const hideItem = page.getByRole('menuitem', {
    name: '隐藏此列',
    exact: true,
  });
  await expect(async () => {
    await cells(page, 'model').first().click({ button: 'right' });
    await expect(hideItem).toBeVisible({ timeout: 2000 });
  }).toPass();
  await hideItem.click();
  await expect(cells(page, 'model')).toHaveCount(0);
  const showItem = page.getByRole('menuitem', {
    name: '显示【型号】',
    exact: true,
  });
  await expect(async () => {
    await cells(page, 'name').first().click({ button: 'right' });
    await expect(showItem).toBeVisible({ timeout: 2000 });
  }).toPass();
  await showItem.click();
  await expect(cells(page, 'model')).toHaveCount(50);
});

test('column and row resize change geometry and reset restores it', async ({
  page,
}) => {
  await openDemo(page, '编辑与拖拽');
  await switchOn(page, '拖动改变列宽');
  const header = table(page).locator('th[data-v-col-key="name"]');
  const before = await header.boundingBox();
  const handle = await header
    .locator('.clarity-xtable--column-resize-handle')
    .boundingBox();
  await page.mouse.move(
    handle.x + handle.width / 2,
    handle.y + handle.height / 2,
  );
  await page.mouse.down();
  await page.mouse.move(
    handle.x + handle.width / 2 + 50,
    handle.y + handle.height / 2,
    { steps: 8 },
  );
  await page.mouse.up();
  await expect
    .poll(async () => (await header.boundingBox()).width)
    .toBeGreaterThan(before.width + 30);
  await expect
    .poll(async () =>
      Math.abs(
        (await cells(page, 'name').first().boundingBox()).width -
          (await header.boundingBox()).width,
      ),
    )
    .toBeLessThan(2);
  await page.getByRole('button', { name: '重置列宽', exact: true }).click();
  await expect
    .poll(async () =>
      Math.abs((await header.boundingBox()).width - before.width),
    )
    .toBeLessThan(2);
  await switchOn(page, '拖动改变行高');
  const row = table(page).locator('tr[data-v-row-key]').first();
  await cells(page, 'name').first().scrollIntoViewIfNeeded();
  const box = await row.boundingBox();
  const edge = await cells(page, 'name').first().boundingBox();
  await page.mouse.move(edge.x + edge.width / 2, box.y + box.height - 3);
  await expect(row).toHaveClass(/clarity-xtable--row-edge/);
  await page.mouse.down();
  await page.mouse.move(edge.x + edge.width / 2, box.y + box.height + 30, {
    steps: 8,
  });
  await page.mouse.up();
  await expect
    .poll(async () => (await row.boundingBox()).height)
    .toBeGreaterThan(box.height + 15);
  const resized = await row.boundingBox();
  await page.mouse.move(
    edge.x + edge.width / 2,
    resized.y + resized.height - 3,
  );
  await expect(row).toHaveClass(/clarity-xtable--row-edge/);
  await page.mouse.dblclick(
    edge.x + edge.width / 2,
    resized.y + resized.height - 3,
  );
  await expect
    .poll(async () => Math.abs((await row.boundingBox()).height - box.height))
    .toBeLessThan(2);
});

test('row and column dragging changes visible ordering', async ({ page }) => {
  await openDemo(page, '编辑与拖拽');
  await switchOn(page, '行拖拽排序');
  const handles = table(page).locator('tbody .clarity-xtable--drag-handle');
  await expect(handles.first()).toBeVisible();
  await waitRowDragReady(page);
  const first = await cells(page, 'name').first().innerText();
  await expect(async () => {
    const from = await handles.first().boundingBox();
    const to = await handles.nth(2).boundingBox();
    expect(from && to).toBeTruthy();
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2 + 4, {
      steps: 20,
    });
    await page.mouse.up();
    await expect(cells(page, 'name').first()).not.toHaveText(first, {
      timeout: 2000,
    });
  }).toPass();
  await switchOn(page, '列拖拽排序');
  const before = await table(page)
    .locator('th[data-v-col-key]')
    .evaluateAll((nodes) => nodes.map((node) => node.dataset.vColKey));
  const source = table(page).locator(
    'th[data-v-col-key="name"] .clarity-xtable--cell-content',
  );
  const target = table(page).locator(
    'th[data-v-col-key="model"] .clarity-xtable--cell-content',
  );
  await expect
    .poll(() =>
      source.evaluate((element) =>
        Object.keys(element.closest('tr')).some((key) =>
          key.startsWith('Sortable'),
        ),
      ),
    )
    .toBe(true);
  await target.evaluate((element) => {
    const root = element.closest('.clarity-xtable');
    const fixed = root.querySelector(
      'th.clarity-xtable--header-cell-fixed[data-v-col-key="status"]',
    );
    const right = fixed
      ? fixed.getBoundingClientRect().left
      : root.getBoundingClientRect().right;
    const overflow = element.getBoundingClientRect().right - right + 12;
    if (overflow > 0)
      root.querySelector('.clarity-xtable--body-wrapper').scrollLeft +=
        overflow;
  });
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(resolve));
      }),
  );
  await source.hover();
  const sourceBox = await source.boundingBox();
  const targetBox = await target.boundingBox();
  expect(targetBox.x + targetBox.width).toBeLessThanOrEqual(
    page.viewportSize().width,
  );
  expect(
    await target.evaluate((element) => {
      const box = element.getBoundingClientRect();
      return element.contains(
        document.elementFromPoint(box.right - 12, box.y + box.height / 2),
      );
    }),
  ).toBe(true);
  await page.mouse.move(
    sourceBox.x + sourceBox.width / 2,
    sourceBox.y + sourceBox.height / 2,
  );
  await page.mouse.down();
  await page.mouse.move(
    targetBox.x + targetBox.width - 12,
    targetBox.y + targetBox.height / 2,
    { steps: 15 },
  );
  await page.mouse.up();
  await expect
    .poll(() =>
      table(page)
        .locator('th[data-v-col-key]')
        .evaluateAll((nodes) => nodes.map((node) => node.dataset.vColKey)),
    )
    .not.toEqual(before);
});

test('column structure, fixed columns and conditional visibility alter rendered table', async ({
  page,
}) => {
  await openDemo(page, '列配置');
  await switchOn(page, '多级表头');
  await expect(
    table(page).getByRole('columnheader', { name: /^产品信息/ }),
  ).toBeVisible();
  await expect(
    table(page).getByRole('columnheader', { name: /^产品信息/ }),
  ).toHaveAttribute('colspan', /[2-9]/);
  await switchOn(page, '多级表头', false);
  await switchOn(page, '固定列 (左/右)');
  await expect(cells(page, 'name').first()).toHaveCSS('position', 'sticky');
  await expect(cells(page, '_fixedRight').first()).toHaveText('右固定');
  await switchOn(page, '条件显示列 (vIf)');
  await expect(cells(page, 'supplier')).toHaveCount(0);
  await expect(cells(page, 'transportDays')).toHaveCount(0);
  await switchOn(page, 'optionLabel+options 枚举');
  await expect(cells(page, 'category').first()).toContainText('枚举');
});

test('summary values equal visible source totals and merged cells span rows', async ({
  page,
}) => {
  await openDemo(page, '合计与合并');
  const total = (await cells(page, 'salesQty').allTextContents())
    .map(Number)
    .reduce((sum, value) => sum + value, 0);
  await switchOn(page, '合计行');
  const summary = table(page).locator('.clarity-xtable--row-summary');
  const index = await table(page)
    .locator('th[data-v-col-key="salesQty"]')
    .getAttribute('aria-colindex');
  await expect(summary).toBeVisible();
  await expect
    .poll(async () =>
      Number(
        (
          await summary.locator(`[aria-colindex="${index}"]`).innerText()
        ).replaceAll(',', ''),
      ),
    )
    .toBe(total);
  await page.getByText('上方', { exact: true }).click();
  await expect(
    table(page).locator('.clarity-xtable--summary-top'),
  ).toBeVisible();
  await expect(
    table(page).locator('.clarity-xtable--summary-bottom'),
  ).toHaveCount(0);
  const topBox = await summary.boundingBox();
  expect(topBox.y + topBox.height).toBeLessThanOrEqual(
    (await cells(page, 'name').first().boundingBox()).y + 1,
  );
  await page.getByText('下方', { exact: true }).click();
  await expect(
    table(page).locator('.clarity-xtable--summary-bottom'),
  ).toBeVisible();
  await expect(table(page).locator('.clarity-xtable--summary-top')).toHaveCount(
    0,
  );
  await switchOn(page, '自定义合计方式');
  await expect
    .poll(async () =>
      Number(
        (
          await summary.locator(`[aria-colindex="${index}"]`).innerText()
        ).replaceAll(',', ''),
      ),
    )
    .toBeCloseTo(total / 50, 2);
  await switchOn(page, '单元格合并');
  await expect(
    table(page).locator('tbody td[rowspan="2"]').first(),
  ).toBeVisible();
});

test('virtualized wheel scrolling recycles rows and scroll APIs reveal target cells', async ({
  page,
}) => {
  await openDemo(page, '虚拟滚动');
  await choose(page, '数据量', '1000 条');
  await switchOn(page, '双向虚拟滚动 (virtualized)');
  await switchOn(page, '纵向虚拟滚动');
  await switchOn(page, '横向虚拟滚动');
  const rows = table(page).locator('tr[data-v-row-key]');
  await expect.poll(() => rows.count()).toBeLessThan(100);
  const initial = await rows.first().getAttribute('data-v-index');
  await table(page).locator('.clarity-xtable--body-wrapper').hover();
  await page.mouse.wheel(0, 2000);
  await expect
    .poll(() => rows.first().getAttribute('data-v-index'))
    .not.toBe(initial);
  await page.getByRole('button', { name: '滚到行25', exact: true }).click();
  await expect(table(page).locator('tr[data-v-index="25"]')).toBeVisible();
  await expect.poll(() => rows.count()).toBeLessThan(100);
  const initialColumns = await table(page)
    .locator('th[data-v-col-key]')
    .evaluateAll((nodes) => nodes.map((node) => node.dataset.vColKey));
  const scroller = table(page).locator('.clarity-xtable--body-wrapper');
  await scroller.hover();
  await page.mouse.wheel(10000, 0);
  await expect(
    table(page).locator('th[data-v-col-key="_ext_49"]'),
  ).toBeVisible();
  await expect(table(page).locator('th[data-v-col-key="name"]')).toHaveCount(0);
  await expect
    .poll(() => table(page).locator('th[data-v-col-key]').count())
    .toBeLessThan(40);
  await scroller.hover();
  await page.mouse.wheel(-10000, 0);
  await expect
    .poll(() =>
      table(page)
        .locator('th[data-v-col-key]')
        .evaluateAll((nodes) => nodes.map((node) => node.dataset.vColKey)),
    )
    .toEqual(initialColumns);
});

test('appearance, empty/loading and chrome slots render actual changed content', async ({
  page,
}) => {
  await openDemo(page, '样式');
  await switchOn(page, '斑马纹');
  const plain = cells(page, 'name').first();
  const striped = cells(page, 'name').nth(1);
  await expect
    .poll(async () =>
      striped.evaluate((node) => getComputedStyle(node).backgroundColor),
    )
    .not.toBe(
      await plain.evaluate((node) => getComputedStyle(node).backgroundColor),
    );
  await switchOn(page, '显示表头', false);
  await expect(table(page).getByRole('columnheader')).toHaveCount(0);
  await page.getByRole('tab', { name: '插槽', exact: true }).click();
  await switchOn(page, 'header 插槽 (表格上方)');
  await expect(page.locator('.playground-slot-header')).toBeVisible();
  await switchOn(page, 'append 插槽 (表体下方)');
  await expect(page.locator('.playground-slot-append')).toBeVisible();
  await switchOn(page, 'footer 插槽 (表格最下方)');
  await expect(page.locator('.playground-slot-footer')).toBeVisible();
  await switchOn(page, 'empty 插槽 (自定义空状态)');
  await expect(page.locator('.playground-custom-empty')).toBeVisible();
  await expect(cells(page, 'name')).toHaveCount(0);
  await switchOn(page, 'empty 插槽 (自定义空状态)', false);
  await switchOn(page, 'loading 插槽 (自定义加载)');
  await page.getByRole('tab', { name: '基础', exact: true }).click();
  await switchOn(page, '加载状态');
  await expect(page.locator('.playground-custom-loading')).toBeVisible();
  await switchOn(page, '加载状态', false);
  await expect(page.locator('.playground-custom-loading')).toHaveCount(0);
  await expect(cells(page, 'name').first()).toBeVisible();
});
