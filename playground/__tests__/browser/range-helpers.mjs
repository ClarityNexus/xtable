/** 通过可见标签切换示例开关。 */
export async function toggle(root, name) {
  await root.getByRole('switch', { name, exact: true }).locator('..').click();
}

/** 打开选区示例并授予剪贴板权限。 */
export async function openRange(page) {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: '查看示例', exact: true }).click();
  await page.getByRole('tab', { name: '区域框选', exact: true }).click();
  await toggle(page, '启用区域框选');
  return page.locator('#site-demo-panel');
}

/** 定位示例的数据单元格。 */
export function cell(root, row, key = 'salesQty') {
  return root.locator(`tr[data-v-index="${row}"] td[data-v-col-key="${key}"]`);
}

/** 通过方向键扩展选区。 */
export async function select(page, root, row = 0, down = 1, right = 0) {
  await cell(root, row).click();
  for (let i = 0; i < down; i++) await page.keyboard.press('Shift+ArrowDown');
  for (let i = 0; i < right; i++) await page.keyboard.press('Shift+ArrowRight');
}

/** 聚焦表格并发送撤销快捷键。 */
export async function undo(page, root) {
  await cell(root, 0).focus();
  await page.keyboard.press('ControlOrMeta+Z');
}
