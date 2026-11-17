import { useFilter } from '../../src/hooks/use-filter';
import {
  matchControlledField,
  filterByControlledValues,
} from '../../src/utils/filter';

describe('utils/filter matchControlledField', () => {
  const row = { name: 'apple pie', qty: 10 };

  it('default string-contains match (or mode)', () => {
    expect(
      matchControlledField(row, 'name', ['apple'], { filterMode: 'or' }),
    ).toBe(true);
    expect(
      matchControlledField(row, 'name', ['banana'], { filterMode: 'or' }),
    ).toBe(false);
  });

  it('or mode: any value matches', () => {
    expect(
      matchControlledField(row, 'name', ['banana', 'pie'], {
        filterMode: 'or',
      }),
    ).toBe(true);
  });

  it('and mode: all values must match', () => {
    expect(
      matchControlledField(row, 'name', ['apple', 'pie'], {
        filterMode: 'and',
      }),
    ).toBe(true);
    expect(
      matchControlledField(row, 'name', ['apple', 'banana'], {
        filterMode: 'and',
      }),
    ).toBe(false);
  });

  it('defaults filterMode to or when ctx omitted', () => {
    expect(matchControlledField(row, 'name', ['banana', 'pie'])).toBe(true);
  });

  it('coerces numbers to string for contains match', () => {
    expect(matchControlledField(row, 'qty', [1], { filterMode: 'or' })).toBe(
      true,
    );
    expect(matchControlledField(row, 'qty', ['10'], { filterMode: 'or' })).toBe(
      true,
    );
    expect(matchControlledField(row, 'qty', [2], { filterMode: 'or' })).toBe(
      false,
    );
  });

  it('uses col.filter(value, row) when present', () => {
    const col = { filter: (v, r) => r.name.startsWith(v) };

    expect(
      matchControlledField(row, 'name', ['apple'], { filterMode: 'or', col }),
    ).toBe(true);
    expect(
      matchControlledField(row, 'name', ['pie'], { filterMode: 'or', col }),
    ).toBe(false);
  });

  it('col.filter respects and/or mode', () => {
    const col = { filter: (v, r) => r.name.includes(v) };

    expect(
      matchControlledField(row, 'name', ['apple', 'pie'], {
        filterMode: 'and',
        col,
      }),
    ).toBe(true);
    expect(
      matchControlledField(row, 'name', ['apple', 'nope'], {
        filterMode: 'and',
        col,
      }),
    ).toBe(false);
  });

  it('falls back to col.filterMethod(value, row, col) when no col.filter', () => {
    const col = { filterMethod: (v, r, c) => r.name.length > v && !!c };

    expect(
      matchControlledField(row, 'name', [3], { filterMode: 'or', col }),
    ).toBe(true);
  });

  it('prefers col.filter over col.filterMethod', () => {
    const col = {
      filter: () => true,
      filterMethod: () => false,
    };

    expect(
      matchControlledField(row, 'name', ['x'], { filterMode: 'or', col }),
    ).toBe(true);
  });

  it('ignores col functions when col is undefined (worker path) → string-contains', () => {
    // worker passes ctx without col; must degrade to string-contains, never throw
    expect(
      matchControlledField(row, 'name', ['apple'], { filterMode: 'or' }),
    ).toBe(true);
  });
});

describe('utils/filter filterByControlledValues', () => {
  const data = [
    { id: 1, name: 'apple', cat: 'fruit' },
    { id: 2, name: 'banana', cat: 'fruit' },
    { id: 3, name: 'carrot', cat: 'veg' },
  ];

  it('returns data as-is when entries empty/null', () => {
    expect(filterByControlledValues(data, [])).toBe(data);
    expect(filterByControlledValues(data, null)).toBe(data);
  });

  it('filters single field (or mode default)', () => {
    const out = filterByControlledValues(
      data,
      [['name', ['apple', 'carrot']]],
      () => ({}),
    );

    expect(out.map((r) => r.id)).toEqual([1, 3]);
  });

  it('combines multiple fields with AND', () => {
    const out = filterByControlledValues(
      data,
      [
        ['cat', ['fruit']],
        ['name', ['banana']],
      ],
      () => ({}),
    );

    expect(out.map((r) => r.id)).toEqual([2]);
  });

  it('resolves filterMode/col per field via resolveField (main-thread path)', () => {
    const cols = {
      name: { filterMode: 'and', filter: (v, r) => r.name.includes(v) },
    };

    const out = filterByControlledValues(data, [['name', ['a', 'p']]], (f) => ({
      filterMode: cols[f]?.filterMode,
      col: cols[f],
    }));

    // 'apple' includes 'a' AND 'p' → kept; others fail and-mode
    expect(out.map((r) => r.id)).toEqual([1]);
  });

  it('worker path (no col) degrades to string-contains', () => {
    const filterModeMap = { name: 'or' };

    const out = filterByControlledValues(data, [['name', ['app']]], (f) => ({
      filterMode: filterModeMap[f],
    }));

    expect(out.map((r) => r.id)).toEqual([1]);
  });

  it('main and worker produce identical results for serializable (function-free) columns', () => {
    // drift guard: same data + same serializable filter → same output whether col is passed or not
    const entries = [['cat', ['fruit']]];

    const mainOut = filterByControlledValues(data, entries, (f) => ({
      filterMode: 'or',
      col: { prop: f }, // col without filter/filterMethod functions
    }));

    const workerOut = filterByControlledValues(data, entries, () => ({
      filterMode: 'or',
    }));

    expect(mainOut).toEqual(workerOut);
  });
});

describe('功能：sortFilterProps（过滤相关）', () => {
  describe('filter', () => {
    it('setFilterOptionValues 设置受控过滤值', () => {
      const { controlledFilterMap, setFilterOptionValues } = useFilter({
        props: { remote: false },
        emit: vi.fn(),
        getColumnByField: () => null,
      });

      setFilterOptionValues('name', ['Alice', 'Bob']);
      expect(controlledFilterMap.get('name')).toEqual(['Alice', 'Bob']);
    });

    it('syncFilterOptionValues 批量同步受控过滤状态', () => {
      const { controlledFilterMap, syncFilterOptionValues } = useFilter({
        props: { remote: false },
        emit: vi.fn(),
        getColumnByField: () => null,
      });

      syncFilterOptionValues({ name: ['Alice'], age: [20, 30] });
      expect(controlledFilterMap.get('name')).toEqual(['Alice']);
      expect(controlledFilterMap.get('age')).toEqual([20, 30]);
    });

    it('clearFilterState 清除指定列的过滤', () => {
      const { controlledFilterMap, setFilterOptionValues, clearFilterState } =
        useFilter({
          props: { remote: false },
          emit: vi.fn(),
          getColumnByField: (f) => ({ prop: f }),
        });

      setFilterOptionValues('name', ['Alice']);
      setFilterOptionValues('age', [20]);
      clearFilterState(['name']);
      expect(controlledFilterMap.has('name')).toBe(false);
      expect(controlledFilterMap.has('age')).toBe(true);
    });

    it('matchControlledField 默认支持 or 模式字符串包含匹配', () => {
      const row = { name: 'apple pie' };

      expect(
        matchControlledField(row, 'name', ['apple'], { filterMode: 'or' }),
      ).toBe(true);
      expect(
        matchControlledField(row, 'name', ['banana'], { filterMode: 'or' }),
      ).toBe(false);
    });

    it('matchControlledField and 模式下所有值均需匹配', () => {
      const row = { name: 'apple banana' };

      expect(
        matchControlledField(row, 'name', ['apple', 'banana'], {
          filterMode: 'and',
        }),
      ).toBe(true);
      expect(
        matchControlledField(row, 'name', ['apple', 'cherry'], {
          filterMode: 'and',
        }),
      ).toBe(false);
    });

    it('filterByControlledValues 多字段 AND 过滤', () => {
      const data = [
        { name: 'Alice', age: 20 },
        { name: 'Bob', age: 30 },
        { name: 'Charlie', age: 20 },
      ];

      const entries = [
        {
          field: 'name',
          values: ['Alice'],
          ctx: { filterMode: 'or', col: null },
        },
        {
          field: 'age',
          values: [20],
          ctx: { filterMode: 'or', col: null },
        },
      ];

      const result = filterByControlledValues(data, entries);

      expect(result).toHaveLength(1);
      expect(result[0].name).toBe('Alice');
    });

    it('confirmFilter 确认筛选并 emit update:filters', () => {
      const emit = vi.fn();

      const { confirmFilter } = useFilter({
        props: { columns: [{ prop: 'name' }] },
        emit,
        getColumnByField: () => null,
      });

      confirmFilter('name', ['Alice']);
      expect(emit).toHaveBeenCalledWith(
        'update:filters',
        { name: ['Alice'] },
        { prop: 'name' },
      );
    });

    it('resetFilter 重置筛选并 emit update:filters（空值）', () => {
      const emit = vi.fn();

      const { resetFilter } = useFilter({
        props: { columns: [{ prop: 'name' }] },
        emit,
        getColumnByField: () => null,
      });

      resetFilter('name');
      expect(emit).toHaveBeenCalledWith(
        'update:filters',
        { name: [] },
        { prop: 'name' },
      );
    });

    it('setFilterState 可清除所有筛选或将筛选置为 null', () => {
      const { controlledFilterMap, setFilterState } = useFilter({
        props: { remote: false },
        emit: vi.fn(),
        getColumnByField: () => null,
      });

      setFilterState({ name: ['Alice'] });
      expect(controlledFilterMap.get('name')).toEqual(['Alice']);
      setFilterState(null);
      expect(controlledFilterMap.size).toBe(0);
    });

    it('execFilter remote 为 true 时不过滤直接返回数据并 emit', () => {
      const emit = vi.fn();

      const { execFilter } = useFilter({
        props: { remote: true },
        emit,
        getColumnByField: () => null,
      });

      const data = [{ name: 'Alice' }, { name: 'Bob' }];

      const { result } = execFilter(data);

      expect(result).toBe(data);
      const payload = emit.mock.calls.find((c) => c[0] === 'filter-change')[1];

      expect(Object.keys(payload)).toEqual([]);
      expect(payload.datas).toBe(data);
    });

    it('execFilter 函数式过滤（filterMap）应用 filter 函数', () => {
      const { execFilter, setLocalFilter } = useFilter({
        props: { remote: false },
        emit: vi.fn(),
        getColumnByField: () => null,
      });

      setLocalFilter('age', (row) => row.age >= 20);

      const data = [
        { name: 'Alice', age: 18 },
        { name: 'Bob', age: 25 },
        { name: 'Charlie', age: 30 },
      ];

      const { result } = execFilter(data, false);

      expect(result).toHaveLength(2);
      expect(result.map((r) => r.name)).toEqual(['Bob', 'Charlie']);
    });

    it('remote bypasses local and controlled filters without emitting when disabled', () => {
      const props = { remote: true };
      const emit = vi.fn();
      const predicate = vi.fn((row) => row.age >= 20);
      const { execFilter, setLocalFilter, setFilterOptionValues } = useFilter({
        props,
        emit,
        getColumnByField: () => null,
      });
      setLocalFilter('age', predicate);
      setFilterOptionValues('name', ['Bob']);
      const data = [
        { name: 'Alice', age: 30 },
        { name: 'Bob', age: 25 },
        { name: 'Bob', age: 18 },
      ];
      expect(execFilter(data, false).result).toBe(data);
      expect(predicate).not.toHaveBeenCalled();
      expect(emit).not.toHaveBeenCalled();
      props.remote = false;
      expect(execFilter(data, false).result).toEqual([data[1]]);
      expect(predicate).toHaveBeenCalledTimes(3);
      expect(emit).not.toHaveBeenCalled();
    });
  });

  describe('filterOptionValue / filterOptionValues', () => {
    it('syncFilterOptionValue 可将单值包装为数组写入 controlledFilterMap', () => {
      const { controlledFilterMap, syncFilterOptionValue } = useFilter({
        props: { remote: false },
        emit: vi.fn(),
        getColumnByField: () => null,
      });

      syncFilterOptionValue({ status: 'active' });
      expect(controlledFilterMap.get('status')).toEqual(['active']);
      syncFilterOptionValue({ status: null });
      expect(controlledFilterMap.has('status')).toBe(false);
    });
  });
});
