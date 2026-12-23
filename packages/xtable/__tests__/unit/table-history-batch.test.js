import { createEditHistory } from '@claritynexus/xtable/internal/utils/edit-history';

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
