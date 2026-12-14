import { disposeMeasureDom } from '@claritynexus/shared';
import { scrollTableTo } from '../utils/scroll';
import { getRowId } from '../utils/row';

/**
 * 表格公开滚动 / 重置 / 当前行表面（无独立生命周期）
 * @param {object} options - DOM、数据与清理依赖
 * @param {Record<string, *>} options.props - 表格属性（含 rowKey）
 * @param {(event: string, ...args: Array<*>) => void} options.emit - 事件派发
 * @param {import('vue').Ref<HTMLElement|null>} options.bodyWrapperRef - 表体滚动容器
 * @param {import('vue').Ref<object|undefined>} options.currentRow - 当前行引用
 * @param {import('vue').Ref<object|undefined>} options.oldRow - 切换前的当前行引用
 * @param {import('vue').ComputedRef<boolean>} options.isVirtualScrollY - 是否纵向虚拟滚动
 * @param {(val: object|undefined) => void} options.setOldRow - 设置旧当前行
 * @param {(row?: object|null) => void} options.setCurrentRow - 设置当前行
 * @param {() => void} options.resetPageNo - 重置页码
 * @param {() => void} options.resetState - 重置虚拟滚动等内部状态
 * @param {() => void} options.resetColumnWidths - 清空用户调整的列宽
 * @param {() => void} options.clearSelection - 清空勾选状态
 * @param {() => void} options.resetDifferenceSource - 清空差异行记录
 * @param {() => void} options.resetComparisonSource - 清空比较快照
 * @param {() => void} options.resetDataSource - 恢复初始数据源
 * @param {() => void} options.disposeScroll - 停止滚动通知
 * @param {() => void} options.resetColumns - 重置列顺序与可见性
 * @param {() => void} options.destroyDragSort - 销毁拖拽排序实例
 * @returns {{
 *   onReset: () => void,
 *   resetAll: () => void,
 *   cleanupTable: () => void,
 *   scrollTo: (optionsOrX?: number|object, yCoord?: number) => void,
 *   setScrollTop: (top?: number) => void,
 *   setScrollLeft: (left?: number) => void,
 *   setCurrentRowExposed: (row?: object|null) => void
 * }} 对外滚动、重置与当前行 API
 */
export function createTablePublicSurface({
  props,
  emit,
  bodyWrapperRef,
  currentRow,
  oldRow,
  isVirtualScrollY,
  setOldRow,
  setCurrentRow,
  resetPageNo,
  resetState,
  resetColumnWidths,
  clearSelection,
  resetDifferenceSource,
  resetComparisonSource,
  resetDataSource,
  disposeScroll,
  resetColumns,
  destroyDragSort,
}) {
  // --- 方法 ---
  /**
   * 重置页码、虚拟滚动状态和用户调整的列宽
   */
  function onReset() {
    resetPageNo();
    resetState();
    resetColumnWidths();
  }

  /**
   * 清空选择和差异比较状态，并恢复数据源及虚拟滚动状态
   */
  function resetAll() {
    clearSelection();
    resetDifferenceSource();
    resetComparisonSource();
    resetDataSource();
    resetState();
  }

  /**
   * 停止滚动通知，重置表格并释放拖拽与文本测量资源
   */
  function cleanupTable() {
    disposeScroll();
    resetAll();
    resetColumns();
    destroyDragSort();
    disposeMeasureDom();
  }

  /**
   * 按指定位置滚动表体容器（支持数字重载与 ScrollToOptions）
   * @param {number|{
   *   left?: number,
   *   top?: number,
   *   index?: number,
   *   position?: string
   * }} [optionsOrX] - 横向偏移，或含 left/top/index/position 的配置
   * @param {number} [yCoord] - 与数字重载配套的纵向偏移
   */
  function scrollTo(optionsOrX, yCoord) {
    if (typeof optionsOrX === 'number') {
      scrollTableTo(bodyWrapperRef.value, {
        left: optionsOrX,
        top: yCoord,
      });

      return;
    }

    scrollTableTo(bodyWrapperRef.value, optionsOrX || {});
  }

  /**
   * 设置纵向滚动位置
   * @param {number} [top] - 纵向像素偏移
   */
  function setScrollTop(top = 0) {
    scrollTo({ top });
  }

  /**
   * 设置横向滚动位置
   * @param {number} [left] - 横向像素偏移
   */
  function setScrollLeft(left = 0) {
    scrollTo({ left });
  }

  /**
   * 判断两行是否为同一当前行（引用或 rowKey）
   * @param {object|null} a - 行 A
   * @param {object|null} b - 行 B
   * @returns {boolean} 是否视为同一行
   */
  function isSameCurrentRow(a, b) {
    if (a == null && b == null) return true;

    if (a == null || b == null) return false;

    if (a === b) return true;

    return getRowId(a, props.rowKey) === getRowId(b, props.rowKey);
  }

  /**
   * 设置当前行并在变化时派发 current-change
   * @param {object|null} [row] - 当前行，未指定或 null 时清空
   */
  function setCurrentRowExposed(row) {
    const next = row === undefined ? null : row;

    const old = currentRow.value ?? null;

    if (isSameCurrentRow(old, next)) return;

    setOldRow(old);
    setCurrentRow(next);
    emit('current-change', next, isVirtualScrollY.value ? oldRow.value : old);
  }

  return {
    onReset,
    resetAll,
    cleanupTable,
    scrollTo,
    setScrollTop,
    setScrollLeft,
    setCurrentRowExposed,
  };
}
