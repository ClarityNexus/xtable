import { URL as FileURL } from 'node:url';
import {
  stylesheet,
  expectDensityScopes,
} from '../../../../devkit/helpers/unit/theme-styles';

describe('shared theme stylesheet contract', () => {
  it.each([
    ['default', [26, 32, 38], [12, 14, 16]],
    ['spreadsheet', [20, 24, 28], [12, 13, 14]],
  ])(
    'scales %s menu density independently of table rows',
    (theme, heights, fonts) => {
      const css = stylesheet(
        new FileURL('../../src/index.scss', import.meta.url),
      );
      for (const [index, size] of ['small', 'default', 'large'].entries()) {
        const tokens = {};
        const base = '.clarity-xtable--context-menu-shell';
        const modifier = size === 'default' ? base : `${base}--${size}`;
        const selectors =
          theme === 'spreadsheet'
            ? [
                `[data-clarity-theme=spreadsheet]${base}`,
                `[data-clarity-theme=spreadsheet]${modifier}`,
              ]
            : [`:where(${base})`, `:where(${modifier})`];
        for (const selector of selectors) {
          css.walkRules(selector, (rule) => {
            rule.walkDecls((decl) => {
              tokens[decl.prop] = decl.value;
            });
          });
        }
        expect(tokens['--clarity-xtable-menu-font-size']).toBe(
          `${fonts[index]}px`,
        );
        expect(tokens['--clarity-xtable-control-height']).toBe(
          `${(theme === 'default' ? [24, 28, 32] : [20, 24, 28])[index]}px`,
        );
        expect(tokens['--clarity-xtable-tooltip-font-size']).toBe(
          `${[11, 12, 14][index]}px`,
        );
        expect(tokens['--clarity-xtable-filter-padding']).toBe(
          `${(theme === 'default' ? [8, 12, 16] : [6, 8, 10])[index]}px`,
        );
        const verticalPadding = parseFloat(
          tokens['--clarity-xtable-menu-item-padding'],
        );
        const lineHeight = parseFloat(
          tokens['--clarity-xtable-menu-item-line-height'],
        );
        expect(2 * verticalPadding + lineHeight).toBe(heights[index]);
      }
      for (const selector of [
        '.clarity-xtable--context-menu-item',
        '.clarity-xtable--context-menu-caret',
      ]) {
        let fontSize;
        css.walkRules(selector, (rule) => {
          rule.walkDecls('font-size', (decl) => {
            fontSize = decl.value;
          });
        });
        expect(fontSize).toBe('var(--clarity-xtable-menu-font-size)');
      }
    },
  );

  it('establishes local default density boundaries', () => {
    expectDensityScopes(
      stylesheet(new FileURL('../../src/index.scss', import.meta.url)),
      ['.clarity-popper', '.clarity-xtable--context-menu-shell'],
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

  it('keeps spreadsheet scrollbars compact, inset and visible without changing the default theme', () => {
    const css = stylesheet(
      new FileURL('../../src/index.scss', import.meta.url),
    );
    const tokens = {};
    css.walkRules('[data-clarity-theme=spreadsheet]', (rule) => {
      rule.walkDecls((decl) => {
        tokens[decl.prop] = decl.value;
      });
    });
    expect(tokens['--clarity-xtable-font-family']).toBe('inherit');
    expect(tokens['--clarity-xtable-font-size']).toBe('13px');
    expect(tokens['--clarity-xtable-scrollbar-size']).toBe('8px');
    expect(tokens['--clarity-xtable-scrollbar-track-color']).toBe(
      'rgb(245 245 243)',
    );
    expect(tokens['--clarity-xtable-scrollbar-thumb-color']).toBe(
      'rgb(132 136 132)',
    );
    expect(tokens['--clarity-xtable-scrollbar-thumb-hover-color']).toBe(
      'rgb(108 113 108)',
    );
    expect(tokens['--clarity-xtable-scrollbar-thumb-active-color']).toBe(
      'rgb(82 89 82)',
    );
    expect(tokens['--clarity-xtable-scrollbar-thumb-offset']).toBe('1px');
    expect(tokens['--clarity-xtable-scrollbar-thumb-inset']).toBe('2px');
    expect(tokens['--clarity-xtable-scrollbar-border-radius']).toBe('1px');
    expect(tokens['--clarity-xtable-scrollbar-track-shadow']).toBe('none');
    expect(tokens['--clarity-xtable-scrollbar-thumb-opacity']).toBe('1');
    expect(tokens['--clarity-xtable-scrollbar-thumb-drag-opacity']).toBe('1');
    expect(
      tokens['--clarity-xtable-scrollbar-thumb-drag-color'].replace(/\s+/g, ''),
    ).toBe('var(--clarity-xtable-scrollbar-thumb-active-color)');
    const defaults = {};
    css.walkRules(':where(:root)', (rule) => {
      rule.walkDecls((decl) => {
        defaults[decl.prop] = decl.value;
      });
    });
    expect(defaults['--clarity-xtable-scrollbar-thumb-color']).toBe(
      'rgb(0 0 0 / 20%)',
    );
    expect(defaults['--clarity-xtable-scrollbar-thumb-offset']).toBe('2px');
    expect(defaults['--clarity-xtable-scrollbar-thumb-inset']).toBe('0px');
  });
});
