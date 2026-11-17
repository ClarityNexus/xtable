import { ref, reactive, effectScope } from 'vue';
import { useRowIndex } from '../../src/hooks/use-row-index';
import { flush } from './helpers/async';

describe('行索引追加快路径', () => {
  it.each([false, true])(
    '可选根集合首次读取在增量更新前=%s 时保持一致',
    (readBefore) => {
      const a = { id: 'a' };
      const b = { id: 'b' };
      const c = { id: 'c' };
      const dataSource = reactive({ data: [a, b] });
      const scope = effectScope();
      let index;

      scope.run(() => {
        index = useRowIndex({
          dataSource,
          props: { rowKey: 'id' },
          childrenKey: ref('children'),
          selectableFn: ref(null),
        });
      });
      const before = readBefore ? index.index.value.selectableRootSet : null;

      dataSource.data = [a, b, c];
      const selected = index.index.value.selectableRootSet;

      expect([...selected]).toEqual(['a', 'b', 'c']);
      if (before) expect(selected).toBe(before);
      dataSource.data = [a, c];
      expect(index.index.value.selectableRootSet).toBe(selected);
      expect([...selected]).toEqual(['a', 'c']);
      expect(index.index.value.selectableCount).toBe(2);
      dataSource.data = [a];
      expect([...selected]).toEqual(['a']);
      expect(index.index.value.selectableCount).toBe(1);
      scope.stop();
    },
  );

  it('平铺尾部追加时复用索引对象并扩展 posByKey', async () => {
    const dataSource = reactive({
      data: [
        { id: 'a', name: 'A' },
        { id: 'b', name: 'B' },
      ],
    });

    const scope = effectScope();

    let index;

    scope.run(() => {
      index = useRowIndex({
        dataSource,
        props: { rowKey: 'id' },
        childrenKey: ref('children'),
        selectableFn: ref(null),
      });
    });

    await flush();

    const before = index.index.value.flatRows;

    const generation = index.index.value.flatRows === before;

    expect(index.index.value.pos.get('a')).toBe(0);
    expect(index.index.value.pos.size).toBe(2);

    dataSource.data = [
      ...dataSource.data,
      { id: 'c', name: 'C' },
      { id: 'd', name: 'D' },
    ];
    await flush();

    expect(index.index.value.flatRows).toHaveLength(4);
    expect(index.index.value.pos.get('c')).toBe(2);
    expect(index.index.value.pos.get('d')).toBe(3);
    expect(index.index.value.selectableCount).toBe(4);
    // 追加快路径会 mutate 同一 flatRows 数组引用
    expect(index.index.value.flatRows).toBe(before);
    expect(generation).toBe(true);

    scope.stop();
  });

  it('空表写入树根时全量重建并索引子行', async () => {
    const dataSource = reactive({ data: [] });
    const scope = effectScope();
    let index;

    scope.run(() => {
      index = useRowIndex({
        dataSource,
        props: { rowKey: 'id' },
        childrenKey: ref('children'),
        selectableFn: ref(null),
      });
    });

    await flush();

    dataSource.data = [
      {
        id: 'p',
        children: [{ id: 'c1' }, { id: 'c2', children: [{ id: 'g1' }] }],
      },
    ];
    await flush();

    expect(index.index.value.hasTree).toBe(true);
    expect(index.index.value.byKey.has('c1')).toBe(true);
    expect(index.index.value.byKey.has('g1')).toBe(true);
    expect(index.index.value.parentOf.get('g1')?.id).toBe('c2');

    scope.stop();
  });

  it('中间插入换新引用时全量重建', async () => {
    const dataSource = reactive({
      data: [
        { id: 'a', name: 'A' },
        { id: 'b', name: 'B' },
      ],
    });

    const scope = effectScope();

    let index;

    scope.run(() => {
      index = useRowIndex({
        dataSource,
        props: { rowKey: 'id' },
        childrenKey: ref('children'),
        selectableFn: ref(null),
      });
    });

    await flush();

    const before = index.index.value.flatRows;

    dataSource.data = [
      { id: 'a', name: 'A' },
      { id: 'x' },
      { id: 'b', name: 'B' },
    ];
    await flush();

    expect(index.index.value.flatRows).not.toBe(before);
    expect(index.index.value.pos.get('x')).toBe(1);
    expect(index.index.value.flatRows).toHaveLength(3);

    scope.stop();
  });

  it('公共前后缀同引用时中插/中删/尾删走增量', async () => {
    const a = { id: 'a', name: 'A' };
    const b = { id: 'b', name: 'B' };
    const c = { id: 'c', name: 'C' };
    const dataSource = reactive({ data: [a, b] });
    const scope = effectScope();
    let index;

    scope.run(() => {
      index = useRowIndex({
        dataSource,
        props: { rowKey: 'id' },
        childrenKey: ref('children'),
        selectableFn: ref(null),
      });
    });

    await flush();

    const flat = index.index.value.flatRows;

    dataSource.data = [a, c, b];
    await flush();
    expect(index.index.value.flatRows).toBe(flat);
    expect(index.index.value.pos.get('c')).toBe(1);
    expect(index.index.value.pos.get('b')).toBe(2);

    dataSource.data = [a, b];
    await flush();
    expect(index.index.value.flatRows).toBe(flat);
    expect(index.index.value.pos.has('c')).toBe(false);
    expect(index.index.value.pos.get('b')).toBe(1);

    dataSource.data = [a];
    await flush();
    expect(index.index.value.flatRows).toBe(flat);
    expect(index.index.value.flatRows).toHaveLength(1);
    expect(index.index.value.pos.has('b')).toBe(false);
    expect(index.index.value.selectableCount).toBe(1);

    scope.stop();
  });
});
