import { fileURLToPath } from 'node:url';
import { defineConfig } from '@playwright/test';
import {
  SITE_PRIVATE_PLAYWRIGHT_SPECS,
  hasSitePlugins,
  hasSiteScenes,
} from '../optional-packages.mjs';

const privateSpecIgnore =
  hasSitePlugins() && hasSiteScenes() ? [] : SITE_PRIVATE_PLAYWRIGHT_SPECS;

const desktopUse = {
  browserName: 'chromium',
  channel: 'chrome',
  viewport: { width: 1440, height: 900 },
};

const narrowUse = {
  browserName: 'chromium',
  channel: 'chrome',
  viewport: { width: 375, height: 812 },
};

export default defineConfig({
  testDir: '../..',
  testIgnore: ['**/.recovery-bak/**', ...privateSpecIgnore],
  testMatch: [
    'packages/*/__tests__/playwright/*.spec.mjs',
    'packages/ui/*/__tests__/playwright/*.spec.mjs',
    'site/__tests__/playwright/*.spec.mjs',
  ],
  fullyParallel: true,
  workers: process.env.CI ? 2 : undefined,
  retries: 0,
  timeout: 30000,
  outputDir: '../../playwright-report',
  reporter: [['list']],
  webServer: process.env.CLARITY_BROWSER_URL
    ? undefined
    : {
        command:
          'pnpm --filter @claritynexus/site dev --host localhost --strictPort',
        env: { CLARITY_BROWSER_TEST: '1' },
        cwd: fileURLToPath(new URL('../..', import.meta.url)),
        url: 'https://localhost:3100/',
        ignoreHTTPSErrors: true,
        reuseExistingServer: !process.env.CI,
        timeout: 60000,
      },
  use: {
    baseURL: process.env.CLARITY_BROWSER_URL || 'https://localhost:3100/',
    ignoreHTTPSErrors: true,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chrome-desktop',
      testIgnore: [
        '**/.recovery-bak/**',
        '**/memory-*.spec.mjs',
        '**/performance-*.spec.mjs',
        ...privateSpecIgnore,
      ],
      use: desktopUse,
    },
    {
      name: 'chrome-desktop-memory',
      testIgnore: ['**/.recovery-bak/**', ...privateSpecIgnore],
      testMatch: [
        'packages/*/__tests__/playwright/memory-*.spec.mjs',
        'site/__tests__/playwright/memory-*.spec.mjs',
      ],
      fullyParallel: false,
      workers: 1,
      use: desktopUse,
    },
    {
      name: 'chrome-narrow',
      testIgnore: [
        '**/.recovery-bak/**',
        '**/memory-*.spec.mjs',
        '**/performance-*.spec.mjs',
        ...privateSpecIgnore,
      ],
      use: narrowUse,
    },
    {
      name: 'chrome-desktop-performance',
      testIgnore: ['**/.recovery-bak/**'],
      testMatch: 'packages/*/__tests__/playwright/performance-*.spec.mjs',
      fullyParallel: false,
      workers: 1,
      use: desktopUse,
    },
    ...(process.env.CLARITY_BROWSER_MATRIX === 'all'
      ? ['firefox', 'webkit'].map((browserName) => ({
          name: browserName,
          testIgnore: [
            '**/.recovery-bak/**',
            '**/memory-*.spec.mjs',
            '**/performance-*.spec.mjs',
            ...privateSpecIgnore,
          ],
          use: { browserName, viewport: { width: 1440, height: 900 } },
        }))
      : []),
  ],
});
