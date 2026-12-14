import { tryOnScopeDispose } from '@vueuse/core';
import { getColumnKey, getPropValue } from '@claritynexus/shared';
import { getColumnIndex } from '../utils/column-tree';
import { getRowId } from '../utils/row';

/**
 * 组合表头、行和单元格事件，协调选择、编辑、差异与列宽更新
 * @param {object} options - 表格事件及状态更新依赖
 * @param {Record<string, *>} options.props - 表格属性
 * @param {(event: string, ...args: Array<*>) => void} options.emit - 事件派发函数
 * @param {import('vue').Ref<boolean>} options.isVirtualScrollY - 纵向虚拟滚动状态
 * @param {import('vue').Ref<boolean>} options.isSingleSelection - 单选状态
 * @param {import('vue').Ref<Array<object>>} options.selectableRows - 可选行范围
 * @param {import('vue').ComputedRef<Set<string>>} [options.selectableKeySet] - 可选行 key 集（O(1) 点击判断）
 * @param {import('vue').Ref<Array<object>>} options.filteredData - 筛选结果
 * @param {{data: Array<object>}} [options.dataSource] - 完整数据源
 * @param {import('vue').Ref<Array<object>>} options.differenceSource - 修改行列表
 * @param {import('vue').Ref<object|undefined>} options.oldRow - 上一当前行，字段由业务数据源决定
 * @param {(row: object|null|undefined) => void} options.setCurrentRow - 当前行更新函数
 * @param {(row: object|null|undefined) => void} options.setCurrentEditingRow - 编辑行更新函数
 * @param {(row: object) => void} options.setDifferenceSource - 修改行登记函数
 * @param {(row: object, checked: boolean) => void} options.onRowCheck - 行勾选处理函数
 * @param {import('vue').Ref<Array<object>>} options.leafColumns - 叶子列配置
 * @param {(key: string, width: number) => void} options.commitColumnWidth - 拖拽列宽提交函数
 * @param {() => void} options.updateItemsSize - 虚拟行尺寸刷新函数
 * @returns {{
 *   onHeaderDragend: (newWidth: number, oldWidth: number, column: object, event: MouseEvent) => void,
 *   onHeaderClick: (column: object, event: MouseEvent) => void,
 *   onHeaderContextmenu: (column: object, event: MouseEvent) => void,
 *   onCellInteraction: (type: string, row: object, column: object, event: Event) => void,
 *   onCellClick: (row: object, column: object, event: MouseEvent) => void,
 *   onCellDblClick: (row: object, column: object, event: MouseEvent) => void,
 *   onCellContextmenu: (row: object, column: object, event: MouseEvent) => void,
 *   onCurrentChange: (row: object|null|undefined, oldRow: object|null|undefined) => void,
 *   onRowClick: (row: object, event: MouseEvent) => void,
 *   onRowDblClick: (row: object, event: MouseEvent) => void,
 *   onRowContextmenu: (row: object, event: MouseEvent) => void,
 *   onValuesChange: (value: unknown, prop: string, meta: object) => void
 * }} 表格事件处理函数集合
 */
export function useTableEvents({
  props,
  emit,
  isVirtualScrollY,
  isSingleSelection,
  selectableRows,
  selectableKeySet,
  filteredData,
  dataSource,
  differenceSource,
  oldRow,
  setCurrentRow,
  setCurrentEditingRow,
  setDifferenceSource,
  onRowCheck,
  leafColumns,
  commitColumnWidth,
  updateItemsSize,
}) {
  // --- 状态 ---
  let focusTimer;

  // --- 方法 ---
  /**
   * 延迟聚焦仍连接文档的单元格输入框，并在作用域销毁时取消定时器
   * @param {HTMLElement} cell - 目标单元格
   */
  function autoFocusCell(cell) {
    clearTimeout(focusTimer);

    focusTimer = setTimeout(() => {
      focusTimer = undefined;

      if (!document.contains(cell)) return;

      const inputEl = cell.querySelector('input,textarea');

      if (inputEl) inputEl.focus();
    }, 1);
  }

  /**
   * 将目标行设为单选模式的当前行
   * @param {object} row - 目标行
   */
  function setRadioRow(row) {
    setCurrentRow(row);
  }

  // --- 当前行事件 ---
  /**
   * 更新当前行并派发变更事件，虚拟滚动时使用状态保存的上一行
   * @param {object} current - 新当前行
   * @param {object} old - 事件传入的上一行
   */
  function onCurrentChange(current, old) {
    setCurrentRow(current);

    emit(
      'current-change',
      current,
      isVirtualScrollY.value ? oldRow.value : old,
    );
  }

  // --- 单元格事件 ---
  /**
   * 派发委托的单元格事件，编辑模式下安排输入框聚焦
   * @param {{
   *   row: object,
   *   column: object,
   *   cell: HTMLElement,
   *   event: Event,
   *   eventName: string
   * }} options - 单元格交互上下文，行和列配置保留业务扩展字段
   * @param {object} options.row - 行数据
   * @param {object} options.column - 列配置
   * @param {HTMLElement} options.cell - 单元格节点
   * @param {Event} options.event - 原始事件
   * @param {string} options.eventName - 待派发事件名
   */
  function onCellInteraction({ row, column, cell, event, eventName }) {
    emit(eventName, row, column, cell, event);
    if (props.editable) autoFocusCell(cell);
  }

  /**
   * 派发单元格单击事件
   * @param {object} row - 行数据
   * @param {object} column - 列配置
   * @param {HTMLElement} cell - 单元格节点
   * @param {MouseEvent} event - 原始单击事件
   */
  function onCellClick(row, column, cell, event) {
    emit('cell-click', row, column, cell, event);
  }

  /**
   * 派发单元格双击事件
   * @param {object} row - 行数据
   * @param {object} column - 列配置
   * @param {HTMLElement} cell - 单元格节点
   * @param {MouseEvent} event - 原始双击事件
   */
  function onCellDblClick(row, column, cell, event) {
    emit('cell-dblclick', row, column, cell, event);
  }

  /**
   * 派发单元格上下文菜单事件
   * @param {object} row - 行数据
   * @param {object} column - 列配置
   * @param {HTMLElement} cell - 单元格节点
   * @param {MouseEvent} event - 原始上下文菜单事件
   */
  function onCellContextmenu(row, column, cell, event) {
    emit('cell-contextmenu', row, column, cell, event);
  }

  // --- 表头事件 ---
  /**
   * 派发表头单击事件
   * @param {object} column - 列配置
   * @param {MouseEvent} event - 原始单击事件
   */
  function onHeaderClick(column, event) {
    emit('header-click', column, event);
  }

  /**
   * 派发表头上下文菜单事件
   * @param {object} column - 列配置
   * @param {MouseEvent} event - 原始上下文菜单事件
   */
  function onHeaderContextmenu(column, event) {
    emit('header-contextmenu', column, event);
  }

  /**
   * 保存拖拽列宽，刷新虚拟行尺寸并派发表头拖拽结束事件
   * @param {number} newWidth - 新列宽
   * @param {number} oldWidth - 原列宽
   * @param {object} column - 目标列配置
   * @param {MouseEvent} event - 拖拽结束事件
   */
  function onHeaderDragend(newWidth, oldWidth, column, event) {
    const fallbackIndex = Math.max(
      0,
      getColumnIndex(leafColumns.value, column),
    );

    const columnKey = getColumnKey(column, fallbackIndex);

    commitColumnWidth(columnKey, newWidth);

    if (isVirtualScrollY.value) updateItemsSize();

    emit('header-dragend', newWidth, oldWidth, column, event);
  }

  // --- 行事件 ---
  /**
   * 派发行单击事件，并按可选性和编辑触发模式更新选择与编辑行
   * @param {object} row - 目标行
   * @param {object} column - 事件所在列
   * @param {MouseEvent} event - 原始单击事件
   */
  function onRowClick(row, column, event) {
    emit('row-click', row, column, event);

    if (props.rowSelection) {
      const { rowKey } = props;

      const rowId = String(getRowId(row, rowKey));

      const isSelectable = selectableKeySet
        ? selectableKeySet.value.has(rowId)
        : selectableRows.value.some(
            (target) => String(getRowId(target, rowKey)) === rowId,
          );

      if (isSelectable) {
        if (isSingleSelection.value) {
          setRadioRow(row);
        } else {
          // 统一入口：所有模式均走 onRowCheck，
          // 不传 selected，由 onRowCheck 内部根据当前 key Set 自动取反
          onRowCheck(row, { event });
        }
      }
    }

    if (
      ['CLICK', 'CLICK_ALL'].includes(props.editable) &&
      !getPropValue(props.readonly, row)
    ) {
      setCurrentEditingRow(row);
    }
  }

  /**
   * 派发行双击事件，并在双击编辑模式下启用非只读行编辑
   * @param {object} row - 目标行
   * @param {object} column - 事件所在列
   * @param {MouseEvent} event - 原始双击事件
   */
  function onRowDblClick(row, column, event) {
    emit('row-dblclick', row, column, event);

    if (
      ['DBLCLICK', 'DBLCLICK_ALL'].includes(props.editable) &&
      !getPropValue(props.readonly, row)
    ) {
      setCurrentEditingRow(row);
    }
  }

  /**
   * 派发行上下文菜单事件
   * @param {object} row - 目标行
   * @param {object} column - 事件所在列
   * @param {MouseEvent} event - 原始上下文菜单事件
   */
  function onRowContextmenu(row, column, event) {
    emit('row-contextmenu', row, column, event);
  }

  // --- 编辑值变更 ---
  /**
   * 登记修改行，并派发包含字段、行索引及当前数据范围的值变更事件
   * @param {*} value - 已提交的字段值，保留以匹配编辑回调签名
   * @param {string} field - 已修改字段
   * @param {object} context - 编辑行上下文
   * @param {object} context.row - 已更新行对象
   * @param {number} context.$index - 展示行索引
   */
  function onValuesChange(value, field, { row, $index }) {
    setDifferenceSource(row);
    emit('data-change', dataSource?.data ?? filteredData.value);
    emit(
      'values-change',
      { $prop: field, $index, ...row },
      filteredData.value,
      differenceSource.value,
    );
  }

  tryOnScopeDispose(() => {
    clearTimeout(focusTimer);
    focusTimer = undefined;
  });

  return {
    onHeaderDragend,
    onHeaderClick,
    onHeaderContextmenu,
    onCellInteraction,
    onCellClick,
    onCellDblClick,
    onCellContextmenu,
    onCurrentChange,
    onRowClick,
    onRowDblClick,
    onRowContextmenu,
    onValuesChange,
  };
}
