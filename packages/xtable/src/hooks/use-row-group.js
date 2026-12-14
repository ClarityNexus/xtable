import { shallowRef, computed, watch } from 'vue';
import {
  flattenLeafColumns,
  isGroupRow,
  isGroupFooter,
  getGroupKey,
  getGroupField,
  getGroupValue,
  getGroupCount,
  getRowLevel,
} from '@claritynexus/shared';
import { columnAggregates } from '../utils/aggregate';
import {
  resolveGroupSpec,
  flattenGroupRows,
  resolveGroupedTree,
  attachAggregates,
  collectGroupKeys,
  moveGroupBlock,
  moveRow,
  applyRowOrder,
} from '../utils/group';
import { useI18n } from './use-i18n';

/**
 * 依据分组规格与默认展开策略同步键集合，保留已见分组的手动展开状态
 * 更新内部展开状态
 * @param {{
 *   seenKeys: Set<string>,
 *   specKey: string,
 *   expandAll: boolean|null,
 *   expanded: import('vue').Ref<Array<string>>
 * }} state - 展开状态及规格签名缓存
 * @param {{
 *   keys: Array<string|((row: object) => string|number)>,
 *   defaultExpandAll: boolean,
 *   label: ((group: { key: *, rows: Array<object> }) => import('vue').VNodeChild)|null,
 *   emptyText: string|null,
 *   footer?: boolean
 * }} nextSpec - 当前分组规格
 * @param {Array<string>} all - 当前全部分组键
 */
function syncExpanded(state, nextSpec, all) {
  const signature = nextSpec.keys
    .map((key) => (typeof key === 'function' ? key.toString() : key))
    .join('|');

  const signatureChanged = signature !== state.specKey;

  const expandAllChanged = state.expandAll !== nextSpec.defaultExpandAll;

  state.specKey = signature;
  state.expandAll = nextSpec.defaultExpandAll;

  if (signatureChanged || expandAllChanged) {
    state.seenKeys.clear();
    state.expanded.value = nextSpec.defaultExpandAll ? all : [];
    all.forEach((key) => state.seenKeys.add(key));

    return;
  }

  const prev = new Set(state.expanded.value);

  state.expanded.value = all.filter((key) => {
    if (!state.seenKeys.has(key)) return nextSpec.defaultExpandAll;

    return prev.has(key);
  });
  all.forEach((key) => state.seenKeys.add(key));
}

/**
 * 根据筛选数据构建聚合分组树，维护展开视图并提供行与分组重排能力
 * @param {object} options - 表格属性、筛选结果、数据源与行键读取能力
 * @param {Record<string, *>} options.props - 分组、展开、列聚合与行键配置
 * @param {(event: string, ...args: Array<*>) => void} options.emit - 分组展开事件发送函数
 * @param {import('vue').Ref<Array<object>>} options.filteredData - 可写的筛选结果视图
 * @param {{
 *   data: Array<object>,
 *   total: number
 * }} options.dataSource - 可重排行顺序的数据源，业务行字段开放
 * @param {import('vue').Ref<(row: object) => string|number>} options.rowKeyFn - 行标识读取函数引用
 * @returns {{
 *   groupedData: import('vue').ComputedRef<Array<object>>,
 *   expandedGroupKeySet: import('vue').ComputedRef<Set<string>>,
 *   formatGroupLabel: (row: object) => import('vue').VNodeChild|{
 *     text: string,
 *     count: number
 *   },
 *   onGroupExpand: (row: object) => void,
 *   reorderRows: (fromKey: unknown, toKey: unknown, insertAfter: boolean) => boolean
 * }} 分组视图、展开状态、标签格式化与重排接口
 */
export function useRowGroup({
  props,
  emit,
  filteredData,
  dataSource,
  rowKeyFn,
}) {
  const { t } = useI18n();

  // --- 状态 ---
  const expanded = shallowRef([]);

  const groupedTree = shallowRef([]);

  // --- 派生 ---
  const spec = computed(() => resolveGroupSpec(props.groupBy));

  const groupKeys = computed((previous) => {
    const keys = spec.value?.keys || [];

    return previous &&
      previous.length === keys.length &&
      previous.every((key, index) => key === keys[index])
      ? previous
      : keys;
  });

  const expandedGroupKeySet = computed(
    () => new Set(props.expandedGroupKeys ?? expanded.value),
  );

  const withFooter = computed(() => spec.value?.footer === true);

  const groupedData = computed(() => {
    if (!groupKeys.value.length) return filteredData.value;

    return flattenGroupRows(
      groupedTree.value,
      expandedGroupKeySet.value,
      withFooter.value,
    );
  });

  const aggregateSpecs = computed(() =>
    columnAggregates(flattenLeafColumns(props.columns || [])),
  );

  const expandState = {
    seenKeys: new Set(),
    specKey: '',
    expandAll: null,
    expanded,
  };

  // --- 方法 ---
  /**
   * 为分组或尾行生成本地化标签，支持分组配置中的自定义标签函数
   * @param {object} row - 分组行
   * @returns {import('vue').VNodeChild|{
   *   text: string,
   *   count: number
   * }} 自定义标签、默认文本与计数对象或尾行文案
   */
  function formatGroupLabel(row) {
    if (isGroupFooter(row)) return t('clarity.xtable.group.subtotal');

    const current = spec.value;

    const raw = getGroupValue(row);

    const empty = raw == null || raw === '';

    const text = empty
      ? current?.emptyText || t('clarity.xtable.group.empty')
      : String(raw);

    if (current?.label) {
      return current.label({
        value: raw,
        field: getGroupField(row),
        count: getGroupCount(row),
        level: getRowLevel(row),
        key: getGroupKey(row),
        text,
        row,
      });
    }

    return { text, count: getGroupCount(row) };
  }

  /**
   * 切换分组展开键，更新非受控状态并发送展开事件
   * @param {object} row - 待切换的分组行
   */
  function onGroupExpand(row) {
    if (!isGroupRow(row)) return;

    const key = getGroupKey(row);

    const current = new Set(props.expandedGroupKeys ?? expanded.value);

    const nextExpanded = !current.has(key);

    if (nextExpanded) current.add(key);
    else current.delete(key);

    const list = [...current];

    if (props.expandedGroupKeys == null) expanded.value = list;

    emit('update:expandedGroupKeys', list);
    emit('group-expand-change', {
      row,
      expanded: nextExpanded,
      expandedGroupKeys: list,
    });
  }

  /**
   * 尝试移动整个分组块，并同步源数据与筛选视图的顺序
   * @param {*} fromKey - 源分组键
   * @param {*} toKey - 目标分组键
   * @param {boolean} insertAfter - 是否插入目标后方
   * @returns {boolean} 是否成功移动分组
   */
  function reorderGroup(fromKey, toKey, insertAfter) {
    const current = spec.value;

    if (!current) return false;

    const next = moveGroupBlock(
      filteredData.value || [],
      current.keys,
      fromKey,
      {
        toKey,
        insertAfter,
        rowKey: props.rowKey,
      },
    );

    if (!next) return false;

    applyRowOrder(dataSource.data, next);

    filteredData.value = next;

    return true;
  }

  /**
   * 优先重排分组块，否则移动普通行并同步源数据与筛选视图
   * @param {*} fromKey - 源行或分组键
   * @param {*} toKey - 目标行或分组键
   * @param {boolean} insertAfter - 是否插入目标后方
   * @returns {boolean} 是否成功重排
   */
  function reorderRows(fromKey, toKey, insertAfter) {
    if (reorderGroup(fromKey, toKey, insertAfter)) return true;

    const next = moveRow(filteredData.value || [], rowKeyFn.value, fromKey, {
      toKey,
      insertAfter,
    });

    if (!next) return false;

    applyRowOrder(dataSource.data, next);

    filteredData.value = next;

    return true;
  }

  // --- 侦听 ---
  watch(
    [filteredData, groupKeys, aggregateSpecs],
    ([rows, keys, specs]) => {
      if (!keys.length) {
        groupedTree.value = [];

        return;
      }

      const tree = resolveGroupedTree(rows || [], keys);

      attachAggregates(tree, specs);

      groupedTree.value = tree;
    },
    { immediate: true },
  );

  watch(
    [groupedTree, spec],
    ([tree, nextSpec]) => {
      if (!nextSpec || props.expandedGroupKeys != null) return;

      syncExpanded(expandState, nextSpec, collectGroupKeys(tree));
    },
    { immediate: true },
  );

  return {
    groupedData,
    expandedGroupKeySet,
    formatGroupLabel,
    onGroupExpand,
    reorderRows,
  };
}
