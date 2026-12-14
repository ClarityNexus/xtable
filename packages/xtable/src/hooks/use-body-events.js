import { computed, onBeforeUnmount } from 'vue';
import { getPropValue } from '@claritynexus/shared';
import {
  closestTableCell,
  closestBodyRow,
  resolveColumnKey,
  resolveOwnerRowKey,
  resolveRowDataIndex,
  resolveRowKey,
} from '../utils/cell';
import { buildColumnKeyMap } from '../utils/column-tree';
import {
  isCellInEditMode,
  resolveColumnTriggers,
} from '../utils/edit-handlers';
import { getTrimStringValue } from '../utils/get';
import { createBodyCellTooltip } from './create-body-cell-tooltip';

/** 表体委托维护的行悬停状态类 */
const HOVER_CLASS = 'clarity-xtable--row-hover';

/**
 * 在表体委托行与单元格事件，管理溢出提示、悬停及失焦去空格提交
 * @param {object} options - 表体属性、索引及编辑事件依赖
 * @param {Record<string, *>} options.props - 表格属性
 * @param {(event: string, ...args: Array<*>) => void} options.emit - 事件派发函数
 * @param {{ index: import('vue').ShallowRef<{ byKey: Map<string|number, object> }> }} options.rowIndex - 行标识索引（读 `index.value.byKey`）
 * @param {import('vue').Ref<Array<object>>} options.allLeafColumns - 叶子列配置
 * @param {(row: object, event: MouseEvent) => void} options.onRowClick - 行单击处理函数
 * @param {(row: object, event: MouseEvent) => void} options.onRowDblClick - 行双击处理函数
 * @param {(row: object, event: MouseEvent) => void} options.onRowContextmenu - 行上下文菜单处理函数
 * @param {(type: string, row: object, column: object, event: Event) => void} options.onCellInteraction - 单元格交互处理函数
 * @param {(value: unknown, prop: string, meta: object) => void} options.onValuesChange - 编辑值变更处理函数
 * @param {(
 *   row: object,
 *   prop: string,
 *   value: unknown,
 *   options?: { deferIdentity?: boolean }
 * ) => object} options.replaceRowValue - 单元格更新；无 defer 时会 flush 延迟身份
 * @param {(row: object, prop: string) => Promise<boolean>} options.validateCell - 去空格提交后的字段校验
 * @param {object} [options.appContext] - 组件实例应用上下文（由管线 setup 一次解析后下传，供溢出提示 Popper）
 * @returns {{
 *   onTbodyMouseover: (event: MouseEvent) => void,
 *   onTbodyMouseenter: (event: MouseEvent) => void,
 *   onTbodyMouseleave: (event: MouseEvent) => void,
 *   onTbodyClick: (event: MouseEvent) => void,
 *   onTbodyDblclick: (event: MouseEvent) => void,
 *   onTbodyContextmenu: (event: MouseEvent) => void,
 *   onTbodyFocusout: (event: FocusEvent) => void
 * }} 表体 DOM 事件处理函数集合
 */
export function useBodyEvents({
  props,
  emit,
  rowIndex,
  allLeafColumns,
  onRowClick,
  onRowDblClick,
  onRowContextmenu,
  onCellInteraction,
  onValuesChange,
  replaceRowValue,
  validateCell,
  appContext,
}) {
  // --- 状态 ---
  let lastHoveredTrEl = null;

  let lastEnteredTdEl = null;

  const popperApp = { appContext };

  let pendingHoverKey;

  let hoverScheduled = false;

  /**
   * @returns {Map<string, object>} 行键 → 行
   */
  function getRowKeyMap() {
    return rowIndex.index.value.byKey;
  }

  // --- 派生 ---
  const columnKeyMap = computed(() => buildColumnKeyMap(allLeafColumns.value));

  const { showCellTooltip, hideCellTooltip } = createBodyCellTooltip({
    props,
    popperApp,
    getColumnKeyMap: () => columnKeyMap.value,
    getRowKeyMap,
  });

  // --- 方法 ---
  /**
   * 合并同一微任务内的 hoverKey 派发，降低快速划过时的事件噪音
   * @param {string|null} key - 悬停行标识，离开时为 null
   */
  function scheduleHoverKey(key) {
    pendingHoverKey = key;

    if (hoverScheduled) return;

    hoverScheduled = true;

    Promise.resolve()
      .then(() => {
        hoverScheduled = false;
        emit('update:hoverKey', pendingHoverKey);

        return undefined;
      })
      .catch(() => undefined);
  }

  /**
   * 从事件目标查找行节点及索引中的行数据
   * @param {Event} e - 表体事件
   * @returns {{
   *   row: object,
   *   trEl: HTMLElement
   * }|null} 行数据与节点，未找到时返回 null
   */
  function getRowFromEvent(e) {
    const trEl = closestBodyRow(e.target);

    if (!trEl) return null;

    const row = getRowKeyMap().get(
      resolveOwnerRowKey(e.target.closest('td'), trEl),
    );

    if (!row) return null;

    return { row, trEl };
  }

  /**
   * 从事件所在单元格读取对应列配置
   * @param {Event} e - 表体事件
   * @returns {object|null} 对应列配置，未找到时返回 null
   */
  function getColumnFromEvent(e) {
    const tdEl = closestTableCell(e.target);

    if (!tdEl) return null;

    return columnKeyMap.value.get(resolveColumnKey(tdEl)) ?? null;
  }

  /**
   * 从单元格所属行节点读取索引中的行数据
   * @param {HTMLElement} tdEl - 单元格节点
   * @returns {object|null|undefined} 对应行数据，节点或索引缺失时为空
   */
  function resolveRowFromTd(tdEl) {
    const trEl = closestBodyRow(tdEl);

    if (!trEl) return null;

    return getRowKeyMap().get(resolveOwnerRowKey(tdEl, trEl));
  }

  /**
   * 解析委托单元格上下文并派发交互，右键事件不触发编辑聚焦
   * @param {Event} e - 原始事件
   * @param {string} eventName - 单元格事件名
   * @param {{
   *   row: object,
   *   trEl: HTMLElement
   * }|null|undefined} resolvedRow - 已解析的行上下文，可避免重复查询，业务行字段开放
   */
  function onTbodyCellEvent(e, eventName, resolvedRow) {
    const tdEl = closestTableCell(e.target);

    if (!tdEl) return;

    const row = resolvedRow?.row ?? resolveRowFromTd(tdEl);

    if (!row) return;

    const column = columnKeyMap.value.get(resolveColumnKey(tdEl));

    if (!column) return;

    if (eventName === 'cell-contextmenu') {
      emit('cell-contextmenu', row, column, tdEl, e);

      return;
    }

    onCellInteraction({
      row,
      column,
      cell: tdEl,
      event: e,
      eventName,
    });
  }

  /**
   * 未提供 hoverKey 时为非受控：直接写 DOM class；受控时由行渲染读 props.hoverKey
   * @returns {boolean} 是否受控悬停
   */
  function isHoverControlled() {
    return props.hoverKey !== undefined;
  }

  /**
   * 更新溢出提示与当前悬停行，并派发悬停行标识
   * @param {MouseEvent} e - 鼠标移入事件
   */
  function onTbodyMouseover(e) {
    showCellTooltip(e);

    if (lastHoveredTrEl?.contains(e.target)) return;

    const trEl = closestBodyRow(e.target);

    if (trEl === lastHoveredTrEl) return;

    if (!isHoverControlled()) {
      if (lastHoveredTrEl) lastHoveredTrEl.classList.remove(HOVER_CLASS);

      lastHoveredTrEl = trEl ?? null;

      if (trEl) trEl.classList.add(HOVER_CLASS);
    } else {
      lastHoveredTrEl = trEl ?? null;
    }

    if (trEl) {
      scheduleHoverKey(resolveRowKey(trEl));
    } else {
      scheduleHoverKey(null);
    }
  }

  /**
   * 离开表体时清理提示与行悬停状态
   */
  function onTbodyMouseleave() {
    hideCellTooltip();

    if (lastHoveredTrEl) {
      if (!isHoverControlled()) {
        lastHoveredTrEl.classList.remove(HOVER_CLASS);
      }

      lastHoveredTrEl = null;
      scheduleHoverKey(null);
    }
  }

  /**
   * 解析行上下文，依次处理委托行单击与单元格单击
   * @param {MouseEvent} e - 单击事件
   */
  function onTbodyClick(e) {
    const found = onRowClick ? getRowFromEvent(e) : null;

    if (found) onRowClick(found.row, getColumnFromEvent(e), e);

    onTbodyCellEvent(e, 'cell-click', found);
  }

  /**
   * 解析行上下文，依次处理委托行双击与单元格双击
   * @param {MouseEvent} e - 双击事件
   */
  function onTbodyDblclick(e) {
    const found = onRowDblClick ? getRowFromEvent(e) : null;

    if (found) onRowDblClick(found.row, getColumnFromEvent(e), e);

    onTbodyCellEvent(e, 'cell-dblclick', found);
  }

  /**
   * 解析行上下文，依次处理行与单元格上下文菜单事件
   * @param {MouseEvent} e - 上下文菜单事件
   */
  function onTbodyContextmenu(e) {
    const found = onRowContextmenu ? getRowFromEvent(e) : null;

    if (found) onRowContextmenu(found.row, getColumnFromEvent(e), e);

    onTbodyCellEvent(e, 'cell-contextmenu', found);
  }

  /**
   * 为上一个进入的单元格派发离开事件
   * @param {MouseEvent} e - 当前鼠标事件
   */
  function emitLastCellLeave(e) {
    if (!lastEnteredTdEl) return;

    const prevTrEl = closestBodyRow(lastEnteredTdEl);

    if (!prevTrEl) return;

    const prevRow = getRowKeyMap().get(resolveRowKey(prevTrEl));

    const prevCol = columnKeyMap.value.get(resolveColumnKey(lastEnteredTdEl));

    if (prevRow && prevCol)
      emit('cell-mouse-leave', prevRow, prevCol, lastEnteredTdEl, e);
  }

  /**
   * 跟踪单元格切换并成对派发单元格进入与离开事件
   * @param {MouseEvent} e - 鼠标进入事件
   */
  function onTbodyMouseenter(e) {
    const tdEl = closestTableCell(e.target);

    const columnKey = resolveColumnKey(tdEl);

    if (columnKey && tdEl !== lastEnteredTdEl) {
      emitLastCellLeave(e);

      lastEnteredTdEl = tdEl;

      const trEl = closestBodyRow(tdEl);

      const row = trEl ? getRowKeyMap().get(resolveRowKey(trEl)) : null;

      const column = columnKeyMap.value.get(columnKey);

      if (row && column) emit('cell-mouse-enter', row, column, tdEl, e);
    } else if (!columnKey && lastEnteredTdEl) {
      emitLastCellLeave(e);

      lastEnteredTdEl = null;
    }
  }

  /**
   * 编辑控件失焦时按列/表 trim 提交字段值，无自定义 trigger 时触发单元格校验
   * @param {FocusEvent} e - 失焦事件
   */
  function onTbodyFocusout(e) {
    const tdEl = closestTableCell(e.target);

    if (!tdEl) return;

    const column = columnKeyMap.value.get(resolveColumnKey(tdEl));

    if (!column?.component || !column?.prop) return;

    const trim = column.trim ?? props.trim;

    if (!trim) return;

    const trEl = closestBodyRow(tdEl);

    if (!trEl) return;

    const row = getRowKeyMap().get(resolveRowKey(trEl));

    if (!row) return;

    const parsedIndex = resolveRowDataIndex(trEl);

    const dataIndex = Number.isNaN(parsedIndex) ? -1 : parsedIndex;

    if (
      !isCellInEditMode({
        props,
        row,
        column,
        dataIndex,
      })
    )
      return;

    if (getPropValue([props.readonly, column.readonly], row, column, dataIndex))
      return;

    const trimmed = getTrimStringValue(row[column.prop], trim);

    if (trimmed === row[column.prop]) return;

    const next = replaceRowValue
      ? replaceRowValue(row, column.prop, trimmed)
      : row;

    onValuesChange?.(trimmed, column.prop, {
      row: next,
      $index: dataIndex,
    });

    if (resolveColumnTriggers(column).length === 0)
      validateCell?.(next, column.prop);
  }

  // --- 生命周期 ---
  onBeforeUnmount(hideCellTooltip);

  return {
    onTbodyMouseover,
    onTbodyMouseenter,
    onTbodyMouseleave,
    onTbodyClick,
    onTbodyDblclick,
    onTbodyContextmenu,
    onTbodyFocusout,
  };
}
