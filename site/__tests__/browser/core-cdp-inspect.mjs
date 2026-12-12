import { chromium } from '@playwright/test';

const browser = await chromium.connectOverCDP('http://127.0.0.1:59458');
const page = await browser.contexts()[0].newPage();
try {
  await page.goto('https://localhost:3100/');
  await page.getByRole('button', { name: '在线体验', exact: true }).click();
  await page.getByRole('tab', { name: '列配置', exact: true }).click();
  console.log(await page.locator('body').innerText());
  console.log(
    await page.locator('#site-demo-panel').evaluate((el) => ({
      switches: [...el.querySelectorAll('[role="switch"]')].map(
        (s) => s.outerHTML,
      ),
      table: el.querySelector('.clarity-xtable')?.outerHTML.slice(0, 3000),
    })),
  );
} finally {
  await page.close();
}
process.exit(0);
