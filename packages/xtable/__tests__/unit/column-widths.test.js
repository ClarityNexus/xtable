import {
  resolveColumnWidthBounds,
  resolveColumnWidth,
  getCellWidthStyle,
  toPxWidth,
} from '../../src/utils/column-width';

describe('flex column widths', () => {
  it.each([
    [{}, {}, { min: 80, max: Infinity }],
    [{ minWidth: 0, maxWidth: 0 }, {}, { min: 0, max: 0 }],
    [
      { minWidth: 'invalid', maxWidth: 'invalid' },
      { fallbackMax: 480 },
      { min: 80, max: 480 },
    ],
    [{ minWidth: '20px', maxWidth: '100px' }, {}, { min: 20, max: 100 }],
    [
      { type: 'selection', minWidth: 5, maxWidth: 10 },
      { measuredWidth: 30 },
      { min: 30, max: 30 },
    ],
    [
      { type: 'index', width: 10, minWidth: 5, maxWidth: 20 },
      { measuredWidth: 34 },
      { min: 5, max: 20 },
    ],
    [{ minWidth: -1, maxWidth: -5 }, {}, { min: 0, max: 0 }],
    [{ minWidth: '20%', maxWidth: '100%' }, {}, { min: 80, max: Infinity }],
    [{ minWidth: NaN, maxWidth: Infinity }, {}, { min: 80, max: Infinity }],
  ])('normalizes width bounds for %j', (column, options, expected) => {
    expect(resolveColumnWidthBounds(column, options)).toEqual(expected);
  });

  it.each([
    [{ width: 0 }, 0],
    [{ width: NaN }, 80],
    [{ width: Infinity }, 80],
    [{ width: -10 }, 0],
    [{ width: 20, minWidth: 40, maxWidth: 100 }, 40],
    [{ width: 20, minWidth: 'invalid' }, 20],
    [{ width: 20, minWidth: '50%' }, 20],
    [{ width: '0x10' }, 16],
    [{ width: 220, maxWidth: 'invalid' }, 220],
    [{ width: 220, maxWidth: '50%' }, 220],
    [{ width: '50%', maxWidth: 100 }, '50%'],
    [{ width: 220, maxWidth: 64 }, 64],
  ])('keeps rendering and cell widths consistent for %j', (col, expected) => {
    expect(resolveColumnWidth(col)).toBe(expected);
    expect(getCellWidthStyle({ col }).width).toBe(toPxWidth(expected));
  });

  it.each([NaN, Infinity, -Infinity])(
    'omits non-finite CSS widths (%s)',
    (width) => {
      expect(toPxWidth(width)).toBeUndefined();
    },
  );

  it('does not expand a clipped viewport width to the full-column minimum', () => {
    expect(
      getCellWidthStyle({
        col: { width: 200, minWidth: 100 },
        visibleWidth: 20,
      }),
    ).toEqual({ width: '20px' });
  });
});
