import { watch } from 'vue';

/**
 * 注册示例功能开关的依赖与互斥联动，保证相关演示模式可同时工作
 * @param {{
 *   useTreeData: boolean,
 *   useInfiniteScroll: boolean,
 *   showPager: boolean,
 *   useExpand: boolean,
 *   useRowGroup: boolean,
 *   useLazy: boolean,
 *   useEmptySlot: boolean,
 *   useTreeIndent: boolean,
 *   defaultExpandAll: boolean,
 *   checkStrictly: boolean,
 *   useSelection: boolean,
 *   useRadio: boolean,
 *   useRowSelection: boolean,
 *   useSelectable: boolean,
 *   useRadioSelectable: boolean,
 *   useStickyExpanded: boolean,
 *   useTableExpandable: boolean,
 *   useVirtualized: boolean,
 *   virtualScrollY: boolean,
 *   virtualScrollX: boolean,
 *   dataSize: string,
 *   extraColumnCount: string,
 *   useMultiHeader: boolean,
 *   useFixedColumns: boolean,
 *   useCustomRender: boolean,
 *   useSortOrderCol: boolean,
 *   useSortByCol: boolean,
 *   useRenderSorterCol: boolean,
 *   useImportanceSorter: boolean,
 *   useSortMethodCol: boolean,
 *   useRemoteSortFilter: boolean,
 *   useAverageSummary: boolean,
 *   showSummary: boolean,
 *   useEditable: boolean,
 *   useTrim: boolean,
 *   useReadonlyFn: boolean,
 *   useSortableOptions: boolean,
 *   useColumnDragSort: boolean,
 *   useColumnReadonly: boolean,
 *   useJoinSeparator: boolean,
 *   useOptionLabel: boolean,
 *   remoteRows: Array<object>|null,
 *   remoteMessage: string,
 *   useDragIcon: boolean,
 *   useRowDragSort: boolean,
 *   showLoading: boolean,
 *   useLoadingSlot: boolean,
 *   demoEmptyText: boolean,
 *   usePageNo: boolean,
 *   useFields: boolean,
 *   useTooltipOptions: boolean,
 *   showOverflowTooltip: boolean,
 *   allowCheckingNotLoaded: boolean,
 *   usePaginationSlot: boolean
 * }} state - 已解包响应式值的示例共享状态，远程结果保留数据源的业务行字段
 */
export function useFeatureLinks(state) {
  /**
   * 在指定开关变为开启状态时执行关联状态调整
   * @param {string} source - 被侦听的状态字段
   * @param {Function} apply - 开启时执行的联动操作
   */
  const enable = (source, apply) => {
    watch(
      () => state[source],
      (on) => {
        if (on) apply();
      },
    );
  };

  enable('useTreeData', () => {
    state.useInfiniteScroll = false;
    state.showPager = false;
    state.useExpand = false;
    state.useRowGroup = false;
  });

  enable('useRowGroup', () => {
    state.useTreeData = false;
    state.useLazy = false;
    state.useInfiniteScroll = false;
    state.useExpand = false;
  });

  enable('useInfiniteScroll', () => {
    state.useTreeData = false;
    state.useLazy = false;
    state.showPager = false;
    state.useEmptySlot = false;
  });

  enable('showPager', () => {
    state.useInfiniteScroll = false;
    state.useEmptySlot = false;
  });

  enable('useLazy', () => {
    state.useTreeData = true;
  });

  enable('useTreeIndent', () => {
    state.useTreeData = true;
  });

  enable('defaultExpandAll', () => {
    state.useTreeData = true;
  });

  enable('checkStrictly', () => {
    state.useTreeData = true;
    state.useSelection = true;
    state.useRadio = false;
  });

  enable('useSelection', () => {
    state.useRadio = false;
  });

  enable('useRadio', () => {
    state.useSelection = false;
  });

  enable('useSelectable', () => {
    state.useSelection = true;
  });

  enable('useRadioSelectable', () => {
    state.useRadio = true;
  });

  enable('useExpand', () => {
    state.useTreeData = false;
  });

  enable('useStickyExpanded', () => {
    state.useExpand = true;
  });

  enable('useTableExpandable', () => {
    state.useExpand = true;
  });

  enable('useVirtualized', () => {
    state.virtualScrollY = true;
    state.virtualScrollX = true;

    if (state.dataSize === '50') state.dataSize = '1000';

    if (state.extraColumnCount === '0') state.extraColumnCount = '50';
  });

  enable('virtualScrollY', () => {
    if (state.dataSize === '50') state.dataSize = '1000';
  });

  enable('virtualScrollX', () => {
    if (state.extraColumnCount === '0') state.extraColumnCount = '50';
  });

  enable('useMultiHeader', () => {
    state.useFixedColumns = false;
    state.useCustomRender = false;
    state.useSortOrderCol = false;
    state.useSortByCol = false;
    state.useRenderSorterCol = false;
  });

  enable('useFixedColumns', () => {
    state.useMultiHeader = false;
  });

  enable('useCustomRender', () => {
    state.useMultiHeader = false;
    state.useExpand = true;
  });

  enable('useSortOrderCol', () => {
    state.useMultiHeader = false;
  });

  enable('useSortByCol', () => {
    state.useMultiHeader = false;
  });

  enable('useRenderSorterCol', () => {
    state.useMultiHeader = false;
  });

  enable('useImportanceSorter', () => {
    state.useRemoteSortFilter = false;
  });

  enable('useSortMethodCol', () => {
    state.useRemoteSortFilter = false;
  });

  enable('useAverageSummary', () => {
    state.showSummary = true;
  });

  enable('useEditable', () => {
    state.useEmptySlot = false;
  });

  enable('useTrim', () => {
    state.useEditable = true;
  });

  enable('useReadonlyFn', () => {
    state.useEditable = true;
  });

  enable('useSortableOptions', () => {
    state.useColumnDragSort = true;
  });

  enable('useColumnReadonly', () => {
    state.useEditable = true;
  });

  enable('useJoinSeparator', () => {
    state.useOptionLabel = true;
  });

  watch(
    () => state.useRemoteSortFilter,
    (on) => {
      state.remoteRows = null;

      state.remoteMessage = on
        ? '点击表头排序，或筛选品类。表格不再本地处理，下面会显示模拟的后端结果'
        : '';
    },
  );

  enable('useDragIcon', () => {
    state.useRowDragSort = true;
  });

  enable('useEmptySlot', () => {
    state.showLoading = false;
    state.useLoadingSlot = false;
    state.showPager = false;
    state.demoEmptyText = false;
  });

  enable('demoEmptyText', () => {
    state.useEmptySlot = false;
  });

  enable('usePageNo', () => {
    state.showPager = true;
    state.useInfiniteScroll = false;
    state.useEmptySlot = false;
  });

  enable('useFields', () => {
    state.showPager = true;
    state.useInfiniteScroll = false;
    state.useEmptySlot = false;
  });

  enable('useTooltipOptions', () => {
    state.showOverflowTooltip = true;
  });

  enable('allowCheckingNotLoaded', () => {
    state.useTreeData = true;
    state.useLazy = true;
    state.useSelection = true;
    state.useRadio = false;
  });

  watch(
    () => state.useLoadingSlot,
    (on) => {
      state.showLoading = on;

      if (on) state.useEmptySlot = false;
    },
  );

  enable('usePaginationSlot', () => {
    state.showPager = true;
    state.useInfiniteScroll = false;
    state.useEmptySlot = false;
  });
}
