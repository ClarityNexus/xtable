import { computed, watch, nextTick } from 'vue';
import { COL_KEYS } from '../constants/column-keys';

const PAGE_SIZES = [10, 20, 50, 100];

/**
 * 按功能开关选择绑定值或关闭时的回退值
 * @param {boolean} enabled - 功能是否开启
 * @param {*} value - 开启时的绑定值
 * @param {*} [fallback] - 关闭时的回退值
 * @returns {*} 原样返回开启值或回退值，类型随调用方绑定属性变化
 */
function whenOn(enabled, value, fallback) {
  return enabled ? value : fallback;
}

/**
 * 按筛选示例开关组合品类、运输与型号的受控筛选值
 * @param {{
 *   useFnFilterCol: boolean,
 *   useFilterModeCol: boolean,
 *   useModelFilter: boolean
 * }} pg - 示例共享状态
 * @returns {{[field: string]: Array<string>}|null} 筛选值映射，未启用时为空值
 */
function resolveFilterOptionValues(pg) {
  const values = {};

  if (pg.useFnFilterCol) values[COL_KEYS.CATEGORY] = ['家电'];

  if (pg.useFilterModeCol) values[COL_KEYS.LOGISTICS_MODE] = ['公路', '铁路'];

  if (pg.useModelFilter) values[COL_KEYS.MODEL] = ['M-1000'];

  return Object.keys(values).length ? values : null;
}

/**
 * 使用产品名称表头作为拖动手柄的排序配置
 * @type {object}
 */
const SORTABLE_OPTIONS = { handle: '.playground-drag-handle' };

/**
 * 返回示例行拖动手柄字符
 * @returns {string} 拖动图标文本
 */
const renderDragIcon = () => '⋮⋮';

/**
 * 为非空单元格值添加自定义渲染标记
 * @param {{value: *}} context - 包含单元格值的渲染上下文
 * @param {*} context.value - 当前单元格值
 * @returns {string} 带标记的单元格文本，空值为空字符串
 */
function renderCell({ value }) {
  if (value == null || value === '') return '';

  return `✦ ${value}`;
}

const MODEL_KEYS = [
  'paginateSinglePage',
  'paginationBehaviorOnFilter',
  'showHeader',
  'showOverflowTooltip',
  'tooltipEffect',
  'cellEmptyText',
  'flexHeight',
  'selectOnIndeterminate',
  'allowCheckingNotLoaded',
  'defaultExpandAll',
  'showSummary',
];

/**
 * 将示例共享状态转换为表格属性、功能回调与双向绑定监听器
 * @param {{
 *   handlers: {[name: string]: Function},
 *   [key: string]: unknown
 * }} pg - 示例共享上下文，其他状态字段与 usePlayground 解包后的返回结构一致
 * @returns {import('vue').ComputedRef<{
 *   paginateSinglePage: boolean,
 *   paginationBehaviorOnFilter: string,
 *   showHeader: boolean,
 *   showOverflowTooltip: boolean,
 *   tooltipEffect: string,
 *   cellEmptyText: string,
 *   flexHeight: boolean,
 *   selectOnIndeterminate: boolean,
 *   allowCheckingNotLoaded: boolean,
 *   defaultExpandAll: boolean,
 *   showSummary: boolean,
 *   rowKey: string|Function,
 *   data: Array<object>|undefined,
 *   columns: Array<object>,
 *   total: number|null,
 *   groupBy: object|null|undefined,
 *   expandedGroupKeys: Array<string>|undefined,
 *   pager: boolean,
 *   pageSize: number,
 *   pageSizes: Array<number>,
 *   pageNo: number|undefined,
 *   fields: object|undefined,
 *   size: string,
 *   bordered: boolean,
 *   stripe: boolean,
 *   tableLayout: string,
 *   loading: boolean,
 *   emptyText: string|undefined,
 *   height: string|undefined,
 *   minHeight: string|undefined,
 *   maxHeight: string|undefined,
 *   reverseHorizontalScrollbar: boolean,
 *   scrollbarAlwaysOn: boolean,
 *   headerRowClassName: ((context: {rowIndex: number}) => string)|undefined,
 *   highlightCurrentRow: boolean,
 *   currentRowKey: string|number|null,
 *   rangeSelection: boolean|undefined,
 *   masterDetail: object|null,
 *   cellFocus: boolean,
 *   find: boolean|undefined,
 *   checkedRowKeys: Array<string|number>,
 *   selectable: Function|undefined,
 *   reserveSelection: boolean|undefined,
 *   rowSelection: boolean,
 *   treeProps: {checkStrictly: boolean},
 *   treeIndex: boolean,
 *   lazy: boolean,
 *   load: ((row: {
 *     id: string|number,
 *     children?: Array<{
 *       id: string|number,
 *       hasChildren?: boolean,
 *       [field: string]: unknown
 *     }>,
 *     [field: string]: unknown
 *   }) => Promise<void>)|undefined,
 *   indent: number,
 *   expandRowKeys: Array<string|number>,
 *   rowExpandable: Function|undefined,
 *   stickyExpanded: boolean,
 *   defaultExpandedRowKeys: Array<string|number>,
 *   editable: string|undefined,
 *   keepSource: boolean,
 *   trim: boolean,
 *   'readonly': ((row: {rating: number}) => boolean)|boolean,
 *   remote: boolean,
 *   sortOrders: {[field: string]: 'ascending'|'descending'|false}|undefined,
 *   filterOptionValues: {[field: string]: Array<string>}|null,
 *   filterOptionValue: *,
 *   workerFallback: (context: {
 *     reasons: string[],
 *     rowCount: number
 *   }) => void,
 *   virtualScrollX: boolean,
 *   virtualScrollY: boolean,
 *   buffer: number|undefined,
 *   columnBuffer: number|undefined,
 *   throttle: number,
 *   estimateRowHeight: string|undefined,
 *   headerHeight: number|undefined,
 *   updateInterval: number,
 *   infiniteScroll: boolean,
 *   infiniteDisabled: boolean,
 *   infiniteDistance: number|undefined,
 *   infiniteLoadingText: string,
 *   summaryMethod: ((context: {
 *     columns: Array<{
 *       prop?: string,
 *       [key: string]: unknown
 *     }>,
 *     data: Array<{[field: string]: unknown}>
 *   }) => string[])|undefined,
 *   summaryPlacement: string,
 *   sumText: string,
 *   rowDrag: boolean,
 *   columnDrag: boolean,
 *   rowResize: boolean,
 *   onRowDragSort: (fromKey: string|number, toKey: string|number, insertAfter: boolean) => void,
 *   onColumnDragSort: ((oldIndex: number, newIndex: number) => void)|undefined,
 *   onUnstableColumnResize: ((newWidth: number, oldWidth: number, column: {
 *     prop?: string,
 *     type?: string
 *   }) => void)|undefined,
 *   sortableOptions: object|undefined,
 *   renderDragIcon: (() => string)|undefined,
 *   renderCell: ((context: {value: unknown}) => string)|undefined,
 *   renderExpandIcon: ((context: {expanded: boolean}) => string)|undefined,
 *   renderFilterIcon: ((context: {active: boolean}) => import('vue').VNode)|undefined,
 *   formatter: Function|null,
 *   spanMethod: ((context: {
 *     rowIndex: number,
 *     columnIndex: number
 *   }) => {
 *     rowspan?: number,
 *     colspan?: number
 *   })|undefined,
 *   getCsvCell: (rawValue: unknown) => string,
 *   getCsvHeader: (column: {
 *     label?: string,
 *     prop?: string,
 *     [key: string]: unknown
 *   }) => string,
 *   rowClassName: ((context: {row: {rating: number}}) => string)|undefined,
 *   cellClassName: ((context: {
 *     row: {
 *       rating: number,
 *       salesQty: number
 *     },
 *     column: {prop?: string}
 *   }) => string)|undefined,
 *   rowStyle: ((context: {rowIndex: number}) => {backgroundColor: string}|null)|undefined,
 *   headerCellClassName: ((context: {column: {prop?: string}}) => string)|undefined,
 *   cellStyle: ((context: {
 *     row: {rating: number},
 *     column: {prop?: string}
 *   }) => {
 *     backgroundColor: string,
 *     color: string,
 *     fontWeight: string
 *   }|null)|undefined,
 *   headerRowStyle: (() => {'--pg-header-bg': string}|null)|undefined,
 *   headerCellStyle: ((context: {column: {prop?: string}}) => {
 *     backgroundColor: string,
 *     color: string
 *   }|null)|undefined,
 *   rowProps: ((row: {rating: number}) => {'data-row-level'?: 'high'})|undefined,
 *   cellProps: ((_row: object, column: {prop?: string}|null|undefined) => {style?: {boxShadow: string}})|undefined,
 *   filterIconPopoverProps: object|undefined,
 *   tooltipOptions: object|undefined,
 *   onScroll: (position: {
 *     scrollLeft: number,
 *     scrollTop: number
 *   }) => void,
 *   onSelectionChange: (val: object[]) => void,
 *   onSelect: (selection: object[], row: {id: string|number}|null|undefined) => void,
 *   onSelectAll: (selections: object[]) => void,
 *   onExpandChange: (row: {id: string|number}, keys: Array<object>|boolean) => void,
 *   'onUpdate:expandedRowKeys': (keys: Array<string|number>) => void,
 *   onGroupExpandChange: (payload: object) => void,
 *   'onUpdate:expandedGroupKeys': (keys: Array<string>) => void,
 *   onSortChange: (context: {
 *     prop: string,
 *     order: 'ascending'|'descending'|false|null,
 *     column: {
 *       label?: string,
 *       [key: string]: unknown
 *     }
 *   }) => void,
 *   onFilterChange: () => void,
 *   onCellClick: (row: {id: string|number}, column: {prop?: string}) => void,
 *   onCellDblclick: (row: {id: string|number}, column: {prop?: string}) => void,
 *   onCellContextmenu: (row: {id: string|number}, column: {prop?: string}) => void,
 *   onRowClick: (row: {id: string|number}) => void,
 *   onRowDblclick: (row: {id: string|number}) => void,
 *   onRowContextmenu: (row: {id: string|number}) => void,
 *   onCurrentChange: (currentRow: {id: string|number}|null|undefined, oldRow: {id: string|number}|null|undefined) => void,
 *   onValuesChange: (changedRows: object[]) => void,
 *   onInfiniteLoad: () => void,
 *   onPageChange: (page: number) => void,
 *   onSizeChange: (size: number) => void,
 *   'onUpdate:hoverKey': (key: string|number|null) => void,
 *   'onUpdate:checkedRowKeys': (keys: Array<string|number>) => void,
 *   onDataChange: (dataArray: object[]) => void,
 *   'onUpdate:sorter': (val: {
 *     columnKey: string,
 *     order: 'ascending'|'descending',
 *     sorter: boolean|object|Function
 *   }|null) => void,
 *   'onUpdate:filters': (val: {[field: string]: Array<unknown>}) => void,
 *   'onUpdate:page': (val: number) => void,
 *   'onUpdate:pageSize': (val: number) => void,
 *   'onUpdate:paginateSinglePage': (value: boolean) => void,
 *   'onUpdate:paginationBehaviorOnFilter': (value: string) => void,
 *   'onUpdate:showHeader': (value: boolean) => void,
 *   'onUpdate:showOverflowTooltip': (value: boolean) => void,
 *   'onUpdate:tooltipEffect': (value: string) => void,
 *   'onUpdate:cellEmptyText': (value: string) => void,
 *   'onUpdate:flexHeight': (value: boolean) => void,
 *   'onUpdate:selectOnIndeterminate': (value: boolean) => void,
 *   'onUpdate:allowCheckingNotLoaded': (value: boolean) => void,
 *   'onUpdate:defaultExpandAll': (value: boolean) => void,
 *   'onUpdate:showSummary': (value: boolean) => void
 * }>} 随示例状态变化的属性与监听器，行和列保留数据源及列管线字段
 */
export function useTableBindings(pg) {
  const { handlers } = pg;

  watch(
    () => pg.generatingData,
    async (generating, previous) => {
      if (!generating && previous) {
        await nextTick();
        pg.tableRef?.doLayout();
      }
    },
    { flush: 'post' },
  );

  const listeners = {
    onSelectionChange: handlers.onSelectionChange,
    onSelect: handlers.onSelect,
    onSelectAll: handlers.onSelectAll,
    onExpandChange: handlers.onExpandChange,
    /**
     * 同步展开行的受控键集合
     * @param {(string|number)[]} keys - 展开行键列表
     */
    'onUpdate:expandedRowKeys': (keys) => {
      pg.expandedRowKeys = keys;
    },
    /**
     * 记录分组展开状态通知
     * @param {object} payload - 分组展开变化载荷
     */
    onGroupExpandChange: (payload) => {
      console.log('group-expand-change', payload);
    },
    /**
     * 同步展开分组的受控键集合
     * @param {string[]} keys - 当前展开的分组键列表
     */
    'onUpdate:expandedGroupKeys': (keys) => {
      pg.expandedGroupKeys = keys;
    },
    onSortChange: handlers.onSortChange,
    onFilterChange: handlers.onFilterChange,
    onCellClick: handlers.onCellClick,
    onCellDblclick: handlers.onCellDblClick,
    onCellContextmenu: handlers.onCellContextmenu,
    onRowClick: handlers.onRowClick,
    onRowDblclick: handlers.onRowDblClick,
    onRowContextmenu: handlers.onRowContextmenu,
    onCurrentChange: handlers.onCurrentChange,
    onValuesChange: handlers.onValuesChange,
    onInfiniteLoad: handlers.onInfiniteLoad,
    /**
     * 记录分页页码变化
     * @param {number} page - 当前页码
     */
    onPageChange: (page) => {
      console.log(`page-change: ${page}`);
    },
    /**
     * 记录每页行数变化
     * @param {number} size - 新的每页行数
     */
    onSizeChange: (size) => {
      console.log(`size-change: ${size}`);
    },
    'onUpdate:hoverKey': handlers.onHoverKey,
    /**
     * 同步勾选行的受控键集合
     * @param {(string|number)[]} keys - 当前勾选行键列表
     */
    'onUpdate:checkedRowKeys': (keys) => {
      pg.checkedRowKeys = keys;
    },
    onDataChange: handlers.onDataChange,
    'onUpdate:sorter': handlers.onUpdateSorter,
    'onUpdate:filters': handlers.onUpdateFilters,
    'onUpdate:page': handlers.onUpdatePage,
    'onUpdate:pageSize': handlers.onUpdatePageSize,
  };

  for (let i = 0; i < MODEL_KEYS.length; i += 1) {
    const key = MODEL_KEYS[i];

    /**
     * 按当前模型字段同步表格提交的受控值
     * @param {boolean|string} value - 当前 MODEL_KEYS 字段对应的新值
     */
    listeners[`onUpdate:${key}`] = (value) => {
      pg[key] = value;
    };
  }

  return computed(() => ({
    paginateSinglePage: pg.paginateSinglePage,
    paginationBehaviorOnFilter: pg.paginationBehaviorOnFilter,
    showHeader: pg.showHeader,
    showOverflowTooltip: pg.showOverflowTooltip,
    tooltipEffect: pg.tooltipEffect,
    cellEmptyText: pg.cellEmptyText,
    flexHeight: pg.flexHeight,
    selectOnIndeterminate: pg.selectOnIndeterminate,
    allowCheckingNotLoaded: pg.allowCheckingNotLoaded,
    defaultExpandAll: pg.defaultExpandAll,
    showSummary: pg.showSummary,
    rowKey: pg.computedRowKey,
    data: pg.displayData,
    columns: pg.tableColumns,
    // null 让本地分页读取当前内部数据源行数；undefined 会应用 total 的默认值 0。
    total:
      pg.useInfiniteScroll || pg.useRemoteSortFilter ? pg.computedTotal : null,
    groupBy: whenOn(pg.useRowGroup, pg.computedGroupBy),
    expandedGroupKeys: whenOn(pg.useRowGroup, pg.expandedGroupKeys),
    pager: pg.showPager,
    pageSize: 10,
    pageSizes: PAGE_SIZES,
    pageNo: pg.computedPageNo,
    fields: pg.computedFields,
    size: pg.tableSize,
    theme: pg.tableTheme,
    bordered: pg.showBorder,
    stripe: pg.showStripe,
    tableLayout: pg.computedTableLayout,
    loading: pg.showLoading || pg.generatingData,
    emptyText: pg.computedEmptyText,
    height: pg.computedHeight,
    minHeight: pg.computedMinHeight,
    maxHeight: pg.computedMaxHeight,
    reverseHorizontalScrollbar: pg.reverseHScrollbar,
    scrollbarAlwaysOn: pg.scrollbarAlwaysOn,
    headerRowClassName: whenOn(pg.useHeaderRowClass, handlers.onHeaderRowClass),
    highlightCurrentRow: pg.highlightRow,
    currentRowKey: pg.highlightedKey,
    rangeSelection: whenOn(pg.rangeSelection, true),
    masterDetail: pg.masterDetailConfig,
    cellFocus: pg.cellFocus,
    find: whenOn(pg.findEnabled, true),
    checkedRowKeys: pg.computedCheckedRowKeys,
    selectable: pg.computedSelectable,
    reserveSelection: pg.computedReserveSelection,
    rowSelection: pg.useRowSelection,
    treeProps: { checkStrictly: pg.checkStrictly },
    treeIndex: pg.showTreeIndex,
    lazy: pg.computedLazy,
    load: whenOn(pg.computedLazy, handlers.onLoad),
    indent: whenOn(pg.useTreeIndent, pg.demoIndent, 16),
    expandRowKeys: pg.computedExpandRowKeys,
    rowExpandable: pg.computedTableExpandable,
    stickyExpanded: pg.useStickyExpanded,
    defaultExpandedRowKeys: pg.computedDefaultExpandedRowKeys,
    editable: pg.computedEditable,
    keepSource: true,
    trim: pg.useTrim,
    readonly: whenOn(pg.useReadonlyFn, handlers.readonlyFn, false),
    remote: pg.useRemoteSortFilter,
    sortOrders: whenOn(pg.useSortOrders, pg.sortOrdersVal),
    filterOptionValues: resolveFilterOptionValues(pg),
    filterOptionValue: pg.singleFilterValue,
    workerFallback: handlers.onWorkerFallback,
    virtualScrollX: pg.computedVirtualScrollX,
    virtualScrollY: pg.computedVirtualScrollY,
    headerVirtualScrollX: pg.headerVirtualScrollX,
    buffer: pg.computedBuffer,
    columnBuffer: pg.computedColumnBuffer,
    throttle: pg.scrollThrottle,
    estimateRowHeight: pg.computedEstimateRowHeight,
    headerHeight: pg.computedHeaderHeight,
    updateInterval: pg.updateInterval,
    infiniteScroll: pg.useInfiniteScroll,
    infiniteDisabled: pg.infiniteNoMore,
    infiniteDistance: pg.computedInfiniteDistance,
    infiniteLoadingText: pg.infiniteLoadingText,
    summaryMethod: whenOn(pg.showSummary, handlers.summaryFn),
    summaryPlacement: pg.summaryPos,
    sumText: '合计',
    rowDrag: pg.useRowDragSort,
    columnDrag: pg.useColumnDragSort,
    rowResize: pg.useRowResize,
    onRowDragSort: handlers.onRowDragSort,
    onColumnDragSort: whenOn(pg.useColumnDragSort, handlers.onColumnDragSortCb),
    onUnstableColumnResize: whenOn(
      pg.useUnstableColResize,
      handlers.onUnstableColumnResizeCb,
    ),
    sortableOptions: whenOn(pg.useSortableOptions, SORTABLE_OPTIONS),
    renderDragIcon: whenOn(pg.useDragIcon, renderDragIcon),
    renderCell: whenOn(pg.useCustomRender, renderCell),
    renderExpandIcon: whenOn(pg.useCustomRender, handlers.renderExpandIcon),
    renderFilterIcon: whenOn(
      pg.showCustomFilterMenu,
      handlers.renderFilterIcon,
    ),
    formatter: pg.computedGlobalFormatter,
    spanMethod: whenOn(pg.useSpanMethod, handlers.objectSpanMethod),
    getCsvCell: handlers.csvCellFn,
    getCsvHeader: handlers.csvHeaderFn,
    rowClassName: whenOn(pg.useRowClass, handlers.onRowClass),
    cellClassName: whenOn(pg.useCellClass, handlers.onCellClass),
    rowStyle: whenOn(pg.useRowStyle, handlers.onRowStyle),
    headerCellClassName: whenOn(
      pg.useHeaderCellClass,
      handlers.onHeaderCellClass,
    ),
    cellStyle: whenOn(pg.useCellStyle, handlers.onCellStyleCallback),
    headerRowStyle: whenOn(
      pg.useHeaderRowStyle,
      handlers.onHeaderRowStyleCallback,
    ),
    headerCellStyle: whenOn(
      pg.useHeaderCellStyle,
      handlers.onHeaderCellStyleCallback,
    ),
    rowProps: whenOn(pg.useRowProps, handlers.onRowPropsCallback),
    cellProps: whenOn(pg.useCellProps, handlers.onCellPropsCallback),
    filterIconPopoverProps: pg.computedFilterIconPopoverProps,
    tooltipOptions: pg.computedTooltipOptions,
    onScroll: handlers.onScroll,
    ...listeners,
  }));
}
