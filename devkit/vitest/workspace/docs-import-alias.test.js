import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);
const resolver = require('eslint-import-resolver-custom-alias');
const file = resolve('site/src/docs/index.js');
const config = require('../../../.eslintrc.js').overrides.find((item) =>
  item.files.includes('site/**/*'),
).settings['import/resolver']['eslint-import-resolver-custom-alias'];

describe('documentation import aliases', () => {
  it('resolves raw imports to existing source files', () => {
    const result = resolver.resolve('./overview.md?raw', file, config);
    expect(result.found).toBe(true);
    expect(result.path).toBe(resolve('site/src/docs/overview.md'));
    expect(resolver.resolve('./guide-start.md?raw', file, config)).toEqual({
      found: true,
      path: resolve('site/src/docs/guide-start.md'),
    });
  });

  it('rejects missing raw imports instead of suppressing resolution errors', () => {
    expect(resolver.resolve('./missing.md?raw', file, config).found).toBe(
      false,
    );
  });

  it.skip('resolves every registered package README', () => {
    const entries = Object.entries(config.alias).filter(
      ([name]) =>
        name.startsWith('@claritynexus/') && name.endsWith('/README.md?raw'),
    );
    expect(entries).toHaveLength(14);
    for (const [source, target] of entries) {
      expect(resolver.resolve(source, file, config)).toEqual({
        found: true,
        path: target,
      });
    }
  });

  it('resolves API raw source aliases used by the docs site', () => {
    expect(
      resolver.resolve('@claritynexus/shared/types.ts?raw', file, config),
    ).toEqual({
      found: true,
      path: resolve('packages/shared/src/types.ts'),
    });
    expect(
      resolver.resolve('@claritynexus/xtable/types.ts?raw', file, config),
    ).toEqual({
      found: true,
      path: resolve('packages/xtable/src/types.ts'),
    });
    expect(
      resolver.resolve('@claritynexus/xtable/interface?raw', file, config),
    ).toEqual({
      found: true,
      path: resolve('packages/xtable/src/interface.js'),
    });
    expect(
      resolver.resolve('@claritynexus/xtable/emits?raw', file, config),
    ).toEqual({
      found: true,
      path: resolve('packages/xtable/src/emits.js'),
    });
  });

  it('preserves normal imports and alias resolution', () => {
    expect(
      resolver.resolve('../components/site-docs.vue', file, config).found,
    ).toBe(true);
    expect(resolver.resolve('@/docs/index.js', file, config).found).toBe(true);
  });
});
