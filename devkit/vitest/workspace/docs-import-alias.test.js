import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);
const resolver = require('eslint-import-resolver-custom-alias');
const file = resolve('playground/src/docs/index.js');
const config = require('../../../.eslintrc.js').overrides.find((item) =>
  item.files.includes('playground/**/*'),
).settings['import/resolver']['eslint-import-resolver-custom-alias'];

describe('documentation import aliases', () => {
  it('resolves raw imports to existing source files', () => {
    const result = resolver.resolve('./overview.md?raw', file, config);
    expect(result.found).toBe(true);
    expect(result.path).toBe(resolve('playground/src/docs/overview.md'));
  });

  it('rejects missing raw imports instead of suppressing resolution errors', () => {
    expect(resolver.resolve('./missing.md?raw', file, config).found).toBe(
      false,
    );
  });

  it('resolves every registered package README', () => {
    const entries = Object.entries(config.alias).filter(
      ([name]) =>
        name.startsWith('@clarity/') && name.endsWith('/README.md?raw'),
    );
    expect(entries).toHaveLength(10);
    for (const [source, target] of entries) {
      expect(resolver.resolve(source, file, config)).toEqual({
        found: true,
        path: target,
      });
    }
  });

  it('preserves normal imports and alias resolution', () => {
    expect(
      resolver.resolve('../components/site-docs.vue', file, config).found,
    ).toBe(true);
    expect(resolver.resolve('@/docs/index.js', file, config).found).toBe(true);
  });
});
