import { createHash } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { test, expect } from '@playwright/test';

test('fresh homepage documents link modules and mount without reload retries', async ({
  page,
  baseURL,
}, testInfo) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const failures = [];
  const modules = [];
  const captures = [];
  const hmr = [];
  let iteration = 0;
  page.on('websocket', (socket) => {
    socket.on('framereceived', ({ payload }) => {
      hmr.push({ iteration, url: socket.url(), payload: String(payload) });
    });
  });
  page.on('response', (response) => {
    if (
      !/\/components\/(popper|selection-frame)\.jsx(?:\?|$)/.test(
        response.url(),
      )
    )
      return;
    const record = {
      iteration,
      url: response.url(),
      status: response.status(),
      headers: response.headers(),
      requestHeaders: response.request().headers(),
    };
    modules.push(record);
    if (record.status === 304) {
      record.bodySource = 'browser-cache; 304 has no response body';
      return;
    }
    captures.push(
      response
        .body()
        .then(async (body) => {
          record.sha256 = createHash('sha256').update(body).digest('hex');
          record.bodyFile = `module-${record.sha256}.js`;
          await writeFile(testInfo.outputPath(record.bodyFile), body);
        })
        .catch((error) => {
          record.captureError = error.message;
        }),
    );
  });
  page.on('requestfailed', (request) => {
    if (new URL(request.url()).origin === new URL(baseURL).origin)
      failures.push({ url: request.url(), error: request.failure() });
  });
  try {
    for (iteration = 0; iteration < 10; iteration += 1) {
      await page.goto(`/?startup-audit=${iteration}`);
      const examples = page.getByRole('button', {
        name: '查看示例',
        exact: true,
      });
      await expect(examples).toBeVisible();
      await examples.click();
      await expect(page.getByRole('tab').first()).toBeVisible();
      await Promise.all(captures);
      expect(errors).toEqual([]);
      expect(failures).toEqual([]);
      await page.goto('about:blank');
    }
  } finally {
    await Promise.all(captures);
    const diagnosticsPath = testInfo.outputPath('startup-diagnostics.json');
    await writeFile(
      diagnosticsPath,
      JSON.stringify({ modules, errors, failures, hmr }, null, 2),
    );
    await testInfo.attach('startup-module-diagnostics', {
      path: diagnosticsPath,
      contentType: 'application/json',
    });
  }
});

for (const fontResponse of ['pending', 'failed', 'loaded']) {
  test(`homepage starts with ${fontResponse} external font CSS`, async ({
    page,
  }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    let release;
    const pending = new Promise((resolve) => {
      release = resolve;
    });
    let requested = false;
    await page.route('https://fonts.googleapis.com/**', async (route) => {
      requested = true;
      if (fontResponse === 'pending') {
        await pending;
        await route.abort();
      } else if (fontResponse === 'failed') {
        await route.abort();
      } else {
        await route.fulfill({
          contentType: 'text/css',
          body: ':root { --startup-font-css-loaded: 1; }',
        });
      }
    });
    try {
      await page.goto('/');
      const examples = page.getByRole('button', {
        name: '查看示例',
        exact: true,
      });
      await expect(examples).toBeVisible();
      await examples.click();
      await expect(page.getByRole('tab').first()).toBeVisible();
      expect(errors).toEqual([]);
      await expect.poll(() => requested).toBe(true);
      if (fontResponse === 'loaded') {
        await expect
          .poll(() =>
            page.evaluate(() =>
              getComputedStyle(document.documentElement)
                .getPropertyValue('--startup-font-css-loaded')
                .trim(),
            ),
          )
          .toBe('1');
        await expect(
          page.locator('link[href^="https://fonts.googleapis.com/"]'),
        ).toHaveAttribute('rel', 'stylesheet');
      }
    } finally {
      release();
      if (!page.isClosed()) await page.unrouteAll({ behavior: 'wait' });
    }
  });
}
