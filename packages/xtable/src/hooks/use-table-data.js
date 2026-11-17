import { useTreeVisibleRows } from './use-tree-visible-rows';
import { useTablePagination } from './use-table-pagination';
import { createRowMutations } from './create-row-mutations';

/**
 * 组合树行可见数据、分组分页、补充行及行增删改能力
 * @param {object} options - 数据、展开、分页和扩展能力依赖
 * @param {Record<string, *>} options.props - 表格属性
 * @param {(event: string, ...args: Array<*>) => void} options.emit - 事件派发函数
 * @param {{
 *   data: Array<object>,
 *   total: number
 * }} options.dataSource - 响应式数据源，业务行字段开放
 * @param {import('vue').Ref<Array<object>>} options.filteredData - 筛选排序结果
 * @param {import('vue').Ref<Array<string|number>>} options.expandRows - 展开行标识
 * @param {import('vue').Ref<string>} options.childrenKey - 子节点字段
 * @param {(rows: Array<object>) => void} options.insertComparisonSource - 新增行比较快照登记函数
 * @param {(row: object) => void} options.initRowData - 行内部字段初始化函数
 * @param {(data: Array<object>, total?: number) => void} options.setDataSource - 数据源替换函数
 * @param {() => void} options.touchData - 数据引用刷新函数
 * @param {(row: object, patch: Record<string, *>) => object|null|undefined} options.commitRowPatch - 不可变行补丁并同步身份
 * @param {(rows: Array<object>) => void} options.onRemoveRows - 删除行后的关联状态清理
 * @param {{ rebuild?: () => void, get?: (id: string) => (object|undefined) }} options.rowIndex - 行与树结构索引
 * @param {import('vue').Ref<Array<object>>} options.leadingRows - 独立于分页的汇总行
 * @param {import('vue').Ref<Array<object>>} options.trailingRows - 扩展补充行
 * @param {import('vue').Ref<boolean>} options.groupPagination - 是否按分组分页
 * @param {Record<string, *>|null} [options.extension] - 数据覆盖层扩展
 * @param {ReturnType<typeof import('../plugins/plugin-host').createPluginHost>|null} options.host - 插件宿主
 * @returns {{
 *   pagination: Record<string, number>,
 *   displayTotal: import('vue').ComputedRef<number>,
 *   pagedData: import('vue').ComputedRef<Array<object>>,
 *   showPager: import('vue').ComputedRef<boolean>,
 *   resetPageNo: () => void,
 *   setPageNo: (pageNo: number) => void,
 *   setPageSize: (pageSize: number) => void,
 *   insertRow: (row: object|number, ...items: Array<object|boolean>) => void,
 *   insertRowAfter: (row: object, item: object) => void,
 *   removeRow: (row?: object|Array<object>) => void,
 *   updateRow: (row: object, value: object, customizer?: import('lodash').MergeWithCustomizer) => void,
 *   onPageChange: (pageNo: number) => void,
 *   onSizeChange: (pageSize: number) => void,
 *   onInfiniteScroll: () => void,
 *   retargetVisibleRow: (prev: object, next: object) => void,
 *   invalidateTreeFlatten: () => void,
 *   viewRows: import('vue').ComputedRef<Array<object>>
 * }} 分页状态、展示数据及行操作接口
 */
export function useTableData({
  props,
  emit,
  dataSource,
  filteredData,
  expandRows,
  childrenKey,
  insertComparisonSource,
  initRowData,
  setDataSource,
  touchData,
  commitRowPatch,
  onRemoveRows,
  rowIndex,
  leadingRows,
  trailingRows,
  groupPagination,
  extension = null,
  host = null,
}) {
  // --- 树可见行 ---
  const {
    treeFlattenedData,
    invalidateTreeFlatten,
    retargetVisibleRow,
    bindPagedData,
  } = useTreeVisibleRows({
    props,
    filteredData,
    expandRows,
    childrenKey,
    rowIndex,
  });

  // --- 分页 ---
  const {
    pagination,
    displayTotal,
    pagedData,
    showPager,
    resetPageNo,
    setPageNo,
    setPageSize,
    onPageChange,
    onSizeChange,
    onInfiniteScroll,
  } = useTablePagination({
    props,
    emit,
    dataSource,
    treeFlattenedData,
    leadingRows,
    trailingRows,
    groupPagination,
    extension,
    host,
  });

  bindPagedData(pagedData);

  // --- 行增删改 ---
  const { insertRow, insertRowAfter, removeRow, updateRow } =
    createRowMutations({
      props,
      dataSource,
      childrenKey,
      insertComparisonSource,
      initRowData,
      setDataSource,
      touchData,
      commitRowPatch,
      onRemoveRows,
    });

  return {
    pagination,
    displayTotal,
    pagedData,
    showPager,
    resetPageNo,
    setPageNo,
    setPageSize,
    insertRow,
    insertRowAfter,
    removeRow,
    updateRow,
    onPageChange,
    onSizeChange,
    onInfiniteScroll,
    retargetVisibleRow,
    invalidateTreeFlatten,
    viewRows: treeFlattenedData,
  };
}
