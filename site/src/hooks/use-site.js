import { computed, nextTick, provide, reactive, ref, watch } from 'vue';
import { collectTreeKeys } from '@claritynexus/xtable/utils/tree';
import { COL_KEYS } from '@/constants/column-keys';
import { runColumnPipeline } from './columns/column-pipeline';
import { useRenderFns } from './handlers/render-fns';
import { useHelpers } from './handlers/helpers';
import {
  createSwitchHandlers,
  createModelSyncHandlers,
} from './handlers/switches';
import {
  createSelectionHandlers,
  createSortFilterHandlers,
  createCellRowHandlers,
  createHoverScrollHandlers,
  createLoadDragHandlers,
} from './handlers/events';
import {
  createSelectionActions,
  createExpandHighlightActions,
  createScrollActions,
  createSortFilterActions,
  createDataSourceActions,
  createEditActions,
  createPaginationActions,
  createDebugExportActions,
} from './handlers/actions';
import { createStyleCallbacks } from './handlers/style-callbacks';
import { useTableData } from './state/use-table-data';
import { useTableAppearance } from './state/use-table-appearance';
import { useTableLayout } from './state/use-table-layout';
import { useTableStyleToggle } from './state/use-table-style-toggle';
import { useTableSelection } from './state/use-table-selection';
import { useTableTree } from './state/use-table-tree';
import { useTableGroup } from './state/use-table-group';
import { useTableEdit } from './state/use-table-edit';
import { useTableSortFilter } from './state/use-table-sort-filter';
import { useTableVirtual } from './state/use-table-virtual';
import {
  useTableColumnConfig,
  useTableColumnAdvanced,
} from './state/use-table-column-config';
import { useTableSummary } from './state/use-table-summary';
import { useTableDrag } from './state/use-table-drag';
import { useTableSlot } from './state/use-table-slot';
import { useTableModel } from './state/use-table-model';
import { useTableDerived } from './state/use-table-derived';
import { makeRow } from './state/data-generator';
import { SITE_KEY } from './site-key';
import { useFeatureLinks } from './use-feature-links';

/**
 * 组合示例状态、事件和列配置，向子面板提供共享表格上下文
 * @returns {{
 *   useExpand: boolean,
 *   expandedRowKeys: Array<string|number>,
 *   useStickyExpanded: boolean,
 *   defaultExpandAll: boolean,
 *   useTableExpandable: boolean,
 *   computedTableExpandable: Function|undefined,
 *   defaultExpandedKeys: Array<string|number>,
 *   checkStrictly: boolean,
 *   useLazy: boolean,
 *   showTreeIndex: boolean,
 *   useTreeIndent: boolean,
 *   demoIndent: number,
 *   allowCheckingNotLoaded: boolean,
 *   computedExpandRowKeys: Array<string|number>,
 *   computedDefaultExpandedRowKeys: Array<string|number>,
 *   useRowGroup: boolean,
 *   groupFields: string,
 *   groupExpandAll: boolean,
 *   useGroupLabel: boolean,
 *   expandedGroupKeys: Array<string>|undefined,
 *   computedGroupBy: object|null,
 *   dataSize: string,
 *   extraColumnCount: string,
 *   infiniteRows: Array<object>,
 *   loadingMore: boolean,
 *   useTreeData: boolean,
 *   useInfiniteScroll: boolean,
 *   showPager: boolean,
 *   infiniteNoMore: boolean,
 *   tableData: Array<object>|undefined,
 *   computedTotal: number,
 *   infiniteLoadingText: string,
 *   useRowKeyFn: boolean,
 *   computedRowKey: string|Function,
 *   usePageNo: boolean,
 *   demoPageNo: number,
 *   computedPageNo: number|undefined,
 *   useFields: boolean,
 *   computedFields: object|undefined,
 *   tableSize: string,
 *   showBorder: boolean,
 *   showStripe: boolean,
 *   showLoading: boolean,
 *   showHeader: boolean,
 *   showOverflowTooltip: boolean,
 *   showHeaderOverflowTooltip: boolean,
 *   cellEmptyText: string,
 *   tooltipEffect: string,
 *   paginateSinglePage: boolean,
 *   useTooltipOptions: boolean,
 *   tooltipPlacement: string,
 *   computedTooltipOptions: object|undefined,
 *   useRowClass: boolean,
 *   useCellClass: boolean,
 *   useRowStyle: boolean,
 *   useHeaderCellClass: boolean,
 *   useHeaderRowStyle: boolean,
 *   useHeaderCellStyle: boolean,
 *   useCellStyle: boolean,
 *   useHeaderRowClass: boolean,
 *   useRowProps: boolean,
 *   useCellProps: boolean,
 *   useSelection: boolean,
 *   checkedRowKeys: Array<string|number>,
 *   useSelectable: boolean,
 *   selectableMode: string,
 *   useRadio: boolean,
 *   useRadioSelectable: boolean,
 *   radioSelectableMode: string,
 *   reserveSelection: boolean,
 *   selectOnIndeterminate: boolean,
 *   useRowSelection: boolean,
 *   computedSelectable: Function|undefined,
 *   useEditable: boolean,
 *   editableMode: string,
 *   useTrim: boolean,
 *   useReadonlyFn: boolean,
 *   computedEditable: string|undefined,
 *   useRemoteSortFilter: boolean,
 *   useFnFilterCol: boolean,
 *   useModelFilter: boolean,
 *   showCustomFilterMenu: boolean,
 *   singleFilterValue: *,
 *   useSortOrders: boolean,
 *   sortOrdersVal: {[field: string]: 'ascending'|'descending'|false},
 *   paginationBehaviorOnFilter: string,
 *   useFilterIconPopoverProps: boolean,
 *   computedFilterIconPopoverProps: object|undefined,
 *   remoteRows: Array<object>|null,
 *   remoteMessage: string,
 *   fnFilterValues: {category: Array<string>}|null,
 *   useVirtualized: boolean,
 *   virtualScrollY: boolean,
 *   virtualScrollX: boolean,
 *   estimateRowHeightMode: string,
 *   scrollThrottle: number,
 *   headerHeight: string,
 *   demoColumnBuffer: string,
 *   computedBuffer: number|undefined,
 *   computedColumnBuffer: number|undefined,
 *   computedEstimateRowHeight: string|undefined,
 *   computedHeaderHeight: number|undefined,
 *   computedInfiniteDistance: number|undefined,
 *   computedVirtualScrollX: boolean,
 *   computedVirtualScrollY: boolean,
 *   updateInterval: number,
 *   useMultiHeader: boolean,
 *   useFixedColumns: boolean,
 *   useConditionalCol: boolean,
 *   useSortOrderCol: boolean,
 *   useCustomNextSortOrderCol: boolean,
 *   useFilterModeCol: boolean,
 *   filterModeVal: string,
 *   useRenderHeaderCol: boolean,
 *   useRenderSorterCol: boolean,
 *   useOptionLabel: boolean,
 *   useJoinSeparator: boolean,
 *   joinSeparatorVal: string,
 *   useColumnReadonly: boolean,
 *   useEllipsis: boolean,
 *   ellipsisLineClamp: number,
 *   ellipsisSuffixCount: number,
 *   useColumnCellProps: boolean,
 *   useColumnColSpan: boolean,
 *   useColumnRowSpan: boolean,
 *   useMaxWidthCol: boolean,
 *   useIndexAutoWidth: boolean,
 *   demoIndexOffset: number,
 *   useGlobalFormatter: boolean,
 *   globalFormatterVal: string,
 *   computedGlobalFormatter: Function|null,
 *   useImportanceSorter: boolean,
 *   useSortByCol: boolean,
 *   useSortMethodCol: boolean,
 *   useFilterFnColDynamic: boolean,
 *   showSummary: boolean,
 *   summaryPos: string,
 *   useSpanMethod: boolean,
 *   useCustomRender: boolean,
 *   useAverageSummary: boolean,
 *   useRowDragSort: boolean,
 *   dragResult: {
 *     fromKey: string|number,
 *     toKey: string|number,
 *     insertAfter: boolean
 *   }|null,
 *   useColumnDragSort: boolean,
 *   columnDragResult: {
 *     oldIndex: number,
 *     newIndex: number
 *   }|null,
 *   useUnstableColResize: boolean,
 *   useSortableOptions: boolean,
 *   useDragIcon: boolean,
 *   useColumnResize: boolean,
 *   resizeColumnKeys: Array<string>|null,
 *   useRowResize: boolean,
 *   demoEmptyText: boolean,
 *   demoEmptyTextVal: string,
 *   computedEmptyText: string|undefined,
 *   useHeaderSlots: boolean,
 *   useEmptySlot: boolean,
 *   useAppendSlot: boolean,
 *   usePaginationSlot: boolean,
 *   useLoadingSlot: boolean,
 *   useFooterSlot: boolean,
 *   flexHeight: boolean,
 *   fixedTableHeight: string,
 *   demoMinHeight: string,
 *   demoMaxHeight: string,
 *   tableLayoutMode: string,
 *   reverseHScrollbar: boolean,
 *   scrollbarAlwaysOn: boolean,
 *   highlightRow: boolean,
 *   highlightedKey: string|number|null,
 *   rangeSelection: boolean,
 *   cellFocus: boolean,
 *   findEnabled: boolean,
 *   masterDetailConfig: object|null,
 *   computedHeight: string|undefined,
 *   computedMinHeight: string|undefined,
 *   computedMaxHeight: string|undefined,
 *   computedTableLayout: string,
 *   tableRef: object|null,
 *   selectionOrTree: boolean,
 *   computedCheckedRowKeys: Array<string|number>,
 *   computedReserveSelection: boolean|undefined,
 *   computedLazy: boolean,
 *   handlers: {[name: string]: Function|import('vue').Ref<string>},
 *   displayData: Array<object>|undefined,
 *   tableColumns: Array<object>,
 *   bindTableRef: Function
 * }} 共享上下文，响应式引用已解包
 */
export function useSite() {
  const tree = useTableTree();

  const group = useTableGroup();

  const data = useTableData(tree.useLazy);

  const appearance = useTableAppearance();

  const styleToggle = useTableStyleToggle();

  const selection = useTableSelection();

  const edit = useTableEdit();

  const sortFilter = useTableSortFilter();

  const virtual = useTableVirtual(data.useInfiniteScroll);

  const columnConfig = useTableColumnConfig();

  const columnAdvanced = useTableColumnAdvanced();

  const summary = useTableSummary();

  const drag = useTableDrag();

  const slots = useTableSlot();

  const layout = useTableLayout(
    virtual.computedVirtualScrollX,
    virtual.computedVirtualScrollY,
  );

  const tableRef = ref(null);

  const dataActionMessage = ref('');

  const model = useTableModel();

  const derived = useTableDerived(
    {
      useTreeData: data.useTreeData,
      useInfiniteScroll: data.useInfiniteScroll,
      showPager: data.showPager,
      infiniteNoMore: data.infiniteNoMore,
    },
    {
      useSelection: selection.useSelection,
      checkedRowKeys: selection.checkedRowKeys,
      reserveSelection: selection.reserveSelection,
      useRadio: selection.useRadio,
      useRowSelection: selection.useRowSelection,
      useLazy: tree.useLazy,
    },
    {
      useExpand: tree.useExpand,
      expandedRowKeys: tree.expandedRowKeys,
      useLazy: tree.useLazy,
    },
  );

  /**
   * 在多层列树中查找首个匹配字段的列
   * @param {Array<{
   *   prop?: string,
   *   children?: Array<object>,
   *   [key: string]: unknown
   * }>} columns - 待搜索的列树，保留列扩展配置
   * @param {string} prop - 目标字段名
   * @returns {{
   *   prop?: string,
   *   children?: Array<object>,
   *   [key: string]: unknown
   * }|null} 匹配列，未找到时返回空值，其余字段保留原列配置
   */
  function findColumn(columns, prop) {
    for (let i = 0; i < columns.length; i += 1) {
      const col = columns[i];

      if (col.prop === prop) return col;

      if (col.children?.length) {
        const found = findColumn(col.children, prop);

        if (found) return found;
      }
    }

    return null;
  }

  watch(
    () => columnAdvanced.useImportanceSorter.value,
    (on) => {
      nextTick(() => {
        const api = tableRef.value;

        if (!api?.sortChange) return;

        api.clearSort?.();

        if (!on) return;

        const columns = api.getColumns?.() || [];

        const sales = findColumn(columns, COL_KEYS.SALES_QTY);

        const inventory = findColumn(columns, COL_KEYS.INVENTORY_TOTAL);

        if (inventory) {
          api.sortChange({
            column: inventory,
            prop: COL_KEYS.INVENTORY_TOTAL,
            order: 'descending',
          });
        }

        if (sales) {
          api.sortChange({
            column: sales,
            prop: COL_KEYS.SALES_QTY,
            order: 'descending',
          });
        }
      });
    },
  );

  watch(
    () => tree.defaultExpandAll.value,
    (on) => {
      tree.expandedRowKeys.value = on
        ? collectTreeKeys(
            tableRef.value?.dataSource.data || [],
            data.computedRowKey.value,
            'children',
          )
        : [];
    },
  );

  const displayData = computed(() => {
    if (slots.useEmptySlot.value || slots.demoEmptyText.value) return [];

    if (sortFilter.useRemoteSortFilter.value && sortFilter.remoteRows.value) {
      return sortFilter.remoteRows.value;
    }

    return data.tableData.value;
  });

  const log = console.log.bind(console);

  const handlers = {
    ...useRenderFns(log),
    ...useHelpers(summary.useAverageSummary),
    ...createSwitchHandlers({
      dataSize: data.dataSize,
      virtualScrollY: virtual.virtualScrollY,
      useInfiniteScroll: data.useInfiniteScroll,
    }),
    ...createSelectionHandlers(log),
    ...createSortFilterHandlers(
      {
        useRemoteSortFilter: sortFilter.useRemoteSortFilter,
        useSortOrders: sortFilter.useSortOrders,
        useSortOrderCol: columnConfig.useSortOrderCol,
        sortOrdersVal: sortFilter.sortOrdersVal,
        tableData: data.tableData,
        remoteRows: sortFilter.remoteRows,
        remoteMessage: sortFilter.remoteMessage,
      },
      log,
    ),
    ...createCellRowHandlers(
      {
        highlightRow: layout.highlightRow,
        highlightedKey: layout.highlightedKey,
      },
      log,
    ),
    ...createHoverScrollHandlers(log),
    ...createLoadDragHandlers(
      {
        loadingMore: data.loadingMore,
        infiniteNoMore: data.infiniteNoMore,
        infiniteRows: data.infiniteRows,
        makeRow,
        dragResult: drag.dragResult,
        columnDragResult: drag.columnDragResult,
      },
      log,
    ),
    ...createModelSyncHandlers(model, log),
    ...createSelectionActions(
      { tableRef, checkedRowKeys: selection.checkedRowKeys },
      log,
    ),
    ...createExpandHighlightActions(
      {
        tableRef,
        expandedRowKeys: tree.expandedRowKeys,
        defaultExpandAll: tree.defaultExpandAll,
        rowKey: data.computedRowKey,
        dataSize: data.dataSize,
        useInfiniteScroll: data.useInfiniteScroll,
        useTreeData: data.useTreeData,
        tableData: data.tableData,
        infiniteRows: data.infiniteRows,
      },
      log,
    ),
    ...createScrollActions(
      {
        tableRef,
        infiniteRows: data.infiniteRows,
        useInfiniteScroll: data.useInfiniteScroll,
        useTreeData: data.useTreeData,
        tableData: data.tableData,
      },
      log,
    ),
    ...createSortFilterActions({ tableRef }, log),
    ...createDataSourceActions(
      {
        tableRef,
        useInfiniteScroll: data.useInfiniteScroll,
        infiniteRows: data.infiniteRows,
        useTreeData: data.useTreeData,
        tableData: data.tableData,
        checkedRowKeys: selection.checkedRowKeys,
      },
      (message) => {
        dataActionMessage.value = message;
        log(message);
      },
    ),
    ...createEditActions(
      {
        tableRef,
        useInfiniteScroll: data.useInfiniteScroll,
        infiniteRows: data.infiniteRows,
        useTreeData: data.useTreeData,
        tableData: data.tableData,
      },
      log,
    ),
    ...createPaginationActions(
      {
        tableRef,
        showPager: data.showPager,
        useInfiniteScroll: data.useInfiniteScroll,
      },
      log,
    ),
    ...createDebugExportActions(
      {
        tableRef,
        rowKey: data.computedRowKey,
        useInfiniteScroll: data.useInfiniteScroll,
        infiniteRows: data.infiniteRows,
        useTreeData: data.useTreeData,
        tableData: data.tableData,
        checkedRowKeys: selection.checkedRowKeys,
      },
      log,
    ),
    ...createStyleCallbacks({
      useRowClass: styleToggle.useRowClass,
      useRowStyle: styleToggle.useRowStyle,
      useRowProps: styleToggle.useRowProps,
      useReadonlyFn: edit.useReadonlyFn,
      useCellClass: styleToggle.useCellClass,
      useCellStyle: styleToggle.useCellStyle,
      useCellProps: styleToggle.useCellProps,
      useCustomNextSortOrderCol: columnConfig.useCustomNextSortOrderCol,
      useHeaderCellClass: styleToggle.useHeaderCellClass,
      useHeaderRowStyle: styleToggle.useHeaderRowStyle,
      useHeaderCellStyle: styleToggle.useHeaderCellStyle,
      useHeaderRowClass: styleToggle.useHeaderRowClass,
    }),
  };

  const syncFilters = handlers.onUpdateFilters;

  /**
   * 同步筛选模型并触发远程模式的筛选处理
   * @param {object} filters - 新筛选模型
   */
  handlers.onUpdateFilters = (filters) => {
    syncFilters(filters);
    handlers.onRemoteFilter(filters);
  };

  const tableColumns = computed(() =>
    runColumnPipeline(
      {
        useMultiHeader: columnConfig.useMultiHeader,
        useCustomRender: summary.useCustomRender,
        useFixedColumns: columnConfig.useFixedColumns,
        useEditable: edit.useEditable,
        useRadio: selection.useRadio,
        useSelection: selection.useSelection,
        useTreeData: data.useTreeData,
        useExpand: tree.useExpand,
        showSummary: summary.showSummary,
        useConditionalCol: columnConfig.useConditionalCol,
        useImportanceSorter: columnAdvanced.useImportanceSorter,
        useSortByCol: columnAdvanced.useSortByCol,
        useSortMethodCol: columnAdvanced.useSortMethodCol,
        useFilterFnColDynamic: columnAdvanced.useFilterFnColDynamic,
        useColumnReadonly: columnConfig.useColumnReadonly,
        useEllipsis: columnConfig.useEllipsis,
        ellipsisLineClamp: columnConfig.ellipsisLineClamp,
        ellipsisSuffixCount: columnConfig.ellipsisSuffixCount,
        showHeaderOverflowTooltip: appearance.showHeaderOverflowTooltip,
        tooltipEffect: appearance.tooltipEffect,
        useColumnCellProps: columnAdvanced.useColumnCellProps,
        useColumnColSpan: columnAdvanced.useColumnColSpan,
        useColumnRowSpan: columnAdvanced.useColumnRowSpan,
        useMaxWidthCol: columnAdvanced.useMaxWidthCol,
        useIndexAutoWidth: columnAdvanced.useIndexAutoWidth,
        demoIndexOffset: columnAdvanced.demoIndexOffset,
        showCustomFilterMenu: sortFilter.showCustomFilterMenu,
        useFnFilterCol: sortFilter.useFnFilterCol,
        useSortOrderCol: columnConfig.useSortOrderCol,
        sortOrdersVal: sortFilter.sortOrdersVal,
        useCustomNextSortOrderCol: columnConfig.useCustomNextSortOrderCol,
        useFilterModeCol: columnConfig.useFilterModeCol,
        filterModeVal: columnConfig.filterModeVal,
        useRenderHeaderCol: columnConfig.useRenderHeaderCol,
        useRenderSorterCol: columnConfig.useRenderSorterCol,
        useOptionLabel: columnConfig.useOptionLabel,
        useJoinSeparator: columnConfig.useJoinSeparator,
        joinSeparatorVal: columnConfig.joinSeparatorVal,
        useSortableOptions: drag.useSortableOptions,
        useColumnResize: drag.useColumnResize,
        resizeColumnKeys: drag.resizeColumnKeys,
        useUnstableColResize: drag.useUnstableColResize,
        useTooltipOptions: appearance.useTooltipOptions,
        tooltipPlacement: appearance.tooltipPlacement,
      },
      handlers.renderFilterMenu,
      handlers.customColumnSortOrder,
      Number(data.extraColumnCount.value),
    ),
  );

  /**
   * 将挂载或卸载时的表格实例写入共享引用
   * @param {object|null} el - 表格公开实例，卸载时为空值
   */
  function bindTableRef(el) {
    tableRef.value = el;
  }

  const context = reactive({
    ...tree,
    ...group,
    ...data,
    ...appearance,
    ...styleToggle,
    ...selection,
    ...edit,
    ...sortFilter,
    ...virtual,
    ...columnConfig,
    ...columnAdvanced,
    ...summary,
    ...drag,
    ...slots,
    ...layout,
    tableRef,
    dataActionMessage,
    ...derived,
    handlers,
    displayData,
    tableColumns,
    bindTableRef,
  });

  provide(SITE_KEY, context);

  useFeatureLinks(context);

  return context;
}
