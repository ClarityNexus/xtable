import { COLUMN_INDEX } from '@claritynexus/shared';
import {
  gridRootAttrs,
  ariaColIndex,
  ariaSortValue,
  gridColumnHeaderAttrs,
  gridRowAttrs,
  gridCellAttrs,
  expandedOrdinal,
  countExpandedBefore,
  buildExpandedBeforePrefix,
  collectExpandedIndices,
  countExpandedBeforeIndices,
} from '../../src/utils/grid-aria';

describe('grid aria', () => {
  it('树形用 treegrid，多选和只读写在根上', () => {
    expect(
      gridRootAttrs({
        label: '数据表格',
        rowCount: 12,
        columnCount: 4,
        multiselectable: true,
        readOnly: true,
        tree: true,
      }),
    ).toEqual({
      role: 'treegrid',
      'aria-label': '数据表格',
      'aria-rowcount': 12,
      'aria-colcount': 4,
      'aria-multiselectable': 'true',
      'aria-readonly': 'true',
    });
  });

  it('列号、排序和选中行', () => {
    const col = { [COLUMN_INDEX]: 2 };

    expect(ariaColIndex(col)).toBe(3);
    expect(ariaColIndex({ [COLUMN_INDEX]: -1 })).toBeUndefined();
    expect(ariaSortValue(null)).toBe('none');
    expect(ariaSortValue('ascending')).toBe('ascending');

    expect(
      gridColumnHeaderAttrs(col, { colSpan: 2, sort: 'descending' }),
    ).toMatchObject({
      role: 'columnheader',
      'aria-colindex': 3,
      'aria-colspan': 2,
      'aria-sort': 'descending',
    });

    expect(
      gridRowAttrs({ rowIndex: 4, selected: false, expanded: true, level: 2 }),
    ).toMatchObject({
      role: 'row',
      'aria-rowindex': 4,
      'aria-selected': 'false',
      'aria-expanded': 'true',
      'aria-level': 2,
    });

    expect(
      gridCellAttrs({ columnIndex: 1, rowHeader: true, selected: true }),
    ).toEqual({
      role: 'rowheader',
      'aria-colindex': 1,
      'aria-colspan': undefined,
      'aria-rowspan': undefined,
      'aria-selected': 'true',
    });
  });

  it('展开序号按集合顺序', () => {
    expect(expandedOrdinal(new Set(['a', 'c', 'b']), 'b')).toBe(3);
  });

  it('countExpandedBefore / 前缀表只统计当前索引之前的展开行', () => {
    const rows = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    const expanded = new Set(['a', 'c']);
    const getKey = (row) => row.id;
    const prefix = buildExpandedBeforePrefix(rows, expanded, getKey);

    expect(prefix).toEqual([0, 1, 1, 2]);
    expect(countExpandedBefore(rows, expanded, 0, getKey)).toBe(0);
    expect(countExpandedBefore(rows, expanded, 1, getKey)).toBe(1);
    expect(countExpandedBefore(rows, expanded, 2, getKey)).toBe(1);
    expect(countExpandedBefore(rows, expanded, 3, getKey)).toBe(2);
    expect(prefix[2]).toBe(countExpandedBefore(rows, expanded, 2, getKey));
    expect(collectExpandedIndices(rows, expanded, getKey)).toEqual([0, 2]);
    expect(countExpandedBeforeIndices([0, 2], 2)).toBe(1);
  });
});
