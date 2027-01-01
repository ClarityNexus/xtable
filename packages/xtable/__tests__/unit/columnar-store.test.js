import { filterByControlledValues } from '../../src/utils/filter';
import { sortByMultipleFields } from '../../src/utils/sort';
import {
  filterSortIndices,
  projectColumns,
} from '../../src/utils/columnar-store';

describe('列式筛选排序与主线程结果一致', () => {
  const rows = [
    { id: 1, qty: 12, alt: 'b', note: 'keep' },
    { id: 2, qty: 3, alt: 'a', note: 'keep' },
    { id: 3, qty: 21, alt: 'c', note: 'keep' },
    { id: 4, qty: 1, alt: 'a', note: 'keep' },
  ];

  it('只投影用到的字段，筛选和 sortBy 顺序与行对象路径相同', () => {
    const entries = [['qty', ['1']]];

    const sorts = [
      { prop: 'id', order: 'descending', importance: 1, sortBy: 'alt' },
    ];

    const columns = projectColumns(rows, ['qty', 'alt']);

    expect(columns.note).toBeUndefined();
    expect(columns.qty).toEqual([12, 3, 21, 1]);

    const indices = filterSortIndices({
      length: rows.length,
      columns,
      controlledEntries: entries,
      sorts,
      filterModeMap: { qty: 'or' },
    });

    const expected = sortByMultipleFields(
      filterByControlledValues(rows, entries, () => ({ filterMode: 'or' })),
      sorts,
    );

    expect(indices.map((index) => rows[index])).toEqual(expected);
    expect(indices).toEqual([2, 0, 3]);
  });

  it('filterMode=and 与主线程一致', () => {
    const entries = [['qty', ['1', '2']]];

    const indices = filterSortIndices({
      length: rows.length,
      columns: projectColumns(rows, ['qty']),
      controlledEntries: entries,
      sorts: [],
      filterModeMap: { qty: 'and' },
    });

    const expected = filterByControlledValues(rows, entries, () => ({
      filterMode: 'and',
    }));

    expect(indices.map((index) => rows[index])).toEqual(expected);
    expect(indices).toEqual([0, 2]);
  });

  it('点分路径投影与主线程嵌套排序一致', () => {
    const nested = [
      { id: 1, meta: { rank: 3 } },
      { id: 2, meta: { rank: 1 } },
      { id: 3, meta: { rank: 2 } },
    ];

    const sorts = [
      { prop: 'id', order: 'ascending', importance: 0, sortBy: 'meta.rank' },
    ];

    const columns = projectColumns(nested, ['meta.rank']);

    expect(columns['meta.rank']).toEqual([3, 1, 2]);

    const indices = filterSortIndices({
      length: nested.length,
      columns,
      controlledEntries: [],
      sorts,
      filterModeMap: {},
    });

    const expected = sortByMultipleFields(nested, sorts);

    expect(indices.map((index) => nested[index])).toEqual(expected);
  });

  it('projects primitive and null rows without mutating or retaining unrelated fields', () => {
    const source = [{ qty: 2 }, 3, null, undefined, false];
    expect(projectColumns(source, ['qty', 'absent'])).toEqual({
      qty: [2, 3, null, undefined, false],
      absent: [undefined, 3, null, undefined, false],
    });
    expect(source).toEqual([{ qty: 2 }, 3, null, undefined, false]);
    expect(projectColumns(source, [])).toEqual({});
    expect(filterSortIndices({ length: 0, columns: {} })).toEqual([]);
    expect(filterSortIndices({ length: 3, columns: {} })).toEqual([0, 1, 2]);
  });

  it('combines fields with AND and keeps stable secondary order without mutating sorts', () => {
    const source = [
      { group: 'a', qty: 2 },
      { group: 'b', qty: 1 },
      { group: 'a', qty: 1 },
      { group: 'a', qty: 1 },
    ];
    const sorts = [
      { prop: 'group', order: 'ascending', importance: 2 },
      { prop: 'qty', order: 'ascending', importance: 1 },
      null,
      { prop: 'qty' },
    ];
    const snapshot = sorts.slice();
    const columns = projectColumns(source, ['group', 'qty']);
    expect(filterSortIndices({ length: 4, columns, sorts })).toEqual([
      2, 3, 0, 1,
    ]);
    expect(sorts).toEqual(snapshot);
    expect(
      filterSortIndices({
        length: 4,
        columns,
        controlledEntries: [
          ['group', ['a']],
          ['qty', ['1']],
        ],
      }),
    ).toEqual([2, 3]);
  });
});
