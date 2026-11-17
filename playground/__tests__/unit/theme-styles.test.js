import { URL as FileURL } from 'node:url';
import {
  stylesheet,
  expectDensityScopes,
} from '../../../devkit/helpers/unit/theme-styles';

describe('UI integration theme stylesheet contract', () => {
  it.each(['mdesign3', 'element-plus'])(
    'isolates %s controls by their own theme and preserves pager density',
    (integration) => {
      const css = stylesheet(
        new FileURL(
          `../../src/integrations/${integration}/index.scss`,
          import.meta.url,
        ),
      );
      const namespace = integration === 'mdesign3' ? 'md' : 'el';
      const themes = new Set();
      css.walkRules((rule) => {
        expect(rule.selector).not.toMatch(/:is\(\.clarity-xtable/);
        if (rule.selector.includes('.clarity-ui-popper')) return;
        expect(rule.selector).toMatch(/data-clarity-(?:ui-)?theme/);
        if (rule.selector.includes('data-clarity-ui-theme=default')) {
          rule.walkDecls((decl) =>
            expect(decl.prop).not.toMatch(/color-primary|button-bg-color/),
          );
        }
        if (
          !rule.selector.includes('.clarity-pager') ||
          !rule.selector.endsWith(`.${namespace}-select__wrapper`)
        )
          return;
        const declarations = {};
        rule.walkDecls((decl) => {
          declarations[decl.prop] = decl.value;
        });
        expect(declarations).toMatchObject({
          'min-height': 'var(--clarity-xtable-control-height)',
          padding: '0 var(--clarity-xtable-control-padding-h)',
          'font-size': 'var(--clarity-xtable-font-size)',
          'line-height': 'var(--clarity-xtable-control-height)',
        });
        themes.add(
          rule.selector.includes('=spreadsheet]') ? 'spreadsheet' : 'default',
        );
      });
      expect([...themes].sort()).toEqual(['default', 'spreadsheet']);
      expect(css.toString()).not.toContain(':where(.clarity-ui-popper)');
    },
  );

  it.each(['mdesign3', 'element-plus'])(
    'does not apply %s spreadsheet rules to nested default controls',
    (integration) => {
      const namespace = integration === 'mdesign3' ? 'md' : 'el';
      const css = stylesheet(
        new FileURL(
          `../../src/integrations/${integration}/index.scss`,
          import.meta.url,
        ),
      );
      const root = document.createElement('div');
      root.innerHTML = `<div class="clarity-xtable" data-clarity-theme="spreadsheet"><div class="clarity-xtable" data-clarity-theme="default"><div class="clarity-xtable--cell-editor"><div class="${namespace}-input" data-clarity-ui-theme="default"><div class="${namespace}-input__wrapper"></div></div></div><button class="${namespace}-button" data-clarity-ui-theme="default"></button></div></div>`;
      const editor = root.querySelector(`.${namespace}-input__wrapper`);
      const button = root.querySelector('button');
      let defaults = 0;
      css.walkRules((rule) => {
        if (rule.selector.includes('=spreadsheet]')) {
          expect(editor.matches(rule.selector)).toBe(false);
          expect(button.matches(rule.selector)).toBe(false);
        }
        if (
          rule.selector.includes('data-clarity-ui-theme=default') &&
          rule.selector.includes(`.${namespace}-input__wrapper`)
        ) {
          expect(editor.matches(rule.selector)).toBe(true);
          defaults++;
        }
      });
      expect(defaults).toBe(1);
    },
  );

  it('emits common floating density once from the shared integration entry', () => {
    const css = stylesheet(
      new FileURL('../../src/integrations/index.scss', import.meta.url),
    );
    expectDensityScopes(css, [
      '.clarity-xtable--filter-popper',
      '.clarity-ui-popper',
      '.clarity-ui-tooltip',
      '.clarity-ui-slider-tooltip',
    ]);
    let count = 0;
    css.walkRules(':where(.clarity-ui-popper)', () => count++);
    expect(count).toBe(1);
  });

  it.each(['mdesign3', 'element-plus'])(
    'does not force %s filter popup width',
    (integration) => {
      const css = stylesheet(
        new FileURL(
          `../../src/integrations/${integration}/index.scss`,
          import.meta.url,
        ),
      );
      let count = 0;
      css.walkRules(
        '.clarity-xtable--filter-popper[data-clarity-theme=spreadsheet]',
        (rule) => {
          count++;
          rule.walkDecls('width', () => {
            throw new Error(
              'Filter width must be an overridable component prop',
            );
          });
        },
      );
      expect(count).toBe(1);
    },
  );
});
