import { getRowId } from '../utils/row';

/**
 * 组合全选与取消全选操作，应用可选性、树级联和加载状态约束
 * @param {object} options - 选择列、选择状态、索引及更新方法依赖
 * @param {Record<string, *>} options.props - 表格属性
 * @param {(event: string, ...args: Array<*>) => void} options.emit - 事件派发函数
 * @param {import('vue').Ref<object>} options.selectionColumn - 选择列配置
 * @param {import('vue').Ref<Array<object>>} options.selectableRows - 当前视图可选行
 * @param {import('vue').Ref<boolean>} options.isAllChecked - 全选状态
 * @param {import('vue').Ref<boolean>} options.isIndeterminate - 表头半选状态
 * @param {(keys: Array<string|number>, checked: boolean) => Array<string|number>} options.cascadeKeys - 选择标识级联函数
 * @param {(keys: Array<string|number>) => void} options.doUpdateCheckedRowKeys - 选择标识更新函数
 * @param {() => Map<string, object>} options.getKeyRowMap - 行对象映射查询函数
 * @param {(keys: Array<string|number>) => Array<object>} options.collectSelectedRows - 已选行收集函数
 * @param {import('vue').Ref<Array>} options.mergedCheckedRowKeys - 合并后的选择标识
 * @returns {{
 *   doCheckAll: () => void,
 *   doUncheckAll: () => void,
 *   toggleAllSelection: (selected?: boolean) => void
 * }} 全选、取消全选与切换接口
 */
export function createSelectionAll({
  props,
  emit,
  selectionColumn,
  selectableRows,
  isAllChecked,
  isIndeterminate,
  cascadeKeys,
  doUpdateCheckedRowKeys,
  getKeyRowMap,
  collectSelectedRows,
  mergedCheckedRowKeys,
}) {
  /**
   * 选中索引中的全部可选行并派发全选与选择变更事件
   */
  function doCheckAll() {
    const { value: column } = selectionColumn;

    if (!column || props.loading) return;

    const { rowKey: rowKeyProp } = props;

    const keysToCheck = selectableRows.value.map((row) =>
      getRowId(row, rowKeyProp),
    );

    const currentKeys = mergedCheckedRowKeys.value.map(String);

    const newKeys = cascadeKeys(currentKeys, keysToCheck, true);

    doUpdateCheckedRowKeys({ keys: newKeys, action: 'checkAll' });

    const rowMap = getKeyRowMap();

    const keySet = new Set(newKeys);

    const selection = collectSelectedRows(keySet, rowMap);

    emit('select-all', selection);
    emit('selection-change', selection);
  }

  /**
   * 取消索引中可选行的勾选，并派发全选与选择变更事件
   */
  function doUncheckAll() {
    const { value: column } = selectionColumn;

    if (!column || props.loading) return;

    const { rowKey: rowKeyProp } = props;

    const keysToUncheck = selectableRows.value.map((row) =>
      getRowId(row, rowKeyProp),
    );

    const currentKeys = mergedCheckedRowKeys.value.map(String);

    const newKeys = cascadeKeys(currentKeys, keysToUncheck, false);

    doUpdateCheckedRowKeys({ keys: newKeys, action: 'uncheckAll' });

    const rowMap = getKeyRowMap();

    const keySet = new Set(newKeys);

    const selection = collectSelectedRows(keySet, rowMap);

    emit('select-all', selection);
    emit('selection-change', selection);
  }

  /**
   * 按明确目标或表头半选策略切换全部选择
   * @param {boolean|undefined} selected - 指定选择状态，未指定时切换
   */
  function toggleAllSelection(selected) {
    let target;

    if (selected !== undefined) {
      target = selected;
    } else if (isIndeterminate.value && props.selectOnIndeterminate === false) {
      target = false;
    } else {
      target = !isAllChecked.value;
    }

    if (target) {
      doCheckAll();
    } else {
      doUncheckAll();
    }
  }

  return { doCheckAll, doUncheckAll, toggleAllSelection };
}
