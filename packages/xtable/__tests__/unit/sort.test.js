import { ref, reactive } from 'vue';
import { useSort } from '../../src/hooks/use-sort';
import { sortByField, sortByMultipleFields } from '../../src/utils/sort';
import { flush } from './helpers/async';
import { createHookScope } from './helpers/hook-scope';

describe('utils/sort sortByField', () => {
  const rows = [
    { id: 1, name: 'banana', n: 3 },
    { id: 2, name: 'apple', n: 1 },
    { id: 3, name: 'cherry', n: 2 },
  ];

  it('returns a copy unchanged when order is falsy', () => {
    const out = sortByField(rows, 'name', null);

    expect(out).toEqual(rows);
    expect(out).not.toBe(rows);
  });

  it('returns a copy unchanged when prop is falsy', () => {
    const out = sortByField(rows, '', 'ascending');

    expect(out).toEqual(rows);
  });

  it('does not mutate the input array', () => {
    const input = [...rows];

    sortByField(input, 'name', 'ascending');
    expect(input).toEqual(rows);
  });

  it('sorts ascending with default compare', () => {
    const out = sortByField(rows, 'name', 'ascending');

    expect(out.map((r) => r.name)).toEqual(['apple', 'banana', 'cherry']);
  });

  it('sorts descending with default compare', () => {
    const out = sortByField(rows, 'name', 'descending');

    expect(out.map((r) => r.name)).toEqual(['cherry', 'banana', 'apple']);
  });

  it('sorts numeric fields correctly', () => {
    const out = sortByField(rows, 'n', 'ascending');

    expect(out.map((r) => r.n)).toEqual([1, 2, 3]);
  });

  it('places null/undefined last regardless of direction', () => {
    const data = [{ v: 2 }, { v: null }, { v: 1 }, { v: undefined }];

    const asc = sortByField(data, 'v', 'ascending');

    expect(asc.map((r) => r.v)).toEqual([1, 2, null, undefined]);
    expect(sortByField(data, 'v', 'descending').map((r) => r.v)).toEqual([
      2,
      1,
      null,
      undefined,
    ]);
  });

  it('extracts value via string sortBy (drift fix: main now matches worker)', () => {
    const flat = [
      { id: 1, alt: 'c' },
      { id: 2, alt: 'a' },
      { id: 3, alt: 'b' },
    ];

    const byAlt = sortByField(flat, 'id', 'ascending', { sortBy: 'alt' });

    expect(byAlt.map((r) => r.alt)).toEqual(['a', 'b', 'c']);
  });

  it('extracts value via function sortBy (row) => value', () => {
    const data = [
      { id: 1, first: 'Jane', last: 'Smith' },
      { id: 2, first: 'John', last: 'Doe' },
    ];

    const out = sortByField(data, 'id', 'ascending', {
      sortBy: (row) => row.last,
    });

    expect(out.map((r) => r.last)).toEqual(['Doe', 'Smith']);
  });

  it('legacy sortMethod(aVal,bVal,order) 自行处理方向', () => {
    const calls = [];

    const out = sortByField(rows, 'n', 'descending', {
      sortMethod: (a, b, order) => {
        calls.push(order);

        return a - b;
      },
    });

    expect(out.map((r) => r.n)).toEqual([1, 2, 3]);
    expect(calls.every((o) => o === 'descending')).toBe(true);
  });

  it('sortMethod(aRow,bRow) 由框架应用方向', () => {
    const out = sortByField(rows, 'n', 'ascending', {
      sortMethod: (a, b) => a.n - b.n,
      compare: (a, b) => b - a,
    });

    expect(out.map((r) => r.n)).toEqual([1, 2, 3]);
  });

  it('prefers sortMethod over compare（行比较）', () => {
    const out = sortByField(rows, 'n', 'ascending', {
      sortMethod: (a, b) => b.n - a.n,
      compare: (a, b) => a - b,
    });

    expect(out.map((r) => r.n)).toEqual([3, 2, 1]);
  });

  it('uses compare comparator when no sortMethod', () => {
    const out = sortByField(rows, 'n', 'ascending', {
      compare: (a, b) => b - a,
    });

    expect(out.map((r) => r.n)).toEqual([3, 2, 1]);
  });

  it('combines sortBy extraction with legacy 三参 sortMethod', () => {
    const flat = [
      { id: 1, alt: 3 },
      { id: 2, alt: 1 },
      { id: 3, alt: 2 },
    ];

    const out = sortByField(flat, 'id', 'ascending', {
      sortBy: 'alt',
      sortMethod: (a, b, _order) => a - b,
    });

    expect(out.map((r) => r.alt)).toEqual([1, 2, 3]);
  });

  it('sortBy 支持点分路径与多字段数组', () => {
    const nested = [
      { id: 1, meta: { rank: 3 } },
      { id: 2, meta: { rank: 1 } },
      { id: 3, meta: { rank: 2 } },
    ];

    expect(
      sortByField(nested, 'id', 'ascending', { sortBy: 'meta.rank' }).map(
        (r) => r.id,
      ),
    ).toEqual([2, 3, 1]);

    const multi = [
      { a: 1, b: 2 },
      { a: 1, b: 1 },
      { a: 0, b: 9 },
    ];

    expect(
      sortByField(multi, 'a', 'ascending', { sortBy: ['a', 'b'] }).map(
        (r) => r.b,
      ),
    ).toEqual([9, 1, 2]);
  });

  it('sortBy 函数接收 (row, index, array)', () => {
    const data = [{ v: 3 }, { v: 1 }, { v: 2 }];

    const seen = [];

    sortByField(data, 'v', 'ascending', {
      sortBy: (row, index, array) => {
        seen.push({ index, len: array.length, v: row.v });

        return row.v;
      },
    });

    expect(seen).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ index: expect.any(Number), len: 3 }),
      ]),
    );
  });

  it('handles primitive rows (non-object)', () => {
    const data = [3, 1, 2];

    const out = sortByField(data, 'x', 'ascending');

    expect(out).toEqual([1, 2, 3]);
  });
});

describe('utils/sort sortByMultipleFields', () => {
  it('returns a copy when sortState is empty', () => {
    const rows = [{ a: 2 }, { a: 1 }];

    const out = sortByMultipleFields(rows, []);

    expect(out).toEqual(rows);
    expect(out).not.toBe(rows);
  });

  it('returns a copy when sortState is nullish', () => {
    const rows = [{ a: 2 }, { a: 1 }];

    expect(sortByMultipleFields(rows, null)).toEqual(rows);
  });

  it('applies higher importance last (wins final order)', () => {
    const rows = [
      { g: 'b', n: 2 },
      { g: 'a', n: 2 },
      { g: 'a', n: 1 },
      { g: 'b', n: 1 },
    ];

    // g importance 1 (sorted first), n importance 2 (sorted last → dominant)
    const out = sortByMultipleFields(rows, [
      { prop: 'n', order: 'ascending', importance: 2 },
      { prop: 'g', order: 'ascending', importance: 1 },
    ]);

    // final order dominated by n ascending, then g ascending within equal n
    expect(out.map((r) => `${r.g}${r.n}`)).toEqual(['a1', 'b1', 'a2', 'b2']);
  });

  it('passes compare/sortBy through to sortByField per column', () => {
    const rows = [
      { id: 1, alt: 'c' },
      { id: 2, alt: 'a' },
      { id: 3, alt: 'b' },
    ];

    const out = sortByMultipleFields(rows, [
      { prop: 'id', order: 'ascending', importance: 1, sortBy: 'alt' },
    ]);

    expect(out.map((r) => r.alt)).toEqual(['a', 'b', 'c']);
  });
});

describe('useSort 排序执行次数（⑦ 双重执行修复）', () => {
  function setup() {
    const rows = [
      { id: 1, qty: 3 },
      { id: 2, qty: 1 },
      { id: 3, qty: 2 },
    ];

    const dataSource = reactive({ data: rows });

    const columns = [{ prop: 'qty', sortable: true }];

    const execFilter = vi.fn((data) => ({ result: data.slice() }));

    const scope = createHookScope();

    let api;

    scope.run(() => {
      api = useSort({
        props: { remote: false },
        emit: vi.fn(),
        dataSource,
        execFilter,
        filterMap: new Map(),
        controlledFilterMap: new Map(),
        getColumnByField: (prop) => columns.find((c) => c.prop === prop),
      });
    });

    return { api, execFilter, scope, columns };
  }

  it('编程式 applySort 只执行一次过滤+排序', async () => {
    const { api, execFilter, scope } = setup();

    api.applySort('qty', 'ascending', [{ prop: 'qty', sortable: true }]);
    await flush();

    expect(execFilter).toHaveBeenCalledTimes(1);
    expect(api.singleSortState.value).toEqual({
      prop: 'qty',
      order: 'ascending',
    });
    expect(api.filteredData.value.map((r) => r.qty)).toEqual([1, 2, 3]);

    scope.stop();
  });

  it('编程式 commitSortChange 只执行一次过滤+排序', async () => {
    const { api, execFilter, scope, columns } = setup();

    api.commitSortChange({
      column: columns[0],
      prop: 'qty',
      order: 'descending',
    });
    await flush();

    expect(execFilter).toHaveBeenCalledTimes(1);
    expect(api.filteredData.value.map((r) => r.qty)).toEqual([3, 2, 1]);

    scope.stop();
  });

  it('clearAllSort 只执行一次过滤', async () => {
    const { api, execFilter, scope } = setup();

    api.applySort('qty', 'ascending', [{ prop: 'qty', sortable: true }]);
    await flush();
    execFilter.mockClear();

    api.clearAllSort();
    await flush();

    expect(execFilter).toHaveBeenCalledTimes(1);
    expect(api.singleSortState.value).toEqual({ prop: '', order: null });

    scope.stop();
  });

  it('表头点击路径（直接写 singleSortState）仍触发排序', async () => {
    const { api, execFilter, scope } = setup();

    api.singleSortState.value = { prop: 'qty', order: 'descending' };
    await flush();

    expect(execFilter).toHaveBeenCalledTimes(1);
    expect(api.filteredData.value.map((r) => r.qty)).toEqual([3, 2, 1]);

    scope.stop();
  });

  it('连续表头点击每次都执行排序', async () => {
    const { api, scope } = setup();

    api.singleSortState.value = { prop: 'qty', order: 'ascending' };
    await flush();
    api.singleSortState.value = { prop: 'qty', order: 'descending' };
    await flush();

    expect(api.filteredData.value.map((r) => r.qty)).toEqual([3, 2, 1]);

    scope.stop();
  });

  it('受控 sortOrders 变化后按键顺序排序', async () => {
    const scope = createHookScope();

    const rows = [
      { id: '1', qty: 3 },
      { id: '2', qty: 1 },
      { id: '3', qty: 2 },
    ];

    const dataSource = reactive({ data: rows });

    const props = reactive({ remote: false, sortOrders: null });

    const columns = [{ prop: 'qty', sortable: true }];

    let api;

    scope.run(() => {
      api = useSort({
        props,
        emit: vi.fn(),
        dataSource,
        execFilter: (data) => ({ result: data.slice() }),
        filterMap: new Map(),
        controlledFilterMap: new Map(),
        getColumnByField: (prop) => columns.find((c) => c.prop === prop),
      });
    });

    props.sortOrders = { qty: 'ascending', name: 'descending' };
    await flush();

    expect(api.filteredData.value.map((r) => r.qty)).toEqual([1, 2, 3]);

    scope.stop();
  });

  it('受控 sortOrders 多项时按键顺序同时排序', async () => {
    const scope = createHookScope();

    const rows = [
      { id: '1', name: 'b', qty: 1 },
      { id: '2', name: 'a', qty: 2 },
      { id: '3', name: 'a', qty: 1 },
    ];

    const dataSource = reactive({ data: rows });

    const props = reactive({ remote: false, sortOrders: null });

    const columns = [
      { prop: 'name', sortable: true },
      { prop: 'qty', sortable: true },
    ];

    let api;

    scope.run(() => {
      api = useSort({
        props,
        emit: vi.fn(),
        dataSource,
        execFilter: (data) => ({ result: data.slice() }),
        filterMap: new Map(),
        controlledFilterMap: new Map(),
        getColumnByField: (prop) => columns.find((c) => c.prop === prop),
      });
    });

    props.sortOrders = { name: 'ascending', qty: 'descending' };
    await flush();

    expect(
      api.filteredData.value.map((row) => `${row.name}:${row.qty}`),
    ).toEqual(['a:2', 'a:1', 'b:1']);

    scope.stop();
  });

  it('受控 sortOrders 设为 null 时清空排序', async () => {
    const scope = createHookScope();

    const rows = [
      { id: '1', name: 'b', qty: 1 },
      { id: '2', name: 'a', qty: 2 },
    ];

    const dataSource = reactive({ data: rows });

    const props = reactive({ remote: false, sortOrders: null });

    const columns = [
      { prop: 'name', sortable: true },
      { prop: 'qty', sortable: true },
    ];

    let api;

    scope.run(() => {
      api = useSort({
        props,
        emit: vi.fn(),
        dataSource,
        execFilter: (data) => ({ result: data.slice() }),
        filterMap: new Map(),
        controlledFilterMap: new Map(),
        getColumnByField: (prop) => columns.find((c) => c.prop === prop),
      });
    });

    props.sortOrders = { name: 'ascending' };
    await flush();

    expect(api.filteredData.value.map((row) => row.name)).toEqual(['a', 'b']);

    props.sortOrders = null;
    await flush();

    expect(api.filteredData.value.map((row) => row.name)).toEqual(['b', 'a']);

    scope.stop();
  });

  it('列 sortOrder 变化后执行排序', async () => {
    const scope = createHookScope();

    const rows = [
      { id: '1', qty: 3 },
      { id: '2', qty: 1 },
      { id: '3', qty: 2 },
    ];

    const dataSource = reactive({ data: rows });

    const tableColumns = ref([
      { prop: 'qty', sortable: true, sortOrder: false },
    ]);

    let api;

    scope.run(() => {
      api = useSort({
        props: { remote: false, sortOrders: null },
        emit: vi.fn(),
        dataSource,
        execFilter: (data) => ({ result: data.slice() }),
        filterMap: new Map(),
        controlledFilterMap: new Map(),
        getColumnByField: (prop) =>
          tableColumns.value.find((c) => c.prop === prop),
        tableColumns,
      });
    });

    tableColumns.value = [
      { prop: 'qty', sortable: true, sortOrder: 'descending' },
    ];
    await flush();

    expect(api.filteredData.value.map((r) => r.qty)).toEqual([3, 2, 1]);

    scope.stop();
  });
});

describe('功能：sortFilterProps（排序相关）', () => {
  describe('remote', () => {
    it('remote 为 true 时排序不操作数据直接返回原数据', () => {
      const scope = createHookScope();

      const rows = [
        { id: '1', qty: 3 },
        { id: '2', qty: 1 },
        { id: '3', qty: 2 },
      ];

      const dataSource = reactive({ data: rows });

      const emit = vi.fn();

      const execFilter = vi.fn((data) => ({ result: data.slice() }));

      let api;

      scope.run(() => {
        api = useSort({
          props: { remote: true },
          emit,
          dataSource,
          execFilter,
          filterMap: new Map(),
          controlledFilterMap: new Map(),
          getColumnByField: () => null,
        });
      });
      api.applySort('qty', 'ascending', [{ prop: 'qty', sortable: true }]);
      api.commitSortChange({
        column: { prop: 'qty', sortable: true },
        prop: 'qty',
        order: 'ascending',
      });
      expect(api.filteredData.value).toEqual(rows);
      scope.stop();
    });
  });

  describe('sort', () => {
    it('applySort 触发排序并 emit sort-change 和 update:sorter', async () => {
      const scope = createHookScope();

      const rows = [
        { id: '1', qty: 3 },
        { id: '2', qty: 1 },
        { id: '3', qty: 2 },
      ];

      const dataSource = reactive({ data: rows });

      const columns = [{ prop: 'qty', sortable: true }];

      const emit = vi.fn();

      const execFilter = vi.fn((data) => ({ result: data.slice() }));

      let api;

      scope.run(() => {
        api = useSort({
          props: { remote: false },
          emit,
          dataSource,
          execFilter,
          filterMap: new Map(),
          controlledFilterMap: new Map(),
          getColumnByField: (prop) => columns.find((c) => c.prop === prop),
        });
      });
      api.applySort('qty', 'ascending', columns);
      await flush();
      expect(emit).toHaveBeenCalledWith('sort-change', {
        column: columns[0],
        prop: 'qty',
        order: 'ascending',
      });
      expect(api.filteredData.value.map((r) => r.qty)).toEqual([1, 2, 3]);
      scope.stop();
    });

    it('clearAllSort 清空排序并恢复原始顺序', async () => {
      const scope = createHookScope();

      const rows = [
        { id: '1', qty: 3 },
        { id: '2', qty: 1 },
        { id: '3', qty: 2 },
      ];

      const dataSource = reactive({ data: rows });

      const emit = vi.fn();

      const execFilter = vi.fn((data) => ({ result: data.slice() }));

      let api;

      scope.run(() => {
        api = useSort({
          props: { remote: false },
          emit,
          dataSource,
          execFilter,
          filterMap: new Map(),
          controlledFilterMap: new Map(),
          getColumnByField: (prop) => ({ prop, sortable: true }),
        });
      });
      api.applySort('qty', 'descending', [{ prop: 'qty', sortable: true }]);
      await flush();
      expect(api.filteredData.value.map((row) => row.qty)).toEqual([3, 2, 1]);
      api.clearAllSort();
      await flush();
      expect(api.singleSortState.value).toEqual({
        prop: '',
        order: null,
      });
      expect(api.filteredData.value.map((row) => row.qty)).toEqual([3, 1, 2]);
      scope.stop();
    });

    it('sortByField 支持 sortMethod 自定义排序方法', () => {
      const rows = [{ name: 'c' }, { name: 'A' }, { name: 'b' }];

      const sorted = sortByField(rows, 'name', 'ascending', {
        sortMethod: (a, b) =>
          a.name.toLowerCase().localeCompare(b.name.toLowerCase()),
      });

      expect(sorted.map((r) => r.name)).toEqual(['A', 'b', 'c']);
    });

    it('sortByMultipleFields 支持多列 importance 加权排序', () => {
      const rows = [
        { dept: 'A', salary: 3000 },
        { dept: 'A', salary: 5000 },
        { dept: 'B', salary: 4000 },
        { dept: 'B', salary: 2000 },
      ];

      const state = [
        { prop: 'dept', order: 'ascending', importance: 1 },
        { prop: 'salary', order: 'descending', importance: 2 },
      ];

      const sorted = sortByMultipleFields(rows, state);

      expect(sorted.map((r) => `${r.dept}:${r.salary}`)).toEqual([
        'A:5000',
        'B:4000',
        'A:3000',
        'B:2000',
      ]);
    });
  });
});
