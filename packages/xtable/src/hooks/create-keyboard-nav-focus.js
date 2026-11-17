import { ref, computed } from 'vue';
import { getColumnKey } from '@clarity/shared';
import {
  cellCoversSpanPosition,
  closestTableCell,
  resolveColumnKey,
  resolveSpanDataIndex,
} from '../utils/cell';

/** 键盘关闭时的稳定 attrs（避免热路径每格新建对象） */
const ATTRS_DISABLED = Object.freeze({ focused: false });

/** 非活动可聚焦格 */
const ATTRS_INACTIVE = Object.freeze({ tabindex: -1, focused: false });

/** 入口格：可 Tab 进入，但尚未处于活动焦点 */
const ATTRS_ENTRY = Object.freeze({ tabindex: 0, focused: false });

/** 当前活动格 */
const ATTRS_ACTIVE = Object.freeze({ tabindex: 0, focused: true });

/**
 * 键盘导航焦点模型：活动行列、列查询与 tabindex 属性
 * @param {object} options - 焦点依赖
 * @param {Record<string, *>} options.props - 表格属性
 * @param {import('vue').Ref<Array<object>>} options.allLeafColumns - 全部叶子列
 * @param {import('vue').Ref<Array<object>>} options.pagedData - 当前展示行
 * @returns {{
 *   activeRow: import('vue').Ref<number>,
 *   activeColumnKey: import('vue').Ref<string>,
 *   enabled: import('vue').ComputedRef<boolean>,
 *   leafColumns: () => Array<object>,
 *   rows: () => Array<object>,
 *   columnIndexOf: (key: string) => number,
 *   attrs: (dataIndex: number, keys: Array<string>, span?: object) => {
 *     focused: boolean,
 *     tabindex?: 0|-1
 *   },
 *   position: () => { row: number, col: number },
 *   syncFromTarget: (target: Element) => void
 * }} 焦点状态与查询面
 */
export function createKeyboardNavFocus({ props, allLeafColumns, pagedData }) {
  // --- 状态 ---
  const activeRow = ref(-1);

  const activeColumnKey = ref('');

  // --- 方法 ---
  /**
   * 读取当前叶子列列表
   * @returns {Array<object>} 当前叶子列，未初始化时为空数组
   */
  function leafColumns() {
    return allLeafColumns.value || [];
  }

  /**
   * 读取当前页的展示行
   * @returns {Array<object>} 当前展示行，未初始化时为空数组
   */
  function rows() {
    return pagedData.value || [];
  }

  /**
   * 按稳定列标识查找叶子列位置
   * @param {string} key - 列标识
   * @returns {number} 叶子列索引，未找到时为 -1
   */
  function columnIndexOf(key) {
    return leafColumns().findIndex(
      (col, index) => getColumnKey(col, index) === key,
    );
  }

  // --- 派生 ---
  const enabled = computed(() => props.keyboard !== false);

  const entryColumnKey = computed(() => {
    const cols = leafColumns();

    return cols.length ? getColumnKey(cols[0], 0) : '';
  });

  // 缓存活动列索引，避免 attrs 热路径反复 findIndex
  const activeColIndex = computed(() => columnIndexOf(activeColumnKey.value));

  // 依赖派生的公开方法
  /**
   * 为单元格或合并单元格生成游走 tabindex 与焦点状态
   * @param {number} dataIndex - 展示行索引
   * @param {Array<string>} keys - 单元格覆盖的列标识
   * @param {object} [span] - 合并逻辑区间与当前片段列区间
   * @returns {{
   *   focused: boolean,
   *   tabindex?: 0|-1
   * }} 焦点状态及启用键盘时的 tabindex
   */
  function attrs(dataIndex, keys, span) {
    if (!enabled.value) return ATTRS_DISABLED;

    const list = keys.length ? keys : [''];

    const activeCol = activeColIndex.value;

    const active = span
      ? activeRow.value >= span.row &&
        activeRow.value < span.endRow &&
        activeCol >= span.firstColumn &&
        activeCol < span.lastColumn
      : activeRow.value === dataIndex && list.includes(activeColumnKey.value);

    if (active) return ATTRS_ACTIVE;

    const entry =
      activeRow.value < 0 &&
      dataIndex === 0 &&
      list[0] === entryColumnKey.value;

    return entry ? ATTRS_ENTRY : ATTRS_INACTIVE;
  }

  /**
   * 获取活动单元格的行列索引
   * @returns {{
   *   row: number,
   *   col: number
   * }} 活动坐标，未定位的维度可为 -1
   */
  function position() {
    return { row: activeRow.value, col: activeColIndex.value };
  }

  /**
   * 从 DOM 事件目标所属单元格同步活动行列状态
   * @param {Element} target - 事件目标
   */
  function syncFromTarget(target) {
    const td = closestTableCell(target);

    if (!td) return;

    const row = resolveSpanDataIndex(td);

    if (Number.isNaN(row)) return;

    if (
      cellCoversSpanPosition(td, activeRow.value, activeColIndex.value, {
        useFragment: false,
      })
    )
      return;

    activeRow.value = row;
    activeColumnKey.value = resolveColumnKey(td) || '';
  }

  return {
    activeRow,
    activeColumnKey,
    enabled,
    leafColumns,
    rows,
    columnIndexOf,
    attrs,
    position,
    syncFromTarget,
  };
}
