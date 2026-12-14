import {
  getGroupKey,
  getGroupValue,
  getGroupField,
  getGroupCount,
  getGroupChildren,
  getGroupAggregates,
  isGroupRow,
  isGroupFooter,
} from '@claritynexus/shared';
import { getRowId } from '../../src/utils/row';
import {
  resolveGroupSpec,
  resolveGroupedTree,
  collectGroupKeys,
  flattenGroupRows,
  moveGroupBlock,
  attachAggregates,
} from '../../src/utils/group';
import { flush } from './helpers/async';
import { baseColumns, mountTable } from './helpers/mount-table';

const rows = [
  { id: '1', name: '安', dept: '销售', city: '上海' },
  { id: '2', name: '白', dept: '销售', city: '北京' },
  { id: '3', name: '陈', dept: '研发', city: '上海' },
  { id: '4', name: '丁', dept: '', city: '深圳' },
];

describe('行分组', () => {
  it('按字段出现顺序分组，空值单独成组', () => {
    const tree = resolveGroupedTree(rows, ['dept']);

    expect(tree.map((node) => getGroupValue(node))).toEqual([
      '销售',
      '研发',
      '',
    ]);
    expect(getGroupCount(tree[0])).toBe(2);
    expect(getGroupChildren(tree[0]).map((row) => row.id)).toEqual(['1', '2']);
    expect(getGroupChildren(tree[0])[0]).toBe(rows[0]);
    expect(tree[0].$v_group).toBeUndefined();
  });

  it('多级分组只在展开后露出子分组和数据行', () => {
    const tree = resolveGroupedTree(rows, ['dept', 'city']);

    const collapsed = flattenGroupRows(tree, new Set());

    expect(collapsed).toHaveLength(3);
    expect(collapsed.every((row) => isGroupRow(row))).toBe(true);

    const sales = tree[0];

    const opened = flattenGroupRows(tree, new Set([getGroupKey(sales)]));

    expect(opened[0]).toBe(sales);
    expect(getGroupField(opened[1])).toBe('city');
    expect(getGroupValue(opened[1])).toBe('上海');
    expect(opened.some((row) => row.id === '1')).toBe(false);

    const cityKey = getGroupKey(opened[1]);

    const leaves = flattenGroupRows(
      tree,
      new Set([getGroupKey(sales), cityKey]),
    );

    expect(leaves.some((row) => row.id === '1')).toBe(true);
  });

  it('多级展开和收起保留兄弟分组', () => {
    const tree = resolveGroupedTree(rows, ['dept', 'city']);

    const sales = tree[0];

    const salesKey = getGroupKey(sales);

    const cityKey = getGroupKey(getGroupChildren(sales)[0]);

    const collapsed = flattenGroupRows(tree, new Set());

    const expandedSales = new Set([salesKey]);

    const opened = flattenGroupRows(tree, expandedSales);

    expect(opened.length).toBeGreaterThan(collapsed.length);
    expect(opened.every(isGroupRow)).toBe(true);

    const expandedBoth = new Set([salesKey, cityKey]);

    const leaves = flattenGroupRows(tree, expandedBoth);

    expect(leaves).toContain(rows[0]);
    expect(leaves).not.toContain(rows[2]);

    const closed = flattenGroupRows(tree, new Set());

    expect(closed).toHaveLength(3);
    expect(closed.every((row) => isGroupRow(row))).toBe(true);
    expect(closed.map((row) => getGroupValue(row))).toEqual([
      '销售',
      '研发',
      '',
    ]);
  });

  it('展开生成尾行，收起不生成尾行', () => {
    const data = [
      { id: '1', dept: '销售', amount: 10 },
      { id: '2', dept: '销售', amount: 30 },
      { id: '3', dept: '研发', amount: 5 },
    ];

    const tree = resolveGroupedTree(data, ['dept']);

    attachAggregates(tree, [{ prop: 'amount', aggregate: 'sum' }]);

    const key = getGroupKey(tree[0]);

    const collapsed = flattenGroupRows(tree, new Set(), true);

    const expanded = new Set([key]);

    const opened = flattenGroupRows(tree, expanded, true);

    expect(opened).toHaveLength(5);
    expect(opened.slice(1, 3)).toEqual(data.slice(0, 2));
    expect(isGroupFooter(opened[3])).toBe(true);
    expect(getGroupKey(opened[3])).toBe(`${key}__footer`);

    const closed = flattenGroupRows(tree, new Set(), true);

    expect(closed.every((row) => isGroupRow(row))).toBe(true);
    expect(closed).toHaveLength(2);
    expect(closed).toEqual(collapsed);
  });

  it('大组展开保留后续行顺序且不修改已有视图', () => {
    const data = Array.from({ length: 180000 }, (_, index) => ({
      id: String(index),
      dept: index < 150000 ? 'large' : 'tail',
    }));

    const tree = resolveGroupedTree(data, ['dept']);

    const key = getGroupKey(tree[0]);

    const tailKey = getGroupKey(tree[1]);

    const before = flattenGroupRows(tree, new Set([tailKey]));

    const snapshot = before.slice();

    const expanded = new Set([key, tailKey]);

    const opened = flattenGroupRows(tree, expanded);

    expect(opened).toHaveLength(data.length + 2);
    expect(opened.slice(1, 150001)).toEqual(data.slice(0, 150000));
    expect(before).toEqual(snapshot);
    expect(opened[150001]).toBe(tree[1]);
    expect(opened[opened.length - 1]).toBe(data[data.length - 1]);
  });

  it('批量展开按树顺序处理父子分组和尾行，与键顺序无关', () => {
    const data = Array.from({ length: 12000 }, (_, index) => ({
      id: String(index),
      dept: `dept${index % 100}`,
      city: `city${index % 7}`,
      amount: index,
    }));

    const tree = resolveGroupedTree(data, ['dept', 'city']);

    attachAggregates(tree, [{ prop: 'amount', aggregate: 'sum' }]);

    const keys = collectGroupKeys(tree);

    const expanded = new Set(keys);

    const collapsed = flattenGroupRows(tree, new Set(), true);

    const opened = flattenGroupRows(tree, expanded, true);

    const identify = (row) => [getRowId(row, 'id'), isGroupFooter(row)];

    expect(opened.filter(isGroupFooter)).toHaveLength(keys.length);
    expect(
      opened.filter((row) => !isGroupRow(row) && !isGroupFooter(row)),
    ).toHaveLength(data.length);
    expect(opened.map(identify)).toEqual(
      flattenGroupRows(tree, new Set(keys.slice().reverse()), true).map(
        identify,
      ),
    );
    expect(flattenGroupRows(tree, new Set(), true)).toEqual(collapsed);
    expect(
      flattenGroupRows(tree, new Set(keys.slice(3).reverse()), true).map(
        identify,
      ),
    ).toEqual(
      flattenGroupRows(tree, new Set(keys.slice(3)), true).map(identify),
    );
  });

  it('展开策略、标题和尾行切换复用分组树，字段变化才重新分组', async () => {
    const key = vi.fn((row) => row.dept);

    const wrapper = mountTable({
      data: rows,
      columns: [
        ...baseColumns,
        { prop: 'id', key: 'amount', aggregate: 'count' },
      ],
      groupBy: { key, defaultExpandAll: false },
    });

    await flush();

    key.mockClear();
    await wrapper.setProps({
      groupBy: { key, defaultExpandAll: true, label: () => 'custom' },
    });
    await flush();

    expect(key).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain('安');
    expect(wrapper.text()).toContain('custom');

    await wrapper.setProps({
      groupBy: { key, defaultExpandAll: true, footer: true },
    });
    await flush();

    expect(key).not.toHaveBeenCalled();
    expect(wrapper.findAll('.clarity-xtable--row-group-footer')).toHaveLength(
      3,
    );

    await wrapper.setProps({ groupBy: { key, footer: false } });
    await flush();

    expect(wrapper.find('.clarity-xtable--row-group-footer').exists()).toBe(
      false,
    );
    expect(key).not.toHaveBeenCalled();

    const nextKey = vi.fn((row) => row.city);

    await wrapper.setProps({ groupBy: { key: nextKey } });
    await flush();

    expect(nextKey).toHaveBeenCalledTimes(rows.length);
    wrapper.unmount();
  });

  it('resolveGroupSpec 识别字段、函数和关闭默认展开', () => {
    expect(resolveGroupSpec(null)).toBeNull();
    expect(resolveGroupSpec('dept').keys).toEqual(['dept']);
    expect(resolveGroupSpec(['dept', 'city']).keys).toEqual(['dept', 'city']);

    const spec = resolveGroupSpec({
      keys: 'dept',
      defaultExpandAll: false,
    });

    expect(spec.defaultExpandAll).toBe(false);
    expect(collectGroupKeys(resolveGroupedTree(rows, spec.keys)).length).toBe(
      3,
    );
  });

  it('分组头的 key 不走 rowKey', () => {
    const [group] = resolveGroupedTree(rows, ['dept']);

    expect(getRowId(group, 'id')).toBe(getGroupKey(group));
    expect(getRowId(group, () => 'same')).toBe(getGroupKey(group));
  });

  it('表格默认展开分组，点击分组头后收起其数据行', async () => {
    const wrapper = mountTable({
      data: rows,
      columns: [...baseColumns, { prop: 'dept', label: '部门', key: 'dept' }],
      groupBy: 'dept',
    });

    await flush();

    const groups = wrapper.findAll('tr.clarity-xtable--row-group');

    expect(groups).toHaveLength(3);
    expect(groups[0].findAll('td')).toHaveLength(1);
    expect(Number(groups[0].find('td').attributes('colspan'))).toBeGreaterThan(
      1,
    );
    expect(wrapper.text()).toContain('销售');
    expect(wrapper.text()).toContain('2');
    expect(wrapper.text()).toContain('安');
    expect(wrapper.text()).toContain('（空）');

    await groups[0].trigger('click');
    await flush();

    expect(wrapper.text()).not.toContain('安');
    expect(wrapper.text()).toContain('陈');
    expect(wrapper.emitted('group-expand-change')?.[0]?.[0]).toMatchObject({
      expanded: false,
    });

    wrapper.unmount();
  });

  it('defaultExpandAll 为 false 时只显示分组头', async () => {
    const wrapper = mountTable({
      data: rows,
      columns: baseColumns,
      groupBy: { key: 'dept', defaultExpandAll: false },
    });

    await flush();

    expect(wrapper.findAll('tr.clarity-xtable--row-group')).toHaveLength(3);
    expect(wrapper.findAll('tr.clarity-xtable--row')).toHaveLength(3);
    expect(wrapper.text()).not.toContain('安');

    wrapper.unmount();
  });

  it('拖拽分组时整组行一起移动，不能落入自己内部', () => {
    const tree = resolveGroupedTree(rows, ['dept']);

    const next = moveGroupBlock(rows, ['dept'], getGroupKey(tree[0]), {
      toKey: getGroupKey(tree[1]),
      insertAfter: true,
      rowKey: 'id',
    });

    const regrouped = resolveGroupedTree(next, ['dept']);

    expect(regrouped.map((node) => getGroupValue(node))).toEqual([
      '研发',
      '销售',
      '',
    ]);
    expect(getGroupChildren(regrouped[1]).map((row) => row.id)).toEqual([
      '1',
      '2',
    ]);

    const nested = resolveGroupedTree(rows, ['dept', 'city']);

    expect(
      moveGroupBlock(rows, ['dept', 'city'], getGroupKey(nested[0]), {
        toKey: getGroupKey(getGroupChildren(nested[0])[0]),
        insertAfter: true,
        rowKey: 'id',
      }),
    ).toBeNull();
  });

  it('开启行拖拽时分组头带拖拽手柄，点击手柄不收起分组', async () => {
    const wrapper = mountTable({
      data: rows,
      columns: baseColumns,
      groupBy: 'dept',
      rowDrag: true,
    });

    await flush();

    const group = wrapper.find('tr.clarity-xtable--row-group');

    expect(group.find('.clarity-xtable--drag-handle').exists()).toBe(true);

    await group.find('.clarity-xtable--drag-handle').trigger('click');
    await flush();

    expect(wrapper.text()).toContain('安');

    wrapper.unmount();
  });

  it('组头写入 sum，展开后在组尾追加小计行', () => {
    const data = [
      { id: '1', dept: '销售', amount: 10 },
      { id: '2', dept: '销售', amount: 30 },
      { id: '3', dept: '研发', amount: 5 },
    ];

    const tree = resolveGroupedTree(data, ['dept']);

    attachAggregates(tree, [{ prop: 'amount', aggregate: 'sum' }]);

    expect(getGroupAggregates(tree[0]).amount).toBe(40);
    expect(getGroupAggregates(tree[1]).amount).toBe(5);

    const collapsed = flattenGroupRows(tree, new Set(), true);

    expect(collapsed.some((row) => isGroupFooter(row))).toBe(false);

    const opened = flattenGroupRows(
      tree,
      new Set([getGroupKey(tree[0])]),
      true,
    );

    const footer = opened.find((row) => isGroupFooter(row));

    expect(getGroupAggregates(footer).amount).toBe(40);
    expect(opened.indexOf(footer)).toBe(opened.indexOf(tree[0]) + 3);
  });

  it('展开分组后表格显示组头合计和组尾小计', async () => {
    const wrapper = mountTable({
      data: [
        { id: '1', dept: '销售', amount: 10 },
        { id: '2', dept: '销售', amount: 30 },
      ],
      columns: [
        { prop: 'dept', label: '部门', key: 'dept' },
        { prop: 'amount', label: '金额', key: 'amount', aggregate: 'sum' },
      ],
      groupBy: { keys: 'dept', footer: true },
    });

    await flush();

    expect(wrapper.find('.clarity-xtable--row-group-footer').exists()).toBe(
      true,
    );
    expect(wrapper.text()).toContain('小计');
    expect(wrapper.text()).toContain('40');

    wrapper.unmount();
  });
});
