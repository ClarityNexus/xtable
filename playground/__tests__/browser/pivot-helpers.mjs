import { expect } from '@playwright/test';

/** 通过键盘应用示例预设。 */
export async function selectPreset(page, name) {
  const control = page.getByRole('radio', { name, exact: true });
  await control.scrollIntoViewIfNeeded();
  await control.focus();
  await page.keyboard.press('Space');
  await expect(control).toBeChecked();
}

/** 通过键盘选择透视配置下拉选项并关闭弹层。 */
export async function selectOption(page, label, option) {
  const control = page.getByLabel(label, { exact: true });
  await control.scrollIntoViewIfNeeded();
  await control.focus();
  await page.keyboard.press('Enter');
  const popup = page.locator(
    '.md-select__popper[role="tooltip"][aria-hidden="false"]:not([class*="-leave-"]):visible',
  );
  const choice = popup.getByText(option, { exact: true });
  await expect(popup).toBeVisible();
  const popupId = await popup.getAttribute('id');
  if (!(await choice.isVisible())) {
    await popup.hover();
    await page.mouse.wheel(0, -10000);
  }
  for (
    let attempt = 0;
    attempt < 6 && !(await choice.isVisible());
    attempt += 1
  ) {
    await popup.hover();
    await page.mouse.wheel(0, 240);
  }
  await choice.click();
  await page.keyboard.press('Escape');
  await expect(page.locator(`[id="${popupId}"]`)).toBeHidden();
}

/** 读取下载文本并移除 BOM。 */
export async function readDownload(download) {
  const stream = await download.createReadStream();
  const chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  return Buffer.concat(chunks)
    .toString('utf8')
    .replace(/^\uFEFF/, '');
}

/** 打开远程透视示例并等待参考服务版本。 */
export async function openRemote(page) {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: '查看示例', exact: true }).click();
  await page.getByRole('tab', { name: '远程透视', exact: true }).click();
  const result = page.getByRole('region', {
    name: '远程透视结果',
    exact: true,
  });
  await expect(result.getByRole('status')).toContainText('demo-v1');
  return result;
}

/** 打开本地透视示例并等待初始结果。 */
export async function openPivot(page) {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const examples = page.getByRole('button', { name: '查看示例', exact: true });
  if (!(await page.getByRole('tab', { name: '透视分析' }).isVisible()))
    await examples.click();
  await page.getByRole('tab', { name: '透视分析', exact: true }).click();
  await expect(page.getByRole('region', { name: '分析结果' })).toBeVisible();
  await expect(
    page.getByRole('button', { name: '应用配置', exact: true }),
  ).toBeDisabled();
}

/** 通过键盘启用配置开关。 */
export async function enableSwitch(page, name) {
  const control = page.getByRole('switch', { name, exact: true });
  await control.scrollIntoViewIfNeeded();
  await control.focus();
  await page.keyboard.press('Space');
  await expect(control).toHaveAttribute('aria-checked', 'true');
}
