import { defineComponent, h, ref } from 'vue';
import { mount } from '@vue/test-utils';
import { useTableState } from '../../src/hooks/use-table-state';
import { createEditHistory } from '@claritynexus/xtable/internal/utils/edit-history';

describe('整表历史快照', () => {
  let wrapper;
  let state;
  let emit;

  beforeEach(() => {
    emit = vi.fn();
    wrapper = mount(
      defineComponent({
        setup() {
          state = useTableState({
            props: { data: [], rowKey: 'id', treeProps: { children: 'nodes' } },
            emit,
            tableColumns: ref([]),
          });
          return () => h('div');
        },
      }),
    );
  });

  afterEach(() => wrapper.unmount());

  it('通知前后树快照与总数，监听器修改快照不污染数据或历史', () => {
    state.setDataSource({
      data: [{ id: 'a', nodes: [{ id: 'b', x: 10 }] }],
      total: 100,
    });
    state.pushTableSnapshot();
    state.setDataSource({ data: [], total: 200 });
    emit.mockClear();
    expect(state.undo()).toBe(true);
    const change = emit.mock.calls.find(
      ([event]) => event === 'edit-history-change',
    )[1];
    expect(change).toMatchObject({
      operation: 'undo',
      changedCells: [],
      table: { previous: { data: [], total: 200 }, current: { total: 100 } },
    });
    change.table.current.data[0].nodes[0].x = 99;
    change.table.previous.data.push({ id: 'fake' });
    expect(state.dataSource.data[0].nodes[0].x).toBe(10);
    expect(state.redo()).toBe(true);
    expect(state.dataSource.data).toEqual([]);
    expect(state.undo()).toBe(true);
    expect(state.dataSource.data[0].nodes[0].x).toBe(10);
  });

  it('通知时历史栈已同步，监听器可以立即重做', () => {
    state.setDataSource({ data: [{ id: 'a', x: 10 }], total: 100 });
    state.pushTableSnapshot();
    state.setDataSource({ data: [], total: 200 });
    emit.mockImplementation((event, change) => {
      if (event === 'edit-history-change' && change.operation === 'undo')
        expect(state.redo()).toBe(true);
    });
    expect(state.undo()).toBe(true);
    expect(state.dataSource.data).toEqual([]);
    expect(state.dataSource.total).toBe(200);
  });

  it('通知抛错不撤销已提交回放，空历史不通知', () => {
    emit.mockClear();
    expect(state.undo()).toBe(false);
    expect(state.redo()).toBe(false);
    expect(emit).not.toHaveBeenCalled();
    state.setDataSource({ data: [{ id: 'a', x: 10 }], total: 100 });
    state.pushTableSnapshot();
    state.setDataSource({ data: [], total: 200 });
    emit.mockImplementation((event) => {
      if (event === 'edit-history-change') throw new Error('listener failed');
    });
    expect(() => state.undo()).toThrow('listener failed');
    expect(state.dataSource.total).toBe(100);
    emit.mockImplementation(() => {});
    expect(state.redo()).toBe(true);
    expect(state.dataSource.total).toBe(200);
  });

  it('撤销与重做分别保留外部总数，包括空页', () => {
    state.setDataSource({ data: [{ id: 'a', x: 10 }], total: 100 });
    state.pushTableSnapshot();
    state.setDataSource({ data: [], total: 200 });
    expect(state.undo()).toBe(true);
    expect(state.dataSource.total).toBe(100);
    expect(state.dataSource.data[0].x).toBe(10);
    expect(state.redo()).toBe(true);
    expect(state.dataSource.total).toBe(200);
    expect(state.dataSource.data).toEqual([]);
  });

  it('多层子节点字段与结构修改不污染撤销或重做快照', () => {
    state.setDataSource({
      data: [{ id: 'a', nodes: [{ id: 'b', nodes: [{ id: 'c', x: 10 }] }] }],
      total: 100,
    });
    state.pushTableSnapshot();
    const root = state.dataSource.data[0];
    root.nodes[0].nodes[0].x = 40;
    root.nodes.push({ id: 'd', x: 80 });
    expect(state.undo()).toBe(true);
    expect(state.dataSource.data[0].nodes).toHaveLength(1);
    expect(state.dataSource.data[0].nodes[0].nodes[0].x).toBe(10);
    root.nodes[0].nodes[0].x = 99;
    expect(state.redo()).toBe(true);
    expect(state.dataSource.data[0].nodes).toHaveLength(2);
    expect(state.dataSource.data[0].nodes[0].nodes[0].x).toBe(40);
    expect(state.undo()).toBe(true);
    expect(state.dataSource.data[0].nodes[0].nodes[0].x).toBe(10);
  });

  it('字段与整表历史保持顺序，新字段编辑使整表重做失效', () => {
    state.setDataSource({ data: [{ id: 'a', x: 10 }], total: 100 });
    state.updateDataSource('x', 0, 20);
    state.pushTableSnapshot();
    state.setDataSource({ data: [{ id: 'a', x: 40 }], total: 200 });
    state.updateDataSource('x', 0, 80);
    expect(state.undo()).toBe(true);
    expect(state.dataSource.data[0].x).toBe(40);
    expect(state.undo()).toBe(true);
    expect(state.dataSource.total).toBe(100);
    expect(state.dataSource.data[0].x).toBe(20);
    expect(state.undo()).toBe(true);
    expect(state.dataSource.data[0].x).toBe(10);
    expect(state.redo()).toBe(true);
    expect(state.redo()).toBe(true);
    expect(state.redo()).toBe(true);
    expect(state.dataSource.total).toBe(200);
    expect(state.dataSource.data[0].x).toBe(80);
    expect(state.undo()).toBe(true);
    expect(state.undo()).toBe(true);
    state.updateDataSource('x', 0, 30);
    expect(state.redo()).toBe(false);
    expect(state.dataSource.total).toBe(100);
  });

  it('通用行插入不依赖填充或分页配置，纯结构修改可独立撤销重做', () => {
    state.setDataSource({ data: [{ id: 'a', x: 10 }], total: 100 });
    expect(state.runInsertRowsBatch([{ id: 'b', x: 20 }], () => true)).toBe(
      true,
    );
    expect(state.dataSource.total).toBe(101);
    expect(state.dataSource.data.map((row) => row.id)).toEqual(['a', 'b']);
    expect(state.undo()).toBe(true);
    expect(state.dataSource.total).toBe(100);
    expect(state.dataSource.data.map((row) => row.id)).toEqual(['a']);
    expect(state.redo()).toBe(true);
    expect(state.dataSource.data.map((row) => row.id)).toEqual(['a', 'b']);
  });

  it('通用事务拒绝重复行键、树结构和嵌套事务，保留原有历史', () => {
    state.setDataSource({ data: [{ id: 'a', x: 10 }] });
    expect(() => state.runInsertRowsBatch([{ id: 'a' }], () => true)).toThrow(
      'stable row keys',
    );
    expect(() =>
      state.runInsertRowsBatch([{ id: 'b', nodes: [{ id: 'c' }] }], () => true),
    ).toThrow('flat rows');
    state.runInsertRowsBatch([{ id: 'b' }], (rows) => {
      expect(() => state.runInsertRowsBatch([{ id: 'c' }], () => true)).toThrow(
        'Nested',
      );
      expect(() => state.replaceRowValue(rows[0], 'id', 'changed')).toThrow(
        'row keys',
      );
      return true;
    });
    expect(state.undo()).toBe(true);
    expect(state.dataSource.data.map((row) => row.id)).toEqual(['a']);
  });

  it.each(['throw', 'false', 'thenable', 'replace-source'])(
    'rolls back %s insertion failures and preserves existing redo history',
    (mode) => {
      state.setDataSource({ data: [{ id: 'a', x: 10 }], total: 100 });
      state.updateDataSource('x', 0, 20);
      expect(state.undo()).toBe(true);
      emit.mockClear();
      expect(() =>
        state.runInsertRowsBatch([{ id: 'b', x: 30 }], (rows) => {
          state.replaceRowValue(rows[0], 'x', 99);
          if (mode === 'throw') throw new Error('callback failed');
          if (mode === 'false') return false;
          if (mode === 'thenable') return { then() {} };
          state.setDataSource({ data: [], total: 0 });
        }),
      ).toThrow();
      expect(state.dataSource.data.map(({ id, x }) => ({ id, x }))).toEqual([
        { id: 'a', x: 10 },
      ]);
      expect(state.dataSource.total).toBe(100);
      expect(emit).not.toHaveBeenCalled();
      expect(state.redo()).toBe(true);
      expect(state.dataSource.data[0].x).toBe(20);
      expect(
        state.runInsertRowsBatch([{ id: 'b', x: 30 }], () => 'committed'),
      ).toBe('committed');
      expect(state.undo()).toBe(true);
      expect(state.dataSource.data.map((row) => row.id)).toEqual(['a']);
    },
  );

  it('groups existing and inserted cell edits with structure into a single undo and redo', () => {
    state.setDataSource({ data: [{ id: 'a', x: 10 }], total: 100 });
    const inserted = { id: 'b', x: 20 };
    state.runInsertRowsBatch([inserted], (rows) => {
      expect(rows.map((row) => row.id)).toEqual(['a', 'b']);
      expect(rows[1]).not.toBe(inserted);
      state.replaceRowValue(rows[0], 'x', 30);
      state.replaceRowValue(rows[1], 'x', 40);
      return true;
    });
    expect(inserted).toEqual({ id: 'b', x: 20 });
    expect(state.undo()).toBe(true);
    expect(state.dataSource.data.map(({ id, x }) => ({ id, x }))).toEqual([
      { id: 'a', x: 10 },
    ]);
    expect(state.dataSource.total).toBe(100);
    expect(state.undo()).toBe(false);
    expect(state.redo()).toBe(true);
    expect(state.dataSource.data.map(({ id, x }) => ({ id, x }))).toEqual([
      { id: 'a', x: 30 },
      { id: 'b', x: 40 },
    ]);
    expect(state.dataSource.total).toBe(101);
    expect(state.redo()).toBe(false);
  });

  it.each([undefined, null, '', NaN, Infinity, false, {}, 'a'])(
    'rejects unstable or colliding candidate row key %j before invoking callback',
    (id) => {
      state.setDataSource({ data: [{ id: 'a', x: 10 }], total: 100 });
      const callback = vi.fn();
      expect(() => state.runInsertRowsBatch([{ id }], callback)).toThrow(
        'stable row keys',
      );
      expect(callback).not.toHaveBeenCalled();
      expect(state.dataSource.data.map((row) => row.id)).toEqual(['a']);
      expect(state.dataSource.total).toBe(100);
      expect(state.undo()).toBe(false);
    },
  );

  it('rejects string-coercion key collisions across candidates and existing rows', () => {
    state.setDataSource({ data: [{ id: 1 }] });
    expect(() => state.runInsertRowsBatch([{ id: '1' }], () => true)).toThrow(
      'stable row keys',
    );
    expect(() =>
      state.runInsertRowsBatch([{ id: 2 }, { id: '2' }], () => true),
    ).toThrow('stable row keys');
    expect(state.dataSource.data.map((row) => row.id)).toEqual([1]);
  });
});

describe('表格编辑历史批量操作', () => {
  function historyFixture() {
    const rows = [
      { id: 'a', x: 1, y: 2 },
      { id: 'b', x: 3, y: 4 },
    ];
    let history;
    const replace = (row, prop, value) => {
      const previous = row[prop];
      row[prop] = value;
      history.push({ id: row.id, prop, prev: previous, next: value });
      return row;
    };
    history = createEditHistory({
      getRow: (id) => rows.find((row) => row.id === id),
      replace,
    });
    return { rows, history, replace };
  }

  it('连续修改后可以按原顺序撤销和重做', () => {
    const { rows, history, replace } = historyFixture();
    replace(rows[0], 'x', 5);
    history.runBatch(() => {
      replace(rows[0], 'x', 6);
      replace(rows[0], 'x', 7);
      replace(rows[0], 'y', 8);
      replace(rows[1], 'x', 9);
    });
    expect(history.undo()).toBe(true);
    expect(rows).toEqual([
      { id: 'a', x: 5, y: 2 },
      { id: 'b', x: 3, y: 4 },
    ]);
    expect(history.undo()).toBe(true);
    expect(rows[0].x).toBe(1);
    expect(history.redo()).toBe(true);
    expect(history.redo()).toBe(true);
    expect(rows[0]).toMatchObject({ x: 7, y: 8 });
    expect(rows[1].x).toBe(9);
  });

  it.each(['undo', 'redo'])(
    '%s 失败后保留记录，修复问题后可以重试',
    (operation) => {
      const rows = [{ id: 'a', x: 1, y: 2 }];
      const onTransfer = vi.fn();
      let fail = false;
      let history;
      const replace = (row, prop, value) => {
        if (fail && prop === (operation === 'undo' ? 'x' : 'y'))
          throw new Error('replay failed');
        const prev = row[prop];
        row[prop] = value;
        history.push({ id: row.id, prop, prev, next: value });
        return row;
      };
      history = createEditHistory({
        getRow: () => rows[0],
        replace,
        onTransfer,
      });
      history.runBatch(() => {
        replace(rows[0], 'x', 10);
        replace(rows[0], 'y', 20);
      });
      if (operation === 'redo') history.undo();
      onTransfer.mockClear();
      const previous = { ...rows[0] };
      fail = true;
      expect(() => history[operation]()).toThrow('replay failed');
      expect(rows[0]).toEqual(previous);
      expect(onTransfer).not.toHaveBeenCalled();
      fail = false;
      expect(history[operation]()).toBe(true);
      expect(rows[0]).toMatchObject(
        operation === 'undo' ? { x: 1, y: 2 } : { x: 10, y: 20 },
      );
      expect(onTransfer).toHaveBeenCalledOnce();
    },
  );

  it('找不到行时不会只回放一部分修改', () => {
    const { rows, history, replace } = historyFixture();
    history.runBatch(() => {
      replace(rows[0], 'x', 10);
      replace(rows[1], 'x', 20);
    });
    const removed = rows.pop();
    expect(history.undo()).toBe(false);
    expect(rows[0].x).toBe(10);
    rows.push(removed);
    expect(history.undo()).toBe(true);
    expect(rows.map((row) => row.x)).toEqual([1, 3]);
  });

  it('后续写入被拒绝时会撤销之前已写入的值', () => {
    const row = { id: 'a', x: 10, y: 20 };
    let reject = true;
    const onTransfer = vi.fn();
    const history = createEditHistory({
      getRow: () => row,
      replace: (current, prop, value) => {
        if (!(reject && prop === 'x')) current[prop] = value;
        return current;
      },
      onTransfer,
    });
    history.push([
      { id: 'a', prop: 'x', prev: 1, next: 10 },
      { id: 'a', prop: 'y', prev: 2, next: 20 },
    ]);
    expect(() => history.undo()).toThrow('write was not accepted');
    expect(row).toEqual({ id: 'a', x: 10, y: 20 });
    expect(onTransfer).not.toHaveBeenCalled();
    reject = false;
    expect(history.undo()).toBe(true);
    expect(row).toEqual({ id: 'a', x: 1, y: 2 });
  });

  it('回放通知报错时仍保留已提交记录', () => {
    const row = { id: 'a', x: 10 };
    const history = createEditHistory({
      getRow: () => row,
      replace: (current, prop, value) => {
        current[prop] = value;
        return current;
      },
      onTransfer: () => {
        throw new Error('notification failed');
      },
    });
    history.push({ id: 'a', prop: 'x', prev: 1, next: 10 });
    expect(() => history.undo()).toThrow('notification failed');
    expect(row.x).toBe(1);
    expect(history.undo()).toBe(false);
    expect(() => history.redo()).toThrow('notification failed');
    expect(row.x).toBe(10);
    expect(history.redo()).toBe(false);
  });

  it('写入后报错时会恢复字段值', () => {
    const row = { id: 'a', x: 10 };
    const history = createEditHistory({
      getRow: () => row,
      replace: (current, prop, value) => {
        current[prop] = value;
        if (value === 1) throw new Error('failed after mutation');
        return current;
      },
    });
    history.push({ id: 'a', prop: 'x', prev: 1, next: 10 });
    expect(() => history.undo()).toThrow('failed after mutation');
    expect(row.x).toBe(10);
    expect(history.redo()).toBe(false);
  });

  it('批量修改报错时会回滚并保留之前的重做记录', () => {
    const { rows, history, replace } = historyFixture();
    replace(rows[0], 'x', 5);
    history.undo();
    expect(() =>
      history.runBatch(() => {
        replace(rows[0], 'x', 6);
        replace(rows[0], 'y', 7);
        throw new Error('write failed');
      }),
    ).toThrow('write failed');
    expect(rows[0]).toMatchObject({ x: 1, y: 2 });
    expect(history.redo()).toBe(true);
    expect(rows[0].x).toBe(5);
  });
});
