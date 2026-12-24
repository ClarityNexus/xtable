import { URL as FileURL } from 'node:url';
import { compileString } from 'sass';
import postcss from 'postcss';

const source = new FileURL('../../src/styles/var.scss', import.meta.url).href;

const importers = [
  {
    findFileUrl(path) {
      return path.startsWith('file:') ? new FileURL(path) : null;
    },
  },
];

function compileDensity(sourceText) {
  return compileString(sourceText, { importers });
}

describe('shared plugin density', () => {
  it('does not emit CSS when importing the density module', () => {
    expect(
      compileDensity(`@use ${JSON.stringify(source)} as density;`).css,
    ).toBe('');
  });

  it.each([
    ['default', [6, 8, 10], [8, 12, 16], [28, 32, 36]],
    ['spreadsheet', [4, 6, 8], [6, 8, 10], [24, 28, 32]],
  ])(
    'scales %s plugin chrome independently of rows',
    (theme, gaps, pads, heights) => {
      for (const [index, size] of ['small', 'default', 'large'].entries()) {
        const css = postcss.parse(
          compileDensity(
            `@use ${JSON.stringify(source)} as density; .plugin { @include density.tokens(${theme}, ${size}); }`,
          ).css,
        );
        const tokens = {};
        css.walkDecls((decl) => {
          tokens[decl.prop] = decl.value;
        });
        expect(tokens['--clarity-xtable-plugin-gap']).toBe(`${gaps[index]}px`);
        expect(tokens['--clarity-xtable-plugin-padding']).toBe(
          `${pads[index]}px`,
        );
        expect(tokens['--clarity-xtable-plugin-status-height']).toBe(
          `${heights[index]}px`,
        );
        expect(tokens['--clarity-xtable-plugin-icon-size']).toBe(
          `${[12, 14, 16][index]}px`,
        );
        expect(tokens).not.toHaveProperty('--clarity-xtable-row-height');
      }
    },
  );
});
