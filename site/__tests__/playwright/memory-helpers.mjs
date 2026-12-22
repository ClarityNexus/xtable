import { expect } from '@playwright/test';
import { installMemoryProbes as installProbes } from '../../../devkit/helpers/browser/memory-probes.mjs';

export {
  skipNarrow,
  readProbe,
  waitProbe,
  sampleHeap,
} from '../../../devkit/helpers/browser/memory-probes.mjs';

/** 注入探针并保留站点示例与首页的默认选择器。 */
export async function installMemoryProbes(page, options = {}) {
  return installProbes(page, {
    tableSelector: '.site-table-wrapper .clarity-xtable',
    homeTableSelector: '.site-home .clarity-xtable',
    ...options,
  });
}

/** 等待指定示例面板就绪。 */
export async function waitDemoReady(page, name) {
  if (name === '透视分析') {
    await expect(page.getByRole('region', { name: '分析结果' })).toBeVisible();
    return;
  }
  if (name === '远程透视') {
    const result = page.getByRole('region', {
      name: '远程透视结果',
      exact: true,
    });
    await expect(result).toBeVisible();
    await expect(result.getByRole('status')).toContainText('demo-v1');
    return;
  }
  await expect(table(page)).toBeVisible();
}

/** 打开指定示例并等待表格可见。 */
export async function openDemo(page, name) {
  await page.goto('/');
  await page.getByRole('button', { name: '查看示例', exact: true }).click();
  await page.getByRole('tab', { name, exact: true }).click();
  await waitDemoReady(page, name);
}

/** 在示例页签间切换并等待表格可见。 */
export async function selectDemo(page, name) {
  await page.getByRole('tab', { name, exact: true }).click();
  await waitDemoReady(page, name);
}

/** 回到首页并卸载示例 KeepAlive 树。 */
export async function goHome(page) {
  await page.getByRole('button', { name: 'XTable', exact: true }).click();
  await expect(table(page)).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}

/** 从首页进入示例并打开指定页签。 */
export async function openExamples(page, name) {
  await page.getByRole('button', { name: '查看示例', exact: true }).click();
  await page.getByRole('tab', { name, exact: true }).click();
  await waitDemoReady(page, name);
}

/** 定位指定行列的数据单元格。 */
export function cell(page, row, key = 'salesQty') {
  return table(page).locator(
    `tr[data-v-index="${row}"] td[data-v-col-key="${key}"]`,
  );
}

/** 定位当前示例的核心表格。 */
export function table(page) {
  return page.locator('.site-table-wrapper .clarity-xtable');
}

/** UI 集成 id 到 SelectV2 选项文案。 */
export const UI_INTEGRATION_LABELS = {
  'antdv-next': 'Antdv Next',
  'element-plus': 'Element Plus',
  'naive-ui': 'Naive UI',
};

/** UI 集成 id 到控件类名前缀。 */
export const UI_INTEGRATION_NS = {
  'antdv-next': 'ant',
  'element-plus': 'el',
  'naive-ui': 'n',
};

/** 各库加载中可见节点。 */
export const UI_LOADING_SELECTOR = {
  'antdv-next': '.ant-spin-spinning',
  'element-plus': '.el-loading-mask',
  'naive-ui': '.n-spin-body',
};

/** 站点头当前组件库选择器，兼容 Naive 无 combobox 角色。 */
export function integrationControl(page) {
  const combo = page.getByRole('combobox', { name: '组件库', exact: true });
  return combo.or(page.locator('.site-integration .n-base-selection-label'));
}

/** 通过站点头 SelectV2 切换 UI 集成。 */
export async function chooseUiIntegration(page, id) {
  const label = UI_INTEGRATION_LABELS[id];
  await chooseSelectOption(page, integrationControl(page), label);
  await expect(page.locator('.site-integration')).toContainText(label);
}

/** 将示例开关切换至目标状态并验证状态生效。 */
export async function switchOn(page, name, checked = true) {
  const input = page.getByRole('switch', { name, exact: true });
  if ((await input.getAttribute('aria-checked')) !== String(checked)) {
    await input.press('Enter');
    if ((await input.getAttribute('aria-checked')) !== String(checked)) {
      await input.click();
    }
  }
  await expect(input).toHaveAttribute('aria-checked', String(checked));
}

/** 在指定配置字段中选择下拉选项。 */
export async function choose(page, label, option) {
  const field = page.locator('.control-field-block').filter({ hasText: label });
  await chooseSelectOption(
    page,
    field.getByRole('combobox').or(field.locator('.n-base-selection-label')),
    option,
  );
}

/** 打开虚拟下拉，选择可点击的选项并关闭多选浮层。 */
export async function chooseSelectOption(page, control, option) {
  await control.scrollIntoViewIfNeeded();
  const naive = await control.evaluate((el) =>
    Boolean(el.closest('.n-select') || el.classList.contains('n-select')),
  );
  if (naive) {
    await control.click();
  } else {
    await control.press('Enter');
    await expect(control).toHaveAttribute('aria-expanded', 'true');
  }
  const popup = page.locator(
    '.ant-select-dropdown:not(.ant-select-dropdown-hidden):not([class*="-leave"]):visible, ' +
      '.el-select__popper[aria-hidden="false"]:not([class*="-leave"]):visible, ' +
      '.n-base-select-menu:visible',
  );
  await expect(popup).toBeVisible();
  // Ant's virtual list has separate, non-clickable role=option nodes.
  const choice = popup
    .locator('.ant-select-item-option')
    .filter({ has: page.getByText(option, { exact: true }) })
    .or(
      popup
        .getByRole('option', { name: option, exact: true })
        .and(page.locator('.el-select__popper [role="option"]')),
    )
    .or(
      popup
        .locator('.n-base-select-option')
        .filter({ has: page.getByText(option, { exact: true }) }),
    );
  if (!(await choice.isVisible())) {
    await popup.hover();
    await page.mouse.wheel(0, -10000);
  }
  for (let attempt = 0; attempt < 6 && !(await choice.isVisible()); attempt++) {
    await popup.hover();
    await page.mouse.wheel(0, 240);
  }
  await choice.click();
  if ((await control.count()) && (await popup.isVisible())) {
    await control.press('Escape');
  }
  await expect(popup).toBeHidden();
}
