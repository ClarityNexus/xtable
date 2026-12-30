import { URL as FileURL } from 'node:url';
import {
  stylesheet,
  expectDensityScopes,
} from '../../../../devkit/helpers/unit/theme-styles';

describe('table theme stylesheet contract', () => {
  it('establishes local default density boundaries', () => {
    expectDensityScopes(
      stylesheet(new FileURL('../../src/index.scss', import.meta.url)),
      ['.clarity-xtable', '.clarity-pager'],
    );
  });

  it('keeps spreadsheet styles limited to attribute-scoped tokens', () => {
    const url = new FileURL(
      '../../src/styles/spreadsheet.scss',
      import.meta.url,
    );
    expect(stylesheet(url).toString()).toBe('');
    const css = stylesheet(url, 'theme');
    expect(css.nodes.length).toBeGreaterThan(0);
    css.walkRules((rule) => {
      expect(rule.selector.replace(/\s+/g, '')).toMatch(
        /^\[data-clarity-theme=spreadsheet\](\.(clarity-xtable--small|clarity-xtable--large)|:is\(.+\))?$/,
      );
      expect(rule.nodes.every((node) => node.type === 'decl')).toBe(true);
      rule.walkDecls((decl) => expect(decl.prop.startsWith('--')).toBe(true));
    });
  });

  it('keeps default table token specificity below theme attributes', () => {
    const url = new FileURL('../../src/styles/var.scss', import.meta.url);
    expect(stylesheet(url).toString()).toBe('');
    stylesheet(url, 'theme').walkRules((rule) => {
      if (rule.selector.startsWith('[data-clarity-theme=spreadsheet]')) return;
      expect(rule.selector).toMatch(/^:where\(.+\)$/);
    });
  });

  it('uses the requested default dimensions and shared minimum heights', () => {
    const css = stylesheet(
      new FileURL('../../src/styles/var.scss', import.meta.url),
      'theme',
    );
    const sizes = {};
    css.walkRules((rule) => {
      const tokens = {};
      rule.walkDecls((decl) => {
        tokens[decl.prop] = decl.value;
      });
      sizes[rule.selector] = { ...sizes[rule.selector], ...tokens };
    });
    const base = sizes[':where(.clarity-xtable)'];
    expect(base['--clarity-xtable-header-cell-height']).toBe(
      'var(--clarity-xtable-row-height)',
    );
    expect(base['--clarity-xtable-group-row-height']).toBe(
      'var(--clarity-xtable-row-height)',
    );
    expect(base['--clarity-xtable-gap']).toBe('8px');
    expect(base['--clarity-xtable-editor-height'].replace(/\s+/g, '')).toBe(
      'calc(var(--clarity-xtable-row-height)-2*var(--clarity-xtable-cell-padding-v)-1px)',
    );
    for (const [selector, lineHeight, horizontal, vertical, row, expanded] of [
      [':where(.clarity-xtable--small)', 18, 8, 4, 28, 10],
      [':where(.clarity-xtable)', 20, 12, 8, 44, 12],
      [':where(.clarity-xtable--large)', 22, 16, 12, 56, 14],
    ]) {
      const tokens = { ...base, ...sizes[selector] };
      expect(tokens['--clarity-xtable-cell-line-height']).toBe(
        `${lineHeight}px`,
      );
      expect(tokens['--clarity-xtable-cell-padding-h']).toBe(`${horizontal}px`);
      expect(tokens['--clarity-xtable-cell-padding-v']).toBe(`${vertical}px`);
      expect(tokens['--clarity-xtable-row-height']).toBe(`${row}px`);
      expect(tokens['--clarity-xtable-expanded-padding']).toBe(`${expanded}px`);
      expect(tokens['--clarity-xtable-header-cell-height']).toBe(
        'var(--clarity-xtable-row-height)',
      );
      expect(tokens['--clarity-xtable-group-row-height']).toBe(
        'var(--clarity-xtable-row-height)',
      );
    }
    const table = stylesheet(
      new FileURL('../../src/styles/table.scss', import.meta.url),
    );
    for (const [selector, token] of [
      ['.clarity-xtable--header-row', '--clarity-xtable-header-cell-height'],
      ['.clarity-xtable--row', '--clarity-xtable-row-height'],
      ['.clarity-xtable--row-group', '--clarity-xtable-group-row-height'],
    ]) {
      let minimum;
      table.walkRules(selector, (rule) => {
        rule.walkDecls('height', () => {
          throw new Error('Unexpected fixed row height');
        });
        rule.walkDecls('min-height', (decl) => {
          minimum = decl.value;
        });
      });
      expect(minimum).toBe(`var(${token})`);
    }
    for (const selector of [
      '.clarity-xtable--header-cell > .clarity-xtable--cell-content',
      '.clarity-xtable--header-cell-leaf > .clarity-xtable--cell-content',
      '.clarity-xtable--body-cell > .clarity-xtable--cell-content, .clarity-xtable--body-cell > .clarity-xtable--cell-selection',
      '.clarity-xtable--group-cell',
    ]) {
      let minimum;
      table.walkRules(selector, (rule) => {
        rule.walkDecls('min-height', (decl) => {
          minimum = decl.value;
        });
      });
      expect(minimum).toBeTruthy();
    }
    let bodyCellHeight;
    table.walkRules('.clarity-xtable--body-cell', (rule) => {
      rule.walkDecls('height', (decl) => {
        bodyCellHeight = decl.value;
      });
    });
    expect(bodyCellHeight).toBe('var(--clarity-xtable-row-height)');
    let expandHeight;
    table.walkRules('.clarity-xtable--body-cell-expand', (rule) => {
      rule.walkDecls('height', (decl) => {
        expandHeight = decl.value;
      });
    });
    expect(expandHeight).toBe('auto');
  });
});
