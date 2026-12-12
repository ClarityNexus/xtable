import { shallowRef, computed } from 'vue';
import { getRowId } from '../utils/row';

/**
 * 合并受控与非受控选择，派生树半选、全选及表头半选状态
 * @param {object} options - 选择属性、可选行、树配置与行索引依赖
 * @param {object} options.props - 表格属性
 * @param {import('vue').Ref<Array<object>>} options.selectableRows - 当前视图可选行
 * @param {import('vue').Ref<boolean>} options.checkStrictly - 严格选择状态
 * @param {object} options.rowIndex - 行及父子关系索引
 * @returns {{
 *   uncontrolledCheckedRowKeys: import('vue').ShallowRef<Array<string|number>>,
 *   mergedCheckedRowKeys: import('vue').ComputedRef<Array<string|number>>,
 *   mergedCheckedKeySet: import('vue').ComputedRef<Set<string>>,
 *   mergedIndeterminateKeySet: import('vue').ComputedRef<Set<string>>,
 *   isIndeterminate: import('vue').ComputedRef<boolean>,
 *   isAllChecked: import('vue').ComputedRef<boolean>
 * }} 合并选择状态与表头选择状态
 */
export function useSelectionState({
  props,
  selectableRows,
  checkStrictly,
  rowIndex,
}) {
  // --- 状态 ---
  const uncontrolledCheckedRowKeys = shallowRef(
    props.defaultCheckedRowKeys ? [...props.defaultCheckedRowKeys] : [],
  );

  // --- 派生 ---
  const mergedCheckedRowKeys = computed(() => {
    const { checkedRowKeys } = props;

    if (checkedRowKeys !== null && checkedRowKeys !== undefined) {
      return checkedRowKeys;
    }

    return uncontrolledCheckedRowKeys.value;
  });

  const mergedCheckedKeySet = computed(() => {
    return new Set(mergedCheckedRowKeys.value.map(String));
  });

  const mergedIndeterminateKeySet = computed(() => {
    if (checkStrictly.value) return new Set();

    const parents = rowIndex.index.value.parentOf;

    const selectedKeys = mergedCheckedKeySet.value;

    if (parents.size === 0 || selectedKeys.size === 0) return new Set();

    const { rowKey } = props;

    const result = new Set();

    // 级联模式下祖先仅在全选时写入 selectedKeys；故「祖先且未选中」即为半选。
    // O(选中 × 深度)，避免对每个祖先再扫整棵子树。
    selectedKeys.forEach((key) => {
      let parent = parents.get(key);

      while (parent) {
        const parentKey = getRowId(parent, rowKey);

        const parentId = String(parentKey);

        if (!selectedKeys.has(parentId)) result.add(parentId);

        parent = parents.get(parentId) ?? parents.get(parentKey);
      }
    });

    return result;
  });

  // 表头全选语义对齐当前视图可选行（筛选/排序/展开后的顺序与范围）
  const selectableRowCount = computed(() => selectableRows.value.length);

  /** 当前视图可选行 key 集；筛选变更时重建，供交集计数复用 */
  const selectableKeySet = computed(() => {
    const { rowKey } = props;

    const keys = new Set();

    const rows = selectableRows.value;

    for (let i = 0; i < rows.length; i += 1) {
      keys.add(String(getRowId(rows[i], rowKey)));
    }

    return keys;
  });

  /**
   * 视图内已勾选数：遍历较小集合，避免表头每次都扫完整 selectableRows
   * （勾选少时 O(checked)；近全选时 O(selectable)，与旧实现同阶）
   */
  const selectableCheckedCount = computed(() => {
    const checked = mergedCheckedKeySet.value;

    const selectable = selectableKeySet.value;

    let count = 0;

    if (checked.size <= selectable.size) {
      checked.forEach((key) => {
        if (selectable.has(key)) count += 1;
      });
    } else {
      selectable.forEach((key) => {
        if (checked.has(key)) count += 1;
      });
    }

    return count;
  });

  const isIndeterminate = computed(() => {
    const total = selectableRowCount.value;

    const checked = selectableCheckedCount.value;

    const indeterminateSet = mergedIndeterminateKeySet.value;

    if (!checkStrictly.value && indeterminateSet.size > 0) {
      // 当前可选行已全部勾选时表头应为全选，而非半选
      if (total > 0 && checked === total) return false;

      return checked > 0 || indeterminateSet.size > 0;
    }

    return checked > 0 && checked < total;
  });

  const isAllChecked = computed(() => {
    const total = selectableRowCount.value;

    const checked = selectableCheckedCount.value;

    return total > 0 && checked === total;
  });

  return {
    uncontrolledCheckedRowKeys,
    mergedCheckedRowKeys,
    mergedCheckedKeySet,
    mergedIndeterminateKeySet,
    selectableKeySet,
    isIndeterminate,
    isAllChecked,
  };
}
