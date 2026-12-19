import { ref, shallowRef, computed } from 'vue';
import { useEventListener } from '@vueuse/core';
import {
  cellPlainText,
  closestTableCell,
  closestBodyRow,
  resolveColumnKey,
  resolveOwnerRowKey,
  resolveRowDataIndex,
} from '../utils/cell';
import { isLeftFixed } from '../utils/column-fixed';
import { buildColumnKeyMap, readColumnKey } from '../utils/column-tree';
import { resolveContextMenuPlacement } from '../utils/context-menu-placement';
import {
  listHiddenColumns,
  resolveItems,
  runAction,
} from '../utils/context-menu-catalog';
import { useI18n } from './use-i18n';

/**
 * 管理当前表格上下文菜单的解析、视口定位、操作与滚动关闭
 * @param {object} options - 表格属性、索引、列配置、宿主及菜单操作依赖
 * @param {Record<string, *>} options.props - 表格属性
 * @param {(event: string, ...args: Array<*>) => void} options.emit - 表格事件派发函数
 * @param {{byKey: import('vue').Ref<Map<string, object>>}} options.rowIndex - 行标识索引，保留其他索引能力，业务行字段开放
 * @param {import('vue').Ref<Array<object>>} options.allLeafColumns - 全部叶子列
 * @param {import('vue').Ref<Array<object>>} options.tableColumns - 列树配置
 * @param {(key: string) => boolean} options.getColumnVisible - 列可见性查询函数
 * @param {ReturnType<typeof import('../plugins/plugin-host').createPluginHost>|null} options.host - 插件宿主
 * @param {Record<string, (ctx: object) => void>} options.actions - 菜单动作映射，签名由各动作定义
 * @param {() => HTMLElement|null} options.getTableRoot - 当前表格根节点查询函数
 * @param {() => number} [options.getFrozenRowCount] - 当前顶部冻结行数
 * @returns {{
 *   visible: import('vue').Ref<boolean>,
 *   x: import('vue').Ref<number>,
 *   y: import('vue').Ref<number>,
 *   maxHeight: import('vue').Ref<number>,
 *   items: import('vue').ShallowRef<Array<{
 *     key: string,
 *     label: import('vue').VNodeChild|((ctx: object) => import('vue').VNodeChild),
 *     divided: boolean,
 *     disabled: boolean,
 *     onClick: ((ctx: object) => void)|undefined,
 *     children?: Array<object>
 *   }>>,
 *   openFromEvent: (event: MouseEvent, payload: object) => void,
 *   onItemClick: (item: object) => void,
 *   close: () => void
 * }} 菜单状态与打开、选择、关闭接口，子菜单项递归使用相同结构
 */
export function useContextMenu({
  props,
  emit,
  rowIndex,
  allLeafColumns,
  tableColumns,
  getColumnVisible,
  host,
  actions,
  getTableRoot,
  getFrozenRowCount,
}) {
  // --- 状态 ---
  const { t } = useI18n();

  const visible = ref(false);

  const x = ref(0);

  const y = ref(0);

  const maxHeight = ref(0);

  const items = shallowRef([]);

  const target = shallowRef(null);

  // --- 派生 ---
  const columnMap = computed(() => buildColumnKeyMap(allLeafColumns.value));

  // --- 方法 ---
  /**
   * 关闭菜单并清空目标、菜单项与高度限制
   */
  function close() {
    visible.value = false;
    target.value = null;
    items.value = [];
    maxHeight.value = 0;
  }

  /**
   * 解析当前表格单元格上下文，排除嵌套表格事件
   * @param {MouseEvent} event - 上下文菜单事件
   * @returns {{
   *   row: object,
   *   column: object|null,
   *   cell: HTMLTableCellElement,
   *   rowEl: HTMLTableRowElement,
   *   event: MouseEvent,
   *   value: string
   * }|null} 行列、节点、事件与文本上下文，无法解析时为空
   */
  function readContext(event) {
    const cell = closestTableCell(event.target);

    if (!cell || cell.tagName !== 'TD') return null;

    const ownerRoot = cell.closest('.clarity-xtable--grid');

    const selfRoot = getTableRoot?.();

    if (selfRoot && ownerRoot && ownerRoot !== selfRoot) return null;

    const rowEl = closestBodyRow(cell);

    if (!rowEl) return null;

    const row = rowIndex.index.value.byKey.get(resolveOwnerRowKey(cell, rowEl));

    if (!row) return null;

    const column = columnMap.value.get(resolveColumnKey(cell)) ?? null;

    const dataIndex = resolveRowDataIndex(rowEl);

    return {
      row,
      column,
      cell,
      rowEl,
      event,
      leafColumns: allLeafColumns?.value || [],
      value: cellPlainText(cell),
      /** 右键时行在展示视图中的零基索引（供冻结等按位置操作） */
      dataIndex: Number.isNaN(dataIndex) ? -1 : dataIndex,
    };
  }

  /**
   * 根据顶层菜单项和分隔线估算菜单内容高度
   * @param {Array<object>} list - 菜单项列表
   * @returns {number} 估算像素高度
   */
  function estimateHeight(list) {
    let height = 8;

    (list || []).forEach((item) => {
      if (item?.divided) height += 9;

      height += 32;
    });

    return height;
  }

  /**
   * 按右键实时坐标与视口剩余空间决定菜单上/下、左/右落点与滚动高度
   * @param {MouseEvent} event - 上下文菜单事件
   * @param {Array<object>} list - 菜单项列表
   */
  function placeMenu(event, list) {
    const placed = resolveContextMenuPlacement({
      clientX: event.clientX,
      clientY: event.clientY,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
      menuWidth: 220,
      menuHeight: estimateHeight(list),
      pad: 8,
      minScrollHeight: 120,
    });

    x.value = placed.x;
    y.value = placed.y;
    maxHeight.value = placed.maxHeight;
  }

  /**
   * 解析有效单元格菜单并阻止原生右键行为，定位后显示菜单
   * @param {MouseEvent} event - 上下文菜单事件
   */
  function openFromEvent(event) {
    if (props.contextMenu === false) return;

    const ctx = readContext(event);

    if (!ctx) return;

    const next = resolveItems(t, props.contextMenu, ctx, {
      props,
      actions,
      columns: tableColumns?.value,
      getColumnVisible,
      host,
      /**
       * 当前左冻结列标识，未冻结时为空
       * @returns {Array<string>} 冻结列标识
       */
      frozenColumnKeys: () =>
        (allLeafColumns?.value || [])
          .filter((col) => isLeftFixed(col))
          .map((col, index) => readColumnKey(col, index)),
      /**
       * 当前顶部冻结行数
       * @returns {number} 冻结行数
       */
      frozenRowCount: () => getFrozenRowCount?.() || 0,
    });

    if (!next.length) return;

    event.preventDefault();
    event.stopPropagation();

    target.value = ctx;
    items.value = next;

    placeMenu(event, next);

    visible.value = true;
  }

  /**
   * 关闭菜单后执行非禁用操作与自定义回调，并派发菜单选择事件
   * @param {{
   *   key: string,
   *   label: import('vue').VNodeChild|((ctx: object) => import('vue').VNodeChild),
   *   divided: boolean,
   *   disabled: boolean,
   *   onClick: ((ctx: object) => void)|undefined,
   *   children?: Array<object>
   * }} item - 被选择的菜单项，子项递归使用相同结构
   */
  function onItemClick(item) {
    if (item.disabled || !target.value) return;

    const ctx = target.value;

    close();

    if (item.key === 'show-all-columns') {
      listHiddenColumns(tableColumns?.value, getColumnVisible).forEach(
        (column) => {
          actions?.['show-column']?.(column.prop);
        },
      );
    } else {
      runAction(item.key, ctx, actions);
    }

    if (typeof item.onClick === 'function') item.onClick(ctx);

    emit('menu-select', item.key, ctx);
  }

  /**
   * 外部滚动时关闭菜单，菜单自身滚动除外
   * @param {Event} event - 捕获的滚动事件
   */
  function onScroll(event) {
    if (!visible.value) return;

    if (event.target?.closest?.('.clarity-xtable--context-menu-shell')) return;

    close();
  }

  // --- 侦听 ---
  useEventListener(document, 'scroll', onScroll, { capture: true });

  return {
    visible,
    x,
    y,
    maxHeight,
    items,
    openFromEvent,
    onItemClick,
    close,
  };
}
