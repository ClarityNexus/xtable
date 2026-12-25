import { defineComponent, ref, reactive, effectScope } from 'vue';
import { mount } from '@vue/test-utils';
import { getRowInternalId, createGroupRow } from '@claritynexus/shared';
import { useRowIndex } from '../../src/hooks/use-row-index';
import { useValidate } from '../../src/hooks/use-validate';
import { resolveFlatIndex, resolveRowIndex } from '../../src/utils/row-index';
import { flush } from './helpers/async';

describe('resolveFlatIndex / resolveRowIndex 平铺短路', () => {
  it('单次遍历建平铺索引，空 children 不落入树路径', () => {
    const data = [{ id: 'a', children: [] }, { id: 'b' }];
    const flat = resolveFlatIndex(data, 'id', 'children');

    expect(flat).not.toBeNull();
    expect(flat.hasTree).toBe(false);
    expect(flat.byKey.size).toBe(2);
    const viaRowIndex = resolveRowIndex(data, 'children', 'id', null);

    expect(viaRowIndex.hasTree).toBe(false);
    expect([...viaRowIndex.byKey.keys()]).toEqual(['a', 'b']);
  });

  it('构建中发现非空子节点则返回 null，由 resolveRowIndex 走树路径', () => {
    const data = [{ id: 'a' }, { id: 'b', children: [{ id: 'b1' }] }];

    expect(resolveFlatIndex(data, 'id', 'children')).toBeNull();
    const tree = resolveRowIndex(data, 'children', 'id', null);

    expect(tree.hasTree).toBe(true);
    expect(tree.flatRows.map((row) => row.id)).toEqual(['a', 'b', 'b1']);
  });

  it('简单 rowKey 快路径：空 id 回退内部标识，分组行仍用 groupKey', () => {
    const blank = { id: '' };
    const group = createGroupRow({
      key: 'g1',
      field: 'type',
      value: 'x',
      count: 0,
      level: 0,
      children: [],
    });
    const flat = resolveFlatIndex([blank, group], 'id', 'children');

    expect(flat).not.toBeNull();
    expect(flat.byKey.get('g1')).toBe(group);
    expect(flat.pos.get('g1')).toBe(1);
    const blankId = [...flat.byKey.keys()].find((key) => key !== 'g1');

    expect(blankId).toBeTruthy();
    expect(flat.byKey.get(blankId)).toBe(blank);
  });

  it('flatRows 为可写快照，源数组 push 不影响已建索引长度', () => {
    const data = [{ id: 'a' }];
    const flat = resolveFlatIndex(data, 'id', 'children');

    data.push({ id: 'b' });
    expect(flat.flatRows).toHaveLength(1);
    flat.flatRows.push({ id: 'c' });
    expect(data).toHaveLength(2);
  });

  it('行键构建时快照；byKey/pos 首次读取才建 Map', () => {
    let reads = 0;
    const data = Array.from({ length: 8 }, (_, index) => ({
      get id() {
        reads += 1;

        return String(index);
      },
    }));
    const flat = resolveFlatIndex(data, 'id', 'children');

    expect(flat.hasTree).toBe(false);
    expect(flat.selectableCount).toBe(8);
    expect(reads).toBe(8);
    expect([...flat.selectableRootSet]).toEqual([
      '0',
      '1',
      '2',
      '3',
      '4',
      '5',
      '6',
      '7',
    ]);
    expect(reads).toBe(8);
    expect(flat.byKey.get('3')).toBe(data[3]);
    expect(flat.pos.get('3')).toBe(3);
    expect(reads).toBe(8);
  });
});

describe('行索引增量', () => {
  it('空数据的延迟映射保持稳定，重建后生成新的映射', () => {
    const index = useRowIndex({
      dataSource: { data: [] },
      props: { rowKey: 'id' },
      childrenKey: ref('children'),
      selectableFn: ref(null),
    });
    const spans = index.index.value.rootSpans;

    expect(index.index.value.flatRows).toEqual([]);
    expect(index.index.value.selectableCount).toBe(0);
    expect(index.index.value.rootOf.size).toBe(0);
    expect(index.index.value.indexInParent.size).toBe(0);
    expect(index.index.value.rootSpans).toBe(spans);
    index.rebuild();
    expect(index.index.value.rootSpans).not.toBe(spans);
  });

  it('延迟根范围使用构建时长度，原数组追加不改变既有快照', () => {
    const rows = [{ id: 'a' }];
    const index = useRowIndex({
      dataSource: { data: rows },
      props: { rowKey: 'id' },
      childrenKey: ref('children'),
      selectableFn: ref(null),
    });

    expect(index.index.value.byKey.size).toBe(1);
    rows.push({ id: 'b' });
    expect(index.index.value.rootSpans.get('a')).toEqual({ start: 0, end: 1 });
    expect(index.index.value.flatRows).toHaveLength(1);
    index.rebuild();
    expect(index.index.value.rootSpans.get('b')).toEqual({ start: 1, end: 2 });
  });

  it('懒加载根行保留生成标识和分组标识', () => {
    const rows = [
      { hasChildren: true, children: [] },
      createGroupRow({
        key: 'group',
        field: 'g',
        value: 'group',
        count: 0,
        level: 0,
        children: [],
      }),
    ];
    const index = useRowIndex({
      dataSource: { data: rows },
      props: { rowKey: 'id' },
      childrenKey: ref('children'),
      selectableFn: ref(null),
    });
    expect(index.index.value.hasTree).toBe(false);
    const generatedId = getRowInternalId(rows[0]);

    expect(generatedId).toBeTruthy();
    expect(rows[0].$v_id).toBeUndefined();
    expect(index.index.value.byKey.get(String(generatedId))).toBe(rows[0]);
    expect(index.index.value.byKey.get('group')).toBe(rows[1]);
    expect(index.locate(rows[0])).toEqual({ parent: null, index: 0 });
    index.rebuild();
    expect(index.index.value.rootOf.get(String(generatedId))).toBe(
      String(generatedId),
    );
    expect(getRowInternalId(rows[0])).toBe(generatedId);
  });

  it.each(['rowKey', 'selectable'])(
    '%s 回调新增子行时保留原遍历语义',
    (mode) => {
      const child = { id: 'c' };
      const row = { id: 'p' };
      const mutate = (node) => {
        if (node === row) node.children = [child];
        return mode === 'rowKey' ? node.id : true;
      };
      const index = useRowIndex({
        dataSource: { data: [row] },
        props: { rowKey: mode === 'rowKey' ? mutate : 'id' },
        childrenKey: ref('children'),
        selectableFn: ref(mode === 'selectable' ? mutate : null),
      });

      expect(index.index.value.hasTree).toBe(true);
      expect(index.index.value.flatRows).toEqual([row, child]);
      expect(index.locate(child)).toEqual({ parent: row, index: 0 });
    },
  );

  it('树模式无 viewRows 时回退源序后代；有 viewRows 时仅校验可见行', async () => {
    // 用例故意让必填校验失败，async-validator 会通过 console.warn 输出预期警告，需屏蔽以免污染单测输出
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    onTestFinished(() => warn.mockRestore());
    const row = { id: 'p', name: '', nodes: [] };
    const excluded = { id: 'excluded', name: '' };
    const props = { rowKey: 'id', treeProps: {}, editable: 'ALL' };
    const index = useRowIndex({
      dataSource: { data: [row, excluded] },
      props,
      childrenKey: ref('nodes'),
      selectableFn: ref(null),
    });
    let validation;
    const wrapper = mount(
      defineComponent({
        setup() {
          validation = useValidate({
            props,
            tableColumns: ref([{ prop: 'name', required: true }]),
            filteredData: ref([row]),
            rowIndex: index,
            onValidationFail: vi.fn(),
            scrollToCell: vi.fn(),
          });
          return () => null;
        },
      }),
    );

    await expect(
      validation.validate(undefined, undefined, false),
    ).rejects.toThrow();
    expect(Object.keys(validation.validateErrorMap.value)).toEqual([
      `p${'\u001f'}name`,
    ]);

    const child = { id: 'c', name: '' };

    row.nodes.push(child);
    index.rebuild();
    validation.clearValidate();
    // 无 viewRows：回退 rootSpans，加载子行后纳入后代
    await expect(
      validation.validate(undefined, undefined, false),
    ).rejects.toThrow();
    expect(Object.keys(validation.validateErrorMap.value)).toEqual([
      `p${'\u001f'}name`,
      `c${'\u001f'}name`,
    ]);
    wrapper.unmount();

    const viewRows = ref([row]);
    const withView = mount(
      defineComponent({
        setup() {
          validation = useValidate({
            props,
            tableColumns: ref([{ prop: 'name', required: true }]),
            filteredData: ref([row]),
            viewRows,
            rowIndex: index,
            onValidationFail: vi.fn(),
            scrollToCell: vi.fn(),
          });
          return () => null;
        },
      }),
    );

    validation.clearValidate();
    await expect(
      validation.validate(undefined, undefined, false),
    ).rejects.toThrow();
    expect(Object.keys(validation.validateErrorMap.value)).toEqual([
      `p${'\u001f'}name`,
    ]);

    viewRows.value = [row, child];
    validation.clearValidate();
    await expect(
      validation.validate(undefined, undefined, false),
    ).rejects.toThrow();
    expect(Object.keys(validation.validateErrorMap.value)).toEqual([
      `p${'\u001f'}name`,
      `c${'\u001f'}name`,
    ]);
    withView.unmount();
  });

  it('平铺索引保留定位、根范围、选择回调和数组隔离', () => {
    const rows = [{ id: 0 }, { id: 1 }, { id: 2 }];
    const canSelect = vi.fn((row, index) => index !== 1);
    const dataSource = { data: rows };
    const index = useRowIndex({
      dataSource,
      props: { rowKey: 'id' },
      childrenKey: ref('children'),
      selectableFn: ref(canSelect),
    });

    expect(index.index.value.hasTree).toBe(false);
    expect(canSelect.mock.calls).toEqual(rows.map((row, i) => [row, i]));
    expect(index.index.value.selectableCount).toBe(2);
    expect([...index.index.value.selectableRootSet]).toEqual(['0', '2']);
    expect([...index.index.value.rootOf]).toEqual([
      ['0', '0'],
      ['1', '1'],
      ['2', '2'],
    ]);
    expect([...index.index.value.rootSpans]).toEqual([
      ['0', { start: 0, end: 1 }],
      ['1', { start: 1, end: 2 }],
      ['2', { start: 2, end: 3 }],
    ]);
    expect(index.locate(rows[1])).toEqual({ parent: null, index: 1 });
    const next = { id: 1, name: 'updated' };
    index.retarget(rows[1], next);
    expect(index.index.value.flatRows[1]).toBe(next);
    expect(rows[1]).not.toBe(next);
    expect(index.index.value.byKey.get('1')).toBe(next);
  });

  it('平铺重复键保留首个根序号和最后行位置', () => {
    const rows = [{ id: 'a' }, { id: 'a' }, { id: 'b' }];
    const index = useRowIndex({
      dataSource: { data: rows },
      props: { rowKey: 'id' },
      childrenKey: ref('children'),
      selectableFn: ref(null),
    });

    expect(index.index.value.pos.get('a')).toBe(1);
    expect(index.index.value.indexInParent.get('b')).toBe(1);
    expect(index.index.value.rootSpans.get('a')).toEqual({ start: 0, end: 2 });
    expect(index.index.value.byKey.get('a')).toBe(rows[1]);
  });

  it('延迟可选根集合使用构建时行键，保留重复键统计和稳定引用', () => {
    const readKey = vi.fn(() => 'a');
    const rows = [
      {
        get id() {
          return readKey();
        },
      },
      { id: 'a' },
      { id: 'b' },
    ];
    const index = useRowIndex({
      dataSource: { data: rows },
      props: { rowKey: 'id' },
      childrenKey: ref('children'),
      selectableFn: ref(null),
    });

    expect(readKey).toHaveBeenCalledTimes(1);
    rows[2].id = 'changed';
    rows.push({ id: 'new' });
    const selected = index.index.value.selectableRootSet;

    expect([...selected]).toEqual(['a', 'b']);
    expect(index.index.value.selectableCount).toBe(3);
    expect(index.index.value.selectableRootSet).toBe(selected);
    expect(readKey).toHaveBeenCalledTimes(1);
    index.rebuild();
    expect([...index.index.value.selectableRootSet]).toEqual([
      'a',
      'changed',
      'new',
    ]);
    expect(index.index.value.selectableRootSet).not.toBe(selected);
  });

  it('数据替换和重建在平铺、树形和自定义子字段间切换', () => {
    const data = ref([{ key: { id: 'a' }, nodes: [] }]);
    const index = useRowIndex({
      dataSource: reactive({ data }),
      props: { rowKey: 'key.id' },
      childrenKey: ref('nodes'),
      selectableFn: ref(null),
    });

    expect(index.index.value.hasTree).toBe(false);
    const child = { key: { id: 'c' } };
    data.value[0].nodes.push(child);
    index.rebuild();
    expect(index.index.value.hasTree).toBe(true);
    expect(index.index.value.rootSpans.get('a')).toEqual({ start: 0, end: 2 });
    expect(index.locate(child).parent).toBe(data.value[0]);
    data.value = [{ key: { id: 'b' } }];
    expect(index.index.value.hasTree).toBe(false);
    expect(index.index.value.byKey.has('c')).toBe(false);
    expect(index.locate(child)).toBeNull();
  });

  it('替换父行只改子指针和扁平位置', () => {
    const child = { id: 'c', name: 'c' };

    const parent = { id: 'p', name: 'p', children: [child] };

    const scope = effectScope();

    let index;

    scope.run(() => {
      index = useRowIndex({
        dataSource: reactive({ data: [parent] }),
        props: { rowKey: 'id' },
        childrenKey: ref('children'),
        selectableFn: ref(null),
      });
    });

    const next = { ...parent, name: 'n', children: parent.children };

    index.retarget(parent, next);

    expect(index.index.value.byKey.get('p')).toBe(next);
    expect(index.index.value.parentOf.get('c')).toBe(next);
    expect(index.index.value.flatRows[0]).toBe(next);
    expect(index.index.value.pos.get('p')).toBe(0);
    expect(index.index.value.indexInParent.get('c')).toBe(0);
    expect(index.locate(child)).toEqual({ parent: next, index: 0 });
    expect(index.index.value.selectableRootSet.has('p')).toBe(true);
    expect(index.index.value.hasTree).toBe(true);

    scope.stop();
  });
});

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
