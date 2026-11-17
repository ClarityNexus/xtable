import { reactive, toRaw } from 'vue';
import {
  isRowMarkedEditable,
  setRowMarkedEditable,
  isRowKeepEditable,
  setRowKeepEditable,
  transferRowMeta,
  ensureRowInternalId,
  getRowInternalId,
  getRowLevel,
  setRowLevel,
  getRowTreeIndex,
  setRowTreeIndex,
  createGroupRow,
  isGroupRow,
  getGroupKey,
  getGroupChildren,
  getGroupAggregates,
  setGroupAggregates,
  createGroupFooterRow,
  isGroupFooter,
  isInternalRowProp,
} from '../../src/utils/row-meta';

describe('row-meta', () => {
  it('默认根层级不创建可迁移旁路表，已有子层级仍清零', () => {
    const root = Object.freeze({ id: 'root' });
    const next = { id: 'next' };

    setRowLevel(next, 2);
    expect(setRowLevel(root, 0)).toBe(root);
    expect(getRowLevel(root)).toBe(0);
    transferRowMeta(root, next);
    expect(getRowLevel(next)).toBe(2);

    const id = ensureRowInternalId(next);

    setRowMarkedEditable(next, true);
    setRowTreeIndex(next, '1.2');
    setRowLevel(next, 0);
    expect(getRowLevel(next)).toBe(0);
    expect(getRowInternalId(next)).toBe(id);
    expect(isRowMarkedEditable(next)).toBe(true);
    expect(getRowTreeIndex(next)).toBe('1.2');
    transferRowMeta(next, root);
    expect(getRowLevel(root)).toBe(0);
    expect(getRowInternalId(root)).toBe(id);
    expect(isRowMarkedEditable(root)).toBe(true);
  });

  it('默认层级容忍非法行，后续非默认层级仍可分配', () => {
    for (const row of [null, undefined, 1, 'row']) {
      expect(setRowLevel(row, 0)).toBe(row);
      expect(setRowLevel(row, 2)).toBe(row);
    }
    const row = Object.freeze({});

    setRowLevel(row, 0);
    setRowLevel(row, 3);
    expect(getRowLevel(row)).toBe(3);
    setRowLevel(row, 0);
    expect(getRowLevel(row)).toBe(0);
  });

  it('旁路读写 editable / keepEditable，不读取遗留行字段', () => {
    const row = { id: 'a', $v_editable: true, $v_keep_editable: true };

    expect(isRowMarkedEditable(row)).toBe(false);
    expect(isRowKeepEditable(row)).toBe(false);

    setRowMarkedEditable(row, true);
    setRowKeepEditable(row, true);
    expect(isRowMarkedEditable(row)).toBe(true);
    expect(isRowKeepEditable(row)).toBe(true);

    setRowMarkedEditable(row, false);
    expect(isRowMarkedEditable(row)).toBe(false);
    setRowKeepEditable(row, false);
    expect(isRowKeepEditable(row)).toBe(false);
  });

  it('transferRowMeta 在身份替换后保留编辑与树元数据', () => {
    const prev = { id: 'a' };
    const next = { id: 'a', name: 'n' };

    setRowMarkedEditable(prev, true);
    setRowLevel(prev, 2);
    setRowTreeIndex(prev, '1.2');
    transferRowMeta(prev, next);
    expect(isRowMarkedEditable(next)).toBe(true);
    expect(getRowLevel(next)).toBe(2);
    expect(getRowTreeIndex(next)).toBe('1.2');
  });

  it('ensureRowInternalId 写入旁路且不污染行字段', () => {
    const row = { name: 'x' };
    const id = ensureRowInternalId(row);

    expect(id).toBeTruthy();
    expect(row.$v_id).toBeUndefined();
    expect(getRowInternalId(row)).toBe(id);
    expect(ensureRowInternalId(row)).toBe(id);
  });

  it('响应式代理与原始行共享内部 id', () => {
    const row = reactive({});
    const id = ensureRowInternalId(row);

    expect(id.startsWith('$v_')).toBe(true);
    expect(ensureRowInternalId(toRaw(row))).toBe(id);
    expect(getRowInternalId(row)).toBe(id);
    expect(getRowInternalId(toRaw(row))).toBe(id);
  });

  it('内部 id 带前缀，不与数字业务 id 撞车', () => {
    const empty = {};
    const business = { id: 1 };
    const internal = ensureRowInternalId(empty);

    expect(internal.startsWith('$v_')).toBe(true);
    expect(internal).not.toBe(String(business.id));
    expect(internal).not.toBe('1');
  });

  it('忽略行上遗留 $v_id / $v_level / $v_index 字段', () => {
    const row = { $v_id: 'legacy', $v_level: 3, $v_index: '2.1' };

    expect(getRowInternalId(row)).toBeUndefined();
    expect(getRowLevel(row)).toBe(0);
    expect(getRowTreeIndex(row)).toBeUndefined();

    const id = ensureRowInternalId(row);

    setRowLevel(row, 3);
    setRowTreeIndex(row, '2.1');
    expect(getRowInternalId(row)).toBe(id);
    expect(getRowLevel(row)).toBe(3);
    expect(getRowTreeIndex(row)).toBe('2.1');
  });

  it('createGroupRow / footer 不写 $v_* 字段', () => {
    const leaf = { id: '1' };
    const group = createGroupRow({
      key: 'g:dept:销售',
      field: 'dept',
      value: '销售',
      count: 1,
      level: 0,
      children: [leaf],
    });

    expect(isGroupRow(group)).toBe(true);
    expect(getGroupKey(group)).toBe('g:dept:销售');
    expect(getGroupChildren(group)).toEqual([leaf]);
    expect(group.$v_group).toBeUndefined();
    expect(group.$v_groupChildren).toBeUndefined();

    setGroupAggregates(group, { amount: 10 });
    const footer = createGroupFooterRow(group);

    expect(isGroupFooter(footer)).toBe(true);
    expect(getGroupAggregates(footer).amount).toBe(10);
    expect(footer.$v_groupFooter).toBeUndefined();
  });

  it('isInternalRowProp 识别历史与透视内部键', () => {
    expect(isInternalRowProp('$v_id')).toBe(true);
    expect(isInternalRowProp('__cm_qdiff')).toBe(true);
    expect(isInternalRowProp('__vl')).toBe(true);
    expect(isInternalRowProp('region')).toBe(false);
  });
});
