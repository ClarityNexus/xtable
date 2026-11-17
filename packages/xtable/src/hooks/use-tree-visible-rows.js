import { shallowRef, computed, toRaw, watch } from 'vue';
import { flattenTreeByExpanded, patchExpandedFlat } from '../utils/tree';

/**
 * 维护树展开后的可见平铺行（有 rowIndex 时走增量 patch，否则同步 flatten）
 * @param {object} options - 展开与索引依赖
 * @param {Record<string, *>} options.props - 表格属性
 * @param {import('vue').Ref<Array<object>>} options.filteredData - 筛选排序结果
 * @param {import('vue').Ref<Array<string|number>>} options.expandRows - 展开行标识
 * @param {import('vue').Ref<string>} options.childrenKey - 子节点字段
 * @param {{ index: import('vue').ShallowRef<{
 *   hasTree?: boolean,
 *   parentOf?: Map<object, object|null>,
 *   byKey?: Map<string|number, object>
 * }> }|null|undefined} options.rowIndex - 行与树结构索引（读 `index.value.*`）
 * @returns {{
 *   treeFlattenedData: import('vue').ComputedRef<Array<object>>,
 *   visibleFlat: import('vue').ShallowRef<Array<object>>,
 *   invalidateTreeFlatten: () => void,
 *   retargetVisibleRow: (prev: object, next: object) => void,
 *   bindPagedData: (paged: import('vue').ComputedRef<Array<object>>) => void
 * }} 可见行视图与重建接口；pagedData 经 bindPagedData 注入
 */
export function useTreeVisibleRows({
  props,
  filteredData,
  expandRows,
  childrenKey,
  rowIndex,
}) {
  // --- 状态 ---
  const visibleFlat = shallowRef([]);

  const treeStructureEpoch = shallowRef(0);

  let builtFrom = null;

  let builtTree = false;

  let prevExpanded = new Set();

  let builtEpoch = 0;

  let flatPosRows = null;

  let flatPos = null;

  /** @type {import('vue').ComputedRef<Array<object>>|null} */
  let pagedDataRef = null;

  // --- 派生 ---
  const treeFlattenedData = computed(() => {
    if (rowIndex) return visibleFlat.value;

    const data = filteredData.value;

    if (!props.treeProps) return data;

    const cKey = childrenKey.value;

    let hasTreeData = false;

    for (let i = 0; i < data.length; i += 1) {
      const kids = data[i]?.[cKey];

      if (Array.isArray(kids) && kids.length > 0) {
        hasTreeData = true;
        break;
      }
    }

    if (!hasTreeData) return data;

    return flattenTreeByExpanded(
      data,
      cKey,
      new Set(expandRows.value),
      props.rowKey,
    );
  });

  // --- 方法 ---
  /**
   * 绑定分页结果，供 retarget 同步当前页数组中的行引用
   * @param {import('vue').ComputedRef<Array<object>>} paged - 分页行
   */
  function bindPagedData(paged) {
    pagedDataRef = paged;
  }

  /**
   * 强制按当前展开键重建树可见平铺（子行替换且展开键未变时使用）
   */
  function invalidateTreeFlatten() {
    treeStructureEpoch.value += 1;
  }

  /**
   * 按原始对象身份替换已平铺的可见行，避免重建树展开列表
   * @param {object} prev - 被替换的行对象或代理
   * @param {object} next - 新行对象
   */
  function retargetVisibleRow(prev, next) {
    const rows = visibleFlat.value;

    const pagedRows = pagedDataRef?.value;

    if (pagedRows && pagedRows !== rows) {
      const pageIndex = pagedRows.findIndex(
        (row) => toRaw(row) === toRaw(prev),
      );

      if (pageIndex !== -1) pagedRows[pageIndex] = next;
    }

    if (flatPosRows !== rows) {
      const map = new Map();

      for (let i = 0; i < rows.length; i += 1) {
        map.set(toRaw(rows[i]), i);
      }

      flatPosRows = rows;
      flatPos = map;
    }

    const previous = toRaw(prev);

    const index = flatPos.get(previous);

    if (index == null) return;

    const copy = rows.slice();

    copy[index] = next;
    flatPos.delete(previous);
    flatPos.set(toRaw(next), index);
    flatPosRows = copy;
    visibleFlat.value = copy;
  }

  /**
   * 在同源树结构上按展开键增减 patch 可见平铺
   * @param {Set<string|number>} expanded - 当前展开键
   * @param {string} cKey - 子节点字段
   * @param {{ parentOf: Map<object, object|null>, byKey: Map<string|number, object> }} bag - 行索引袋
   */
  function applyExpandDelta(expanded, cKey, bag) {
    const removed = [];

    const added = [];

    prevExpanded.forEach((key) => {
      if (!expanded.has(key)) removed.push(key);
    });

    expanded.forEach((key) => {
      if (!prevExpanded.has(key)) added.push(key);
    });

    if (removed.length === 0 && added.length === 0) return;

    visibleFlat.value = patchExpandedFlat(visibleFlat.value, removed, added, {
      expanded,
      childrenKey: cKey,
      rowKey: props.rowKey,
      parentOf: bag.parentOf,
      byKey: bag.byKey,
    });

    prevExpanded = expanded;
  }

  // --- 侦听 ---
  if (rowIndex) {
    watch(
      [() => filteredData.value, expandRows, treeStructureEpoch],
      ([data]) => {
        const expanded = new Set(expandRows.value || []);

        const epoch = treeStructureEpoch.value;

        /**
         * 保存新建的可见行列表及其来源、树模式和展开快照
         * @param {Array<object>} rows - 可见行列表
         * @param {boolean} tree - 是否按树展开状态构建
         */
        const reset = (rows, tree) => {
          visibleFlat.value = rows;
          builtFrom = data;
          builtTree = tree;
          prevExpanded = expanded;
          builtEpoch = epoch;
        };

        if (!props.treeProps || !data) {
          reset(data || [], false);

          return;
        }

        const cKey = childrenKey.value;

        const bag = rowIndex.index.value;

        if (!bag.hasTree) {
          reset(data, false);

          return;
        }

        if (builtFrom !== data || !builtTree || builtEpoch !== epoch) {
          reset(
            flattenTreeByExpanded(data, cKey, expanded, props.rowKey),
            true,
          );

          return;
        }

        applyExpandDelta(expanded, cKey, bag);
      },
      { immediate: true },
    );
  }

  return {
    treeFlattenedData,
    visibleFlat,
    invalidateTreeFlatten,
    retargetVisibleRow,
    bindPagedData,
  };
}
