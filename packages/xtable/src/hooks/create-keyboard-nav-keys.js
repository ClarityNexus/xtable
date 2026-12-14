import { nextTick } from 'vue';
import {
  EXPAND_KEY,
  getColumnKey,
  getPropValue,
  getCssVariable,
  isGroupRow,
} from '@claritynexus/shared';
import { getRowId } from '../utils/row';
import { cellCoversSpanPosition, closestTableCell } from '../utils/cell';

/** 应保留原生输入行为的表单与可编辑元素选择器 */
const FIELD_SELECTOR = 'input, textarea, select, [contenteditable="true"]';

/** 应保留原生激活行为的按钮与链接选择器 */
const BUTTON_SELECTOR = 'button, a, [role="button"]';

/**
 * 键盘导航按键控制：游走、激活、编辑内导航与事件分发
 * @param {object} options - 控制依赖
 * @param {Record<string, *>} options.props - 表格属性
 * @param {import('vue').Ref<HTMLElement|null>} options.tableElRef - 表格根节点
 * @param {import('vue').Ref<HTMLElement|null>} options.bodyWrapperRef - 表体容器
 * @param {ReturnType<typeof import('./create-keyboard-nav-focus').createKeyboardNavFocus>} options.focus - 焦点模型
 * @param {ReturnType<typeof import('./create-keyboard-nav-reveal').createKeyboardNavReveal>} options.reveal - 揭示面
 * @param {import('vue').Ref<boolean>} options.singleSelection - 单选模式
 * @param {import('vue').Ref<Array<object>>} options.selectableRows - 可选行范围
 * @param {import('vue').Ref<string>} options.childrenKey - 子节点字段名
 * @param {import('vue').Ref<string>} options.hasChildrenKey - 懒加载标记字段
 * @param {import('vue').Ref<number>} options.firstDataColumnIndex - 首个数据列位置
 * @param {(row: object, checked: boolean) => void} options.onRowCheck - 行勾选
 * @param {(row: object|null|undefined) => void} options.setCurrentRow - 当前行更新
 * @param {(row: object|null|undefined) => void} options.setCurrentEditingRow - 编辑行更新
 * @param {(row: object, expanded: boolean) => void} options.onExpandChange - 树/展开列切换
 * @param {(group: object, expanded: boolean) => void} options.onGroupExpand - 分组展开切换
 * @returns {{
 *   focusAt: (row: number, key: string) => void,
 *   revealAt: (row: number, key: string) => void,
 *   onKeydown: (event: KeyboardEvent) => void,
 *   onFocusIn: (event: FocusEvent) => void
 * }} 公开定位与事件处理
 */
export function createKeyboardNavKeys({
  props,
  tableElRef,
  bodyWrapperRef,
  focus,
  reveal,
  singleSelection,
  selectableRows,
  childrenKey,
  hasChildrenKey,
  firstDataColumnIndex,
  onRowCheck,
  setCurrentRow,
  setCurrentEditingRow,
  onExpandChange,
  onGroupExpand,
}) {
  const {
    activeRow,
    activeColumnKey,
    enabled,
    leafColumns,
    rows,
    columnIndexOf,
    position,
    syncFromTarget,
  } = focus;

  const { revealAndFocus, findVisibleFocusCell } = reveal;

  // --- 方法 ---
  /**
   * 将行列坐标限制在数据范围内，保存活动单元格并聚焦
   * @param {number} rowIndex - 目标展示行索引
   * @param {number} columnIndex - 目标叶子列索引
   */
  function moveTo(rowIndex, columnIndex) {
    const list = rows();

    const cols = leafColumns();

    if (!list.length || !cols.length) return;

    const row = Math.max(0, Math.min(list.length - 1, rowIndex));

    const col = Math.max(0, Math.min(cols.length - 1, columnIndex));

    activeRow.value = row;
    activeColumnKey.value = getColumnKey(cols[col], col);
    revealAndFocus(row, col);
  }

  /**
   * 按行列增量移动焦点，支持横向跨行并阻止越过行范围
   * @param {number} deltaRow - 行增量
   * @param {number} deltaCol - 列增量
   * @param {boolean} wrap - 是否允许列边界跨行
   */
  function moveBy(deltaRow, deltaCol, wrap) {
    if (activeRow.value < 0) {
      moveTo(0, 0);

      return;
    }

    let { row, col } = position();

    if (col < 0) col = 0;

    const cols = leafColumns();

    const list = rows();

    row += deltaRow;
    col += deltaCol;

    if (wrap && deltaCol) {
      if (col >= cols.length) {
        col = 0;
        row += 1;
      }

      if (col < 0) {
        col = cols.length - 1;
        row -= 1;
      }
    }

    if (row < 0 || row >= list.length) return;

    moveTo(row, col);
  }

  /**
   * 根据表体高度与主题行高估算翻页键的行移动步长
   * @returns {number} 至少为一行的移动步长
   */
  function pageRows() {
    const scrollEl = bodyWrapperRef.value;

    const height = scrollEl?.clientHeight || 0;

    const root = tableElRef.value;

    const raw = root ? getCssVariable(root, '--clarity-xtable-row-height') : '';

    const rowHeight = parseInt(raw, 10) || 45;

    return Math.max(1, Math.floor(height / rowHeight) - 1);
  }

  /**
   * 按行标识判断目标是否属于可选行范围
   * @param {object} row - 目标行
   * @returns {boolean} 是否可选
   */
  function isSelectable(row) {
    const { rowKey } = props;

    return selectableRows.value.some(
      (target) => getRowId(target, rowKey) === getRowId(row, rowKey),
    );
  }

  /**
   * 判断活动单元格是否是具有子节点的首个数据列树单元格
   * @param {object} row - 活动行
   * @param {object} column - 活动列
   * @returns {boolean} 是否允许树展开交互
   */
  function isTreeCell(row, column) {
    if (!row || isGroupRow(row) || !column) return false;

    const index = columnIndexOf(activeColumnKey.value);

    if (index !== firstDataColumnIndex.value) return false;

    const kids = row[childrenKey.value];

    return (
      row[hasChildrenKey.value] === true ||
      (Array.isArray(kids) && kids.length > 0)
    );
  }

  /**
   * 根据活动行列及按键触发分组展开、行展开、编辑或行选择
   * @param {string} key - 激活按键，通常为 Enter 或空格
   */
  function activate(key) {
    const row = rows()[activeRow.value];

    if (!row) {
      moveTo(0, 0);

      return;
    }

    const column = leafColumns()[columnIndexOf(activeColumnKey.value)];

    if (isGroupRow(row)) {
      onGroupExpand?.(row);

      return;
    }

    if (column?.type === EXPAND_KEY) {
      onExpandChange?.(row);

      return;
    }

    if (
      key === 'Enter' &&
      props.editable &&
      !getPropValue(props.readonly, row)
    ) {
      setCurrentEditingRow(row);
      nextTick(() => {
        const root = tableElRef.value;

        const focused = closestTableCell(document.activeElement);

        const cell =
          root?.contains(focused) &&
          cellCoversSpanPosition(focused, activeRow.value, position().col, {
            useFragment: false,
          })
            ? focused
            : root?.querySelector('td.clarity-xtable--body-cell-focused');

        cell?.querySelector(FIELD_SELECTOR)?.focus();
      });

      return;
    }

    if (key === ' ' && props.rowSelection && isSelectable(row)) {
      if (singleSelection.value) setCurrentRow(row);
      else onRowCheck(row, {});

      return;
    }

    if (key === 'Enter' && isTreeCell(row, column)) onExpandChange?.(row);
  }

  /**
   * 处理编辑控件内的退出、换行及 Tab 焦点导航，并保留其他输入键
   * @param {KeyboardEvent} event - 键盘事件
   * @returns {boolean} 事件是否来自编辑控件
   */
  function handleTypingKey(event) {
    if (!event.target?.closest?.(FIELD_SELECTOR)) return false;

    if (event.key === 'Escape') {
      event.preventDefault();
      revealAndFocus(activeRow.value, Math.max(0, position().col));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      moveBy(1, 0, false);
    } else if (event.key === 'Tab') {
      event.preventDefault();
      moveBy(0, event.shiftKey ? -1 : 1, true);
    }

    return true;
  }

  /**
   * 处理方向键移动及 Ctrl 或 Meta 修饰的行列边界跳转
   * @param {KeyboardEvent} event - 键盘事件
   * @returns {boolean} 是否已处理方向键
   */
  function handleArrowKey(event) {
    const { row, col } = position();

    const lastColumn = leafColumns().length - 1;

    const jump = event.ctrlKey || event.metaKey;

    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      if (jump) moveTo(row, 0);
      else moveBy(0, -1, false);

      return true;
    }

    if (event.key === 'ArrowRight') {
      event.preventDefault();
      if (jump) moveTo(row, lastColumn);
      else moveBy(0, 1, false);

      return true;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (jump) moveTo(0, col);
      else moveBy(-1, 0, false);

      return true;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (jump) moveTo(rows().length - 1, col);
      else moveBy(1, 0, false);

      return true;
    }

    return false;
  }

  /**
   * 处理 PageUp 与 PageDown，按视口估算步长移动活动行
   * @param {KeyboardEvent} event - 键盘事件
   * @param {number} row - 当前行索引
   * @param {number} col - 当前列索引
   * @returns {boolean} 是否已处理翻页键
   */
  function handlePageKey(event, row, col) {
    if (event.key !== 'PageDown' && event.key !== 'PageUp') return false;

    event.preventDefault();

    const step = pageRows();

    const nextRow = row + (event.key === 'PageDown' ? step : -step);

    moveTo(nextRow, Math.max(0, col));

    return true;
  }

  /**
   * 处理 Tab、Home、End 与翻页键的跨行及边界导航
   * @param {KeyboardEvent} event - 键盘事件
   * @returns {boolean} 是否已处理导航键
   */
  function handleEdgeKey(event) {
    const { row, col } = position();

    const lastColumn = leafColumns().length - 1;

    const jump = event.ctrlKey || event.metaKey;

    if (event.key === 'Tab') {
      event.preventDefault();
      moveBy(0, event.shiftKey ? -1 : 1, true);

      return true;
    }

    if (event.key === 'Home') {
      event.preventDefault();
      if (jump) moveTo(0, 0);
      else moveTo(Math.max(0, row), 0);

      return true;
    }

    if (event.key === 'End') {
      event.preventDefault();
      if (jump) moveTo(rows().length - 1, lastColumn);
      else moveTo(Math.max(0, row), lastColumn);

      return true;
    }

    return handlePageKey(event, row, col);
  }

  /**
   * 分派表格键盘事件，保留编辑控件与按钮原生行为
   * @param {KeyboardEvent} event - 键盘事件
   */
  function onKeydown(event) {
    if (!enabled.value) return;

    const root = tableElRef.value;

    if (!root?.contains(event.target)) return;

    if (handleTypingKey(event) || event.altKey) return;

    const activating = event.key === ' ' || event.key === 'Enter';

    if (activating && event.target?.closest?.(BUTTON_SELECTOR)) return;

    if (activeRow.value < 0) syncFromTarget(event.target);

    if (handleArrowKey(event) || handleEdgeKey(event)) return;

    if (!activating) return;

    event.preventDefault();
    activate(event.key);
  }

  /**
   * 启用键盘导航时同步进入表格的 DOM 焦点位置
   * @param {FocusEvent} event - 焦点进入事件
   */
  function onFocusIn(event) {
    if (!enabled.value) return;

    syncFromTarget(event.target);
  }

  /**
   * 按展示行索引和列标识聚焦指定单元格
   * @param {number} row - 展示行索引
   * @param {string} key - 列标识
   */
  function focusAt(row, key) {
    if (!enabled.value) return;

    const col = columnIndexOf(key);

    if (col < 0) return;

    // 指针选区：单元格已在视口内时只防滚聚焦，避免 moveTo→scrollY 把行置顶。
    const visible = findVisibleFocusCell(row, col, key);

    if (visible) {
      activeRow.value = row;
      activeColumnKey.value = key;
      visible.focus({ preventScroll: true });

      return;
    }

    moveTo(row, col);
  }

  /**
   * 按展示行索引和列标识显示单元格，不改变 DOM 焦点
   * @param {number} row - 展示行索引
   * @param {string} key - 列标识
   */
  function revealAt(row, key) {
    const col = columnIndexOf(key);

    if (col < 0 || row < 0 || row >= rows().length) return;

    revealAndFocus(row, col, false);
  }

  return { focusAt, revealAt, onKeydown, onFocusIn };
}
