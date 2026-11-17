import AxeBuilder from '@axe-core/playwright';
import { test, expect } from '@playwright/test';

test.describe('playground a11y smoke', () => {
  test('home actions stay opaque throughout their entrance motion', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      window.actionOpacitySamples = [];
      function sample() {
        const actions = document.querySelector('.site-actions');
        if (actions)
          window.actionOpacitySamples.push(
            Number(getComputedStyle(actions).opacity),
          );
        if (window.actionOpacitySamples.length < 60)
          requestAnimationFrame(sample);
      }
      requestAnimationFrame(sample);
    });
    await page.goto('/');
    await expect(page.locator('.site-actions')).toBeVisible();
    await expect
      .poll(() => page.evaluate(() => window.actionOpacitySamples.length))
      .toBeGreaterThan(40);
    expect(
      await page.evaluate(() =>
        window.actionOpacitySamples.every((opacity) => opacity === 1),
      ),
    ).toBe(true);
    await expect(page.locator('.site-actions')).toHaveCSS('opacity', '1');
  });

  test('home page chrome has no serious or critical axe violations', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.getByRole('heading').first()).toBeVisible();
    await expect
      .poll(() =>
        page.evaluate(() =>
          [...document.querySelectorAll('.site-hero [initial]')].every(
            (element) => Number(getComputedStyle(element).opacity) === 1,
          ),
        ),
      )
      .toBe(true);

    // 站点壳层烟雾；表格本体 a11y 由组件专项覆盖，避免 demo 表头控件误伤
    const results = await new AxeBuilder({ page })
      .include('.site-header')
      .include('.site-hero')
      .include('.site-features')
      .include('.site-guide')
      .exclude('.clarity-xtable')
      .exclude('.site-stage-table')
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze();

    const blocking = results.violations.filter((item) =>
      ['serious', 'critical'].includes(item.impact),
    );

    expect(
      blocking,
      blocking
        .map(
          (item) =>
            `${item.id}: ${item.help} @ ${item.nodes
              .map((node) => node.target.join(' '))
              .join('; ')}`,
        )
        .join('\n'),
    ).toEqual([]);
  });
});
