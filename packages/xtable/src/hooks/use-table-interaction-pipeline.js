import { getCurrentInstance } from 'vue';
import { useDragSort } from './use-drag-sort';
import { useValidate } from './use-validate';
import { useScrollLocate } from './use-scroll-locate';
import { useTableEvents } from './use-table-events';
import { useBodyEvents } from './use-body-events';

/**
 * 装配拖拽排序、滚动定位、校验与表头/表体事件（列视窗之后、渲染层之前）
 * @param {object} options - 表格属性、数据与列视窗能力
 * @param {Record<string, *>} options.props - 表格属性
 * @param {(event: string, ...args: Array<*>) => void} options.emit - 事件派发
 * @param {import('vue').Ref<HTMLElement|null>} options.wrapperRef - 表格包装元素
 * @param {import('vue').Ref<Array<object>>} options.tableColumns - 列树配置
 * @param {(
 *   fromKey: unknown,
 *   toKey: unknown,
 *   placeAfter?: boolean,
 *   index?: number
 * ) => boolean|undefined} options.reorderColumns - 列顺序调整
 * @param {(
 *   fromKey: unknown,
 *   toKey: unknown,
 *   insertAfter: boolean
 * ) => boolean|undefined} options.reorderRows - 行顺序调整
 * @param {import('vue').Ref<Array<object>>} options.filteredData - 筛选后的行数据
 * @param {import('vue').Ref<Array<object>>} options.pagedData - 当前页行数据
 * @param {import('vue').ComputedRef<Array<object>>} options.allLeafColumns - 全部叶子列
 * @param {import('vue').ComputedRef<boolean>} options.isVirtualized - 是否启用虚拟滚动
 * @param {import('vue').ComputedRef<boolean>} options.isVirtualScrollX - 是否横向虚拟滚动
 * @param {import('vue').ComputedRef<boolean>} options.isVirtualScrollY - 是否纵向虚拟滚动
 * @param {import('vue').Ref<number>} options.startX - 横向虚拟窗口起始列索引
 * @param {import('vue').Ref<number>} options.startY - 纵向虚拟窗口起始行索引
 * @param {import('vue').Ref<number>} options.scrollY - 纵向滚动位置
 * @param {(index: number) => number} options.getColumnLeft - 列左偏移读取
 * @param {() => void} options.onVirtualScroll - 虚拟滚动窗口更新回调
 * @param {object} options.rowIndex - 树行平铺索引（含 flatRows、byKey 等）
 * @param {import('vue').Ref<Array<object>>} options.viewRows - 筛选排序后的权威视图行
 * @param {Record<string, number>} options.pagination - 分页状态
 * @param {(page: number) => void} options.setPageNo - 切换页码
 * @param {(row: object) => void} options.setCurrentEditingRow - 切换当前编辑行
 * @param {{ data: Array<object>, total: number }} options.dataSource - 浅响应数据源
 * @param {import('vue').ComputedRef<boolean>} options.singleSelection - 是否单选模式
 * @param {import('vue').ComputedRef<Array<object>>} options.selectableRows - 可选行列表
 * @param {import('vue').ComputedRef<Set<string>>} [options.selectableKeySet] - 可选行 key 集
 * @param {import('vue').Ref<Array<object>>} options.differenceSource - 差异行列表
 * @param {import('vue').Ref<object|undefined>} options.oldRow - 切换前的当前行
 * @param {(row?: object|null) => void} options.setCurrentRow - 设置当前行
 * @param {(target: object) => void} options.setDifferenceSource - 登记差异行
 * @param {(row: object, checked: boolean) => void} options.onRowCheck - 行勾选处理
 * @param {import('vue').Ref<Array<object>>} options.leafColumns - 可见叶子列
 * @param {(key: string, width: number) => void} options.commitColumnWidth - 提交列宽
 * @param {() => void} options.updateItemsSize - 重测虚拟项尺寸
 * @param {(
 *   row: object|null|undefined,
 *   prop: string,
 *   value: unknown,
 *   options?: { deferIdentity?: boolean }
 * ) => object|null|undefined} options.replaceRowValue - 单元格写入
 * @returns {object} 交互层对外表面（拖拽 / 定位 / 校验 / 事件）
 */
export function useTableInteractionPipeline({
  props,
  emit,
  wrapperRef,
  tableColumns,
  reorderColumns,
  reorderRows,
  filteredData,
  pagedData,
  allLeafColumns,
  isVirtualized,
  isVirtualScrollX,
  isVirtualScrollY,
  startX,
  startY,
  scrollY,
  getColumnLeft,
  onVirtualScroll,
  rowIndex,
  viewRows,
  pagination,
  setPageNo,
  setCurrentEditingRow,
  dataSource,
  singleSelection,
  selectableRows,
  selectableKeySet,
  differenceSource,
  oldRow,
  setCurrentRow,
  setDifferenceSource,
  onRowCheck,
  leafColumns,
  commitColumnWidth,
  updateItemsSize,
  replaceRowValue,
}) {
  // setup 一次解析，供表体溢出提示 Popper；勿在事件热路径再取实例
  const appContext = getCurrentInstance()?.appContext;

  // --- 状态 ---
  // 拖拽
  const { initRowDrag, initColumnDrag, destroyDragSort } = useDragSort({
    props,
    emit,
    wrapperRef,
    tableColumns,
    reorderColumns,
    reorderRows,
  });

  // 滚动定位
  const { scrollToRow, scrollToCell } = useScrollLocate({
    props,
    wrapperRef,
    tableColumns,
    filteredData,
    pagedData,
    leafColumns: allLeafColumns,
    pagination,
    setPageNo,
    isVirtualized,
    isVirtualScrollX,
    startX,
    startY,
    scrollY,
    getColumnLeft,
    onVirtualScroll,
  });

  // 校验
  const {
    validateErrorMap,
    validate,
    validateCell,
    clearValidate,
    locateNextError,
  } = useValidate({
    props,
    tableColumns,
    filteredData,
    rowIndex,
    onValidationFail: setCurrentEditingRow,
    scrollToCell,
    viewRows,
    pagination,
    setPageNo,
  });

  // 表头 / 行 / 单元格事件
  const {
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
  } = useTableEvents({
    props,
    emit,
    dataSource,
    isVirtualScrollY,
    isSingleSelection: singleSelection,
    selectableRows,
    selectableKeySet,
    filteredData,
    differenceSource,
    oldRow,
    setCurrentRow,
    setCurrentEditingRow,
    setDifferenceSource,
    onRowCheck,
    leafColumns,
    commitColumnWidth,
    updateItemsSize,
  });

  // 表体指针事件
  const {
    onTbodyMouseover,
    onTbodyMouseenter,
    onTbodyMouseleave,
    onTbodyClick,
    onTbodyDblclick,
    onTbodyContextmenu,
    onTbodyFocusout,
  } = useBodyEvents({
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
  });

  return {
    initRowDrag,
    initColumnDrag,
    destroyDragSort,
    scrollToRow,
    scrollToCell,
    validateErrorMap,
    validate,
    validateCell,
    clearValidate,
    locateNextError,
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
    onTbodyMouseover,
    onTbodyMouseenter,
    onTbodyMouseleave,
    onTbodyClick,
    onTbodyDblclick,
    onTbodyContextmenu,
    onTbodyFocusout,
  };
}
