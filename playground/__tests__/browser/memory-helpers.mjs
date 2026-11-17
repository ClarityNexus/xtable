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
    tableSelector: '.playground-table-wrapper .clarity-xtable',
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
  return page.locator('.playground-table-wrapper .clarity-xtable');
}

/** UI 集成 id 到 SelectV2 选项文案。 */
export const UI_INTEGRATION_LABELS = {
  mdesign3: 'Mdesign3',
  'element-plus': 'Element Plus',
};

/** 通过站点头 SelectV2 切换 UI 集成。 */
export async function chooseUiIntegration(page, idOrLabel) {
  const label = UI_INTEGRATION_LABELS[idOrLabel] || idOrLabel;
  const control = page.getByRole('combobox', { name: '组件库', exact: true });
  await control.click({ force: true });
  await expect(control).toHaveAttribute('aria-expanded', 'true');
  await page.getByRole('tooltip').getByText(label, { exact: true }).click();
  await expect(page.locator('.site-integration')).toContainText(label);
}

/** 将示例开关切换至目标状态并验证状态生效。 */
export async function switchOn(page, name, checked = true) {
  const input = page.getByRole('switch', { name, exact: true });
  if ((await input.getAttribute('aria-checked')) !== String(checked)) {
    await input.locator('..').click();
  }
  await expect(input).toHaveAttribute('aria-checked', String(checked));
}

/** 在指定配置字段中选择下拉选项。 */
export async function choose(page, label, option) {
  const field = page.locator('.control-field-block').filter({ hasText: label });
  const combobox = field.getByRole('combobox');
  if ((await combobox.count()) > 0) {
    await combobox.focus();
    await page.keyboard.press('Enter');
    await page.getByRole('tooltip').getByText(option, { exact: true }).click();
    return;
  }
  await field.locator('.md-select__wrapper').click();
  await page.getByRole('option', { name: option, exact: true }).click();
}
