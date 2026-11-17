import { defineComponent, h, ref } from 'vue';
import { mount } from '@vue/test-utils';
import { useTableState } from '../../src/hooks/use-table-state';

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
