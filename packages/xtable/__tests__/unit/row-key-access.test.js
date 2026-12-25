import { shallowRef, reactive, effectScope } from 'vue';
import { getRowInternalId, createGroupRow } from '@claritynexus/shared';
import { getNestedValue, getRowId } from '../../src/utils/row';
import { useTableState } from '../../src/hooks/use-table-state';

describe('row key field access', () => {
  it('reads simple fields once and retains nested and empty path segments', () => {
    const read = vi.fn(() => 'live');
    const row = {
      get id() {
        return read();
      },
      nested: { id: 0 },
      '': { id: false, '': 'empty' },
    };
    expect(getNestedValue(row, 'id')).toBe('live');
    expect(read).toHaveBeenCalledOnce();
    expect(getNestedValue(row, 'nested.id')).toBe(0);
    expect(getNestedValue(row, '.id')).toBe(false);
    expect(getNestedValue(row, '.')).toBe('empty');
    expect(getNestedValue(row, '')).toBe(row['']);
    expect(getNestedValue(row, 'missing.id')).toBeUndefined();
    expect(getNestedValue({ nested: 'text' }, 'nested.length')).toBeUndefined();
  });

  it('retains inherited fields, proxy reads and nonobject rejection', () => {
    const row = Object.create({ id: 12 });
    const read = vi.fn((target, key) => Reflect.get(target, key));
    const proxy = new Proxy(row, { get: read });
    expect(getNestedValue(proxy, 'id')).toBe(12);
    expect(read).toHaveBeenCalledOnce();
    expect(read).toHaveBeenCalledWith(row, 'id', proxy);
    for (const value of [null, undefined, 1, true, 'text', () => {}]) {
      expect(getNestedValue(value, 'id')).toBeUndefined();
    }
    expect(getNestedValue([{ id: 2 }], '0.id')).toBe(2);
  });

  it('preserves normalization, missing-key identity and grouped row priority', () => {
    expect(getRowId({ id: 0 }, 'id')).toBe('0');
    expect(getRowId({ id: false }, 'id')).toBe('false');
    expect(getRowId({ nested: { id: 4 } }, 'nested.id')).toBe('4');
    const row = { id: '' };
    const id = getRowId(row, 'id', 'ALL');
    expect(row.$v_id).toBeUndefined();
    expect(getRowInternalId(row)).toBe(id);
    expect(row.$v_editable).toBeUndefined();
    expect(getRowId(row, 'id')).toBe(id);
    const callback = vi.fn(() => 'business');
    const group = createGroupRow({
      key: '9',
      field: 'g',
      value: 9,
      count: 0,
      level: 0,
      children: [],
    });
    expect(getRowId(group, callback)).toBe('9');
    expect(callback).not.toHaveBeenCalled();
  });

  it('keeps the table wrapper live when callbacks change the configured key', () => {
    const props = reactive({});
    const callback = vi.fn((row) => {
      props.rowKey = 'alternate';
      return row.id;
    });
    props.rowKey = callback;
    const scope = effectScope();
    try {
      const state = scope.run(() =>
        useTableState({
          props,
          emit: () => {},
          tableColumns: shallowRef([]),
        }),
      );
      const getKey = state.rowKeyFn.value;
      const first = { id: 1, alternate: 11 };
      expect(getKey(first)).toBe('1');
      expect(getKey({ id: 2, alternate: 22 })).toBe('22');
      expect(callback).toHaveBeenCalledOnce();
      expect(callback).toHaveBeenCalledWith(first);
      props.rowKey = 'nested.id';
      expect(getKey({ nested: { id: 33 } })).toBe('33');
    } finally {
      scope.stop();
    }
  });
});
