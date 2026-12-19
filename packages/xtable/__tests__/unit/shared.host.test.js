import {
  COLUMN_INDEX,
  COLUMN_KEY,
  getColumnKey,
  noteClipboard,
} from '@claritynexus/shared';
import { getRowsAndCols } from '../../src/utils/header';
import { getColumnIndex } from '../../src/utils/column-tree';
import { createMenuActions } from '../../src/hooks/create-menu-actions';

describe('shared core integration', () => {
  it('uses the same column symbols and key resolver across packages', () => {
    const column = { [COLUMN_KEY]: 'shared-key', label: 'Shared column' };
    const { cols } = getRowsAndCols([column]);
    expect(cols[0][COLUMN_INDEX]).toBe(0);
    expect(cols[0][COLUMN_KEY]).toBe('shared-key');
    expect(getColumnKey(cols[0])).toBe('shared-key');
    expect(getColumnIndex(cols, { [COLUMN_KEY]: 'shared-key' })).toBe(0);
  });

  it('disambiguates duplicate fields without occupying explicit keys', () => {
    const columns = [
      { prop: 'bookingDemandNo' },
      { prop: 'bookingDemandNo' },
      { key: 'bookingDemandNo--clarity-column-1' },
      { key: 'group', children: [{ prop: 'bookingDemandNo' }] },
    ];
    const { cols } = getRowsAndCols(columns);
    const keys = cols.map((column) => getColumnKey(column));

    expect(new Set(keys).size).toBe(4);
    expect(keys[0]).toBe('bookingDemandNo');
    expect(keys[2]).toBe('bookingDemandNo--clarity-column-1');
    expect(getRowsAndCols(columns).cols.map(getColumnKey)).toEqual(keys);
    expect(
      getRowsAndCols([columns[1], columns[0]]).cols.map(getColumnKey),
    ).toEqual([keys[1], keys[0]]);
  });

  it('shares clipboard state with core menu actions', () => {
    const original = document.execCommand;
    document.execCommand = vi.fn(() => false);

    try {
      noteClipboard('shared clipboard');
      const replaceRowValue = vi.fn();
      const row = {};
      createMenuActions({ replaceRowValue }).paste({
        row,
        column: { prop: 'name' },
      });
      expect(replaceRowValue).toHaveBeenCalledWith(
        row,
        'name',
        'shared clipboard',
      );
    } finally {
      noteClipboard('');
      document.execCommand = original;
    }
  });
});
