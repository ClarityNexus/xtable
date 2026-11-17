import { test, expect } from '@playwright/test';

/** 打开独立页面中的核心示例。 */
async function open(page, name) {
  await page.goto('/');
  await page.getByRole('button', { name: '查看示例', exact: true }).click();
  await page.getByRole('tab', { name, exact: true }).click();
  await expect(page.getByRole('tabpanel', { name, exact: true })).toBeVisible();
  await expect(page.locator('.clarity-xtable')).toHaveCount(1);
}

/** 通过可见开关切换配置。 */
async function toggle(page, name) {
  const control = page.getByRole('switch', { name, exact: true });
  const checked = await control.getAttribute('aria-checked');
  await control.locator('..').locator('.md-switch__core').click();
  await expect(control).toHaveAttribute(
    'aria-checked',
    checked === 'true' ? 'false' : 'true',
  );
}

/** 读取真实表格组件的属性及已解析列，避免仅断言面板说明文案。 */
async function tableState(page) {
  return page.locator('.clarity-xtable').evaluate((el) => {
    let instance = el.__vueParentComponent;
    while (instance && !instance.props.columns) instance = instance.parent;
    const props = {
      ...instance.vnode.props,
      ...instance.props,
      ...instance.attrs,
    };
    const columns = [];
    const visit = (items) =>
      items.forEach((column) => {
        if (column.children) visit(column.children);
        else
          columns.push({
            prop: column.prop,
            type: column.type,
            fixed: column.fixed,
            readonly: column.readonly,
            maxWidth: column.maxWidth,
            sortOrder: column.sortOrder,
            colSpan: typeof column.colSpan,
            rowSpan: typeof column.rowSpan,
            renderHeader: typeof column.renderHeader,
            renderSorter: typeof column.renderSorter,
            sortBy: typeof column.sortBy,
            sortMethod: typeof column.sortMethod,
            filter: typeof column.filter,
            filterMethod: typeof column.filterMethod,
            joinSeparator: column.joinSeparator,
            ellipsis: column.ellipsis,
            cellProps: typeof column.cellProps,
          });
      });
    visit(props.columns);
    const values = {};
    for (const [key, value] of Object.entries(props)) {
      if (key === 'columns' || key === 'data') continue;
      values[key] = typeof value === 'function' ? 'function' : value;
    }
    return { ...values, columns, rows: props.data?.length };
  });
}

/** 更改带标签的输入字段。 */
async function fill(page, label, value) {
  const field = page.locator('.control-field-block').filter({
    has: page.locator('.control-field-label', { hasText: label }),
  });
  await field.locator('input').fill(value);
  await field.locator('input').press('Tab');
}

/** 更改带标签的下拉字段。 */
async function select(page, label, value) {
  const field = page.locator('.control-field-block').filter({
    has: page.locator('.control-field-label', { hasText: label }),
  });
  await field.getByRole('combobox').focus();
  await page.keyboard.press('Enter');
  await page.getByRole('tooltip').getByText(value, { exact: true }).click();
}

const cell = (page, key) => page.locator(`td[data-v-col-key="${key}"]`).first();
const header = (page, key) => page.locator(`th[data-v-col-key="${key}"]`);

test('row clicks preserve multiple selection across panels and selection modes', async ({
  page,
}) => {
  await open(page, '选择与展开');
  await toggle(page, '多选 (selection)');
  await toggle(page, '点击行选中 (rowSelection)');
  expect(
    (await tableState(page)).columns.some((c) => c.type === 'selection'),
  ).toBe(true);
  expect((await tableState(page)).columns.some((c) => c.type === 'radio')).toBe(
    false,
  );
  const names = page.locator('td[data-v-col-key="name"]');
  await names.nth(0).click();
  await names.nth(1).click();
  await expect
    .poll(async () => (await tableState(page)).checkedRowKeys.length)
    .toBe(2);
  await page.getByRole('tab', { name: '样式', exact: true }).click();
  await expect
    .poll(async () => (await tableState(page)).checkedRowKeys.length)
    .toBe(2);
  await page.getByRole('tab', { name: '选择与展开', exact: true }).click();
  await expect
    .poll(async () => (await tableState(page)).checkedRowKeys.length)
    .toBe(2);
  await toggle(page, '部分行可选 (selectable)');
  await toggle(page, '单选框 (radio)');
  expect((await tableState(page)).selectable).toBeNull();
  await names.nth(0).click();
  await names.nth(1).click();
  await expect(page.locator('tbody input[type="radio"]:checked')).toHaveCount(
    1,
  );
  await expect(names.nth(1).locator('..')).toHaveAttribute(
    'aria-selected',
    'true',
  );
});

test('virtual switches turn both axes off and preserve header alignment across panels', async ({
  page,
}) => {
  test.setTimeout(60000);
  await open(page, '虚拟滚动');
  await toggle(page, '双向虚拟滚动 (virtualized)');
  await toggle(page, '双向虚拟滚动 (virtualized)');
  expect((await tableState(page)).virtualScrollX).toBe(false);
  expect((await tableState(page)).virtualScrollY).toBe(false);
  await select(page, '数据量', '50 条');
  await toggle(page, '横向虚拟滚动');
  const renderedHeaders = () => page.locator('th[data-v-col-key]').count();
  const virtualCount = await renderedHeaders();
  for (let i = 0; i < 3; i += 1) {
    await page.locator('.clarity-xtable--body-wrapper').evaluate((el) => {
      el.scrollLeft = 2400;
    });
    await expect
      .poll(() =>
        page
          .locator('.clarity-xtable--header-wrapper')
          .evaluate((el) => el.scrollLeft),
      )
      .toBe(2400);
    await toggle(page, '表头列虚拟化 (headerVirtualScrollX)');
    await expect.poll(renderedHeaders).toBeGreaterThan(virtualCount);
    await expect
      .poll(() =>
        page.locator('td[data-v-col-key]').evaluateAll((cells) => {
          const cell = cells.find(
            (el) =>
              el.getBoundingClientRect().left > 0 &&
              !el.className.includes('fixed'),
          );
          const th = document.querySelector(
            `th[data-v-col-key="${cell.dataset.vColKey}"]`,
          );
          return Math.abs(
            th.getBoundingClientRect().left - cell.getBoundingClientRect().left,
          );
        }),
      )
      .toBeLessThan(2);
    await toggle(page, '表头列虚拟化 (headerVirtualScrollX)');
    await expect.poll(renderedHeaders).toBeLessThan(30);
    await page.getByRole('tab', { name: '列配置', exact: true }).click();
    await toggle(page, '多级表头');
    await page.getByRole('tab', { name: '虚拟滚动', exact: true }).click();
    await page.locator('.clarity-xtable--body-wrapper').evaluate((el) => {
      el.scrollLeft = 0;
    });
    await expect(page.locator('.clarity-xtable--header-multi')).toBeVisible();
    await page.getByRole('tab', { name: '列配置', exact: true }).click();
    await toggle(page, '多级表头');
    await page.getByRole('tab', { name: '虚拟滚动', exact: true }).click();
  }
});

test('columns structural, rendering, spans, enumeration, readonly and width controls reach real cells', async ({
  page,
}) => {
  await open(page, '列配置');
  await toggle(page, '固定列 (左/右)');
  await expect(cell(page, '_fixedRight')).toHaveText('右固定');
  expect(
    (await tableState(page)).columns.find((c) => c.prop === 'name').fixed,
  ).toBe(true);
  await toggle(page, '多级表头');
  expect(
    (await tableState(page)).columns.some((c) => c.prop === '_fixedRight'),
  ).toBe(false);
  await toggle(page, '多级表头');
  await toggle(page, '条件显示列 (vIf)');
  await expect(header(page, 'supplier')).toHaveCount(0);
  await expect(header(page, 'transportDays')).toHaveCount(0);
  await toggle(page, '条件显示列 (vIf)');
  await fill(page, '序号列偏移', '7');
  await expect(cell(page, 'index-0')).toHaveText('7');
  await toggle(page, 'renderHeader 自定义表头');
  expect(
    (await tableState(page)).columns.some((c) => c.renderHeader === 'function'),
  ).toBe(true);
  await toggle(page, 'optionLabel+options 枚举');
  await expect(cell(page, 'category')).toContainText('枚举');
  await toggle(page, 'joinSeparator 分隔符');
  await fill(page, '分隔符', ' / ');
  expect(
    (await tableState(page)).columns.some((c) => c.joinSeparator === ' / '),
  ).toBe(true);
  await toggle(page, '列级 readonly (planQty)');
  expect(
    (await tableState(page)).columns.find((c) => c.prop === 'planQty').readonly,
  ).toBe(true);
  await toggle(page, 'ellipsis 文本省略');
  await fill(page, 'lineClamp', '3');
  await fill(page, 'suffixCount', '4');
  expect(
    (await tableState(page)).columns.some(
      (c) => c.ellipsis?.lineClamp === 3 && c.ellipsis?.suffixCount === 4,
    ),
  ).toBe(true);
  await toggle(page, '列级 cellProps');
  expect(
    (await tableState(page)).columns.some((c) => c.cellProps === 'function'),
  ).toBe(true);
  await toggle(page, '列级 colSpan');
  await expect(page.locator('td[colspan="2"]').first()).toBeAttached();
  await toggle(page, '列级 colSpan');
  await toggle(page, '列级 rowSpan');
  await expect(page.locator('td[rowspan="2"]').first()).toBeAttached();
  await toggle(page, 'maxWidth (model列)');
  expect(
    (await tableState(page)).columns.find((c) => c.prop === 'model').maxWidth,
  ).toBe(64);
});

test('column sorting and filtering controls alter headers and records', async ({
  page,
}) => {
  await open(page, '列配置');
  await toggle(page, 'sortOrder 受控列');
  await expect(header(page, 'rating')).toHaveAttribute(
    'aria-sort',
    'ascending',
  );
  await select(page, 'sortOrdersVal.rating', 'descending');
  await expect(header(page, 'rating')).toHaveAttribute(
    'aria-sort',
    'descending',
  );
  await toggle(page, 'sortOrder 受控列');
  await toggle(page, 'customNextSortOrder');
  await header(page, 'marketShare')
    .locator('.clarity-xtable--sort-icon')
    .click();
  await expect(header(page, 'marketShare')).toHaveAttribute(
    'aria-sort',
    'descending',
  );
  await header(page, 'marketShare')
    .locator('.clarity-xtable--sort-icon')
    .click();
  await expect(header(page, 'marketShare')).toHaveAttribute(
    'aria-sort',
    'ascending',
  );
  await toggle(page, 'renderSorter 自定义排序');
  expect(
    (await tableState(page)).columns.some((c) => c.renderSorter === 'function'),
  ).toBe(true);
  await toggle(page, 'importance 多列排序 (salesQty/库存)');
  await expect(header(page, 'salesQty')).toHaveAttribute(
    'aria-sort',
    'descending',
  );
  await expect(header(page, 'inventoryTotal')).toHaveAttribute(
    'aria-sort',
    'descending',
  );
  await toggle(page, 'sortBy 自定义排序字段 (rating)');
  expect(
    (await tableState(page)).columns.find((c) => c.prop === 'rating').sortBy,
  ).toBe('function');
  await toggle(page, 'sortMethod 自定义比较器 (marketShare)');
  expect(
    (await tableState(page)).columns.find((c) => c.prop === 'marketShare')
      .sortMethod,
  ).toBe('function');
  await toggle(page, '动态 filter/filterMethod (物流)');
  expect(
    (await tableState(page)).columns.find((c) => c.prop === 'logisticsMode')
      .filter,
  ).toBe('function');
  await toggle(page, 'filterMode (and/or)');
  await toggle(page, '动态 filter/filterMethod (物流)');
  expect(
    await page.locator('td[data-v-col-key="logisticsMode"]').allTextContents(),
  ).toEqual(expect.arrayContaining(['公路']));
  await select(page, 'filterMode', 'and');
  await expect(page.locator('td[data-v-col-key="name"]')).toHaveCount(0);
  await select(page, 'filterMode', 'or (默认)');
  await expect(cell(page, 'name')).toBeAttached();
});

test('all style switches bind real table props and render row, cell and header decorations', async ({
  page,
}) => {
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await open(page, '样式');
  const switches = [
    ['边框', 'bordered'],
    ['斑马纹', 'stripe'],
    ['显示表头', 'showHeader'],
    ['溢出 tooltip (表体)', 'showOverflowTooltip'],
    ['溢出省略 (表头)', null],
    ['tooltipOptions', 'tooltipOptions'],
    ['flex 自适应', 'flexHeight'],
    ['反向滚动条 (置顶)', 'reverseHorizontalScrollbar'],
    ['始终显示滚动条', 'scrollbarAlwaysOn'],
    ['全局 formatter', 'formatter'],
    ['行 className (评分着色)', 'rowClassName'],
    ['单元格 className (低分/高销量)', 'cellClassName'],
    ['行 style (隔行变色)', 'rowStyle'],
    ['行 props (data-row-level)', 'rowProps'],
    ['单元格 style (评分着色)', 'cellStyle'],
    ['单元格 props', 'cellProps'],
    ['表头行 style', 'headerRowStyle'],
    ['表头单元格 style', 'headerCellStyle'],
    ['表头单元格 className', 'headerCellClassName'],
    ['表头行 className', 'headerRowClassName'],
  ];
  for (const [name, prop] of switches) {
    await test.step(name, async () => {
      const before = await tableState(page);
      await toggle(page, name);
      if (prop)
        await expect
          .poll(async () => (await tableState(page))[prop])
          .not.toEqual(before[prop]);
    });
  }
  await toggle(page, '显示表头');
  await expect(
    page.locator('tr.playground-row-high-rating').first(),
  ).toBeAttached();
  await expect(
    page.locator('td.playground-cell-negative').first(),
  ).toBeAttached();
  await expect(cell(page, 'rating')).toHaveCSS('font-weight', '700');
  await toggle(page, '单元格 className (低分/高销量)');
  await expect(page.locator('td.playground-cell-negative')).toHaveCount(0);
  await expect(page.locator('td.playground-cell-highlight')).toHaveCount(0);
  await toggle(page, '单元格 className (低分/高销量)');
  await expect(
    page.locator('td.playground-cell-negative').first(),
  ).toBeAttached();
  await toggle(page, '单元格 style (评分着色)');
  await expect(cell(page, 'rating')).not.toHaveCSS('font-weight', '700');
  await toggle(page, '单元格 style (评分着色)');
  await expect(cell(page, 'rating')).toHaveCSS('font-weight', '700');
  await expect(page.locator('[data-row-level="high"]').first()).toBeAttached();
  await expect(header(page, 'salesQty')).toHaveClass(/playground-header-em/);
  await toggle(page, '表头行 style');
  await expect(header(page, 'salesQty')).toHaveAttribute(
    'style',
    /background-color: rgb\(255, 244, 229\)/,
  );
  await select(page, '尺寸', '紧凑');
  await expect(page.locator('.clarity-xtable')).toHaveClass(
    /clarity-xtable--small/,
  );
  await select(page, 'tooltip 方向', 'right');
  expect((await tableState(page)).tooltipOptions.placement).toBe('right');
  await select(page, 'tooltip 主题', '浅色 (light)');
  expect((await tableState(page)).tooltipEffect).toBe('light');
  await fill(page, '空值占位', 'EMPTY');
  expect((await tableState(page)).cellEmptyText).toBe('EMPTY');
  await toggle(page, 'flex 自适应');
  for (const [label, prop, value] of [
    ['固定高度', 'height', '400px'],
    ['最小高度', 'minHeight', '200px'],
    ['最大高度', 'maxHeight', '500px'],
  ]) {
    await fill(page, label, value);
    expect((await tableState(page))[prop]).toBe(value);
  }
  await select(page, 'tableLayout', 'auto');
  expect((await tableState(page)).tableLayout).toBe('auto');
  await fill(page, 'formatter 表达式', '(REGRESSION)');
  await expect(cell(page, 'salesQty')).toContainText('(REGRESSION)');
  await expect(cell(page, 'name')).toContainText('提示在right');
  expect(pageErrors).toEqual([]);
});

test('group controls expand, collapse, label and regroup real rows', async ({
  page,
}) => {
  await open(page, '分组');
  await toggle(page, '按字段分组');
  expect((await tableState(page)).groupBy).toBeTruthy();
  await page.getByRole('button', { name: '收起全部', exact: true }).click();
  await expect(page.locator('td[data-v-col-key="name"]')).toHaveCount(0);
  await page.getByRole('button', { name: '展开全部', exact: true }).click();
  await expect(cell(page, 'name')).toBeAttached();
  await toggle(page, '默认展开全部分组');
  await expect(page.locator('td[data-v-col-key="name"]')).toHaveCount(0);
  await toggle(page, '默认展开全部分组');
  await toggle(page, '自定义分组标题');
  expect((await tableState(page)).groupBy).toBeTruthy();
  for (const option of ['状态', '服务站', '品类 / 状态', '品类']) {
    await select(page, '分组字段', option);
    await expect(cell(page, 'name')).toBeAttached();
  }
});

test('tree controls update true expansion, selection and lazy props', async ({
  page,
}) => {
  await open(page, '树形');
  await toggle(page, '树形数据');
  const collapsed = await page.locator('tr[data-v-index]').count();
  await page.getByRole('button', { name: '展开全部', exact: true }).click();
  await expect
    .poll(() => page.locator('tr[data-v-index]').count())
    .toBeGreaterThan(collapsed);
  await page.getByRole('button', { name: '收起全部', exact: true }).click();
  await expect(page.locator('tr[data-v-index]')).toHaveCount(collapsed);
  await toggle(page, '父节点不关联子节点');
  expect((await tableState(page)).treeProps.checkStrictly).toBe(true);
  await toggle(page, '树形编号连续');
  expect((await tableState(page)).treeIndex).toBe(false);
  await toggle(page, '缩进宽度控制 (indent)');
  await fill(page, 'indent (px)', '40');
  expect((await tableState(page)).indent).toBe(40);
  await toggle(page, '默认展开全部');
  await expect
    .poll(() => page.locator('tr[data-v-index]').count())
    .toBeGreaterThan(collapsed);
  await toggle(page, '懒加载子节点');
  expect((await tableState(page)).lazy).toBe(true);
  await toggle(page, '允许勾选未加载子节点');
  expect((await tableState(page)).allowCheckingNotLoaded).toBe(true);
  await page
    .getByRole('button', { name: 'toggleCascadeSelection', exact: true })
    .click();
  await expect
    .poll(async () => (await tableState(page)).checkedRowKeys.length)
    .toBeGreaterThan(0);
});

test('selection API buttons, selectable modes, radio, expansion and current-row controls', async ({
  page,
}) => {
  await open(page, '选择与展开');
  await toggle(page, '多选 (selection)');
  for (const [button, count] of [
    ['全选', 50],
    ['全不选', 0],
    ['反选', 50],
    ['清除选中', 0],
    ['切换单行', 1],
  ]) {
    await page.getByRole('button', { name: button, exact: true }).click();
    await expect
      .poll(async () => (await tableState(page)).checkedRowKeys.length)
      .toBe(count);
  }
  await page.getByRole('button', { name: '查看选中', exact: true }).click();
  await toggle(page, '保留选中 (reserveSelection)');
  expect((await tableState(page)).reserveSelection).toBe(true);
  await toggle(page, '半选点击全选');
  expect((await tableState(page)).selectOnIndeterminate).toBe(false);
  await toggle(page, '部分行可选 (selectable)');
  for (const option of [
    '奇数行可选',
    '仅前3行可选',
    '评分>=3可选',
    '偶数行可选',
  ]) {
    await select(page, '可选规则', option);
    expect((await tableState(page)).selectable).toBe('function');
  }
  await toggle(page, '单选框 (radio)');
  expect((await tableState(page)).columns.some((c) => c.type === 'radio')).toBe(
    true,
  );
  await toggle(page, '部分行不可选');
  for (const option of [
    '奇数行可选',
    '仅前3行可选',
    '评分>=3可选',
    '偶数行可选',
  ])
    await select(page, '不可选规则', option);
  await toggle(page, '点击行选中 (rowSelection)');
  expect((await tableState(page)).rowSelection).toBe(true);
  await cell(page, 'name').click();
  await toggle(page, '行展开');
  await toggle(page, '粘性展开行');
  expect((await tableState(page)).stickyExpanded).toBe(true);
  await toggle(page, '表级 rowExpandable (每3行可展开)');
  expect((await tableState(page)).rowExpandable).toBe('function');
  await toggle(page, '高亮当前行');
  await toggle(page, '单元格焦点');
  expect((await tableState(page)).cellFocus).toBe(true);
  await page.getByRole('button', { name: '随机选中行', exact: true }).click();
  await expect(page.locator('.clarity-xtable--row-current')).toHaveCount(1);
  await page.getByRole('button', { name: '取消选中', exact: true }).click();
  await expect(page.locator('.clarity-xtable--row-current')).toHaveCount(0);
});

test('sort and filter switches and APIs change real records and sort direction', async ({
  page,
}) => {
  await open(page, '排序与筛选');
  await page
    .getByRole('button', { name: '编程排序(salesQty desc)', exact: true })
    .click();
  await expect(header(page, 'salesQty')).toHaveAttribute(
    'aria-sort',
    'descending',
  );
  const values = await page
    .locator('td[data-v-col-key="salesQty"]')
    .allTextContents();
  expect(values.map(Number)).toEqual(values.map(Number).sort((a, b) => b - a));
  await page.getByRole('button', { name: '清除排序', exact: true }).click();
  await expect(header(page, 'salesQty')).toHaveAttribute('aria-sort', 'none');
  await toggle(page, '受控 sortOrders');
  await expect(header(page, 'salesQty')).toHaveAttribute(
    'aria-sort',
    'descending',
  );
  await toggle(page, '受控 sortOrders');
  await page
    .getByRole('button', { name: '编程筛选(category=数码)', exact: true })
    .click();
  const categories = await page
    .locator('td[data-v-col-key="category"]')
    .allTextContents();
  expect(categories.length).toBeGreaterThan(0);
  expect(categories.every((value) => value.includes('数码'))).toBe(true);
  await page
    .getByRole('button', { name: '获取过滤排序数据', exact: true })
    .click();
  await page.getByRole('button', { name: '清除筛选', exact: true }).click();
  await toggle(page, '函数式过滤列 (阻断 Worker)');
  expect((await tableState(page)).filterOptionValues.category).toEqual([
    '家电',
  ]);
  await toggle(page, '函数式过滤列 (阻断 Worker)');
  await toggle(page, '受控 filterOptionValues (model)');
  await expect(cell(page, 'model')).toHaveText('M-1000');
  await toggle(page, '受控 filterOptionValues (model)');
  await toggle(page, '自定义筛选列图标');
  expect((await tableState(page)).renderFilterIcon).toBe('function');
  await toggle(page, 'filterIconPopoverProps');
  expect((await tableState(page)).filterIconPopoverProps).toBeTruthy();
  await select(page, '筛选后页码', '回到第一页 (first)');
  expect((await tableState(page)).paginationBehaviorOnFilter).toBe('first');
  await select(page, '筛选后页码', '保持当前页 (current)');
  expect((await tableState(page)).paginationBehaviorOnFilter).toBe('current');
  await toggle(page, '远程模式 (remote)');
  expect((await tableState(page)).remote).toBe(true);
  await page
    .getByRole('button', { name: '编程排序(salesQty desc)', exact: true })
    .click();
  await page.getByRole('button', { name: '查看列', exact: true }).click();
  await page.getByRole('button', { name: '重置全部', exact: true }).click();
  await expect(page.locator('td[data-v-col-key="name"]')).toHaveCount(0);
  expect((await tableState(page)).checkedRowKeys).toEqual([]);
});

test('summary, custom averages, position, merging and rendering update actual table output', async ({
  page,
}) => {
  await open(page, '合计与合并');
  await toggle(page, '合计行');
  const summary = page.locator('.clarity-xtable--row-summary');
  await expect(summary).toHaveCount(1);
  const sum = await summary.textContent();
  await page.getByText('上方', { exact: true }).click();
  expect((await tableState(page)).summaryPlacement).toBe('top');
  await page.getByText('下方', { exact: true }).click();
  expect((await tableState(page)).summaryPlacement).toBe('bottom');
  await toggle(page, '自定义合计方式');
  await expect(summary).not.toHaveText(sum);
  await toggle(page, '单元格合并');
  await expect(page.locator('td[rowspan="2"]').first()).toBeAttached();
  await toggle(page, '自定义渲染 (cell/icon)');
  expect((await tableState(page)).renderCell).toBe('function');
  await expect(cell(page, 'name')).toContainText('✦');
});

test('all slot switches render and remove real slot content', async ({
  page,
}) => {
  await open(page, '插槽');
  const cases = [
    ['header 插槽 (表格上方)', '.playground-slot-header'],
    ['append 插槽 (表体下方)', '.playground-slot-append'],
    ['pagination 插槽 (自定义分页器)', '.playground-custom-pager'],
    ['loading 插槽 (自定义加载)', '.playground-custom-loading'],
    ['footer 插槽 (表格最下方)', '.playground-slot-footer'],
    ['empty 插槽 (自定义空状态)', '.playground-custom-empty'],
  ];
  for (const [name, selector] of cases) {
    await toggle(page, name);
    await expect(page.locator(selector)).toBeVisible();
    await toggle(page, name);
    await expect(page.locator(selector)).toHaveCount(0);
  }
  await toggle(page, 'emptyText (非插槽)');
  expect((await tableState(page)).emptyText).toBeTruthy();
  await expect(page.locator('td[data-v-col-key="name"]')).toHaveCount(0);
});

test('edit controls enable real editors, validation APIs and drag/resize handles', async ({
  page,
}) => {
  await open(page, '编辑与拖拽');
  await toggle(page, '可编辑');
  expect((await tableState(page)).editable).toBeTruthy();
  await toggle(page, '自动去空格(Trim)');
  expect((await tableState(page)).trim).toBe(true);
  await toggle(page, 'readonly 函数(评分≤2行)');
  expect((await tableState(page)).readonly).toBe('function');
  await toggle(page, 'readonly 函数(评分≤2行)');
  await cell(page, 'name').dblclick();
  await expect(cell(page, 'name').locator('input')).toBeVisible();
  await cell(page, 'name').locator('input').fill(' REGRESSION NAME ');
  await cell(page, 'name').locator('input').press('Tab');
  for (const button of [
    '校验',
    '清除校验',
    '查看变更',
    '重置比较基准',
    'setCurrentEditingRow',
  ]) {
    await page.getByRole('button', { name: button, exact: true }).click();
  }
  for (const [name, prop] of [
    ['行拖拽排序', 'rowDrag'],
    ['列拖拽排序', 'columnDrag'],
    ['拖动改变行高', 'rowResize'],
    ['列宽resize回调(unstable)', 'onUnstableColumnResize'],
    ['sortableOptions', 'sortableOptions'],
    ['renderDragIcon 拖拽图标', 'renderDragIcon'],
  ]) {
    await toggle(page, name);
    expect((await tableState(page))[prop]).toBeTruthy();
  }
  await toggle(page, '拖动改变列宽');
  await expect(
    header(page, 'name').locator('.clarity-xtable--column-resize-handle'),
  ).toHaveCount(0);
  await toggle(page, '拖动改变列宽');
  await expect(
    page.locator('.clarity-xtable--column-resize-handle').first(),
  ).toBeAttached();
  await page.getByRole('button', { name: '重置列宽', exact: true }).click();
});

test('virtual scroll buffers, column/header virtualization, row APIs and infinite reset', async ({
  page,
}) => {
  test.setTimeout(60000);
  await open(page, '虚拟滚动');
  await page.getByRole('tab', { name: '样式', exact: true }).click();
  await fill(page, '固定高度', '400px');
  await page.getByRole('tab', { name: '虚拟滚动', exact: true }).click();
  await select(page, '数据量', '1000 条');
  await expect(
    page.getByRole('switch', { name: '纵向虚拟滚动', exact: true }),
  ).toHaveAttribute('aria-checked', 'true');
  await expect
    .poll(() => page.locator('tr[data-v-index]').count())
    .toBeLessThan(1000);
  await select(page, '额外列数', '50 列');
  await toggle(page, '横向虚拟滚动');
  expect((await tableState(page)).virtualScrollX).toBe(true);
  await toggle(page, '表头列虚拟化 (headerVirtualScrollX)');
  expect((await tableState(page)).headerVirtualScrollX).toBe(false);
  for (const value of ['average', 'firstMeasured', 'fixed']) {
    await select(page, '行高估算', value);
    expect((await tableState(page)).estimateRowHeight).toBe(value);
  }
  for (const [label, prop, value] of [
    ['列缓冲数', 'columnBuffer', '12'],
    ['缓冲像素', 'buffer', '420'],
    ['表头高度', 'headerHeight', '48'],
    ['更新间隔', 'updateInterval', '32'],
  ]) {
    await fill(page, label, value);
    expect((await tableState(page))[prop]).toBe(Number(value));
  }
  for (const button of [
    '滚到行25',
    '滚到(10,5)',
    'scrollTo(index=30, center)',
  ]) {
    await page.getByRole('button', { name: button, exact: true }).click();
    await expect
      .poll(() =>
        page
          .locator('.clarity-xtable')
          .evaluate((el) =>
            Math.max(
              ...[el, ...el.querySelectorAll('*')].map(
                (node) => node.scrollTop,
              ),
            ),
          ),
      )
      .toBeGreaterThan(0);
  }
  await toggle(page, '双向虚拟滚动 (virtualized)');
  await toggle(page, '无限滚动');
  expect((await tableState(page)).infiniteScroll).toBe(true);
  await fill(page, '加载中文案', 'REGRESSION LOADING');
  expect((await tableState(page)).infiniteLoadingText).toBe(
    'REGRESSION LOADING',
  );
  await page.getByRole('button', { name: '重置数据', exact: true }).click();
  await expect.poll(async () => (await tableState(page)).rows).toBe(20);
});
